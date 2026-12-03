import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Logo from '../brand/Logo';
import { useSound } from '../../context/SoundContext';

const NAV = [
  { label: 'Modes', to: '/#modes' },
  { label: 'Features', to: '/#features' },
  { label: 'Leaderboard', to: '/leaderboard' },
  { label: 'How to play', to: '/how-to-play' },
];

function SoundIcon({ muted }) {
  return muted ? (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="m22 9-6 6M16 9l6 6" />
    </svg>
  ) : (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

export default function SiteHeader({ variant = 'landing' }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { soundOn, toggleSound } = useSound();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setOpen(false); }, [location.pathname]);

  const isLanding = variant === 'landing';

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''} ${isLanding ? '' : 'site-header--inner'}`}>
      <div className="container site-header__inner">
        <Link to="/" className="site-header__brand" aria-label="YOU KNOW home">
          <Logo size={36} />
        </Link>

        <nav className="site-header__nav" aria-label="Main navigation">
          {NAV.map((item) => (
            <Link key={item.label} to={item.to} className="site-header__link">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="site-header__actions">
          <button
            className="icon-btn site-header__sound"
            onClick={toggleSound}
            aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
            title={soundOn ? 'Sound on' : 'Sound off'}
          >
            <SoundIcon muted={!soundOn} />
          </button>
          <Link to="/profile" className="icon-btn" aria-label="Your profile" title="Profile">
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="8" r="3.6" />
              <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
            </svg>
          </Link>
          <Link to="/play" className="btn btn-primary btn-sm site-header__cta">
            Play now
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
          <button
            className="icon-btn site-header__burger"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Toggle menu"
          >
            <span className={`burger ${open ? 'is-open' : ''}`}><i /><i /><i /></span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            className="mobile-nav"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22 }}
          >
            {NAV.map((item) => (
              <Link key={item.label} to={item.to} className="mobile-nav__link">
                {item.label}
              </Link>
            ))}
            <Link to="/profile" className="mobile-nav__link">Profile</Link>
            <Link to="/play" className="btn btn-primary btn-block">Play now</Link>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
