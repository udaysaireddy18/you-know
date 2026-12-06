import { SOCKET_URL } from './socket';

// On the static build the API lives on the arena host, not the Pages origin.
const API_BASE = (
  import.meta.env.VITE_API_URL
  || (import.meta.env.VITE_SOCKET_URL ? SOCKET_URL : '')
).replace(/\/$/, '');

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeout || 8000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export function getLeaderboard(range = 'all', limit = 8) {
  return request(`/api/leaderboard?range=${encodeURIComponent(range)}&limit=${limit}`);
}

export function getPublicStats() {
  return request('/api/stats');
}

/** Best-effort update of the in-memory arena cache; never sends credentials. */
export function submitMatchResult(payload) {
  return request('/api/matches', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export { API_BASE };
