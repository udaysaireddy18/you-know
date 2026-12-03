import { motion, AnimatePresence } from 'framer-motion';
import { CardBack } from './PlayingCard';

const MAX_BACKS = 5;

export default function OpponentSeat({ player, position = 'top', isTurn, direction = 1, onCatchUno }) {
  const vulnerable = Boolean(player.vulnerable);
  const backs = Math.min(player.handCount, MAX_BACKS);
  const hidden = Math.max(0, player.handCount - MAX_BACKS);

  return (
    <motion.div
      layout
      className={`seat seat--${position} ${isTurn ? 'is-turn' : ''} ${!player.connected ? 'is-offline' : ''}`}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
    >
      <div className="seat__panel glass">
        <div className="seat__avatar" data-color={player.color} aria-hidden="true">
          <span>{player.avatar || '◈'}</span>
          {isTurn && <i className="seat__pulse" />}
        </div>
        <div className="seat__meta">
          <span className="seat__name" title={player.name}>
            {player.name}
            {player.isAI && <em className="seat__ai">{player.difficulty || 'AI'}</em>}
          </span>
          <span className="seat__sub">
            <b>{player.handCount}</b> cards
            <span className="seat__score">{player.score} pts</span>
          </span>
        </div>
        {player.unoDeclared && player.handCount === 1 && (
          <span className="seat__uno">UNO</span>
        )}
        {vulnerable && (
          <button
            type="button"
            className="seat__catch"
            onClick={onCatchUno}
            title={`Catch ${player.name} without UNO`}
          >
            CATCH
          </button>
        )}
      </div>

      <div className={`seat__fan ${isTurn ? 'is-active' : ''}`} aria-hidden="true">
        <AnimatePresence initial={false}>
          {Array.from({ length: backs }).map((_, i) => (
            <motion.div
              key={`${player.id}-back-${i}`}
              className="seat__back"
              initial={{ opacity: 0, y: -14, rotate: 0 }}
              animate={{ opacity: 1, y: 0, rotate: (i - (backs - 1) / 2) * 7 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ delay: i * 0.03, type: 'spring', stiffness: 260, damping: 24 }}
            >
              <CardBack />
            </motion.div>
          ))}
        </AnimatePresence>
        {hidden > 0 && <span className="seat__more">+{hidden}</span>}
      </div>

      {isTurn && (
        <motion.span
          className="seat__timer-dot"
          animate={{ opacity: [0.45, 1, 0.45] }}
          transition={{ repeat: Infinity, duration: 1.8 }}
          aria-hidden="true"
        >
          {direction === -1 ? '↺' : '↻'}
        </motion.span>
      )}
    </motion.div>
  );
}
