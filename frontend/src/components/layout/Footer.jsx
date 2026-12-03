import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Logo from '../brand/Logo';

const COLUMNS = [
  {
    title: 'Arena',
    links: [
      { label: 'Play now', to: '/play' },
      { label: 'Game modes', to: '/#modes' },
      { label: 'Leaderboard', to: '/leaderboard' },
      { label: 'How to play', to: '/how-to-play' },
    ],
  },
  {
    title: 'Player',
    links: [
      { label: 'Profile', to: '/profile' },
      { label: 'Match history', to: '/profile#history' },
      { label: 'Statistics', to: '/profile#stats' },
      { label: 'Settings', to: '/profile#settings' },
    ],
  },
  {
    title: 'System',
    links: [
      { label: 'Status', to: '/status' },
      { label: 'Fair play', to: '/how-to-play#fair-play' },
      { label: 'Privacy', to: '/privacy' },
      { label: 'Terms', to: '/terms' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <motion.div
          className="final-cta"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="final-cta__glow" aria-hidden="true" />
          <span className="eyebrow">The table is waiting</span>
          <h2 className="final-cta__title font-display">
            READY TO<br /><span className="gradient-text">MAKE THEM KNOW?</span>
          </h2>
          <p className="final-cta__copy">
            One deck. Four colours. No excuses. Jump into a match in seconds — no download required.
          </p>
          <div className="final-cta__actions">
            <Link to="/play" className="btn btn-primary btn-lg">Play now — it&apos;s free</Link>
            <Link to="/how-to-play" className="btn btn-ghost btn-lg">Learn the rules</Link>
          </div>
          <div className="final-cta__meta">
            <span><span className="live-dot" /> 2,148 matches in the last hour</span>
            <span>Browser · Mobile · Tablet</span>
          </div>
        </motion.div>

        <div className="footer-grid">
          <div className="footer-brand">
            <Logo size={42} />
            <p className="footer-brand__copy">
              A premium four-colour card arena built for fast hands and sharper minds.
              Think fast. Play smart. Win big.
            </p>
            <div className="footer-social">
              <a href="https://discord.com" target="_blank" rel="noreferrer" aria-label="Discord" className="icon-btn">
                <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.3 5.4A16 16 0 0 0 15.4 4l-.5 1a13 13 0 0 0-5.8 0L8.6 4a16 16 0 0 0-4 1.4C2.2 9 1.5 12.4 1.8 15.8a16 16 0 0 0 4.8 2.4l1-1.6a10 10 0 0 1-1.6-.8l.4-.3a11.4 11.4 0 0 0 11.2 0l.4.3c-.5.3-1 .6-1.6.8l1 1.6a16 16 0 0 0 4.8-2.4c.4-4-.7-7.4-3-10.4ZM8.7 13.7c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Zm6.6 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Z" /></svg>
              </a>
              <a href="https://x.com" target="_blank" rel="noreferrer" aria-label="X" className="icon-btn">
                <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 3h3.2l-7 8 8.2 10h-6.4l-5-6.1L4.7 21H1.5l7.5-8.6L1.2 3h6.5l4.5 5.6L17.5 3Zm-1.1 16h1.8L6.7 4.8H4.8L16.4 19Z" /></svg>
              </a>
              <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube" className="icon-btn">
                <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.5 7.2a3 3 0 0 0-2.1-2.1C18.6 4.6 12 4.6 12 4.6s-6.6 0-8.4.5A3 3 0 0 0 1.5 7.2C1 9 1 12 1 12s0 3 .5 4.8a3 3 0 0 0 2.1 2.1c1.8.5 8.4.5 8.4.5s6.6 0 8.4-.5a3 3 0 0 0 2.1-2.1c.5-1.8.5-4.8.5-4.8s0-3-.5-4.8ZM9.8 15.2V8.8l5.4 3.2-5.4 3.2Z" /></svg>
              </a>
            </div>
          </div>

          <div className="footer-links">
            {COLUMNS.map((col) => (
              <div key={col.title} className="footer-col">
                <h4>{col.title}</h4>
                {col.links.map((link) => <Link key={link.label} to={link.to}>{link.label}</Link>)}
              </div>
            ))}
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} YOU KNOW. All rights reserved.</span>
          <span className="footer-bottom__mid">THINK FAST · PLAY SMART · WIN BIG</span>
          <span className="footer-bottom__status"><span className="live-dot" /> All systems operational</span>
        </div>
      </div>
    </footer>
  );
}
