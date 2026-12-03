import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PlayingCard from './PlayingCard';

const COLOR_LABEL = { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow' };

function useNow(active) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export default function TableCenter({
  lastCard,
  currentColor,
  direction,
  deckCount,
  turnPlayer,
  isYourTurn,
  status,
  turnStartedAt,
  turnSeconds = 0,
  challengeWindow,
  onChallenge,
  onDismissChallenge,
  isChallengeTarget,
}) {
  const timerActive = Boolean(turnSeconds && turnStartedAt && status === 'playing' && !isYourTurn);
  const now = useNow(timerActive || Boolean(turnSeconds && isYourTurn));
  const remaining = useMemo(() => {
    if (!turnSeconds || !turnStartedAt) return null;
    const end = turnStartedAt + turnSeconds * 1000;
    return Math.max(0, Math.ceil((end - now) / 1000));
  }, [now, turnSeconds, turnStartedAt]);

  const ratio = turnSeconds ? Math.max(0, Math.min(1, (remaining ?? turnSeconds) / turnSeconds)) : 0;
  const urgent = remaining !== null && remaining <= 5;

  return (
    <div className="table-center">
      <div className="table-center__piles">
        <div className="pile pile--draw" aria-label={`Draw pile, ${deckCount} cards`}>
          <div className="pile__stack" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div className="pile__back" key={i} style={{ '--i': i }}>
                <div className="pcard__art pcard__art--back">
                  <div className="pcard__back-grid" />
                  <div className="pcard__back-emblem">
                    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                      <path d="M13 15l19 23 19-23" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M32 38v13M17 51l15-13 15 13" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>YK</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <span className="pile__count">{deckCount}</span>
          <span className="pile__label">DRAW</span>
        </div>

        <div className="pile pile--discard" aria-label="Discard pile">
          <AnimatePresence mode="popLayout">
            {lastCard && (
              <motion.div
                key={lastCard.id}
                className="pile__discard-card"
                initial={{ opacity: 0, scale: 0.6, y: -50, rotate: direction * -18 }}
                animate={{ opacity: 1, scale: 1, y: 0, rotate: direction * 4 }}
                exit={{ opacity: 0, scale: 0.7 }}
                transition={{ type: 'spring', stiffness: 220, damping: 20 }}
              >
                <PlayingCard color={lastCard.color} value={lastCard.value} size="lg" />
              </motion.div>
            )}
          </AnimatePresence>
          {currentColor && (
            <span className="pile__color" data-color={currentColor}>
              <i />
              {COLOR_LABEL[currentColor] || currentColor}
            </span>
          )}
        </div>
      </div>

      <div className="table-center__info">
        <div className={`table-center__turn ${isYourTurn ? 'is-you' : ''}`}>
          {status === 'playing' ? (
            isYourTurn ? (
              <>
                <span className="table-center__turn-label">YOUR TURN</span>
                <span className="table-center__turn-sub">Think fast. Play smart.</span>
              </>
            ) : (
              <>
                <span className="table-center__turn-label">{turnPlayer?.name || 'Rival'}</span>
                <span className="table-center__turn-sub">is plotting a move…</span>
              </>
            )
          ) : (
            <span className="table-center__turn-label">ROUND COMPLETE</span>
          )}
        </div>

        <div className="table-center__chips">
          <span className="chip chip--dir" title={`Play direction ${direction === -1 ? 'counter-clockwise' : 'clockwise'}`}>
            <b>{direction === -1 ? '↺' : '↻'}</b>
            {direction === -1 ? 'REVERSE' : 'CLOCKWISE'}
          </span>
          {remaining !== null && (
            <span className={`chip chip--timer ${urgent ? 'is-urgent' : ''}`}>
              <svg viewBox="0 0 36 36" className="timer-ring" aria-hidden="true">
                <circle cx="18" cy="18" r="15" className="timer-ring__track" />
                <circle
                  cx="18"
                  cy="18"
                  r="15"
                  className="timer-ring__bar"
                  style={{ '--dash': `${ratio * 94.25} 94.25` }}
                />
              </svg>
              {remaining}s
            </span>
          )}
        </div>
      </div>

      <AnimatePresence>
        {challengeWindow && (isChallengeTarget || onDismissChallenge) && (
          <motion.div
            className="challenge-pop glass"
            initial={{ opacity: 0, y: 14, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
          >
            <strong>WILD DRAW FOUR</strong>
            <span>
              {isChallengeTarget
                ? 'Challenge the +4? If the play was legal, you draw 2 extra.'
                : 'A challenge window is open.'}
            </span>
            {isChallengeTarget && (
              <div className="challenge-pop__actions">
                <button type="button" className="btn btn-sm btn-cyan" onClick={onChallenge}>Challenge</button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={onDismissChallenge}>Accept +4</button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
