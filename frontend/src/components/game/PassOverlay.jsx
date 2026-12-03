import { motion } from 'framer-motion';

export default function PassOverlay({ player, onReveal }) {
  return (
    <motion.div
      className="overlay overlay--pass"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label="Pass the device"
    >
      <motion.div
        className="passcard glass"
        initial={{ scale: 0.92, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, y: 20 }}
        transition={{ type: 'spring', stiffness: 230, damping: 22 }}
      >
        <span className="passcard__eyebrow">PASS THE DEVICE</span>
        <div className="passcard__avatar" data-color={player?.color || 'purple'}>
          {player?.avatar || '◈'}
        </div>
        <h2 className="font-display">{player?.name || 'Next player'}</h2>
        <p>Hands stay hidden. Only the player named above should look at the screen.</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={onReveal}>
          I&apos;m {player?.name || 'ready'} — show my hand
        </button>
        <span className="passcard__hint">Tip: keep the screen angled away from rivals.</span>
      </motion.div>
    </motion.div>
  );
}
