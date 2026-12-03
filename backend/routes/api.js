import { Router } from 'express';
import store from '../lib/store.js';

const MODES = new Set(['single', 'online', 'local']);
const RANGES = new Set(['daily', 'weekly', 'all']);

function clampInt(value, min, max, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeUsername(name) {
  return String(name || 'Player')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24) || 'Player';
}

/**
 * REST layer for public arena data. There is no account or external database:
 * the leaderboard and match archive live in this process, while each player's
 * personal profile stays in their browser.
 */
export function createApiRouter(rooms) {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'you-know-api', uptime: process.uptime() });
  });

  router.get('/leaderboard', (req, res) => {
    const range = RANGES.has(req.query.range) ? req.query.range : 'all';
    const limit = clampInt(req.query.limit, 1, 100, 25);
    res.json({ range, leaderboard: store.getLeaderboard(range, limit), source: 'arena' });
  });

  router.get('/stats', (_req, res) => {
    const liveRooms = rooms ? [...rooms.rooms.values()].filter((r) => r.status !== 'closed') : [];
    const livePlayers = liveRooms.reduce((sum, r) => sum + r.players.filter((p) => !p.isAI && p.connected).length, 0);
    const base = store.storeStats();
    res.json({
      ...base,
      playersOnline: base.playersOnline + livePlayers,
      roomsLive: liveRooms.length,
      humansLive: livePlayers,
      updatedAt: new Date().toISOString(),
    });
  });

  router.get('/profile', (_req, res) => {
    res.status(410).json({
      error: 'Cloud accounts are disabled. Profiles are stored locally in your browser.',
    });
  });

  router.post('/matches', (req, res) => {
    const payload = req.body || {};
    const result = payload.result === 'win' ? 'win' : 'loss';
    const mode = MODES.has(payload.mode) ? payload.mode : 'single';
    const points = clampInt(payload.points, 0, 500, 20);
    const score = clampInt(payload.score, 0, 100000, 0);
    const username = sanitizeUsername(payload.username);
    const avatar = String(payload.avatar || '◈').slice(0, 4);
    const color = String(payload.color || 'purple').slice(0, 12);

    const data = store.recordMatch({
      userId: null,
      username,
      avatar,
      color,
      result,
      mode,
      points,
      score,
      opponents: [],
    });
    return res.status(201).json({ ok: true, profile: data.profile, match: data.match, guest: true, source: 'arena' });
  });

  return router;
}

export default createApiRouter;
