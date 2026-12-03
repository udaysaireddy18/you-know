import { Link, useLocation } from 'react-router-dom';

const ITEMS = [
  {
    id: 'home',
    label: 'Home',
    to: '/',
    match: (path) => path === '/',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 10.8 12 4l8 6.8V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-9.2Z" />
      </svg>
    ),
  },
  {
    id: 'play',
    label: 'Play',
    to: '/play',
    match: (path) => path === '/play' || path === '/game',
    play: true,
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M8 5.2v13.6L19 12 8 5.2Z" />
      </svg>
    ),
  },
  {
    id: 'rank',
    label: 'Rank',
    to: '/leaderboard',
    match: (path) => path === '/leaderboard',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
        <path d="M8 5H4v2a4 4 0 0 0 4 4M16 5h4v2a4 4 0 0 1-4 4M12 13v4M8 21h8M9.5 17h5V21h-5z" />
      </svg>
    ),
  },
  {
    id: 'profile',
    label: 'Profile',
    to: '/profile',
    match: (path) => path === '/profile',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="8" r="3.6" />
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
      </svg>
    ),
  },
];

export default function MobileDock() {
  const { pathname } = useLocation();
  if (pathname === '/game') return null;

  return (
    <nav className="mobile-dock" aria-label="Mobile navigation">
      {ITEMS.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.id}
            to={item.to}
            className={`mobile-dock__item ${active ? 'is-active' : ''} ${item.play ? 'mobile-dock__item--play' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <span className="mobile-dock__icon">{item.icon}</span>
            <span className="mobile-dock__label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
