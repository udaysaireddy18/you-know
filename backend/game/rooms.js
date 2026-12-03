import { randomUUID } from 'node:crypto';
import {
  createGame,
  playCard,
  drawCard,
  passTurn,
  callUno,
  catchUno,
  challengeWild4,
  startRound,
  getPlayerView,
  getSelfMeta,
  forfeitPlayer,
  playerIndex,
  GameError,
} from '../../shared/game-engine.js';
import { chooseAIMove, shouldChallengeWild4, bestColorFor } from '../../shared/ai.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BOT_PERSONAS = [
  { name: 'Nova', avatar: '✦', color: 'purple' },
  { name: 'Echo', avatar: '◍', color: 'cyan' },
  { name: 'Vex', avatar: '⟁', color: 'magenta' },
  { name: 'Kira', avatar: '◈', color: 'green' },
  { name: 'Zero', avatar: '◇', color: 'amber' },
];

function makeCode() {
  let code = '';
  for (let i = 0; i < 5; i += 1) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return code;
}

function intSetting(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function cleanName(name) {
  const cleaned = String(name || '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  return cleaned || 'Player';
}

export class RoomManager {
  constructor(io, options = {}) {
    this.io = io;
    this.rooms = new Map();
    this.onMatchEnded = options.onMatchEnded || (() => {});
    this.cleanupTimer = setInterval(() => this.cleanup(), 30_000);
    this.cleanupTimer.unref?.();
  }

  /* ---------------------------- Room lifecycle --------------------------- */

  generateCode() {
    for (let i = 0; i < 50; i += 1) {
      const code = makeCode();
      if (!this.rooms.has(code)) return code;
    }
    throw new GameError('Could not allocate a room code. Try again.', 'CODE_FAILURE');
  }

  createRoom(socket, payload = {}, identity = {}) {
    this.leaveRoom(socket, { silent: true });
    const code = this.generateCode();
    const player = this.makeHumanPlayer(socket, identity, payload);
    player.isHost = true;
    const room = {
      code,
      createdAt: Date.now(),
      hostId: player.id,
      players: [player],
      game: null,
      status: 'lobby',
      settings: {
        maxPlayers: intSetting(payload.maxPlayers, 4, 2, 4),
        targetScore: intSetting(payload.targetScore, 500, 100, 1000),
        turnTimer: intSetting(payload.turnTimer, 30, 10, 120),
      },
      rematchVotes: new Set(),
      resultRecorded: false,
      timers: { ai: null, turn: null, round: null, cleanup: null },
      channel: `room:${code}`,
    };
    this.rooms.set(code, room);
    this.attachSocket(socket, room, player);
    socket.join(room.channel);
    this.broadcast(room, { type: 'room_created' });
    return this.joinAck(room, player);
  }

  joinRoom(socket, payload = {}, identity = {}) {
    const code = String(payload.code || '').toUpperCase().trim();
    // A player may only sit at one table at a time.
    this.leaveRoom(socket, { silent: true });
    const room = this.rooms.get(code);
    if (!room) throw new GameError('Room not found. Check the code.', 'ROOM_NOT_FOUND');
    if (room.status !== 'lobby') throw new GameError('That match has already started.', 'MATCH_STARTED');
    if (room.players.length >= room.settings.maxPlayers) {
      throw new GameError('That room is full.', 'ROOM_FULL');
    }
    if (room.players.some((p) => p.socketId === socket.id)) throw new GameError('Already in this room.', 'ALREADY_JOINED');

    const player = this.makeHumanPlayer(socket, identity, payload);
    const duplicateName = room.players.some((p) => p.name.toLowerCase() === player.name.toLowerCase());
    if (duplicateName) player.name = `${player.name.slice(0, 15)} ${room.players.length + 1}`;
    room.players.push(player);
    this.attachSocket(socket, room, player);
    socket.join(room.channel);
    this.broadcast(room, { type: 'player_joined', playerId: player.id });
    return this.joinAck(room, player);
  }

  reconnect(socket, payload = {}) {
    const code = String(payload.code || '').toUpperCase().trim();
    const token = String(payload.token || '');
    const room = this.rooms.get(code);
    if (!room) throw new GameError('Room no longer exists.', 'ROOM_NOT_FOUND');
    const player = room.players.find((p) => p.token === token && token);
    if (!player) throw new GameError('Reconnect token is invalid.', 'BAD_TOKEN');
    if (player.removed) throw new GameError('You have left this room.', 'REMOVED');

    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    // Drop any stale socket binding.
    if (player.socketId) {
      const old = this.io.sockets.sockets.get(player.socketId);
      if (old && old.id !== socket.id) old.leave(room.channel);
    }
    player.socketId = socket.id;
    player.connected = true;
    player.lastSeen = Date.now();
    this.attachSocket(socket, room, player);
    socket.join(room.channel);

    if (!room.hostId || !room.players.some((p) => p.id === room.hostId && p.connected)) {
      this.transferHost(room);
    }
    this.broadcast(room, { type: 'player_reconnected', playerId: player.id, name: player.name });
    if (room.game && room.game.status === 'playing') this.scheduleTurnTimer(room);
    return this.joinAck(room, player);
  }

  leaveRoom(socket, { silent = false } = {}) {
    const meta = socket.data?.yk;
    if (!meta) return;
    const room = this.rooms.get(meta.code);
    if (!room) {
      this.detachSocket(socket);
      return;
    }
    const player = room.players.find((p) => p.id === meta.playerId);
    this.detachSocket(socket);
    socket.leave(room.channel);
    if (!player) return;

    if (room.status === 'lobby') {
      room.players = room.players.filter((p) => p.id !== player.id);
      if (!room.players.some((p) => !p.isAI)) {
        this.closeRoom(room);
        return;
      }
      this.transferHost(room);
      this.broadcast(room, { type: 'player_left', playerId: player.id, name: player.name });
      return;
    }

    // In a live game, leaving forfeits immediately.
    player.removed = true;
    player.connected = false;
    player.socketId = null;
    player.token = null;
    try {
      forfeitPlayer(room.game, player.id, { automatic: false });
    } catch (err) {
      console.warn('[room] forfeit failed:', err.message);
    }
    this.transferHost(room);
    this.handleGameUpdate(room, { type: 'player_left', playerId: player.id, name: player.name });
    if (!room.players.some((p) => !p.isAI && p.connected)) {
      this.closeRoom(room);
    } else if (!silent) {
      this.broadcast(room, { type: 'player_left', playerId: player.id, name: player.name });
    }
  }

  handleDisconnect(socket) {
    const meta = socket.data?.yk;
    if (!meta) return;
    const room = this.rooms.get(meta.code);
    if (!room) return;
    const player = room.players.find((p) => p.id === meta.playerId);
    this.detachSocket(socket);
    if (!player) return;
    if (room.status === 'lobby') {
      player.connected = false;
      player.socketId = null;
      this.broadcast(room, { type: 'player_disconnected', playerId: player.id, name: player.name });
      player.disconnectTimer = setTimeout(() => {
        const current = this.rooms.get(room.code);
        if (!current || current.status !== 'lobby') return;
        const p = current.players.find((x) => x.id === player.id);
        if (p && !p.connected) {
          current.players = current.players.filter((x) => x.id !== p.id);
          this.transferHost(current);
          if (!current.players.some((x) => !x.isAI)) this.closeRoom(current);
          else this.broadcast(current, { type: 'player_left', playerId: p.id, name: p.name });
        }
      }, 25_000);
      player.disconnectTimer.unref?.();
      return;
    }

    player.connected = false;
    player.socketId = null;
    player.lastSeen = Date.now();
    this.transferHost(room);
    this.broadcast(room, {
      type: 'player_disconnected',
      playerId: player.id,
      name: player.name,
      reconnectWindow: 60,
    });

    player.disconnectTimer = setTimeout(() => {
      const current = this.rooms.get(room.code);
      if (!current || current.status === 'lobby' || current.status === 'closed') return;
      const p = current.players.find((x) => x.id === player.id);
      if (!p || p.connected) return;
      p.removed = true;
      try {
        forfeitPlayer(current.game, p.id, { automatic: true });
      } catch (err) {
        console.warn('[room] auto-forfeit failed:', err.message);
      }
      this.handleGameUpdate(current, { type: 'player_forfeited', playerId: p.id, name: p.name });
      if (!current.players.some((x) => !x.isAI && x.connected)) this.closeRoom(current);
    }, 60_000);
    player.disconnectTimer.unref?.();
  }

  closeRoom(room) {
    if (!room || room.status === 'closed') return;
    room.status = 'closed';
    this.clearTimers(room);
    this.io.to(room.channel).emit('room:closed', { code: room.code, reason: 'Room closed.' });
    this.rooms.delete(room.code);
  }

  cleanup() {
    const now = Date.now();
    for (const room of [...this.rooms.values()]) {
      const stale = room.status === 'lobby' && now - room.createdAt > 2 * 60 * 60 * 1000;
      const empty = room.status !== 'lobby' && !room.players.some((p) => !p.isAI && p.connected) && now - (room.lastActivity || room.createdAt) > 5 * 60 * 1000;
      if (stale || empty) this.closeRoom(room);
    }
  }

  /* ------------------------------- Players ------------------------------- */

  makeHumanPlayer(socket, identity, payload) {
    return {
      id: randomUUID(),
      token: randomUUID(),
      socketId: socket.id,
      userId: identity.userId || null,
      name: cleanName(payload.name || identity.username || 'Player'),
      avatar: String(payload.avatar || identity.avatar || '◈').slice(0, 4),
      color: String(payload.color || identity.color || 'purple').slice(0, 12),
      isAI: false,
      difficulty: null,
      ready: false,
      connected: true,
      isHost: false,
      joinedAt: Date.now(),
      disconnectTimer: null,
    };
  }

  attachSocket(socket, room, player) {
    socket.data.yk = { code: room.code, playerId: player.id };
  }

  detachSocket(socket) {
    if (socket.data?.yk) delete socket.data.yk;
  }

  transferHost(room) {
    if (!room.players.length) return;
    const currentHost = room.players.find((p) => p.id === room.hostId);
    if (currentHost?.connected) return;
    const next = room.players.find((p) => !p.isAI && p.connected) || room.players.find((p) => p.isAI);
    if (!next) return;
    room.players.forEach((p) => { p.isHost = false; });
    next.isHost = true;
    room.hostId = next.id;
  }

  setReady(socket, ready) {
    const { room, player } = this.getContext(socket);
    if (room.status !== 'lobby') throw new GameError('The match has already started.', 'MATCH_STARTED');
    player.ready = Boolean(ready);
    this.broadcast(room, { type: 'ready', playerId: player.id, ready: player.ready });
  }

  addBot(socket, difficulty = 'medium') {
    const { room, player } = this.getContext(socket);
    if (room.status !== 'lobby') throw new GameError('Bots can only be added in the lobby.', 'MATCH_STARTED');
    if (player.id !== room.hostId) throw new GameError('Only the host can add bots.', 'NOT_HOST');
    if (room.players.length >= room.settings.maxPlayers) throw new GameError('The room is full.', 'ROOM_FULL');
    const used = new Set(room.players.map((p) => p.name));
    const persona = BOT_PERSONAS.find((b) => !used.has(b.name)) || BOT_PERSONAS[0];
    const diff = ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium';
    room.players.push({
      id: randomUUID(),
      token: null,
      socketId: null,
      userId: null,
      name: used.has(persona.name) ? `${persona.name} ${room.players.length}` : persona.name,
      avatar: persona.avatar,
      color: persona.color,
      isAI: true,
      difficulty: diff,
      ready: true,
      connected: true,
      isHost: false,
      joinedAt: Date.now(),
      disconnectTimer: null,
    });
    this.broadcast(room, { type: 'bot_added', name: persona.name, difficulty: diff });
  }

  removeBot(socket, botId) {
    const { room, player } = this.getContext(socket);
    if (player.id !== room.hostId) throw new GameError('Only the host can remove bots.', 'NOT_HOST');
    if (room.status !== 'lobby') throw new GameError('Cannot remove a bot mid-match.', 'MATCH_STARTED');
    room.players = room.players.filter((p) => !(p.isAI && p.id === botId));
    this.broadcast(room, { type: 'bot_removed' });
  }

  startGame(socket) {
    const { room, player } = this.getContext(socket);
    if (player.id !== room.hostId) throw new GameError('Only the host can start the match.', 'NOT_HOST');
    if (room.status !== 'lobby') throw new GameError('The match already started.', 'MATCH_STARTED');
    if (room.players.length < 2) throw new GameError('At least 2 players are required.', 'NEED_PLAYERS');
    const humans = room.players.filter((p) => !p.isAI);
    if (humans.some((p) => !p.ready)) throw new GameError('All human players must be ready.', 'NOT_READY');
    if (room.players.some((p) => !p.isAI && !p.connected)) throw new GameError('Wait for disconnected players or remove them.', 'PLAYER_OFFLINE');

    room.game = createGame({
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        color: p.color,
        isAI: p.isAI,
        difficulty: p.difficulty,
      })),
      mode: 'online',
      targetScore: room.settings.targetScore,
      id: `room_${room.code}_${Date.now()}`,
    });
    room.status = 'playing';
    room.resultRecorded = false;
    room.lastActivity = Date.now();
    this.broadcast(room, { type: 'match_started', code: room.code });
    this.handleGameUpdate(room, { type: 'deal', text: 'Cards dealt. Good luck.' });
    return room;
  }

  rematch(socket) {
    const { room, player } = this.getContext(socket);
    if (room.status !== 'match_over') throw new GameError('The match is still in progress.', 'MATCH_ACTIVE');
    if (player.id !== room.hostId) throw new GameError('Only the host can start a rematch.', 'NOT_HOST');
    const active = room.players.filter((p) => p.isAI || p.connected);
    if (active.length < 2) throw new GameError('Not enough connected players for a rematch.', 'NEED_PLAYERS');
    room.game = createGame({
      players: active.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        color: p.color,
        isAI: p.isAI,
        difficulty: p.difficulty,
      })),
      mode: 'online',
      targetScore: room.settings.targetScore,
      id: `room_${room.code}_${Date.now()}`,
    });
    room.players = active;
    room.status = 'playing';
    room.resultRecorded = false;
    room.rematchVotes.clear();
    room.lastActivity = Date.now();
    this.broadcast(room, { type: 'rematch_started' });
    this.handleGameUpdate(room, { type: 'deal', text: 'Rematch — cards dealt.' });
  }

  voteRematch(socket) {
    const { room, player } = this.getContext(socket);
    if (room.status !== 'match_over') throw new GameError('No rematch vote is open.', 'NO_REMATCH');
    room.rematchVotes.add(player.id);
    this.broadcast(room, { type: 'rematch_vote', playerId: player.id, votes: room.rematchVotes.size });
  }

  /* ---------------------------- Game actions ----------------------------- */

  getContext(socket) {
    const meta = socket.data?.yk;
    if (!meta) throw new GameError('Join a room first.', 'NOT_IN_ROOM');
    const room = this.rooms.get(meta.code);
    if (!room) throw new GameError('Room not found.', 'ROOM_NOT_FOUND');
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) throw new GameError('Player not in room.', 'NOT_IN_GAME');
    if (player.removed) throw new GameError('You have left this room.', 'REMOVED');
    return { room, player };
  }

  action(socket, type, payload = {}) {
    const { room, player } = this.getContext(socket);
    if (!room.game) throw new GameError('The match has not started.', 'NOT_ACTIVE');
    const game = room.game;
    let event = null;
    room.lastActivity = Date.now();

    switch (type) {
      case 'play': {
        const card = game.players[playerIndex(game, player.id)]?.hand.find((c) => c.id === payload.cardId);
        playCard(game, player.id, payload.cardId, {
          color: payload.color,
          declareUno: Boolean(payload.declareUno),
        });
        event = {
          type: 'play',
          playerId: player.id,
          card: card ? { ...card } : null,
          color: game.currentColor,
          declaredUno: Boolean(payload.declareUno),
        };
        break;
      }
      case 'draw': {
        drawCard(game, player.id);
        event = { type: 'draw', playerId: player.id, count: 1 };
        break;
      }
      case 'pass': {
        passTurn(game, player.id);
        event = { type: 'pass', playerId: player.id };
        break;
      }
      case 'uno': {
        callUno(game, player.id);
        event = { type: 'uno', playerId: player.id };
        break;
      }
      case 'catchUno': {
        catchUno(game, player.id, payload.targetId);
        event = { type: 'uno_catch', playerId: player.id, targetId: payload.targetId };
        break;
      }
      case 'challenge': {
        challengeWild4(game, player.id);
        event = {
          type: 'challenge',
          playerId: player.id,
          success: game.lastAction?.type === 'challenge_success',
          targetId: payload.targetId || game.lastAction?.targetId,
        };
        break;
      }
      case 'declineChallenge': {
        const window = game.challengeWindow;
        if (!window) throw new GameError('There is no challenge window open.', 'NO_CHALLENGE');
        if (window.targetId !== player.id) throw new GameError('Only the target of the +4 can close the challenge.', 'NOT_CHALLENGE_TARGET');
        game.challengeWindow = null;
        event = { type: 'challenge_declined', playerId: player.id };
        break;
      }
      case 'nextRound': {
        if (player.id !== room.hostId) throw new GameError('Only the host can advance the round.', 'NOT_HOST');
        if (game.status !== 'round_over') throw new GameError('The round is not over.', 'ROUND_ACTIVE');
        this.beginNextRound(room);
        return;
      }
      case 'forfeit': {
        forfeitPlayer(game, player.id);
        event = { type: 'forfeit', playerId: player.id };
        break;
      }
      default:
        throw new GameError('Unknown game action.', 'UNKNOWN_ACTION');
    }

    room.lastActivity = Date.now();
    room.status = game.status === 'playing' ? 'playing' : game.status;
    this.handleGameUpdate(room, event);
  }

  handleGameUpdate(room, event = null) {
    if (!room.game) return;
    const game = room.game;

    if (game.status === 'round_over') {
      room.status = 'round_over';
      this.clearTurnTimer(room);
      this.clearAITimer(room);
      this.broadcast(room, event);
      this.scheduleNextRound(room);
      return;
    }

    if (game.status === 'match_over') {
      room.status = 'match_over';
      this.clearTimers(room);
      if (!room.resultRecorded) {
        room.resultRecorded = true;
        try {
          this.onMatchEnded({ room, game });
        } catch (err) {
          console.warn('[room] result persistence failed:', err.message);
        }
      }
      this.broadcast(room, { ...(event || {}), type: event?.type || 'match_over' });
      return;
    }

    room.status = 'playing';
    this.maybeAIChallenge(room);
    this.scheduleTurnTimer(room);
    this.scheduleAITurn(room);
    this.broadcast(room, event);
  }

  beginNextRound(room) {
    if (!room.game || room.game.status !== 'round_over') return;
    startRound(room.game);
    room.status = 'playing';
    room.lastActivity = Date.now();
    this.broadcast(room, { type: 'round_start', round: room.game.roundNumber });
    this.handleGameUpdate(room, { type: 'round_start', round: room.game.roundNumber });
  }

  scheduleNextRound(room) {
    this.clearRoundTimer(room);
    room.timers.round = setTimeout(() => {
      const current = this.rooms.get(room.code);
      if (!current || current.status !== 'round_over') return;
      this.beginNextRound(current);
    }, 5200);
    room.timers.round.unref?.();
  }

  /* ------------------------------ Timers / AI ----------------------------- */

  clearTurnTimer(room) {
    if (room.timers.turn) clearTimeout(room.timers.turn);
    room.timers.turn = null;
  }

  clearAITimer(room) {
    if (room.timers.ai) clearTimeout(room.timers.ai);
    room.timers.ai = null;
  }

  clearRoundTimer(room) {
    if (room.timers.round) clearTimeout(room.timers.round);
    room.timers.round = null;
  }

  clearTimers(room) {
    this.clearTurnTimer(room);
    this.clearAITimer(room);
    this.clearRoundTimer(room);
  }

  scheduleTurnTimer(room) {
    this.clearTurnTimer(room);
    if (!room.game || room.game.status !== 'playing') return;
    const current = room.game.players[room.game.turn];
    if (!current || current.isAI) return;
    const turnAt = room.game.turnStartedAt || Date.now();
    const elapsed = Date.now() - turnAt;
    const delay = Math.max(800, room.settings.turnTimer * 1000 - elapsed);
    room.timers.turn = setTimeout(() => {
      const active = this.rooms.get(room.code);
      if (!active || active.status !== 'playing' || !active.game) return;
      const g = active.game;
      const p = g.players[g.turn];
      if (!p || p.isAI) return;
      try {
        if (!g.hasDrawn) {
          drawCard(g, p.id);
          if (g.hasDrawn) passTurn(g, p.id);
        } else {
          passTurn(g, p.id);
        }
        g.log.push({
          id: `log_auto_${g.log.length + 1}`,
          type: 'timeout',
          playerId: p.id,
          text: `${p.name} ran out of time — auto-draw and pass.`,
          turn: g.turnCount,
          at: Date.now(),
        });
        active.status = g.status === 'playing' ? 'playing' : g.status;
        this.handleGameUpdate(active, { type: 'timeout', playerId: p.id, name: p.name });
      } catch (err) {
        console.warn('[room] turn timeout handling failed:', err.message);
      }
    }, delay);
    room.timers.turn.unref?.();
  }

  scheduleAITurn(room) {
    this.clearAITimer(room);
    if (!room.game || room.game.status !== 'playing') return;
    const current = room.game.players[room.game.turn];
    if (!current?.isAI) return;
    const difficulty = current.difficulty || 'medium';
    room.timers.ai = setTimeout(() => {
      const active = this.rooms.get(room.code);
      if (!active || active.status !== 'playing' || !active.game) return;
      const g = active.game;
      const bot = g.players[g.turn];
      if (!bot?.isAI) return;
      try {
        if (bot.hand.length <= 2 && !bot.unoDeclared) {
          callUno(g, bot.id);
          this.broadcast(active, { type: 'uno', playerId: bot.id, ai: true });
        }
        const move = chooseAIMove(g, bot.id, difficulty);
        if (!move) return;
        let event = null;
        if (move.type === 'play') {
          const card = bot.hand.find((c) => c.id === move.cardId);
          playCard(g, bot.id, move.cardId, { color: move.color, declareUno: move.declareUno });
          event = {
            type: 'play',
            playerId: bot.id,
            card: card ? { ...card } : null,
            color: g.currentColor,
            declaredUno: true,
            ai: true,
          };
        } else if (move.type === 'draw') {
          drawCard(g, bot.id);
          event = { type: 'draw', playerId: bot.id, count: 1, ai: true };
        } else if (move.type === 'pass') {
          passTurn(g, bot.id);
          event = { type: 'pass', playerId: bot.id, ai: true };
        }
        active.status = g.status === 'playing' ? 'playing' : g.status;
        this.handleGameUpdate(active, event);
      } catch (err) {
        console.warn('[room] AI action failed:', err.message);
        // Failsafe: forfeit the bot so the match cannot stall.
        try {
          forfeitPlayer(active.game, bot.id, { automatic: true });
          this.handleGameUpdate(active, { type: 'player_forfeited', playerId: bot.id, name: bot.name });
        } catch { /* ignore */ }
      }
    }, difficulty === 'hard' ? 780 : difficulty === 'easy' ? 1250 : 980);
    room.timers.ai.unref?.();
  }

  maybeAIChallenge(room) {
    const game = room.game;
    if (!game?.challengeWindow) return;
    const target = game.players[playerIndex(game, game.challengeWindow.targetId)];
    if (!target?.isAI) return;
    const should = shouldChallengeWild4(game, target.id, target.difficulty || 'medium');
    if (!should) return;
    try {
      challengeWild4(game, target.id);
      const success = game.lastAction?.type === 'challenge_success';
      this.broadcast(room, { type: 'challenge', playerId: target.id, success, targetId: game.lastAction?.targetId, ai: true });
    } catch (err) {
      console.warn('[room] AI challenge failed:', err.message);
    }
  }

  /* ------------------------------ Broadcasting ---------------------------- */

  buildRoomSummary(room) {
    return {
      code: room.code,
      status: room.status,
      hostId: room.hostId,
      settings: room.settings,
      rematchVotes: [...room.rematchVotes],
      players: room.players.map((p) => {
        const gamePlayer = room.game?.players.find((g) => g.id === p.id);
        return {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          color: p.color,
          isAI: p.isAI,
          difficulty: p.difficulty,
          ready: p.ready,
          connected: p.connected,
          isHost: p.id === room.hostId,
          score: gamePlayer?.score ?? 0,
          handCount: gamePlayer?.hand.length ?? 0,
        };
      }),
    };
  }

  buildStateFor(room, player) {
    return {
      room: this.buildRoomSummary(room),
      selfId: player.id,
      game: room.game
        ? {
          ...getPlayerView(room.game, player.id),
          selfMeta: getSelfMeta(room.game, player.id),
        }
        : null,
    };
  }

  broadcast(room, event = null) {
    if (!room || room.status === 'closed') return;
    for (const player of room.players) {
      if (player.isAI || !player.connected || !player.socketId) continue;
      const socket = this.io.sockets.sockets.get(player.socketId);
      if (!socket) continue;
      if (event) socket.emit('room:event', { ...event, at: Date.now() });
      socket.emit('room:state', this.buildStateFor(room, player));
    }
  }

  joinAck(room, player) {
    return {
      ok: true,
      code: room.code,
      playerId: player.id,
      token: player.token,
      host: player.id === room.hostId,
      state: this.buildStateFor(room, player),
    };
  }
}

export const BOT_DIFFICULTIES = ['easy', 'medium', 'hard'];
