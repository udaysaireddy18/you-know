import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PlayingCard from './PlayingCard';
import { sortHand } from '../../../../shared/constants.js';

const CARD_WIDTH = 92;

function useViewportWidth() {
  const [width, setWidth] = useState(() => (
    typeof window === 'undefined' ? 390 : window.innerWidth
  ));

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return width;
}

/**
 * Touch hand for the phone table. Cards stay at a readable size and overlap
 * just enough to fit the whole hand, with a scrollable rail once the hand grows.
 */
export default function MobileHand({
  hand = [],
  playableIds = [],
  canAct = false,
  hasDrawn = false,
  drawnCardId = null,
  onPlay,
  busy = false,
}) {
  const [sorted, setSorted] = useState(true);
  const viewport = useViewportWidth();
  const cards = useMemo(() => (sorted ? sortHand(hand) : hand), [hand, sorted]);
  const playableSet = useMemo(() => new Set(playableIds), [playableIds]);
  const firstPlayableId = cards.find((card) => playableSet.has(card.id))?.id;

  const available = Math.min(430, Math.max(280, viewport - 38));
  const step = cards.length <= 1
    ? CARD_WIDTH
    : Math.max(34, Math.min(82, (available - CARD_WIDTH) / (cards.length - 1)));
  const overlap = cards.length <= 1 ? 0 : step - CARD_WIDTH;

  return (
    <section className={`mhand ${canAct ? 'is-active' : ''}`} aria-label="Your hand">
      <div className="mhand__head">
        <div className="mhand__title">
          <span className="mhand__dot" />
          <span>YOUR HAND</span>
          <b>{hand.length}</b>
          {canAct && playableIds.length > 0 && (
            <em>{playableIds.length} PLAYABLE</em>
          )}
          {hasDrawn && <em className="mhand__drawn-note">DRAWN CARD IN HAND</em>}
        </div>
        <button
          type="button"
          className="mhand__sort"
          onClick={() => setSorted((value) => !value)}
          aria-label={sorted ? 'Hand is sorted. Tap to restore draw order.' : 'Sort hand'}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M6 12h12M9 17h6" />
          </svg>
          {sorted ? 'SORTED' : 'SORT'}
        </button>
      </div>

      <div className="mhand__rail">
        <div
          className="mhand__cards"
          style={{
            '--mhand-overlap': `${overlap}px`,
            '--mhand-card': `${CARD_WIDTH}px`,
          }}
        >
          <AnimatePresence initial={false}>
            {cards.map((card, index) => {
              const playable = canAct && playableSet.has(card.id);
              const isDrawn = drawnCardId === card.id;
              return (
                <motion.div
                  key={card.id}
                  layout
                  className={`mhand__slot ${isDrawn ? 'is-drawn' : ''} ${playable ? 'is-playable' : ''}`}
                  initial={{ opacity: 0, y: 72, rotate: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -62, rotate: -8, scale: 0.82 }}
                  transition={{
                    delay: Math.min(index * 0.035, 0.32),
                    type: 'spring',
                    stiffness: 280,
                    damping: 25,
                  }}
                  style={{
                    zIndex: playable ? 200 + index : index,
                    '--i': index,
                    '--n': cards.length,
                    '--mid': (cards.length - 1) / 2,
                  }}
                >
                  <PlayingCard
                    as="button"
                    color={card.color}
                    value={card.value}
                    size="md"
                    playable={playable}
                    disabled={!playable || busy}
                    onClick={playable ? () => onPlay?.(card) : undefined}
                    ariaLabel={`${playable ? 'Play' : 'Cannot play'} ${card.color} ${card.value}`}
                  />
                  {isDrawn && <span className="mhand__tag">DRAWN</span>}
                  {playable && card.id === firstPlayableId && (
                    <span className="mhand__tap" aria-hidden="true">TAP TO PLAY</span>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
