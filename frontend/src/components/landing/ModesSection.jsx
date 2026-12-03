import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const MODES = [
  {
    id: 'single',
    tag: '01 — SOLO',
    title: 'Single Player',
    copy: 'Face three AI rivals with real personalities and escalating cunning. Warm up on Easy, then take on Hard.',
    meta: ['Easy', 'Medium', 'Hard'],
    accent: 'cyan',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="8" y="12" width="20" height="28" rx="4" transform="rotate(-8 18 26)" />
        <rect x="20" y="8" width="20" height="28" rx="4" transform="rotate(7 30 22)" />
        <path d="M28 20h4M30 18v4M13 32h6" />
        <circle cx="37" cy="35" r="6" strokeDasharray="2 3" />
      </svg>
    ),
    stats: '3 AI personalities',
  },
  {
    id: 'online',
    tag: '02 — ONLINE',
    title: 'Online Multiplayer',
    copy: 'Create a private room, share the code, and battle friends in real time. Server-authoritative, reconnect-safe.',
    meta: ['Private rooms', 'Live sync', 'Reconnect'],
    accent: 'purple',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="24" cy="24" r="17" />
        <path d="M7 24h34M24 7c5 5 7 11 7 17s-2 12-7 17c-5-5-7-11-7-17s2-12 7-17Z" />
        <path d="M12 13.5c4 3.5 8 5 12 5s8-1.5 12-5M12 34.5c4-3.5 8-5 12-5s8 1.5 12 5" opacity=".45" />
      </svg>
    ),
    stats: '2–4 players',
  },
  {
    id: 'local',
    tag: '03 — LOCAL',
    title: 'Local Multiplayer',
    copy: 'One device, up to four players. A private pass screen keeps every hand hidden until it is that player’s turn.',
    meta: ['Pass & play', '2–4 players', 'Privacy screen'],
    accent: 'magenta',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="15" y="6" width="18" height="36" rx="4" />
        <path d="M21 10h6M20 35h8" />
        <circle cx="10" cy="18" r="3.2" />
        <circle cx="38" cy="18" r="3.2" />
        <circle cx="10" cy="31" r="3.2" />
        <circle cx="38" cy="31" r="3.2" />
        <path d="M13.2 18H15M33 18h3.2M13.2 31H15M33 31h3.2" opacity=".5" />
      </svg>
    ),
    stats: 'Shared device',
  },
];

const cardVariants = {
  hidden: { opacity: 0, y: 28 },
  show: (i) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.65, ease: [0.22, 1, 0.36, 1] } }),
};

export default function ModesSection() {
  return (
    <section className="section modes" id="modes">
      <div className="container">
        <div className="section-head">
          <div className="stack">
            <span className="eyebrow">Choose your battlefield</span>
            <h2 className="section-title">THREE WAYS<br />TO <span className="gradient-text">TAKE OVER.</span></h2>
          </div>
          <p className="section-copy">
            Whether you are grinding rank alone or wrecking your group chat, every mode
            runs on the same tournament-grade engine.
          </p>
        </div>

        <div className="modes__grid">
          {MODES.map((mode, i) => (
            <motion.article
              key={mode.id}
              className={`mode-card mode-card--${mode.accent}`}
              data-index={String(i + 1).padStart(2, '0')}
              custom={i}
              variants={cardVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-80px' }}
              whileHover={{ y: -6 }}
            >
              <div className="mode-card__top">
                <span className="mode-card__tag">{mode.tag}</span>
                <span className="mode-card__stats">{mode.stats}</span>
              </div>
              <div className="mode-card__icon">{mode.icon}</div>
              <h3 className="mode-card__title font-display">{mode.title}</h3>
              <p className="mode-card__copy">{mode.copy}</p>
              <div className="mode-card__meta">
                {mode.meta.map((m) => <span key={m} className="badge">{m}</span>)}
              </div>
              <Link to={`/play?mode=${mode.id}`} className="mode-card__cta">
                Enter arena
                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
