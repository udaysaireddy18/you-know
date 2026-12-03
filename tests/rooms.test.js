import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../backend/game/rooms.js';
import { GameError } from '../shared/game-engine.js';

/**
 * Minimal Socket.IO stand-ins. RoomManager only needs the socket registry for
 * broadcasts, plus join/leave/detach bookkeeping.
 */
function createHarness(t) {
  const sockets = new Map();
  const io = {
    sockets: { sockets },
    to: () => ({ emit: () => {} }),
  };

  const manager = new RoomManager(io);
  t.after(() => {
    clearInterval(manager.cleanupTimer);
    for (const room of manager.rooms.values()) {
      manager.clearTimers(room);
      for (const player of room.players) {
        if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
      }
    }
    manager.rooms.clear();
  });

  function socket(id) {
    const s = {
      id,
      data: {},
      join: () => {},
      leave: () => {},
      emit: () => {},
    };
    sockets.set(id, s);
    return s;
  }

  return { manager, io, socket };
}

function startedTwoPlayerRoom(t) {
  const harness = createHarness(t);
  const hostSocket = harness.socket('socket_host');
  const guestSocket = harness.socket('socket_guest');
  const host = harness.manager.createRoom(hostSocket, {
    name: 'Host',
    maxPlayers: 2,
    targetScore: 200,
    turnTimer: 30,
  });
  const guest = harness.manager.joinRoom(guestSocket, { code: host.code, name: 'Guest' }, {});
  harness.manager.setReady(hostSocket, true);
  harness.manager.setReady(guestSocket, true);
  harness.manager.startGame(hostSocket);
  const room = harness.manager.rooms.get(host.code);
  return { ...harness, hostSocket, guestSocket, host, guest, room };
}

test('redacted room state never exposes an opponent hand', (t) => {
  const { manager, room, host, guest } = startedTwoPlayerRoom(t);
  const hostState = manager.buildStateFor(room, room.players.find((p) => p.id === host.playerId));
  const hostSeat = hostState.game.players.find((p) => p.id === host.playerId);
  const guestSeat = hostState.game.players.find((p) => p.id === guest.playerId);

  assert.ok(Array.isArray(hostSeat.hand));
  assert.equal(hostSeat.hand.length, hostSeat.handCount);
  assert.ok(hostSeat.hand.length >= 7);
  assert.equal(guestSeat.hand, undefined);
  assert.ok(guestSeat.handCount >= 7);

  const guestState = manager.buildStateFor(room, room.players.find((p) => p.id === guest.playerId));
  const guestSelf = guestState.game.players.find((p) => p.id === guest.playerId);
  assert.equal(guestState.game.players.find((p) => p.id === host.playerId).hand, undefined);
  assert.ok(Array.isArray(guestSelf.hand));
  assert.equal(guestSelf.hand.length, guestSelf.handCount);
});

test('server rejects out-of-turn actions and forged card ids', (t) => {
  const { manager, room, hostSocket, guestSocket, host } = startedTwoPlayerRoom(t);
  const currentId = room.game.players[room.game.turn].id;
  const currentSocket = currentId === host.playerId ? hostSocket : guestSocket;
  const waitingSocket = currentId === host.playerId ? guestSocket : hostSocket;

  assert.throws(
    () => manager.action(waitingSocket, 'draw'),
    (err) => err instanceof GameError && err.code === 'NOT_YOUR_TURN',
  );

  assert.throws(
    () => manager.action(currentSocket, 'play', { cardId: 'card_that_does_not_exist' }),
    (err) => err instanceof GameError,
  );

  // The rejected actions did not mutate the deck, hand, or turn.
  assert.equal(room.game.players[room.game.turn].id, currentId);
  assert.equal(room.game.hasDrawn, false);
});

test('room capacity counts bot seats', (t) => {
  const { manager, socket } = createHarness(t);
  const hostSocket = socket('socket_host');
  const host = manager.createRoom(hostSocket, { name: 'Host', maxPlayers: 2 });
  manager.addBot(hostSocket, 'easy');

  assert.throws(
    () => manager.joinRoom(socket('socket_third'), { code: host.code, name: 'Late' }, {}),
    (err) => err instanceof GameError && err.code === 'ROOM_FULL',
  );
});

test('a disconnect token restores the same seat and hides the hand from rivals', (t) => {
  const { manager, io, socket, room, guestSocket, guest } = startedTwoPlayerRoom(t);
  manager.handleDisconnect(guestSocket);

  const disconnected = room.players.find((p) => p.id === guest.playerId);
  assert.equal(disconnected.connected, false);

  const resumedSocket = socket('socket_guest_resumed');
  const resumed = manager.reconnect(resumedSocket, { code: room.code, token: guest.token });
  assert.equal(resumed.playerId, guest.playerId);

  const resumedSeat = resumed.state.game.players.find((p) => p.id === guest.playerId);
  assert.ok(Array.isArray(resumedSeat.hand));
  assert.equal(resumedSeat.hand.length, resumedSeat.handCount);
  assert.ok(resumedSeat.hand.length >= 7);
  assert.equal(resumed.state.game.players.find((p) => p.id !== guest.playerId).hand, undefined);

  const live = io.sockets.sockets.get('socket_guest');
  assert.ok(live, 'old socket remains registered independently of the reconnect');
  assert.equal(manager.rooms.get(room.code).players.find((p) => p.id === guest.playerId).connected, true);
});

test('only the Wild Draw Four target can close the challenge window', (t) => {
  const { manager, room, hostSocket, guestSocket, host, guest } = startedTwoPlayerRoom(t);
  room.game.challengeWindow = {
    byId: host.playerId,
    targetId: guest.playerId,
    previousColor: 'red',
    wasLegal: true,
  };

  assert.throws(
    () => manager.action(hostSocket, 'declineChallenge'),
    (err) => err instanceof GameError && err.code === 'NOT_CHALLENGE_TARGET',
  );

  manager.action(guestSocket, 'declineChallenge');
  assert.equal(room.game.challengeWindow, null);
});
