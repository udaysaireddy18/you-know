import { motion } from 'framer-motion';
import { LogoMark } from '../brand/Logo';

export default function LoadingScreen({ label = 'Entering the arena' }) {
  return (
    <motion.div
      className="loading-screen"
      exit={{ opacity: 0, filter: 'blur(8px)', pointerEvents: 'none' }}
      transition={{ duration: 0.5 }}
      role="status"
      aria-live="polite"
    >
      <div className="loading-screen__grid" aria-hidden="true" />
      <div className="loading-screen__glow" aria-hidden="true" />
      <div className="loading-screen__core">
        <div className="loading-screen__ring" aria-hidden="true" />
        <div className="loading-screen__ring loading-screen__ring--2" aria-hidden="true" />
        <motion.div
          animate={{ scale: [1, 1.05, 1], opacity: [0.9, 1, 0.9] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <LogoMark size={84} />
        </motion.div>
        <span className="loading-screen__name font-display">YOU <b>KNOW</b></span>
        <span className="loading-screen__label">{label}</span>
        <div className="loading-screen__bar"><i /></div>
      </div>
      <span className="loading-screen__foot">THINK FAST · PLAY SMART · WIN BIG</span>
    </motion.div>
  );
}
