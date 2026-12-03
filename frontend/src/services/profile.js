/**
 * Local identity + progression store.
 * Everything here stays in this browser's localStorage. No cloud account or
 * external database is used by this deployment.
 */
const KEY = 'yk_profile_v1';

const ADJECTIVES = ['Neon', 'Cyan', 'Void', 'Lucid', 'Turbo', 'Hyper', 'Static', 'Solar', 'Chrome', 'Quantum'];
const NOUNS = ['Falcon', 'Rift', 'Specter', 'Nova', 'Circuit', 'Phantom', 'Vector', 'Pulse', 'Oracle', 'Drift'];
const COLORS = ['purple', 'cyan', 'magenta', 'blue', 'pink', 'green', 'amber', 'red'];
export const AVATARS = ['◈', '✦', '⚡', '☄', '⟁', '✕', '◍', '⌁', '△', '◇', '⬡', '❖'];

export function randomName() {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${a}${n}${Math.floor(Math.random() * 90 + 10)}`;
}

export function makeGuestProfile() {
  const id = `guest_${Math.random().toString(36).slice(2, 10)}`;
  return {
    id,
    username: randomName(),
    avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)],
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    guest: true,
    createdAt: new Date().toISOString(),
    xp: 0,
    rp: 1000,
    matches: 0,
    wins: 0,
    losses: 0,
    roundsWon: 0,
    history: [],
    settings: { sound: true, music: false, volume: 0.7, reducedMotion: false },
  };
}

export function getProfile() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      const fresh = makeGuestProfile();
      localStorage.setItem(KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw);
    return { ...makeGuestProfile(), ...parsed, history: Array.isArray(parsed.history) ? parsed.history : [] };
  } catch {
    return makeGuestProfile();
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent('yk:profile', { detail: profile }));
  } catch { /* storage unavailable */ }
  return profile;
}

export function updateProfile(patch) {
  return saveProfile({ ...getProfile(), ...patch });
}

export function recordMatch({ result, mode, score, opponents = [], points = 0 }) {
  const profile = getProfile();
  const entry = {
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toISOString(),
    mode,
    result, // 'win' | 'loss'
    score: score || 0,
    points,
    opponents,
  };
  const wins = profile.wins + (result === 'win' ? 1 : 0);
  const losses = profile.losses + (result === 'win' ? 0 : 1);
  const rp = Math.max(0, profile.rp + (result === 'win' ? points || 28 : -Math.round((points || 18) / 2)));
  return updateProfile({
    wins,
    losses,
    matches: profile.matches + 1,
    xp: profile.xp + (result === 'win' ? 120 : 40),
    rp,
    history: [entry, ...profile.history].slice(0, 50),
  });
}

export function getStats(profile = getProfile()) {
  const rate = profile.matches ? Math.round((profile.wins / profile.matches) * 100) : 0;
  const tier = profile.rp >= 2400 ? 'Grandmaster'
    : profile.rp >= 2000 ? 'Master'
      : profile.rp >= 1600 ? 'Diamond'
        : profile.rp >= 1300 ? 'Platinum'
          : profile.rp >= 1100 ? 'Gold' : 'Silver';
  return { ...profile, winRate: rate, tier };
}
