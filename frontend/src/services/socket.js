import { io } from 'socket.io-client';

// Same-origin by default: Vite proxies `/socket.io` to the API in development,
// and the Node server can serve the production build directly.
const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || window.location.origin).replace(/\/$/, '');

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
      timeout: 12_000,
    });
  }
  return socket;
}

/** Reconnect the shared socket, for example after a network drop. */
export function refreshSocketAuth() {
  if (!socket) return;
  const wasConnected = socket.connected;
  socket.disconnect();
  if (wasConnected || socket.active) socket.connect();
}

export function request(event, payload = {}) {
  const s = getSocket();
  return new Promise((resolve, reject) => {
    if (!s.connected) {
      // Socket.IO queues emits while reconnecting; give it a fair chance.
      s.connect();
    }
    const timeout = setTimeout(() => reject(new Error('The arena server did not respond. Check your connection.')), 12_000);
    s.emit(event, payload, (res) => {
      clearTimeout(timeout);
      if (!res || res.ok === false) {
        reject(new Error(res?.error || 'Request failed.'));
        return;
      }
      resolve(res);
    });
  });
}

export const online = {
  createRoom: (payload) => request('room:create', payload),
  joinRoom: (payload) => request('room:join', payload),
  reconnect: (payload) => request('room:reconnect', payload),
  leave: () => request('room:leave'),
  ready: (ready) => request('room:ready', { ready }),
  addBot: (difficulty) => request('room:addBot', { difficulty }),
  removeBot: (botId) => request('room:removeBot', { botId }),
  start: () => request('room:start'),
  rematch: () => request('room:rematch'),
  voteRematch: () => request('room:voteRematch'),
  play: (cardId, color, declareUno = false) => request('game:play', { cardId, color, declareUno }),
  draw: () => request('game:draw'),
  pass: () => request('game:pass'),
  uno: () => request('game:uno'),
  catchUno: (targetId) => request('game:catchUno', { targetId }),
  challenge: (targetId) => request('game:challenge', { targetId }),
  declineChallenge: () => request('game:declineChallenge'),
  nextRound: () => request('game:nextRound'),
  forfeit: () => request('game:forfeit'),
};

export { SOCKET_URL };
