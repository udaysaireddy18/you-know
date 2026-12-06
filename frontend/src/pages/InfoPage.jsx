import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SiteHeader from '../components/layout/SiteHeader';
import Footer from '../components/layout/Footer';
import BackgroundFX from '../components/landing/BackgroundFX';
import PageHeader from '../components/layout/PageHeader';
import { API_BASE } from '../services/api';
import { IS_LOCAL_HOST } from '../services/socket';

const PAGE_COPY = {
  status: {
    eyebrow: 'System status',
    title: <>EVERYTHING <span className="gradient-text">ONLINE.</span></>,
    copy: 'Live signals from the arena API, the realtime game layer and the match archive.',
    backLabel: 'Home',
    titleTag: 'Status — YOU KNOW',
  },
  privacy: {
    eyebrow: 'Privacy',
    title: <>YOUR DATA. <span className="gradient-text">YOUR RULES.</span></>,
    copy: 'What the arena stores, why it stores it, and what stays on your device.',
    backLabel: 'Home',
    titleTag: 'Privacy — YOU KNOW',
  },
  terms: {
    eyebrow: 'Terms',
    title: <>PLAY FAIR. <span className="gradient-text">STAY SHARP.</span></>,
    copy: 'The short version of the agreement behind every table, room code and ranked point.',
    backLabel: 'Home',
    titleTag: 'Terms — YOU KNOW',
  },
};

function StatusPanel() {
  const [result, setResult] = useState({ state: 'loading', api: null, stats: null, error: '' });

  const check = useCallback(async () => {
    setResult({ state: 'loading', api: null, stats: null, error: '' });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const [healthRes, statsRes] = await Promise.all([
        fetch(`${API_BASE}/api/health`, { signal: controller.signal }),
        fetch(`${API_BASE}/api/stats`, { signal: controller.signal }),
      ]);
      if (!healthRes.ok || !statsRes.ok) throw new Error('The arena returned an unhealthy status.');
      const [health, stats] = await Promise.all([healthRes.json(), statsRes.json()]);
      setResult({ state: 'online', api: health, stats, error: '' });
    } catch (err) {
      setResult({
        state: 'offline',
        api: null,
        stats: null,
        error: err?.name === 'AbortError' ? 'The arena did not answer in time.' : 'The arena API is unreachable.',
      });
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const online = result.state === 'online';
  const checking = result.state === 'loading';
  const services = [
    {
      name: 'Arena API',
      detail: 'Profiles, leaderboards and match archive',
      state: checking ? 'Checking' : online ? 'Operational' : 'Unavailable',
      up: online,
    },
    {
      name: 'Realtime tables',
      detail: 'Socket.IO rooms, turns and reconnects',
      state: checking ? 'Checking' : online ? 'Operational' : 'Offline with API',
      up: online,
    },
    {
      name: 'Match archive',
      detail: 'In-memory arena cache for completed matches',
      state: checking ? 'Checking' : online ? `${result.stats?.matchesTotal?.toLocaleString?.() || 'Live'} matches` : 'Unavailable',
      up: online,
    },
  ];

  return (
    <section className="rule-section" aria-live="polite">
      <div className="status-grid">
        {services.map((service) => (
          <article key={service.name} className={`status-card glass ${service.up ? 'is-up' : ''}`}>
            <span className="status-card__dot" />
            <span className="eyebrow">{service.state}</span>
            <h2 className="font-display">{service.name}</h2>
            <p>{service.detail}</p>
          </article>
        ))}
      </div>

      <div className="status-summary glass">
        <div>
          <span className="eyebrow">{checking ? 'Probing the arena' : online ? 'Arena is live' : 'Arena is unreachable'}</span>
          <h3 className="font-display">
            {checking ? 'CHECKING SIGNALS…' : online ? 'THE TABLE IS OPEN.' : 'THE BACKEND IS OFFLINE.'}
          </h3>
          <p>
            {checking
              ? 'Contacting the game server and reading the latest arena totals.'
              : online
                ? `${result.stats?.playersOnline?.toLocaleString?.() || 'Live'} players online · ${result.stats?.roomsLive ?? 0} live rooms · API uptime ${Math.floor(result.api?.uptime || 0)}s.`
                : IS_LOCAL_HOST
                  ? `${result.error} Start the backend with npm run dev, then retry.`
                  : `${result.error} The hosted arena server may be waking up — retry in a few seconds.`}
          </p>
        </div>
        <div className="status-summary__actions">
          <button type="button" className="btn btn-cyan btn-sm" onClick={check} disabled={checking}>
            {checking ? 'Checking…' : 'Run check'}
          </button>
          <Link to="/play" className="btn btn-ghost btn-sm">Find a table</Link>
        </div>
      </div>

      <p className="info-meta">
        Guest play works without an account. Rooms are held in memory and reset when the server restarts.
      </p>
    </section>
  );
}

function PrivacyPanel() {
  return (
    <section className="rule-section">
      <div className="info-grid">
        <article className="rule-panel glass">
          <span className="eyebrow">On your device</span>
          <h2 className="font-display">LOCAL BY DEFAULT.</h2>
          <ul className="info-list">
            <li>Your guest identity, preferences and match history are stored in your browser&apos;s local storage.</li>
            <li>Room tokens live in session storage and disappear when the tab session ends.</li>
            <li>Sound, music and volume choices are saved locally. No autoplay starts before you interact.</li>
          </ul>
        </article>
        <article className="rule-panel glass">
          <span className="eyebrow">On the arena</span>
          <h2 className="font-display">ONLY WHAT A MATCH NEEDS.</h2>
          <ul className="info-list">
            <li>Online rooms are server-authoritative. Your browser receives your hand, public card counts and table state — never an opponent&apos;s private cards.</li>
            <li>Disconnect and reconnect tokens keep your seat warm for a limited window so a refresh does not forfeit a live table.</li>
            <li>Completed online results are recorded in the in-memory arena cache for this server session; they reset when the server restarts.</li>
          </ul>
        </article>
      </div>

      <div className="info-grid">
        <article className="rule-panel glass">
          <span className="eyebrow">Accounts</span>
          <h2 className="font-display">NO CLOUD LOGIN.</h2>
          <p>
            You can play every mode with a local profile. This deployment never connects to an external
            account service: your display name, avatar, colour, wins, matches and rank points stay in
            this browser. There is no password and nothing to sync.
          </p>
        </article>
        <article className="rule-panel glass">
          <span className="eyebrow">Control</span>
          <h2 className="font-display">YOUR CHOICES.</h2>
          <p>
            Clear your browser storage to remove the local profile and its settings. You can also create a
            fresh identity from the Profile page at any time. Online rooms are held only for the lifetime
            of the current server process.
          </p>
        </article>
      </div>
    </section>
  );
}

function TermsPanel() {
  return (
    <section className="rule-section">
      <div className="info-grid">
        <article className="rule-panel glass">
          <span className="eyebrow">Fair play</span>
          <h2 className="font-display">ONE TABLE, ONE SET OF RULES.</h2>
          <ul className="info-list">
            <li>Online moves are validated by the server. Tampering with the client does not create legal plays.</li>
            <li>Abuse, flooding, collusion or attempts to expose another player&apos;s hand can end a match or a room.</li>
            <li>Disconnecting during a live online match may forfeit your seat after the reconnect window closes.</li>
          </ul>
        </article>
        <article className="rule-panel glass">
          <span className="eyebrow">Your account</span>
          <h2 className="font-display">KEEP IT YOURS.</h2>
          <ul className="info-list">
            <li>You are responsible for activity under your account and for keeping your sign-in credentials private.</li>
            <li>Display names must not impersonate another player, the arena or its staff.</li>
            <li>You may stop using the arena at any time and clear your local data from your browser.</li>
          </ul>
        </article>
      </div>

      <div className="info-grid">
        <article className="rule-panel glass">
          <span className="eyebrow">Points and ranks</span>
          <h2 className="font-display">NO CASH VALUE.</h2>
          <p>
            Rank points, tiers, wins and leaderboard positions are virtual progression for this game.
            They have no monetary value, cannot be exchanged for money, and may be reset when the
            deployment&apos;s match archive changes or is migrated.
          </p>
        </article>
        <article className="rule-panel glass">
          <span className="eyebrow">Availability</span>
          <h2 className="font-display">BEST EFFORT ARENA.</h2>
          <p>
            The game is provided as-is for entertainment. The operator may change rules, features or
            availability, and may suspend rooms that threaten the health of the arena. YOU KNOW is an
            original brand and is not affiliated with any other card-game trademark.
          </p>
        </article>
      </div>
    </section>
  );
}

export default function InfoPage({ kind = 'status' }) {
  const copy = PAGE_COPY[kind] || PAGE_COPY.status;

  useEffect(() => {
    document.title = copy.titleTag;
  }, [copy.titleTag]);

  return (
    <div className="page">
      <BackgroundFX variant="inner" />
      <SiteHeader variant="inner" />
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        copy={copy.copy}
        backLabel={copy.backLabel}
      >
        <div className="page-head__actions">
          <Link to="/play" className="btn btn-primary">Find a table</Link>
          <Link to="/how-to-play" className="btn btn-ghost">Read the rules</Link>
        </div>
      </PageHeader>

      <main className="container info-page">
        {kind === 'status' && <StatusPanel />}
        {kind === 'privacy' && <PrivacyPanel />}
        {kind === 'terms' && <TermsPanel />}
      </main>

      <Footer />
    </div>
  );
}
