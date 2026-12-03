import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import PlayingCard from '../game/PlayingCard';

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.15 } },
};

const item = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } },
};

function HeroCards() {
  const ref = useRef(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-12, 12]), { stiffness: 90, damping: 17 });
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [10, -10]), { stiffness: 90, damping: 17 });

  const onMove = (e) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const reset = () => { mx.set(0); my.set(0); };

  return (
    <motion.div
      ref={ref}
      className="hero-stage"
      onMouseMove={onMove}
      onMouseLeave={reset}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
      style={{ perspective: 1200 }}
    >
      <div className="hero-stage__grid" aria-hidden="true" />
      <div className="hero-stage__scan" aria-hidden="true" />
      <div className="hero-stage__halo" />
      <div className="hero-stage__orbit hero-stage__orbit--a" />
      <div className="hero-stage__orbit hero-stage__orbit--b" />
      <div className="hero-stage__orbit hero-stage__orbit--c" />
      <div className="hero-stage__platform">
        <div className="hero-stage__platform-glow" />
      </div>

      <motion.div className="hero-stage__cards" style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}>
        <motion.div
          className="hero-card hero-card--left"
          animate={{ y: [0, -12, 0], rotateZ: [-21, -19.5, -21] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <PlayingCard color="blue" value="reverse" size="hero" />
        </motion.div>
        <motion.div
          className="hero-card hero-card--center"
          animate={{ y: [0, -16, 0] }}
          transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <PlayingCard color="wild" value="wild4" size="hero" />
        </motion.div>
        <motion.div
          className="hero-card hero-card--right"
          animate={{ y: [0, -9, 0], rotateZ: [18, 20, 18] }}
          transition={{ duration: 7.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <PlayingCard color="red" value="7" size="hero" />
        </motion.div>
      </motion.div>

      <motion.div
        className="hero-chip hero-chip--1"
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0, y: [0, -7, 0] }}
        transition={{ opacity: { delay: 0.9 }, x: { delay: 0.9 }, y: { duration: 4.6, repeat: Infinity, ease: 'easeInOut' } }}
      >
        <span className="hero-chip__dot" style={{ background: '#00e5ff' }} />
        WILD <b>+4</b>
      </motion.div>
      <motion.div
        className="hero-chip hero-chip--2"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0, y: [0, 8, 0] }}
        transition={{ opacity: { delay: 1.1 }, x: { delay: 1.1 }, y: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' } }}
      >
        <span className="hero-chip__dot" style={{ background: '#ff2bd6' }} />
        TURN <b>12</b>
      </motion.div>
      <motion.div
        className="hero-chip hero-chip--3"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: [0, -6, 0] }}
        transition={{ opacity: { delay: 1.3 }, y: { duration: 4.2, repeat: Infinity, ease: 'easeInOut' } }}
      >
        <span className="hero-chip__dot" style={{ background: '#38ffb0' }} />
        UNO <b>!</b>
      </motion.div>

      <div className="hero-stage__hud" aria-hidden="true">
        <div className="hero-stage__hud-head">
          <span className="live-dot" />
          LIVE MATCH · 04
        </div>
        <div className="hero-stage__hud-row"><span>TURN</span><b>NOVA</b></div>
        <div className="hero-stage__hud-row"><span>TOP CARD</span><b className="is-cyan">WILD +4</b></div>
        <div className="hero-stage__hud-row"><span>SPECTATORS</span><b>2,418</b></div>
        <div className="hero-stage__hud-bar"><i /></div>
      </div>
    </motion.div>
  );
}

export default function Hero() {
  return (
    <section className="hero" id="top">
      <div className="container hero__grid">
        <motion.div className="hero__copy" variants={container} initial="hidden" animate="show">
          <motion.div variants={item} className="hero__hud">
            <span className="hero__hud-item"><span className="live-dot" /> ARENA LIVE</span>
            <span className="hero__hud-item">MODE <b>4P CLASSIC</b></span>
            <span className="hero__hud-item">DECK <b>108</b></span>
            <span className="hero__hud-item">SEASON <b>01</b></span>
          </motion.div>

          <motion.h1 variants={item} className="hero__title" aria-label="Think. Play. Dominate.">
            <span>THINK.</span>
            <span>PLAY.</span>
            <span className="hero__title-accent">DOMINATE.</span>
          </motion.h1>

          <motion.p variants={item} className="hero__tagline">
            THINK FAST. PLAY SMART. WIN BIG.
          </motion.p>

          <motion.p variants={item} className="hero__sub">
            A cinematic four-colour card showdown. Outsmart ruthless AI, break your
            friends in private rooms, or pass one device around the table.
          </motion.p>

          <motion.div variants={item} className="hero__actions">
            <Link to="/play" className="btn btn-primary btn-lg">
              <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5.5v13l11-6.5-11-6.5Z" />
              </svg>
              Play now
            </Link>
            <Link to="/how-to-play" className="btn btn-ghost btn-lg">
              How to play
              <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M9.6 9.2A2.5 2.5 0 1 1 12.8 12c-.6.3-.8.8-.8 1.5M12 17h.01" />
              </svg>
            </Link>
          </motion.div>

          <motion.div variants={item} className="hero__proof">
            <div className="hero__avatars" aria-hidden="true">
              {['MP', 'JR', 'AK', 'ZX'].map((initials, i) => (
                <span key={initials} className={`hero__avatar hero__avatar--${i}`}>{initials}</span>
              ))}
            </div>
            <div className="hero__proof-copy">
              <span className="hero__live"><span className="live-dot" /> 12,480 players online</span>
              <span className="hero__rating">★★★★★ <em>4.9</em> arena rating</span>
            </div>
          </motion.div>
        </motion.div>

        <HeroCards />
      </div>

      <motion.div
        className="hero__scroll"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6 }}
        aria-hidden="true"
      >
        <span className="hero__scroll-line" />
        Scroll to enter the arena
      </motion.div>
    </section>
  );
}
