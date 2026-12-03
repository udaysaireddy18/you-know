import { GameError } from '../../shared/game-engine.js';

const MAX_PAYLOAD = 8_000;

function safePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {};
  try {
    if (JSON.stringify(payload).length > MAX_PAYLOAD) return {};
  } catch {
    return {};
  }
  return payload;
}

export function setupSockets(io, rooms) {
  io.on('connection', (socket) => {
    socket.data.rate = { count: 0, resetAt: Date.now() + 5000 };
    socket.data.connectedAt = Date.now();
    socket.emit('session:ready', {
      userId: null,
      username: null,
      authenticated: false,
    });

    const guard = (fn) => async (rawPayload, ack) => {
      const payload = safePayload(rawPayload);
      // Coarse flood protection for all game/room events.
      const now = Date.now();
      if (now > socket.data.rate.resetAt) socket.data.rate = { count: 0, resetAt: now + 5000 };
      socket.data.rate.count += 1;
      if (socket.data.rate.count > 45) {
        socket.emit('room:error', { message: 'Slow down — too many actions.', code: 'RATE_LIMIT' });
        if (typeof ack === 'function') ack({ ok: false, error: 'RATE_LIMIT' });
        return;
      }
      try {
        const result = await fn(payload);
        if (typeof ack === 'function') ack(result ?? { ok: true });
      } catch (err) {
        const isGameError = err instanceof GameError;
        if (!isGameError) console.error('[socket]', err);
        const message = isGameError ? err.message : 'Something went wrong. Please try again.';
        const code = isGameError ? err.code : 'SERVER_ERROR';
        socket.emit('room:error', { message, code });
        if (typeof ack === 'function') ack({ ok: false, error: message, code });
      }
    };

    socket.on('room:create', guard((payload) => rooms.createRoom(socket, payload, {})));
    socket.on('room:join', guard((payload) => rooms.joinRoom(socket, payload, {})));
    socket.on('room:reconnect', guard((payload) => rooms.reconnect(socket, payload)));
    socket.on('room:leave', guard(() => { rooms.leaveRoom(socket); return { ok: true }; }));
    socket.on('room:ready', guard((payload) => {
      rooms.setReady(socket, payload.ready);
      return { ok: true };
    }));
    socket.on('room:addBot', guard((payload) => {
      rooms.addBot(socket, payload.difficulty);
      return { ok: true };
    }));
    socket.on('room:removeBot', guard((payload) => {
      rooms.removeBot(socket, payload.botId);
      return { ok: true };
    }));
    socket.on('room:start', guard(() => {
      rooms.startGame(socket);
      return { ok: true };
    }));
    socket.on('room:rematch', guard(() => { rooms.rematch(socket); return { ok: true }; }));
    socket.on('room:voteRematch', guard(() => { rooms.voteRematch(socket); return { ok: true }; }));

    socket.on('game:play', guard((p) => {
      rooms.action(socket, 'play', { cardId: p.cardId, color: p.color, declareUno: p.declareUno });
      return { ok: true };
    }));
    socket.on('game:draw', guard(() => { rooms.action(socket, 'draw'); return { ok: true }; }));
    socket.on('game:pass', guard(() => { rooms.action(socket, 'pass'); return { ok: true }; }));
    socket.on('game:uno', guard(() => { rooms.action(socket, 'uno'); return { ok: true }; }));
    socket.on('game:catchUno', guard((p) => {
      rooms.action(socket, 'catchUno', { targetId: p.targetId });
      return { ok: true };
    }));
    socket.on('game:challenge', guard((p) => {
      rooms.action(socket, 'challenge', { targetId: p.targetId });
      return { ok: true };
    }));
    socket.on('game:declineChallenge', guard(() => {
      rooms.action(socket, 'declineChallenge');
      return { ok: true };
    }));
    socket.on('game:nextRound', guard(() => { rooms.action(socket, 'nextRound'); return { ok: true }; }));
    socket.on('game:forfeit', guard(() => { rooms.action(socket, 'forfeit'); return { ok: true }; }));

    socket.on('disconnect', () => {
      rooms.handleDisconnect(socket);
    });
  });
}
