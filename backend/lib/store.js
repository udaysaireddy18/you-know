/**
 * In-memory arena store. Public leaderboard and completed-match totals live
 * here for the lifetime of the Node process. Personal profiles stay in the
 * browser; no external database is used.
 */
import { randomUUID } from 'node:crypto';

const seeded = [
  ['NovaStrike', 'NS', 'purple', 428, 512, 18420, 640, 2810, 'Grandmaster'],
  ['CyanBlade', 'CB', 'cyan', 391, 488, 17105, 710, 3120, 'Master'],
  ['VexProtocol', 'VP', 'magenta', 356, 461, 16280, 590, 2640, 'Master'],
  ['EchoZero', 'EZ', 'blue', 301, 422, 14390, 480, 2210, 'Diamond'],
  ['HavocQueen', 'HQ', 'pink', 288, 410, 13740, 530, 1980, 'Diamond'],
  ['ByteBandit', 'BB', 'green', 244, 377, 11920, 420, 1740, 'Platinum'],
  ['LumenFade', 'LF', 'amber', 201, 340, 10760, 360, 1510, 'Platinum'],
  ['KiraNull', 'KN', 'red', 188, 322, 9840, 310, 1420, 'Gold'],
  ['StaticGhost', 'SG', 'blue', 164, 301, 9120, 280, 1260, 'Gold'],
  ['MonoChrome', 'MC', 'cyan', 152, 288, 8600, 260, 1130, 'Gold'],
  ['AstraFlux', 'AF', 'purple', 140, 270, 7900, 240, 1040, 'Silver'],
  ['NightCircuit', 'NC', 'green', 121, 254, 7240, 220, 960, 'Silver'],
];

const profiles = new Map();
const matches = [];

for (const [username, avatar, color, wins, total, rp, dayPoints, weekPoints, tier] of seeded) {
  profiles.set(username.toLowerCase(), {
    id: `seed_${username.toLowerCase()}`,
    username,
    avatar,
    color,
    wins,
    matches: total,
    rp,
    dayPoints,
    weekPoints,
    tier,
    guest: false,
    createdAt: new Date(Date.now() - Math.random() * 1e9).toISOString(),
  });
}

export function tierForRp(rp) {
  if (rp >= 2400) return 'Grandmaster';
  if (rp >= 2000) return 'Master';
  if (rp >= 1600) return 'Diamond';
  if (rp >= 1300) return 'Platinum';
  if (rp >= 1100) return 'Gold';
  return 'Silver';
}

export function getOrCreateProfile({ userId, username, avatar = '◈', color = 'purple', guest = true }) {
  const safeName = String(username || 'Player').trim().slice(0, 24) || 'Player';
  const key = (userId || safeName).toLowerCase();
  let profile = profiles.get(key);
  if (!profile) {
    profile = {
      id: userId || `guest_${randomUUID()}`,
      username: safeName,
      avatar,
      color,
      wins: 0,
      matches: 0,
      rp: 1000,
      dayPoints: 0,
      weekPoints: 0,
      tier: 'Silver',
      guest,
      createdAt: new Date().toISOString(),
    };
    profiles.set(key, profile);
  }
  if (avatar) profile.avatar = avatar;
  if (color) profile.color = color;
  return profile;
}

export function recordMatch({ userId, username, avatar, color, result, mode, points = 0, opponents = [], score = 0 }) {
  const profile = getOrCreateProfile({ userId, username, avatar, color, guest: !userId });
  const won = result === 'win';
  const rpDelta = won ? Math.max(12, points) : -Math.max(6, Math.round(points / 2));
  profile.matches += 1;
  profile.wins += won ? 1 : 0;
  profile.rp = Math.max(0, profile.rp + rpDelta);
  profile.dayPoints += won ? Math.max(10, points) : 2;
  profile.weekPoints += won ? Math.max(10, points) : 2;
  profile.tier = tierForRp(profile.rp);

  const match = {
    id: randomUUID(),
    userId: userId || profile.id,
    username: profile.username,
    avatar: profile.avatar,
    color: profile.color,
    result: won ? 'win' : 'loss',
    mode,
    points: rpDelta,
    score,
    opponents: opponents.slice(0, 4).map((o) => ({
      username: o.username || o.name,
      avatar: o.avatar,
    })),
    createdAt: new Date().toISOString(),
  };
  matches.push(match);
  if (matches.length > 5000) matches.shift();
  return { match, profile };
}

export function recordRoundWinOnly({ userId, username, avatar, color, rounds = 1 }) {
  const profile = getOrCreateProfile({ userId, username, avatar, color, guest: !userId });
  profile.dayPoints += rounds * 3;
  profile.weekPoints += rounds * 3;
  return profile;
}

export function getLeaderboard(range = 'all', limit = 25) {
  const key = range === 'daily' ? 'dayPoints' : range === 'weekly' ? 'weekPoints' : 'rp';
  const rows = [...profiles.values()]
    .map((p) => ({
      id: p.id,
      username: p.username,
      avatar: p.avatar,
      color: p.color,
      wins: p.wins,
      matches: p.matches,
      winRate: p.matches ? Math.round((p.wins / p.matches) * 100) : 0,
      points: p[key],
      allTimePoints: p.rp,
      tier: p.tier,
      guest: p.guest,
    }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins)
    .slice(0, Math.max(1, Math.min(100, Number(limit) || 25)))
    .map((row, i) => ({ ...row, rank: i + 1 }));
  return rows;
}

export function getProfileByKey(key) {
  return profiles.get(String(key || '').toLowerCase()) || null;
}

export function storeStats() {
  return {
    playersTotal: profiles.size,
    matchesTotal: 4_200_000 + matches.length,
    matchesToday: 8_900 + matches.filter((m) => Date.now() - new Date(m.createdAt).getTime() < 86_400_000).length,
    playersOnline: 12_480,
    seeded: true,
  };
}

export default {
  getLeaderboard,
  recordMatch,
  recordRoundWinOnly,
  getOrCreateProfile,
  getProfileByKey,
  storeStats,
  tierForRp,
};
