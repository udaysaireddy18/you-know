import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../services/audio';

const SoundContext = createContext(null);

function readPref(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : raw === 'true';
  } catch {
    return fallback;
  }
}

export function SoundProvider({ children }) {
  const [soundOn, setSoundOn] = useState(() => readPref('yk_sound', true));
  const [musicOn, setMusicOn] = useState(() => readPref('yk_music', false));
  const [volume, setVolumeState] = useState(() => {
    try {
      const v = Number(localStorage.getItem('yk_volume'));
      return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 0.7;
    } catch {
      return 0.7;
    }
  });
  const interacted = useRef(false);

  useEffect(() => {
    audio.muted = !soundOn;
    try { localStorage.setItem('yk_sound', String(soundOn)); } catch { /* ignore */ }
  }, [soundOn]);

  useEffect(() => {
    audio.setVolume(volume);
    try { localStorage.setItem('yk_volume', String(volume)); } catch { /* ignore */ }
  }, [volume]);

  // Music only starts after a genuine user gesture.
  useEffect(() => {
    const markInteraction = () => {
      interacted.current = true;
      if (musicOn) audio.startMusic();
    };
    window.addEventListener('pointerdown', markInteraction, { once: true });
    return () => window.removeEventListener('pointerdown', markInteraction);
  }, [musicOn]);

  useEffect(() => {
    try { localStorage.setItem('yk_music', String(musicOn)); } catch { /* ignore */ }
    if (!musicOn) {
      audio.stopMusic();
    } else if (interacted.current) {
      audio.startMusic();
    }
  }, [musicOn]);

  const playSound = useCallback((name) => {
    if (soundOn) audio.play(name);
  }, [soundOn]);

  const toggleSound = useCallback(() => setSoundOn((v) => !v), []);
  const toggleMusic = useCallback(() => setMusicOn((v) => !v), []);
  const setVolume = useCallback((v) => setVolumeState(Math.max(0, Math.min(1, v))), []);

  const value = useMemo(() => ({
    soundOn, musicOn, volume, playSound, toggleSound, toggleMusic, setVolume, setSoundOn,
  }), [soundOn, musicOn, volume, playSound, toggleSound, toggleMusic, setVolume]);

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used inside SoundProvider');
  return ctx;
}
