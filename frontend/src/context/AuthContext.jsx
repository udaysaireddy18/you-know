import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getProfile,
  saveProfile,
  getStats,
  recordMatch as recordLocalMatch,
  updateProfile as updateLocalProfile,
  makeGuestProfile,
} from '../services/profile';
import { getLeaderboard, submitMatchResult } from '../services/api';

/**
 * Local-only identity provider.
 *
 * There is deliberately no cloud account path: profiles, progression and match
 * history live in this browser, and online rooms are held in the Node process.
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(() => getProfile());
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const onProfile = (event) => setProfile(event.detail);
    window.addEventListener('yk:profile', onProfile);
    return () => window.removeEventListener('yk:profile', onProfile);
  }, []);

  const stats = useMemo(() => getStats(profile), [profile]);

  const updateProfile = useCallback((patch) => {
    const updated = updateLocalProfile(patch);
    setProfile(updated);
    return updated;
  }, []);

  const createGuest = useCallback(() => {
    const fresh = makeGuestProfile();
    saveProfile(fresh);
    setProfile(fresh);
    setNotice('New local identity ready.');
    return fresh;
  }, []);

  /**
   * Record a completed match locally first. The REST call only refreshes the
   * in-memory arena leaderboard and is best-effort; offline play still counts.
   */
  const recordMatch = useCallback(async ({ result, mode, score, points, opponents }) => {
    const updated = recordLocalMatch({ result, mode, score, points, opponents });
    setProfile(updated);
    try {
      await submitMatchResult({
        result,
        mode,
        score,
        points,
        username: updated.username,
        avatar: updated.avatar,
        color: updated.color,
      });
    } catch {
      // Local progression is authoritative; the arena cache is optional.
    }
    return updated;
  }, []);

  const value = useMemo(() => ({
    profile,
    stats,
    loading: false,
    notice,
    updateProfile,
    createGuest,
    recordMatch,
    getLeaderboard,
    clearNotice: () => setNotice(''),
  }), [profile, stats, notice, updateProfile, createGuest, recordMatch]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
