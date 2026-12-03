import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import SiteHeader from '../components/layout/SiteHeader';
import Footer from '../components/layout/Footer';
import BackgroundFX from '../components/landing/BackgroundFX';
import PageHeader from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { AVATARS } from '../services/profile';

const COLORS = ['purple', 'cyan', 'magenta', 'blue', 'pink', 'green', 'amber', 'red'];

const TIERS = [
  { name: 'Silver', rp: 1000 },
  { name: 'Gold', rp: 1100 },
  { name: 'Platinum', rp: 1300 },
  { name: 'Diamond', rp: 1600 },
  { name: 'Master', rp: 2000 },
  { name: 'Grandmaster', rp: 2400 },
];

const MODE_LABEL = { single: 'Solo', online: 'Online', local: 'Local' };

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function tierInfo(rp, tierName) {
  const index = Math.max(0, TIERS.findIndex((t) => t.name === tierName));
  const current = TIERS[index] || TIERS[0];
  const next = TIERS[index + 1] || null;
  const span = next ? next.rp - current.rp : 1;
  const progress = next ? Math.max(0, Math.min(1, (rp - current.rp) / span)) : 1;
  return { current, next, progress };
}

function Stat({ label, value, sub, tone }) {
  return (
    <div className={`profile-stat ${tone ? `profile-stat--${tone}` : ''}`}>
      <span>{label}</span>
      <b className="font-display">{value}</b>
      {sub && <em>{sub}</em>}
    </div>
  );
}

export default function ProfilePage() {
  const { profile, stats, updateProfile, createGuest, notice, clearNotice } = useAuth();
  const { soundOn, musicOn, volume, toggleSound, toggleMusic, setVolume, playSound } = useSound();

  const [username, setUsername] = useState(profile.username);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [color, setColor] = useState(profile.color);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => { document.title = 'Profile — YOU KNOW'; }, []);

  useEffect(() => {
    setUsername(profile.username);
    setAvatar(profile.avatar);
    setColor(profile.color);
  }, [profile.username, profile.avatar, profile.color]);

  useEffect(() => {
    if (!saved) return undefined;
    const t = setTimeout(() => setSaved(false), 2400);
    return () => clearTimeout(t);
  }, [saved]);

  const tier = useMemo(() => tierInfo(profile.rp || 1000, stats.tier), [profile.rp, stats.tier]);
  const level = Math.floor((profile.xp || 0) / 500) + 1;
  const levelProgress = ((profile.xp || 0) % 500) / 500;
  const history = stats.history || [];
  const dirty = username !== profile.username || avatar !== profile.avatar || color !== profile.color;

  const save = async () => {
    const clean = username.trim().slice(0, 20);
    if (!clean) return;
    setSaving(true);
    try {
      await updateProfile({ username: clean, avatar, color });
      setSaved(true);
      playSound('notify');
    } finally {
      setSaving(false);
    }
  };

  const newGuest = () => {
    if (!window.confirm('Replace this guest identity with a brand-new profile? Local progression will reset.')) return;
    createGuest();
    playSound('notify');
  };

  return (
    <div className="page">
      <BackgroundFX variant="inner" />
      <SiteHeader variant="inner" />
      <PageHeader
        eyebrow="Player hub"
        title={<>YOUR <span className="gradient-text">IDENTITY.</span></>}
        copy="Your name, your colours, your record. Everything the arena knows about you lives here."
        backLabel="Home"
      >
        <div className="page-head__actions">
          <span className="badge">
            <span className="live-dot" />
            LOCAL PROFILE
          </span>
          <Link to="/play" className="btn btn-primary btn-sm">Find a table</Link>
        </div>
      </PageHeader>

      <main className="container profile">
        <>
            <section className="profile__hero">
              <motion.div
                className="player-card glass"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <div className="player-card__glow" data-color={color} aria-hidden="true" />
                <span className="player-card__tag">PLAYER DOSSIER</span>
                <span className="player-card__tier">{stats.tier}</span>
                <div className="player-card__avatar" data-color={color}>
                  <span>{avatar}</span>
                  <i />
                </div>
                <h2 className="player-card__name font-display">{profile.username}</h2>
                <span className="player-card__id">{`LOCAL · ${String(profile.id).slice(-6).toUpperCase()}`}</span>

                <div className="player-card__level">
                  <span>LEVEL {level}</span>
                  <div className="player-card__bar"><i style={{ width: `${levelProgress * 100}%` }} /></div>
                  <span>{profile.xp || 0} XP</span>
                </div>

                <div className="player-card__rp">
                  <div>
                    <span>RANK POINTS</span>
                    <b className="font-display">{profile.rp || 1000}</b>
                  </div>
                  <div className="player-card__tierbar">
                    <i style={{ width: `${tier.progress * 100}%` }} />
                  </div>
                  <span>{tier.next ? `${tier.next.rp - (profile.rp || 1000)} RP to ${tier.next.name}` : 'Peak tier reached'}</span>
                </div>

                <div className="player-card__stats">
                  <Stat label="Matches" value={profile.matches || 0} />
                  <Stat label="Wins" value={profile.wins || 0} tone="win" />
                  <Stat label="Win rate" value={`${stats.winRate || 0}%`} tone="rate" />
                </div>

                <div className="player-card__actions">
                  <Link to="/leaderboard" className="btn btn-sm btn-ghost">Leaderboard</Link>
                  <Link to="/play" className="btn btn-sm btn-cyan">Play now</Link>
                </div>
              </motion.div>

              <motion.div
                className="profile__editor glass"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.08 }}
              >
                <div className="profile__section-head">
                  <div>
                    <span className="eyebrow">Identity</span>
                    <h2 className="font-display">CUSTOMISE</h2>
                  </div>
                  <span className="badge">SAVED ON THIS DEVICE</span>
                </div>

                <label className="field">
                  <span>Display name</span>
                  <input
                    type="text"
                    maxLength={20}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Arena name"
                  />
                </label>

                <div className="field">
                  <span>Avatar</span>
                  <div className="avatar-grid" role="group" aria-label="Choose avatar">
                    {AVATARS.map((a) => (
                      <button
                        key={a}
                        type="button"
                        className={`avatar-grid__btn ${avatar === a ? 'is-active' : ''}`}
                        onClick={() => { setAvatar(a); playSound('click'); }}
                        aria-pressed={avatar === a}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <span>Signature colour</span>
                  <div className="color-grid" role="group" aria-label="Choose colour">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`color-grid__btn ${color === c ? 'is-active' : ''}`}
                        data-color={c}
                        onClick={() => { setColor(c); playSound('click'); }}
                        aria-label={c}
                        aria-pressed={color === c}
                      />
                    ))}
                  </div>
                </div>

                <div className="profile__editor-actions">
                  <button type="button" className="btn btn-primary" onClick={save} disabled={!dirty || saving}>
                    {saving ? 'Saving…' : 'Save identity'}
                  </button>
                  {saved && <span className="profile__saved">Saved ✓</span>}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={newGuest}>
                    New local identity
                  </button>
                </div>
              </motion.div>
            </section>

            <section className="profile__grid">
              <div className="profile__panel glass">
                <div className="profile__section-head">
                  <div>
                    <span className="eyebrow">Progression</span>
                    <h2 className="font-display">CAREER STATS</h2>
                  </div>
                </div>
                <div className="career-grid">
                  <Stat label="Total matches" value={profile.matches || 0} sub="all modes" />
                  <Stat label="Victories" value={profile.wins || 0} sub={`${profile.losses || 0} losses`} tone="win" />
                  <Stat label="Win rate" value={`${stats.winRate || 0}%`} sub="lifetime" tone="rate" />
                  <Stat label="Round wins" value={profile.roundsWon || 0} sub="hands taken" />
                  <Stat label="Rank points" value={profile.rp || 1000} sub={stats.tier} tone="rp" />
                  <Stat label="Experience" value={`${profile.xp || 0}`} sub={`level ${level}`} />
                </div>
              </div>

              <div className="profile__panel glass profile__panel--account">
                <div className="profile__section-head">
                  <div>
                    <span className="eyebrow">Storage</span>
                    <h2 className="font-display">LOCAL ONLY</h2>
                  </div>
                  <span className="badge">NO CLOUD</span>
                </div>

                <div className="account-off">
                  <div className="account-off__icon" aria-hidden="true">
                    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M24 43s15-7.5 15-20V10L24 4 9 10v13c0 12.5 15 20 15 20Z" />
                      <path d="M17 23.5 22 28l9-10" />
                    </svg>
                  </div>
                  <b>This profile stays on this device.</b>
                  <p>Your name, avatar, progression and match history are stored in your browser&apos;s local storage. Online rooms run through the local game server and are never written to an external database.</p>
                  <code>localStorage · in-memory rooms</code>
                </div>

                {notice && (
                  <p className="authform__notice">
                    {notice}
                    <button type="button" onClick={clearNotice} aria-label="Dismiss">✕</button>
                  </p>
                )}
              </div>
            </section>

            <section className="profile__grid profile__grid--bottom">
              <div className="profile__panel glass">
                <div className="profile__section-head">
                  <div>
                    <span className="eyebrow">Archive</span>
                    <h2 className="font-display">MATCH HISTORY</h2>
                  </div>
                  <span className="badge">{history.length} RECENT</span>
                </div>

                {history.length ? (
                  <ul className="history">
                    {history.slice(0, 12).map((match) => (
                      <li key={match.id} className={`history__row is-${match.result}`}>
                        <span className="history__result">{match.result === 'win' ? 'W' : 'L'}</span>
                        <span className="history__mode">{MODE_LABEL[match.mode] || match.mode}</span>
                        <span className="history__score">{match.score ? `${match.score} pts` : '—'}</span>
                        <span className="history__points">{match.points >= 0 ? '+' : ''}{match.points ?? 0} RP</span>
                        <span className="history__date">{formatDate(match.date)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="history-empty">
                    <span className="history-empty__mark">◈</span>
                    <b>No matches recorded yet.</b>
                    <p>Your first completed match will appear here with points and result.</p>
                    <Link to="/play" className="btn btn-sm btn-cyan">Play your first match</Link>
                  </div>
                )}
              </div>

              <div className="profile__panel glass">
                <div className="profile__section-head">
                  <div>
                    <span className="eyebrow">Preferences</span>
                    <h2 className="font-display">TABLE SETTINGS</h2>
                  </div>
                </div>

                <div className="pref">
                  <div>
                    <b>Sound effects</b>
                    <span>Cards, UNO calls and victory stingers.</span>
                  </div>
                  <button type="button" className={`toggle ${soundOn ? 'is-on' : ''}`} onClick={toggleSound} aria-pressed={soundOn}><i /></button>
                </div>
                <div className="pref">
                  <div>
                    <b>Ambient music</b>
                    <span>Low synth pulse beneath the table.</span>
                  </div>
                  <button type="button" className={`toggle ${musicOn ? 'is-on' : ''}`} onClick={toggleMusic} aria-pressed={musicOn}><i /></button>
                </div>
                <label className="pref pref--volume">
                  <div>
                    <b>Master volume</b>
                    <span>{Math.round(volume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Master volume"
                  />
                </label>

                <div className="profile__quick">
                  <Link to="/how-to-play" className="btn btn-sm btn-ghost">Rules refresher</Link>
                  <Link to="/leaderboard" className="btn btn-sm btn-ghost">Leaderboard</Link>
                </div>
              </div>
            </section>
        </>
      </main>

      <Footer />
    </div>
  );
}
