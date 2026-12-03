import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { getLeaderboard } from '../../services/api';

const FALLBACK = {
  all: [
    { rank: 1, username: 'NovaStrike', avatar: 'NS', wins: 428, matches: 512, points: 18420, tier: 'Grandmaster', color: 'purple' },
    { rank: 2, username: 'CyanBlade', avatar: 'CB', wins: 391, matches: 488, points: 17105, tier: 'Master', color: 'cyan' },
    { rank: 3, username: 'VexProtocol', avatar: 'VP', wins: 356, matches: 461, points: 16280, tier: 'Master', color: 'magenta' },
    { rank: 4, username: 'EchoZero', avatar: 'EZ', wins: 301, matches: 422, points: 14390, tier: 'Diamond', color: 'blue' },
    { rank: 5, username: 'HavocQueen', avatar: 'HQ', wins: 288, matches: 410, points: 13740, tier: 'Diamond', color: 'pink' },
    { rank: 6, username: 'ByteBandit', avatar: 'BB', wins: 244, matches: 377, points: 11920, tier: 'Platinum', color: 'green' },
  ],
};

const TABS = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'all', label: 'All-time' },
];

function tierClass(tier) {
  return `tier tier--${(tier || 'silver').toLowerCase()}`;
}

export default function LeaderboardPreview() {
  const [range, setRange] = useState('all');
  const [rows, setRows] = useState(FALLBACK.all);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getLeaderboard(range, 6)
      .then((data) => {
        if (!alive) return;
        const list = Array.isArray(data.leaderboard) ? data.leaderboard : [];
        setRows(list.length ? list : FALLBACK.all);
        setOffline(false);
      })
      .catch(() => {
        if (!alive) return;
        setRows(FALLBACK.all);
        setOffline(true);
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [range]);

  return (
    <section className="section leaderboard-preview" id="leaderboard">
      <div className="container">
        <div className="section-head">
          <div className="stack">
            <span className="eyebrow">Hall of champions</span>
            <h2 className="section-title">THE <span className="gradient-text">LEADERBOARD.</span></h2>
          </div>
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

        <div className="lb-panel glass">
          <div className="lb-panel__head">
            <span>Rank</span>
            <span>Player</span>
            <span className="lb-hide-sm">Wins</span>
            <span className="lb-hide-sm">Matches</span>
            <span>Win rate</span>
            <span>Points</span>
          </div>

          <div className={`lb-list ${loading ? 'is-loading' : ''}`}>
            {rows.map((row, i) => {
              const rate = row.winRate ?? (row.matches ? Math.round((row.wins / row.matches) * 100) : 0);
              return (
                <motion.div
                  key={`${range}-${row.username}`}
                  className={`lb-row ${row.rank <= 3 ? `lb-row--top lb-row--${row.rank}` : ''}`}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.4 }}
                >
                  <span className="lb-rank font-display">
                    {row.rank <= 3 ? (
                      <span className={`lb-medal lb-medal--${row.rank}`}>{row.rank}</span>
                    ) : String(row.rank).padStart(2, '0')}
                  </span>
                  <span className="lb-player">
                    <span className={`avatar avatar--${row.color || 'purple'}`}>{row.avatar || row.username?.slice(0, 2).toUpperCase()}</span>
                    <span className="lb-player__meta">
                      <b>{row.username}</b>
                      <em className={tierClass(row.tier)}>{row.tier || 'Challenger'}</em>
                    </span>
                  </span>
                  <span className="lb-stat lb-hide-sm">{row.wins}</span>
                  <span className="lb-stat lb-hide-sm">{row.matches}</span>
                  <span className="lb-rate">
                    <span className="lb-rate__bar"><i style={{ width: `${rate}%` }} /></span>
                    {rate}%
                  </span>
                  <span className="lb-points font-display">{Number(row.points).toLocaleString()}</span>
                </motion.div>
              );
            })}
          </div>

          <div className="lb-panel__foot">
            <span className="lb-panel__note">
              {offline ? 'Showing arena showcase data · connect the API for live ranks' : 'Live ranking data'}
            </span>
            <Link to="/leaderboard" className="btn btn-ghost btn-sm">
              Full leaderboard
              <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
