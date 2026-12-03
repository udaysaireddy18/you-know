import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PlayingCard from './PlayingCard';
import PlayerHand from './PlayerHand';
import ColorPicker from './ColorPicker';
import PassOverlay from './PassOverlay';
import GameOverModal from './GameOverModal';
import { useSound } from '../../context/SoundContext';

const SEAT_ORDER = {
  2: [0],
  3: [0, 1],
  4: [0, 1, 2],
};

const MODE_LABEL = { single: 'SOLO ARENA', local: 'PASS & PLAY', online: 'LIVE MATCH' };
const COLOR_LABEL = { red: 'RED', blue: 'BLUE', green: 'GREEN', yellow: 'YELLOW' };

function useTurnClock(turnSeconds, turnStartedAt, status, isYourTurn) {
  const [now, setNow] = useState(() => Date.now());
  const active = Boolean(turnSeconds && turnStartedAt && status === 'playing');

  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active, turnStartedAt]);

  return useMemo(() => {
    if (!turnSeconds || !turnStartedAt) return null;
    const end = turnStartedAt + turnSeconds * 1000;
    const remaining = Math.max(0, Math.ceil((end - now) / 1000));
    return {
      remaining,
      ratio: Math.max(0, Math.min(1, remaining / turnSeconds)),
      urgent: remaining <= 5,
      yours: isYourTurn,
    };
  }, [now, turnSeconds, turnStartedAt, isYourTurn]);
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0-4h-.09a1.7 1.7 0 0 0-1.51 1Z" />
    </svg>
  );
}

function SoundIcon({ muted }) {
  return muted ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="m22 9-6 6M16 9l6 6" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

function ExitIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
      <path d="M10 8 6 12l4 4M6 12h10" />
    </svg>
  );
}

export default function MobileGameTable({
  view,
  selfId,
  selfMeta,
  mode = 'single',
  room = null,
  turnSeconds = 0,
  connection = null,
  busy = false,
  error = '',
  fx = null,
  feed = [],
  isHost = false,
  rematchVotes = 0,
  humanCount = 1,
  showPass = false,
  onReveal,
  onPlay,
  onPlayDrawn,
  onDraw,
  onPass,
  onUno,
  onCatchUno,
  onChallenge,
  onDismissChallenge,
  onChooseColor,
  onCancelWild,
  pendingWild,
  onNextRound,
  onRestart,
  onLeave,
  onRematch,
  onVoteRematch,
  onClearError,
  onClearFx,
  onCopyCode,
}) {
  const { soundOn, musicOn, volume, toggleSound, toggleMusic, setVolume } = useSound();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const players = view?.players || [];
  const selfIndex = Math.max(0, players.findIndex((p) => p.id === selfId));
  const self = players[selfIndex];
  const turnPlayer = players.find((p) => p.id === view?.turnPlayerId);
  const rivals = useMemo(() => {
    if (!players.length) return [];
    const order = SEAT_ORDER[players.length] || [];
    return order.map((offset) => players[(selfIndex + offset + 1) % players.length]);
  }, [players, selfIndex]);

  const isYourTurn = Boolean(selfMeta?.isTurn) && view?.status === 'playing';
  const hand = self?.hand || [];
  const drawnCard = hand.find((c) => c.id === view?.drawnCardId);
  const drawnPlayable = Boolean(drawnCard && selfMeta?.legalCardIds?.includes(drawnCard.id));
  const canDraw = Boolean(selfMeta?.canDraw) && isYourTurn && !busy;
  const canPass = Boolean(selfMeta?.canPass) && isYourTurn && !busy;
  const canUno = Boolean(selfMeta?.canCallUno) && Boolean(self) && isYourTurn;
  const unoCalled = Boolean(self?.unoDeclared);
  const canChallenge = Boolean(view?.challengeWindow?.canChallenge);
  const clock = useTurnClock(turnSeconds, view?.turnStartedAt, view?.status, isYourTurn);

  const hint = (() => {
    if (view?.status !== 'playing') return 'Round complete — check the result.';
    if (canPass && !drawnPlayable) return 'Drawn card held. Keep it and pass.';
    if (canPass && drawnPlayable) return 'Play the drawn card, or pass.';
    if (selfMeta?.canDraw && isYourTurn) return 'Match the colour or number — or draw.';
    if (!isYourTurn) return `${turnPlayer?.name || 'Rival'} is on the clock.`;
    return 'Tap a glowing card to play it.';
  })();

  const copyCode = async () => {
    if (!room?.code) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      onCopyCode?.();
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard unavailable */ }
  };

  const fxLabel = (() => {
    if (!fx) return null;
    const key = String(fx.card?.value ?? fx.type ?? '');
    const labels = {
      draw2: '+2', wild4: '+4', skip: 'SKIP', reverse: 'REVERSE', wild: 'WILD',
      uno: 'UNO!', uno_penalty: 'CAUGHT!', challenge: 'CHALLENGE',
      challenge_win: 'WON', challenge_fail: '+2', deal: 'DEAL', round_start: 'NEW ROUND',
    };
    return labels[key] || key.replace(/_/g, ' ').toUpperCase();
  })();

  return (
    <div className={`mgame ${isYourTurn ? 'is-your-turn' : ''} ${mode === 'online' ? 'is-online' : ''}`}>
      <div className="mgame__glow" aria-hidden="true" />
      <div className="mgame__grid" aria-hidden="true" />

      <header className="mgame__top">
        <span className="mgame__mark">YK</span>
        <div className="mgame__top-meta">
          <b>{MODE_LABEL[mode] || mode}</b>
          <span>ROUND {view?.roundNumber ?? 1} · {view?.targetScore ?? 500} PTS</span>
        </div>
        <div className="mgame__score">
          <span>{self?.avatar || '◈'}</span>
          <b>{self?.score ?? 0}</b>
        </div>
        <button type="button" className="mgame__icon-btn" onClick={() => setSettingsOpen((v) => !v)} aria-label="Table settings" aria-expanded={settingsOpen}>
          <GearIcon />
        </button>
        <button type="button" className="mgame__icon-btn" onClick={toggleSound} aria-label={soundOn ? 'Mute sound' : 'Enable sound'}>
          <SoundIcon muted={!soundOn} />
        </button>
        <button type="button" className="mgame__icon-btn mgame__icon-btn--exit" onClick={onLeave} aria-label="Leave table">
          <ExitIcon />
        </button>

        <AnimatePresence>
          {settingsOpen && (
            <motion.div
              className="mgame__settings"
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
            >
              <div className="mgame__settings-row">
                <span>Sound FX</span>
                <button type="button" className={`toggle ${soundOn ? 'is-on' : ''}`} onClick={toggleSound} aria-pressed={soundOn}><i /></button>
              </div>
              <div className="mgame__settings-row">
                <span>Music</span>
                <button type="button" className={`toggle ${musicOn ? 'is-on' : ''}`} onClick={toggleMusic} aria-pressed={musicOn}><i /></button>
              </div>
              <label className="mgame__settings-volume">
                <span>Volume</span>
                <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
              </label>
              <button type="button" className="mgame__settings-close" onClick={() => setSettingsOpen(false)}>CLOSE</button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {room?.code && (
        <button type="button" className="mgame__room" onClick={copyCode}>
          <span>PRIVATE ROOM</span>
          <b>{room.code}</b>
          <em>{copied ? 'COPIED' : 'TAP TO COPY'}</em>
        </button>
      )}

      <section className="mgame__rivals" aria-label="Opponents">
        {rivals.map((player) => {
          const isTurn = view?.turnPlayerId === player.id && view?.status === 'playing';
          const vulnerable = view?.unoVulnerable === player.id;
          return (
            <div
              key={player.id}
              className={`mgame__rival ${isTurn ? 'is-turn' : ''} ${vulnerable ? 'is-vulnerable' : ''} ${player.connected === false ? 'is-off' : ''}`}
              style={{ '--accent': `var(--${player.color || 'purple'})` }}
            >
              <span className="mgame__rival-avatar">{player.avatar || '✦'}</span>
              <span className="mgame__rival-info">
                <b>{player.name}</b>
                <em>{player.handCount} cards · {player.score ?? 0} pts</em>
              </span>
              {vulnerable && (
                <button type="button" className="mgame__catch" onClick={() => onCatchUno?.(player.id)}>CATCH</button>
              )}
              {isTurn && <span className="mgame__rival-pulse" aria-hidden="true" />}
            </div>
          );
        })}
      </section>

      <main className="mgame__field">
        <div className="mgame__status">
          <span className="mgame__status-kicker">
            <i /> {view?.status === 'playing' ? (isYourTurn ? 'TURN ACTIVE' : 'RIVAL TURN') : 'ROUND OVER'}
          </span>
          <b className={isYourTurn ? 'is-you' : ''}>
            {view?.status === 'playing'
              ? (isYourTurn ? 'YOUR MOVE' : `${turnPlayer?.name || 'RIVAL'} IS UP`)
              : 'ROUND COMPLETE'}
          </b>
        </div>

        <div className="mgame__piles">
          <button
            type="button"
            className="mgame__deck"
            onClick={onDraw}
            disabled={!canDraw}
            aria-label={`Draw pile, ${view?.deckCount ?? 0} cards`}
          >
            <span className="mgame__deck-stack" aria-hidden="true"><i /><i /><i /></span>
            <span className="mgame__deck-count">{view?.deckCount ?? 0}</span>
            <span className="mgame__deck-label">DRAW</span>
          </button>

          <div className="mgame__discard-wrap" aria-label="Discard pile">
            <AnimatePresence mode="popLayout">
              {view?.lastCard && (
                <motion.div
                  key={view.lastCard.id}
                  className="mgame__discard"
                  initial={{ opacity: 0, scale: 0.65, rotate: -16, y: -30 }}
                  animate={{ opacity: 1, scale: 1, rotate: 3, y: 0 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                >
                  <PlayingCard color={view.lastCard.color} value={view.lastCard.value} size="lg" />
                </motion.div>
              )}
            </AnimatePresence>
            {view?.currentColor && (
              <span className="mgame__color" data-color={view.currentColor}>
                <i /> {COLOR_LABEL[view.currentColor] || view.currentColor}
              </span>
            )}
          </div>
        </div>

        <div className="mgame__field-chips">
          <span className={`mgame__chip mgame__chip--dir ${view?.direction === -1 ? 'is-reverse' : ''}`}>
            <b>{view?.direction === -1 ? '↺' : '↻'}</b>
            {view?.direction === -1 ? 'REVERSE' : 'FORWARD'}
          </span>
          {clock && (
            <span className={`mgame__chip mgame__chip--timer ${clock.urgent ? 'is-urgent' : ''}`}>
              <svg viewBox="0 0 36 36" aria-hidden="true">
                <circle cx="18" cy="18" r="15" className="mgame__timer-track" />
                <circle cx="18" cy="18" r="15" className="mgame__timer-bar" style={{ strokeDasharray: `${clock.ratio * 94.25} 94.25` }} />
              </svg>
              {clock.remaining}s
            </span>
          )}
          <span className="mgame__chip mgame__chip--deck">{view?.deckCount ?? 0} IN DECK</span>
        </div>

        <AnimatePresence>
          {view?.challengeWindow && (canChallenge || view.challengeWindow.targetId) && (
            <motion.div className="mgame__challenge" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
              <div>
                <strong>WILD DRAW FOUR</strong>
                <span>{canChallenge ? 'Challenge the +4, or accept it?' : 'Challenge window open.'}</span>
              </div>
              {canChallenge && (
                <div className="mgame__challenge-actions">
                  <button type="button" className="btn btn-sm btn-cyan" onClick={onChallenge}>CHALLENGE</button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={onDismissChallenge}>ACCEPT +4</button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {feed.length > 0 && (
          <div className="mgame__feed" aria-live="polite">
            {feed.slice(0, 1).map((entry) => <span key={entry.id}>{entry.text}</span>)}
          </div>
        )}
      </main>

      <section className="mgame__actions" aria-label="Game actions">
        <div className="mgame__action-row">
          {canPass ? (
            <>
              <button type="button" className="mgame__action mgame__action--ghost" onClick={onPass} disabled={!canPass}>
                KEEP &amp; PASS
              </button>
              {drawnPlayable && (
                <button type="button" className="mgame__action mgame__action--cyan" onClick={onPlayDrawn} disabled={busy}>
                  PLAY DRAWN
                </button>
              )}
            </>
          ) : (
            <button type="button" className="mgame__action mgame__action--draw" onClick={onDraw} disabled={!canDraw}>
              <span className="mgame__action-icon" aria-hidden="true">▤</span>
              DRAW CARD
            </button>
          )}
          <button
            type="button"
            className={`mgame__action mgame__action--uno ${canUno ? 'is-live' : ''}`}
            onClick={onUno}
            disabled={!canUno || busy}
            title={unoCalled ? 'UNO already called' : 'Call UNO with two or fewer cards'}
          >
            UNO{unoCalled && hand.length === 1 ? ' ✓' : '!'}
          </button>
        </div>
        <p className="mgame__hint"><i /> {hint}</p>
      </section>

      <div className="mgame__hand">
        <PlayerHand
          hand={hand}
          playableIds={selfMeta?.legalCardIds || []}
          canAct={isYourTurn}
          hasDrawn={Boolean(selfMeta?.canPass)}
          drawnCardId={view?.drawnCardId}
          onPlay={onPlay}
          busy={busy}
        />
      </div>

      <AnimatePresence>
        {error && (
          <motion.div className="mgame__toast" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} role="alert">
            <span>{error}</span>
            <button type="button" onClick={onClearError} aria-label="Dismiss error">✕</button>
          </motion.div>
        )}
      </AnimatePresence>

      {connection === 'reconnecting' && <div className="mgame__reconnect">RECONNECTING TO ARENA…</div>}

      <AnimatePresence>
        {fx && fxLabel && (
          <motion.div className="mgame__fx" initial={{ opacity: 0, scale: 0.65 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.18 }} aria-hidden="true">
            <b>{fxLabel}</b>
            <span>{fx.text || ''}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pendingWild && <ColorPicker card={pendingWild.card} onPick={onChooseColor} onCancel={onCancelWild} />}
        {showPass && mode === 'local' && <PassOverlay player={players.find((p) => p.id === view?.turnPlayerId) || self} onReveal={onReveal} />}
        {(view?.status === 'round_over' || view?.status === 'match_over') && (
          <GameOverModal
            view={view}
            selfId={selfId}
            mode={mode}
            isHost={isHost}
            rematchVotes={rematchVotes}
            humanCount={humanCount}
            busy={busy}
            onNextRound={onNextRound}
            onRestart={onRestart}
            onLeave={onLeave}
            onRematch={onRematch}
            onVoteRematch={onVoteRematch}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
