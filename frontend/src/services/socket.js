import { io } from 'socket.io-client';

// Same-origin by default: Vite proxies `/socket.io` to the API in development,
// and a hosted build points VITE_SOCKET_URL at the arena service.
const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || window.location.origin).replace(/\/$/, '');

const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.0\.2\.2|\[::1\])$/i;
export const IS_LOCAL_HOST = typeof window !== 'undefined' && LOCAL_HOSTS.test(window.location.hostname);

let socket = null;
let wakePromise = null;

/**
 * Free-hosted API instances go to sleep when idle. Warm the service with a
 * cheap health request before opening the socket so the first room action does
 * not time out while the instance boots.
 */
export function wakeArena() {
  if (IS_LOCAL_HOST) return Promise.resolve(true);
  if (wakePromise) return wakePromise;

  wakePromise = (async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20_000);
      try {
        const res = await fetch(`${SOCKET_URL}/api/health`, { signal: controller.signal, cache: 'no-store' });
        // A spinning-up host can answer with an HTML loading page, so never
        // trust the status alone — the API must return its JSON health payload.
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok === true) return true;
      } catch {
        // Cold start or offline — retry while the host wakes up.
      } finally {
        clearTimeout(timer);
      }
      await new Promise((r) => setTimeout(r, 3_000));
    }
    return false;
  })().finally(() => { wakePromise = null; });

  return wakePromise;
}

export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      // Start on HTTP polling, then upgrade. Mobile carriers and in-app
      // browsers frequently stall the raw WebSocket handshake, which made
      // joining from a phone appear to hang.
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
      timeout: 45_000,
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

export async function request(event, payload = {}) {
  const s = getSocket();
  if (!s.connected) {
    await wakeArena();
    // Socket.IO queues emits while reconnecting; give it a fair chance.
    s.connect();
  }
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('The arena server did not respond. Check your connection.')), 20_000);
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
