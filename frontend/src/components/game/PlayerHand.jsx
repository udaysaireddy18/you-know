import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PlayingCard from './PlayingCard';
import { sortHand } from '../../../../shared/constants.js';

function overlapFor(count) {
  if (count > 16) return -64;
  if (count > 13) return -60;
  if (count > 10) return -56;
  if (count > 8) return -52;
  if (count > 7) return -46;
  return -36;
}

export default function PlayerHand({
  hand = [],
  playableIds = [],
  canAct = false,
  hasDrawn = false,
  drawnCardId = null,
  onPlay,
  busy,
}) {
  const [sorted, setSorted] = useState(true);
  const cards = useMemo(() => (sorted ? sortHand(hand) : hand), [hand, sorted]);
  const overlap = overlapFor(cards.length);
  const playableSet = useMemo(() => new Set(playableIds), [playableIds]);
  const drawnPlayable = drawnCardId && playableSet.has(drawnCardId);

  return (
    <section className={`hand ${canAct ? 'is-active' : ''}`} aria-label="Your hand">
      <div className="hand__bar">
        <div className="hand__title">
          <span className="hand__dot" />
          <span>YOUR HAND</span>
          <b>{hand.length}</b>
        </div>
        <div className="hand__tools">
          {hasDrawn && (
            <span className={`hand__drawn-note ${drawnPlayable ? 'is-live' : ''}`}>
              {drawnPlayable ? 'Drawn card can be played' : 'Drawn card — pass to end turn'}
            </span>
          )}
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setSorted((v) => !v)}
            title="Sort hand by colour and value"
          >
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M6 12h12M9 17h6" />
            </svg>
            {sorted ? 'Sorted' : 'Sort'}
          </button>
        </div>
      </div>

      <div className="hand__rail">
        <div className="hand__cards" style={{ '--hand-overlap': `${overlap}px` }}>
          <AnimatePresence initial={false}>
            {cards.map((card, index) => {
              const playable = canAct && playableSet.has(card.id);
              const isDrawn = drawnCardId === card.id;
              return (
                <motion.div
                  key={card.id}
                  layout
                  className={`hand__slot ${isDrawn ? 'is-drawn' : ''}`}
                  initial={{ opacity: 0, y: 70, rotate: 8 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  exit={{ opacity: 0, y: -60, scale: 0.8 }}
                  transition={{ delay: Math.min(index * 0.035, 0.4), type: 'spring', stiffness: 260, damping: 26 }}
                  style={{ zIndex: index, '--i': index, '--n': cards.length, '--mid': (cards.length - 1) / 2 }}
                >
                  <PlayingCard
                    as="button"
                    color={card.color}
                    value={card.value}
                    size="md"
                    playable={playable}
                    disabled={!playable || busy}
                    onClick={playable ? () => onPlay(card) : undefined}
                    ariaLabel={`${playable ? 'Play' : 'Cannot play'} ${card.color} ${card.value}`}
                  />
                  {isDrawn && <span className="hand__drawn-tag">DRAWN</span>}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
