import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import SiteHeader from '../components/layout/SiteHeader';
import Footer from '../components/layout/Footer';
import BackgroundFX from '../components/landing/BackgroundFX';
import PageHeader from '../components/layout/PageHeader';
import { getLeaderboard } from '../services/api';

const SHOWCASE = [
  { rank: 1, username: 'NovaStrike', avatar: 'NS', wins: 428, matches: 512, points: 18420, tier: 'Grandmaster', color: 'purple' },
  { rank: 2, username: 'CyanBlade', avatar: 'CB', wins: 391, matches: 488, points: 17105, tier: 'Master', color: 'cyan' },
  { rank: 3, username: 'VexProtocol', avatar: 'VP', wins: 356, matches: 461, points: 16280, tier: 'Master', color: 'magenta' },
  { rank: 4, username: 'EchoZero', avatar: 'EZ', wins: 301, matches: 422, points: 14390, tier: 'Diamond', color: 'blue' },
  { rank: 5, username: 'HavocQueen', avatar: 'HQ', wins: 288, matches: 410, points: 13740, tier: 'Diamond', color: 'pink' },
  { rank: 6, username: 'ByteBandit', avatar: 'BB', wins: 244, matches: 377, points: 11920, tier: 'Platinum', color: 'green' },
  { rank: 7, username: 'LumenFade', avatar: 'LF', wins: 201, matches: 340, points: 10760, tier: 'Platinum', color: 'amber' },
  { rank: 8, username: 'KiraNull', avatar: 'KN', wins: 188, matches: 322, points: 9840, tier: 'Gold', color: 'red' },
  { rank: 9, username: 'StaticGhost', avatar: 'SG', wins: 164, matches: 301, points: 9120, tier: 'Gold', color: 'blue' },
  { rank: 10, username: 'MonoChrome', avatar: 'MC', wins: 152, matches: 288, points: 8600, tier: 'Gold', color: 'cyan' },
];

const TABS = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'all', label: 'All-time' },
];

export default function LeaderboardPage() {
  const [range, setRange] = useState('all');
  const [rows, setRows] = useState(SHOWCASE);
  const [loading, setLoading] = useState(true);
  const [showcase, setShowcase] = useState(false);

  useEffect(() => { document.title = 'Leaderboard — YOU KNOW'; }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getLeaderboard(range, 25)
      .then((data) => {
        if (!alive) return;
        const list = Array.isArray(data.leaderboard) ? data.leaderboard : [];
        setRows(list.length ? list : SHOWCASE);
        setShowcase(!list.length);
      })
      .catch(() => {
        if (!alive) return;
        setRows(SHOWCASE);
        setShowcase(true);
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [range]);

  const podium = rows.slice(0, 3);
  const rest = rows.slice(3);

  return (
    <div className="page">
      <BackgroundFX variant="inner" />
      <SiteHeader variant="inner" />
      <PageHeader
        eyebrow="Hall of champions"
        title={<>THE <span className="gradient-text">LEADERBOARD.</span></>}
        copy="Ranking points are earned from wins and strength of schedule. Every season resets the climb — the greats do it again."
        backLabel="Home"
      >
        <div className="page-head__actions">
          <div className="lb-tabs" role="tablist" aria-label="Leaderboard range">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={range === tab.id}
                className={`lb-tab ${range === tab.id ? 'is-active' : ''}`}
                onClick={() => setRange(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </PageHeader>

      <main className="container leaderboard-page">
        {showcase && (
          <div className="demo-banner">
            <span className="live-dot" />
            <span>Live API unavailable — showing arena showcase rankings. Start the backend to see real players.</span>
          </div>
        )}

        <div className={`podium ${loading ? 'is-loading' : ''}`}>
          {[podium[1], podium[0], podium[2]].filter(Boolean).map((row) => {
            const rate = row.winRate ?? Math.round((row.wins / Math.max(1, row.matches)) * 100);
            return (
              <motion.div
                key={row.username}
                className={`podium__card podium__card--${row.rank}`}
                initial={{ opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: row.rank * 0.08, duration: 0.55 }}
              >
                <span className="podium__rank font-display">#{row.rank}</span>
                <span className={`avatar avatar--${row.color || 'purple'} podium__avatar`}>{row.avatar || row.username.slice(0, 2).toUpperCase()}</span>
                <span className="podium__name">{row.username}</span>
                <span className={`tier tier--${(row.tier || 'gold').toLowerCase()}`}>{row.tier || 'Challenger'}</span>
                <span className="podium__points font-display">{Number(row.points).toLocaleString()} <em>RP</em></span>
                <span className="podium__sub">{row.wins}W · {rate}% win rate</span>
              </motion.div>
            );
          })}
        </div>

        <div className={`lb-panel glass ${loading ? 'is-loading' : ''}`}>
          <div className="lb-panel__head">
            <span>Rank</span>
            <span>Player</span>
            <span className="lb-hide-sm">Wins</span>
            <span className="lb-hide-sm">Matches</span>
            <span>Win rate</span>
            <span>Points</span>
          </div>
          <div className="lb-list">
            {rest.map((row, i) => {
              const rate = row.winRate ?? Math.round((row.wins / Math.max(1, row.matches)) * 100);
              return (
                <div key={`${range}-${row.username}`} className="lb-row" style={{ animationDelay: `${i * 30}ms` }}>
                  <span className="lb-rank font-display">{String(row.rank).padStart(2, '0')}</span>
                  <span className="lb-player">
                    <span className={`avatar avatar--${row.color || 'purple'}`}>{row.avatar || row.username.slice(0, 2).toUpperCase()}</span>
                    <span className="lb-player__meta">
                      <b>{row.username}</b>
                      <em className={`tier tier--${(row.tier || 'gold').toLowerCase()}`}>{row.tier || 'Challenger'}</em>
                    </span>
                  </span>
                  <span className="lb-stat lb-hide-sm">{row.wins}</span>
                  <span className="lb-stat lb-hide-sm">{row.matches}</span>
                  <span className="lb-rate"><span className="lb-rate__bar"><i style={{ width: `${rate}%` }} /></span>{rate}%</span>
                  <span className="lb-points font-display">{Number(row.points).toLocaleString()}</span>
                </div>
              );
            })}
          </div>
          {!loading && !rest.length && (
            <div className="empty-state">
              <span className="empty-state__icon font-display">YK</span>
              <h3>No ranked matches yet</h3>
              <p>The board is yours to claim. Play a match to appear here.</p>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
