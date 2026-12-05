import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import PlayingCard from '../game/PlayingCard';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';

const Modes = [
  {
    id: 'single',
    label: 'SOLO',
    meta: '3 AI RIVALS',
    className: 'mhome__mode--solo',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="3.2" />
        <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
        <path d="M18.5 5.5l.8 1.7 1.9.3-1.4 1.3.4 1.9-1.7-.9-1.7.9.4-1.9-1.4-1.3 1.9-.3.8-1.7Z" opacity=".5" />
      </svg>
    ),
  },
  {
    id: 'online',
    label: 'ONLINE',
    meta: 'PRIVATE CODE',
    className: 'mhome__mode--online',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M3.8 9.5h16.4M3.8 14.5h16.4M12 3.5c2.4 2.5 3.6 5.3 3.6 8.5s-1.2 6-3.6 8.5c-2.4-2.5-3.6-5.3-3.6-8.5s1.2-6 3.6-8.5Z" />
      </svg>
    ),
  },
  {
    id: 'local',
    label: 'LOCAL',
    meta: 'PASS & PLAY',
    className: 'mhome__mode--local',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="6" width="7" height="12" rx="1.7" />
        <rect x="14" y="6" width="7" height="12" rx="1.7" />
        <path d="M10 9.5h4M10 14.5h4" opacity=".55" />
      </svg>
    ),
  },
];

const LEADERS = [
  { rank: 1, name: 'NovaStrike', initials: 'NS', points: '18,420', color: 'purple' },
  { rank: 2, name: 'CyanBlade', initials: 'CB', points: '17,105', color: 'cyan' },
  { rank: 3, name: 'VexProtocol', initials: 'VP', points: '16,280', color: 'magenta' },
];

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: 0.04 * i, duration: 0.45, ease: [0.22, 1, 0.36, 1] } }),
};

export default function MobileHome() {
  const { profile, stats } = useAuth();
  const { playSound } = useSound();
  const username = profile?.username || 'Player';
  const tier = stats?.tier || 'Silver';
  const rp = profile?.rp ?? 1000;
  const winRate = stats?.winRate ?? 0;

  return (
    <section className="mhome" aria-label="Mobile game hub">
      <motion.div className="mhome__identity" variants={fadeUp} initial="hidden" animate="show" custom={0}>
        <Link to="/profile" className="mhome__avatar" data-color={profile?.color || 'purple'} aria-label="Open your profile">
          <span>{profile?.avatar || '◈'}</span>
          <i />
        </Link>
        <div className="mhome__who">
          <span>WELCOME BACK</span>
          <b>{username}</b>
        </div>
        <Link to="/profile" className="mhome__level" aria-label={`${rp} arena points`}>
          <span>RP</span>
          <b>{Number(rp).toLocaleString()}</b>
        </Link>
      </motion.div>

      <motion.div className="mhome__intro" variants={fadeUp} initial="hidden" animate="show" custom={1}>
        <span className="mhome__eyebrow"><span className="live-dot" /> ARENA OPEN · SEASON 01</span>
        <h1>THINK.<br />PLAY.<br /><span>DOMINATE.</span></h1>
        <p>Think fast. Play smart. Win big.</p>
      </motion.div>

      <motion.div variants={fadeUp} initial="hidden" animate="show" custom={2}>
        <Link to="/game?quick=1" className="mhome__quick" onClick={() => playSound('deal')}>
          <div className="mhome__quick-hud">
            <span><span className="live-dot" /> QUICK MATCH</span>
            <em>01</em>
          </div>
          <div className="mhome__quick-cards" aria-hidden="true">
            <div className="mhome__quick-card mhome__quick-card--a"><PlayingCard color="blue" value="reverse" size="sm" /></div>
            <div className="mhome__quick-card mhome__quick-card--b"><PlayingCard color="wild" value="wild4" size="sm" /></div>
            <div className="mhome__quick-card mhome__quick-card--c"><PlayingCard color="red" value="7" size="sm" /></div>
          </div>
          <div className="mhome__quick-body">
            <div>
              <h2>ENTER THE<br /><span>ARENA.</span></h2>
              <p>108 cards · 4 seats · one winner</p>
            </div>
            <span className="mhome__quick-play" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6L19 12 8 5.2Z" /></svg>
            </span>
          </div>
        </Link>
      </motion.div>

      <motion.div className="mhome__section" variants={fadeUp} initial="hidden" animate="show" custom={3}>
        <div className="mhome__section-head">
          <span>CHOOSE MODE</span>
          <Link to="/play">ALL MODES <b>→</b></Link>
        </div>
        <div className="mhome__modes">
          {Modes.map((mode) => (
            <Link key={mode.id} to={`/play?mode=${mode.id}`} className={`mhome__mode ${mode.className}`}>
              <span className="mhome__mode-icon">{mode.icon}</span>
              <b>{mode.label}</b>
              <em>{mode.meta}</em>
            </Link>
          ))}
        </div>
      </motion.div>

      <motion.div className="mhome__grid" variants={fadeUp} initial="hidden" animate="show" custom={4}>
        <Link to="/profile" className="mhome__tile mhome__tile--rank">
          <span className="mhome__tile-kicker">YOUR RANK</span>
          <b>{tier}</b>
          <em>{winRate}% win rate · {profile?.matches || 0} matches</em>
          <div className="mhome__meter"><i style={{ width: `${Math.min(100, Math.max(12, rp / 24))}%` }} /></div>
        </Link>
        <Link to="/leaderboard" className="mhome__tile mhome__tile--daily">
          <span className="mhome__tile-kicker">DAILY DROP</span>
          <b>+120 XP</b>
          <em>Win 1 match today</em>
          <div className="mhome__daily-dots"><i className="is-on" /><i /><i /></div>
        </Link>
      </motion.div>

      <motion.div className="mhome__section" variants={fadeUp} initial="hidden" animate="show" custom={5}>
        <div className="mhome__section-head">
          <span>HALL OF CHAMPIONS</span>
          <Link to="/leaderboard">FULL RANK <b>→</b></Link>
        </div>
        <div className="mhome__leaders">
          {LEADERS.map((leader) => (
            <Link key={leader.rank} to="/leaderboard" className="mhome__leader">
              <span className={`mhome__leader-rank is-${leader.rank}`}>{leader.rank}</span>
              <span className={`mhome__leader-avatar avatar--${leader.color}`}>{leader.initials}</span>
              <span className="mhome__leader-name">{leader.name}<em>{leader.rank === 1 ? 'GRANDMASTER' : 'MASTER'}</em></span>
              <b>{leader.points}</b>
            </Link>
          ))}
        </div>
      </motion.div>

      <motion.div className="mhome__more" variants={fadeUp} initial="hidden" animate="show" custom={6}>
        <Link to="/how-to-play">RULES</Link>
        <Link to="/status">STATUS</Link>
        <Link to="/privacy">PRIVACY</Link>
        <Link to="/terms">TERMS</Link>
      </motion.div>

      <div className="mhome__foot">
        <span><span className="live-dot" /> 12,480 playing now</span>
        <span>BROWSER · NO DOWNLOAD</span>
      </div>
    </section>
  );
}
