import { motion } from 'framer-motion';
import PlayingCard from './PlayingCard';

const COLORS = [
  { id: 'red', label: 'Red', hint: 'Aggressive' },
  { id: 'blue', label: 'Blue', hint: 'Calculated' },
  { id: 'green', label: 'Green', hint: 'Relentless' },
  { id: 'yellow', label: 'Yellow', hint: 'Unpredictable' },
];

export default function ColorPicker({ card, onPick, onCancel }) {
  return (
    <motion.div
      className="overlay overlay--color"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label="Choose a colour"
    >
      <motion.div
        className="colorpick glass"
        initial={{ scale: 0.9, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.92, y: 20 }}
        transition={{ type: 'spring', stiffness: 240, damping: 24 }}
      >
        <div className="colorpick__head">
          {card && (
            <div className="colorpick__card">
              <PlayingCard color={card.color} value={card.value} size="sm" />
            </div>
          )}
          <div>
            <span className="eyebrow">Wild card</span>
            <h2 className="colorpick__title font-display">CHOOSE YOUR COLOUR</h2>
            <p>The table bends to your next move. Pick the colour that hurts them most.</p>
          </div>
        </div>
        <div className="colorpick__grid">
          {COLORS.map((color, i) => (
            <motion.button
              key={color.id}
              type="button"
              className="colorpick__orb"
              data-color={color.id}
              onClick={() => onPick(color.id)}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 + i * 0.05 }}
              whileHover={{ scale: 1.04, y: -4 }}
              whileTap={{ scale: 0.97 }}
            >
              <span className="colorpick__swatch" />
              <b>{color.label}</b>
              <em>{color.hint}</em>
            </motion.button>
          ))}
        </div>
        <button type="button" className="btn btn-sm btn-ghost colorpick__cancel" onClick={onCancel}>
          Cancel
        </button>
      </motion.div>
    </motion.div>
  );
}
