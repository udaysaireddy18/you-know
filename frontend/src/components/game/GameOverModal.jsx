import { motion } from 'framer-motion';
import PlayingCard from './PlayingCard';

function Medal({ rank }) {
  return <span className={`scoreboard__rank rank-${rank}`}>{rank}</span>;
}

export default function GameOverModal({
  view,
  selfId,
  mode = 'single',
  isHost = false,
  rematchVotes = 0,
  humanCount = 1,
  busy = false,
  onNextRound,
  onRestart,
  onLeave,
  onRematch,
  onVoteRematch,
}) {
  if (!view) return null;
  const matchOver = view.status === 'match_over';
  const roundOver = view.status === 'round_over';
  if (!matchOver && !roundOver) return null;

  const winnerId = matchOver ? view.matchWinnerId : view.roundWinnerId;
  const winner = view.players.find((p) => p.id === winnerId);
  const self = view.players.find((p) => p.id === selfId);
  const won = winnerId && winnerId === selfId;
  const ranked = matchOver
    ? [...view.players].sort((a, b) => b.score - a.score)
    : [...view.players].sort((a, b) => b.score - a.score);

  return (
    <motion.div
      className="overlay overlay--result"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label={matchOver ? 'Match result' : 'Round result'}
    >
      <motion.div
        className={`result glass ${won ? 'is-win' : 'is-loss'}`}
        initial={{ scale: 0.9, y: 40 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.93, y: 24 }}
        transition={{ type: 'spring', stiffness: 220, damping: 22 }}
      >
        <div className="result__burst" aria-hidden="true">
          {Array.from({ length: 14 }).map((_, i) => (
            <i key={i} style={{ '--i': i, '--a': `${(360 / 14) * i}deg` }} />
          ))}
        </div>

        {won && (
          <div className="result__confetti" aria-hidden="true">
            {Array.from({ length: 26 }).map((_, i) => (
              <i key={i} style={{ '--i': i, '--drift': `${((i % 5) - 2) * 12}px` }} />
            ))}
          </div>
        )}

        <span className="eyebrow">{matchOver ? 'Match complete' : `Round ${view.roundNumber} complete`}</span>
        <h2 className="result__title font-display">
          {won ? 'VICTORY' : matchOver ? 'DEFEAT' : 'ROUND OVER'}
        </h2>
        <p className="result__copy">
          {matchOver
            ? won
              ? 'The table is yours. Think fast, play smart, win big.'
              : `${winner?.name || 'A rival'} takes the match. Rematch and take it back.`
            : `${winner?.name || 'Someone'} takes the round for ${view.lastRoundPoints} points.`}
        </p>

        <div className="result__winner">
          <div className="result__avatar" data-color={winner?.color || 'purple'}>{winner?.avatar || '◈'}</div>
          <div>
            <span>{matchOver ? 'MATCH WINNER' : 'ROUND WINNER'}</span>
            <b>{winner?.name || '—'}</b>
          </div>
          <div className="result__points">
            <b>{winner?.score ?? 0}</b>
            <span>PTS</span>
          </div>
        </div>

        <ol className="scoreboard">
          {ranked.map((p, i) => (
            <li key={p.id} className={p.id === selfId ? 'is-self' : ''}>
              <Medal rank={i + 1} />
              <span className="scoreboard__avatar" data-color={p.color}>{p.avatar}</span>
              <span className="scoreboard__name">
                {p.name}
                {p.id === selfId && <em>YOU</em>}
              </span>
              <span className="scoreboard__cards">{p.handCount} cards</span>
              <b className="scoreboard__score">{p.score}</b>
            </li>
          ))}
        </ol>

        {(matchOver || roundOver) && view.roundNumber > 0 && (
          <div className="result__progress">
            <span>Round {view.roundNumber}</span>
            <div className="result__bar">
              <i style={{ width: `${Math.min(100, ((self?.score || 0) / (view.targetScore || 500)) * 100)}%` }} />
            </div>
            <span>Target {view.targetScore}</span>
          </div>
        )}

        <div className="result__actions">
          {roundOver && mode !== 'online' && (
            <button type="button" className="btn btn-primary" onClick={onNextRound} disabled={busy}>
              Next round
            </button>
          )}
          {roundOver && mode === 'online' && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onNextRound}
              disabled={busy || !isHost}
              title={isHost ? 'Start the next round now' : 'The host controls the next round'}
            >
              {isHost ? 'Next round' : 'Waiting for host…'}
            </button>
          )}
          {matchOver && mode !== 'online' && (
            <button type="button" className="btn btn-primary" onClick={onRestart} disabled={busy}>
              Play again
            </button>
          )}
          {matchOver && mode === 'online' && (
            <>
              <button type="button" className="btn btn-primary" onClick={onRematch} disabled={busy || !isHost}>
                {isHost ? 'Rematch' : 'Only host can rematch'}
              </button>
              {!isHost && (
                <button type="button" className="btn btn-ghost" onClick={onVoteRematch} disabled={busy}>
                  Vote rematch ({rematchVotes}/{Math.max(1, humanCount)})
                </button>
              )}
            </>
          )}
          <button type="button" className="btn btn-ghost" onClick={onLeave} disabled={busy}>
            Leave table
          </button>
        </div>

        <div className="result__flair" aria-hidden="true">
          <PlayingCard color="wild" value="wild" size="xs" className="result__flair-card" />
          <PlayingCard color={['red', 'blue', 'green', 'yellow', 'wild'].includes(view.lastCard?.color) ? view.lastCard.color : 'blue'} value={view.lastCard?.value ?? 7} size="xs" className="result__flair-card" />
        </div>
      </motion.div>
    </motion.div>
  );
}
