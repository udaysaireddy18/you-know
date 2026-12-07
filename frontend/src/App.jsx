import { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { SoundProvider } from './context/SoundContext';
import { AuthProvider } from './context/AuthContext';
import LoadingScreen from './components/ui/LoadingScreen';
import LandingPage from './pages/LandingPage';
import HowToPlayPage from './pages/HowToPlayPage';
import LeaderboardPage from './pages/LeaderboardPage';
import PlayPage from './pages/PlayPage';
import ProfilePage from './pages/ProfilePage';
import GamePage from './pages/GamePage';
import InfoPage from './pages/InfoPage';
import SiteHeader from './components/layout/SiteHeader';
import Footer from './components/layout/Footer';
import BackgroundFX from './components/landing/BackgroundFX';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);
  return null;
}

function NotFoundPage() {
  useEffect(() => { document.title = '404 — YOU KNOW'; }, []);
  return (
    <div className="page">
      <BackgroundFX variant="inner" />
      <SiteHeader variant="inner" />
      <div className="notfound container">
        <span className="notfound__code font-display">404</span>
        <h1 className="font-display">OUT OF <span className="gradient-text">CARDS.</span></h1>
        <p>That table does not exist. The arena is the other way.</p>
        <Link to="/" className="btn btn-primary">Back to home</Link>
      </div>
      <Footer />
    </div>
  );
}

export default function App() {
  const [booting, setBooting] = useState(() => {
    try { return sessionStorage.getItem('yk_booted') !== '1'; } catch { return true; }
  });

  useEffect(() => {
    if (!booting) return undefined;
    const t = setTimeout(() => {
      // Release the boot overlay's hit area before its fade-out so an early
      // tap on a phone is not swallowed by a nearly invisible layer.
      document.documentElement.classList.add('boot-done');
      setBooting(false);
      try { sessionStorage.setItem('yk_booted', '1'); } catch { /* ignore */ }
    }, 1350);
    return () => clearTimeout(t);
  }, [booting]);

  return (
    <SoundProvider>
      <AuthProvider>
        <ScrollManager />
        <AnimatePresence>{booting && <LoadingScreen key="boot" />}</AnimatePresence>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: booting ? 0 : 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/how-to-play" element={<HowToPlayPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/play" element={<PlayPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/game" element={<GamePage />} />
            <Route path="/status" element={<InfoPage kind="status" />} />
            <Route path="/privacy" element={<InfoPage kind="privacy" />} />
            <Route path="/terms" element={<InfoPage kind="terms" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </motion.div>
      </AuthProvider>
    </SoundProvider>
  );
}
