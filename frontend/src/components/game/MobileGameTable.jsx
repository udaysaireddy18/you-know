import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PlayingCard from './PlayingCard';
import MobileHand from './MobileHand';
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
const COLOR_LABEL = { red: 'RED', blue: 'BLUE', green: 'GREEN', yellow: 'YELLOW', wild: 'WILD' };
const COLOR_VAR = { red: '--red', blue: '--blue', green: '--green', yellow: '--amber', wild: '--purple' };
const FX_LABEL = {
  draw2: '+2',
  wild4: '+4',
  skip: 'SKIP',
  reverse: 'REVERSE',
  wild: 'WILD',
  uno: 'UNO!',
  uno_penalty: 'CAUGHT!',
  challenge: 'CHALLENGE',
  challenge_win: 'WON',
  challenge_fail: '+2',
  deal: 'DEAL',
  round_start: 'NEW ROUND',
  match_started: 'LIVE',
};
const FX_TONE = {
  draw2: 'magenta',
  wild4: 'magenta',
  wild: 'magenta',
  uno: 'cyan',
  uno_penalty: 'red',
  skip: 'amber',
  reverse: 'amber',
  challenge: 'cyan',
  challenge_win: 'green',
  challenge_fail: 'red',
};

function useTurnClock(turnSeconds, turnStartedAt, status) {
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
    };
  }, [now, turnSeconds, turnStartedAt]);
}

function useHaptics() {
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem('yk_haptics') !== 'false'; } catch { return true; }
  });

  useEffect(() => {
    try { localStorage.setItem('yk_haptics', String(enabled)); } catch { /* ignore */ }
  }, [enabled]);

  const buzz = useCallback((pattern = 10) => {
    if (!enabled) return;
    try {
      if (!navigator.userActivation?.hasBeenActive) return;
      navigator.vibrate?.(pattern);
    } catch { /* haptics unavailable */ }
  }, [enabled]);

  return { hapticsOn: enabled, toggleHaptics: () => setEnabled((value) => !value), buzz };
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0-4h-.09a1.7 1.7 0 0 0-1.51 1Z" />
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

function DrawIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="3" width="11" height="16" rx="2" opacity=".45" />
      <rect x="9" y="6" width="11" height="15" rx="2" />
      <path d="M14.5 17v-6M11.8 13.8l2.7-2.7 2.7 2.7" />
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
  onCopyCode,
}) {
  const { soundOn, musicOn, volume, toggleSound, toggleMusic, setVolume, playSound } = useSound();
  const { hapticsOn, toggleHaptics, buzz } = useHaptics();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [banner, setBanner] = useState(null);
  const [drawPulse, setDrawPulse] = useState(0);
  const previousTurn = useRef(null);
  const dealtRef = useRef(false);
  const tickRef = useRef(null);
  const resultRef = useRef(null);

  // Keep the phone awake while a live round is on screen.
  useEffect(() => {
    let lock = null;
    let disposed = false;
    const acquire = async () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock.request('screen');
      } catch { /* unsupported or denied — the match still works */ }
    };
    acquire();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !disposed) acquire();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisible);
      try { lock?.release?.(); } catch { /* ignore */ }
    };
  }, []);

  // Deal sound once when the table appears (after the start gesture unlocked audio).
  useEffect(() => {
    if (dealtRef.current) return;
    dealtRef.current = true;
    playSound('deal');
  }, [playSound]);

  const players = view?.players || [];
  const selfIndex = Math.max(0, players.findIndex((player) => player.id === selfId));
  const self = players[selfIndex];
  const turnPlayer = players.find((player) => player.id === view?.turnPlayerId);
  const turnIndex = players.findIndex((player) => player.id === view?.turnPlayerId);
  const direction = view?.direction === -1 ? -1 : 1;
  const nextPlayer = turnIndex >= 0 && players.length
    ? players[(turnIndex + direction + players.length) % players.length]
    : null;
  const rivals = useMemo(() => {
    if (!players.length) return [];
    const order = SEAT_ORDER[players.length] || [];
    return order.map((offset) => {
      const index = (selfIndex + offset + 1) % players.length;
      return { player: players[index], offset, index };
    });
  }, [players, selfIndex]);

  const isYourTurn = Boolean(selfMeta?.isTurn) && view?.status === 'playing';
  const hand = self?.hand || [];
  const drawnCard = hand.find((card) => card.id === view?.drawnCardId);
  const drawnPlayable = Boolean(drawnCard && selfMeta?.legalCardIds?.includes(drawnCard.id));
  const canDraw = Boolean(selfMeta?.canDraw) && isYourTurn && !busy;
  const canPass = Boolean(selfMeta?.canPass) && isYourTurn && !busy;
  const canUno = Boolean(selfMeta?.canCallUno) && Boolean(self) && isYourTurn;
  const unoCalled = Boolean(self?.unoDeclared);
  const canChallenge = Boolean(view?.challengeWindow?.canChallenge);
  const clock = useTurnClock(turnSeconds, view?.turnStartedAt, view?.status);
  const activeColor = view?.currentColor || view?.lastCard?.color || 'wild';
  const accent = COLOR_VAR[activeColor] || '--purple';

  const hint = (() => {
    if (view?.status !== 'playing') return 'Round complete — check the result.';
    if (canPass && !drawnPlayable) return 'Card kept. Pass the turn to continue.';
    if (canPass && drawnPlayable) return 'Play the drawn card, or keep it and pass.';
    if (selfMeta?.canDraw && isYourTurn) return 'Match the colour or number — or draw.';
    if (!isYourTurn) {
      return `${turnPlayer?.name || 'Rival'} is playing${nextPlayer ? ` · ${nextPlayer.name} is next` : ''}.`;
    }
    return 'Tap a glowing card to play it.';
  })();

  const feedEntry = feed?.[0] || (view?.log?.length ? view.log[view.log.length - 1] : null);
  const feedText = feedEntry?.text || 'The table is live.';
  const feedKey = feedEntry?.id || feedText;

  const fxKey = String(fx?.card?.value ?? fx?.type ?? '');
  // Only special moments get the full-screen callout. Normal cards animate
  // through the discard pile and ticker, so they never interrupt the hand.
  const fxLabel = fx ? (FX_LABEL[fxKey] || FX_LABEL[fx.type] || null) : null;
  const fxTone = fx
    ? (FX_TONE[fxKey] || FX_TONE[fx.type] || (fx.type === 'uno' ? 'cyan' : 'magenta'))
    : 'cyan';

  const discardFromRival = Boolean(fx?.playerId && fx.playerId !== selfId);
  const discardOrigin = discardFromRival
    ? { x: rivals.length > 1 ? -40 : 0, y: -56, rotate: -10 }
    : { x: 0, y: 64, rotate: 8 };

  useEffect(() => {
    const turnId = view?.turnPlayerId;
    if (view?.status !== 'playing' || !turnId) {
      previousTurn.current = null;
      setBanner(null);
      return undefined;
    }
    if (previousTurn.current === turnId) return undefined;
    previousTurn.current = turnId;
    tickRef.current = null;
    const player = players.find((entry) => entry.id === turnId);
    const yours = turnId === selfId;
    // Rival turns are already obvious from the seat rail. Only announce your
    // own turn so the table doesn't flash a banner between every action.
    if (!yours) {
      setBanner(null);
      return undefined;
    }
    setBanner({
      id: `${turnId}_${Date.now()}`,
      name: player?.name || 'Rival',
      yours,
    });
    playSound('turn');
    buzz(yours ? [10, 22, 14] : 6);
    const timer = setTimeout(() => setBanner(null), 900);
    return () => clearTimeout(timer);
  }, [view?.turnPlayerId, view?.status, selfId, players, buzz, playSound]);

  // Online tables have a clock. Give the last five seconds a ticking pulse
  // so the player can feel the pressure without looking up.
  useEffect(() => {
    if (!clock || !isYourTurn || !clock.urgent) return;
    if (tickRef.current === clock.remaining) return;
    tickRef.current = clock.remaining;
    playSound('tick');
    buzz(5);
  }, [clock?.remaining, clock?.urgent, isYourTurn, playSound, buzz]);

  // Confirmation the round is done, with a bigger pattern for a match win.
  useEffect(() => {
    const status = view?.status;
    if (status !== 'round_over' && status !== 'match_over') {
      resultRef.current = null;
      return;
    }
    const key = `${status}_${view?.roundNumber}_${view?.matchWinnerId || ''}`;
    if (resultRef.current === key) return;
    resultRef.current = key;
    if (status === 'match_over') {
      const won = view?.matchWinnerId === selfId;
      buzz(won ? [24, 40, 24, 40, 90] : [80, 60, 80]);
    } else {
      buzz([18, 36, 18]);
    }
  }, [view?.status, view?.roundNumber, view?.matchWinnerId, selfId, buzz]);

  useEffect(() => {
    if (!fx) return;
    if (fx.type === 'uno' || fx.type === 'uno_penalty') buzz([18, 32, 18]);
    else if (fx.card?.value === 'draw2' || fx.card?.value === 'wild4') buzz([12, 28, 12]);
    else buzz(9);
  }, [fx?.id]);

  const copyCode = async () => {
    if (!room?.code) return;
    buzz(8);
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      onCopyCode?.();
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Some mobile browsers only expose the legacy copy path.
      try {
        const field = document.createElement('textarea');
        field.value = room.code;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        const done = document.execCommand('copy');
        field.remove();
        if (done) {
          setCopied(true);
          onCopyCode?.();
          setTimeout(() => setCopied(false), 1800);
        }
      } catch { /* clipboard unavailable */ }
    }
  };

  const openSettings = () => {
    buzz(7);
    setSettingsOpen((value) => !value);
  };

  const drawNow = () => {
    if (!canDraw) return;
    buzz(10);
    setDrawPulse((value) => value + 1);
    onDraw?.();
  };

  const playNow = (card) => {
    buzz(12);
    onPlay?.(card);
  };

  const passNow = () => {
    if (!canPass) return;
    buzz(8);
    onPass?.();
  };

  const unoNow = () => {
    if (!canUno || busy) return;
    buzz([20, 30, 20]);
    onUno?.();
  };

  return (
    <div
      className={`mgame ${isYourTurn ? 'is-your-turn' : ''} ${mode === 'online' ? 'is-online' : ''} ${busy ? 'is-busy' : ''}`}
      style={{ '--table-accent': `var(${accent})` }}
    >
      <div className="mgame__glow" aria-hidden="true" />
      <div className="mgame__grid" aria-hidden="true" />
      <div className="mgame__scan" aria-hidden="true" />

      <header className="mgame__top">
        <span className="mgame__mark">YK</span>
        <div className="mgame__top-meta">
          <b>{MODE_LABEL[mode] || mode}</b>
          {room?.code ? (
            <button type="button" className="mgame__code-inline" onClick={copyCode}>
              ROOM <b>{room.code}</b> · {copied ? 'COPIED' : 'COPY'}
            </button>
          ) : (
            <span>ROUND {view?.roundNumber ?? 1} · {view?.targetScore ?? 500} PTS</span>
          )}
        </div>
        <div className="mgame__score" aria-label={`Your score: ${self?.score ?? 0}`}>
          <span>{self?.avatar || '◈'}</span>
          <b>{self?.score ?? 0}</b>
        </div>
        <button type="button" className="mgame__icon-btn" onClick={openSettings} aria-label="Table settings" aria-expanded={settingsOpen}>
          <GearIcon />
        </button>
        <button type="button" className="mgame__icon-btn mgame__icon-btn--exit" onClick={onLeave} aria-label="Leave table">
          <ExitIcon />
        </button>
      </header>

      <section className="mgame__rivals" aria-label="Opponents">
        {rivals.map(({ player, offset, index }) => {
          const isTurn = view?.turnPlayerId === player.id && view?.status === 'playing';
          const isNext = !isTurn && nextPlayer?.id === player.id && view?.status === 'playing';
          const vulnerable = view?.unoVulnerable === player.id;
          const status = vulnerable ? 'NO UNO!'
            : isTurn ? (player.isAI ? 'THINKING…' : 'ON THE CLOCK')
              : isNext ? 'NEXT UP'
                : player.handCount <= 2 ? 'UNO!'
                  : `${player.score ?? 0} PTS`;
          return (
            <motion.div
              key={player.id}
              className={`mgame__rival ${isTurn ? 'is-turn' : ''} ${isNext ? 'is-next' : ''} ${vulnerable ? 'is-vulnerable' : ''} ${player.connected === false ? 'is-off' : ''}`}
              style={{ '--accent': `var(--${player.color || 'purple'})` }}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: offset * 0.03 }}
            >
              <span className="mgame__rival-seat">{String(index + 1).padStart(2, '0')}</span>
              <span className="mgame__rival-avatar">
                {player.avatar || '✦'}
                <b className="mgame__rival-count">{player.handCount}</b>
              </span>
              <span className="mgame__rival-info">
                <b>{player.name}</b>
                <em className={isNext || vulnerable || player.handCount <= 2 ? 'is-alert' : ''}>{status}</em>
              </span>
              {vulnerable && (
                <button type="button" className="mgame__catch" onClick={() => { buzz(10); onCatchUno?.(player.id); }}>CATCH</button>
              )}
              {isTurn && <span className="mgame__rival-pulse" aria-hidden="true" />}
              {isTurn && clock && (
                <span className="mgame__rival-timer" aria-hidden="true">
                  <i style={{ transform: `scaleX(${clock.ratio})` }} />
                </span>
              )}
            </motion.div>
          );
        })}
      </section>

      <motion.main
        className="mgame__field"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className="mgame__field-aura" aria-hidden="true" />
        <span className="mgame__field-ring" aria-hidden="true" />
        <span className={`mgame__veil ${isYourTurn ? 'is-you' : ''}`} aria-hidden="true">
          {view?.status !== 'playing'
            ? 'ROUND OVER'
            : isYourTurn
              ? 'YOUR MOVE'
              : `${(turnPlayer?.name || 'RIVAL').toUpperCase()}'S TURN`}
        </span>

        <div className="mgame__status">
          <span className="mgame__status-kicker">
            <i /> {view?.status === 'playing'
              ? `ROUND ${view?.roundNumber ?? 1} · TURN ${view?.turnCount ?? 0}`
              : 'ROUND OVER'}
          </span>
          <b className={isYourTurn ? 'is-you' : ''}>
            {view?.status === 'playing'
              ? (isYourTurn ? 'YOUR MOVE' : `${(turnPlayer?.name || 'Rival').toUpperCase()}'S TURN`)
              : 'ROUND COMPLETE'}
          </b>
        </div>

        <AnimatePresence>
          {banner && isYourTurn && (
            <motion.div
              key={banner.id}
              className={`mgame__turnbanner ${banner.yours ? 'is-you' : ''}`}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              aria-hidden="true"
            >
              <span className="mgame__turnbanner-line" />
              <b>{banner.yours ? 'YOUR TURN' : banner.name}</b>
              <em>{banner.yours ? 'PLAY A CARD OR DRAW' : 'WATCHING THE TABLE'}</em>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mgame__piles">
          <motion.button
            type="button"
            className="mgame__deck"
            onClick={drawNow}
            disabled={!canDraw}
            aria-label={`Draw pile, ${view?.deckCount ?? 0} cards`}
            whileTap={canDraw ? { scale: 0.94 } : undefined}
          >
            <span className="mgame__deck-halo" aria-hidden="true" />
            <span className="mgame__deck-stack" aria-hidden="true">
              <i className="mgame__deck-layer is-one" />
              <i className="mgame__deck-layer is-two" />
              <PlayingCard faceDown size="sm" className="mgame__deck-card" />
            </span>
            <span key={view?.deckCount} className="mgame__deck-count">{view?.deckCount ?? 0}</span>
            <span className="mgame__deck-label">DRAW</span>
            {drawPulse > 0 && (
              <span key={drawPulse} className="mgame__deck-burst" aria-hidden="true" />
            )}
          </motion.button>

          <div className="mgame__discard-wrap" aria-label={`Discard pile. Active colour ${COLOR_LABEL[activeColor] || activeColor}`}>
            <span className="mgame__discard-aura" data-color={activeColor} aria-hidden="true" />
            <AnimatePresence mode="popLayout">
              {view?.lastCard && (
                <motion.div
                  key={view.lastCard.id}
                  className="mgame__discard"
                  initial={{ opacity: 0, scale: 0.8, ...discardOrigin }}
                  animate={{ opacity: 1, scale: 1, x: 0, y: 0, rotate: 2.5 }}
                  exit={{ opacity: 0, scale: 0.9, rotate: -6 }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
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

        </div>

        <div className="mgame__ticker" aria-live="polite">
          <span className="mgame__ticker-dot" aria-hidden="true" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={feedKey}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {feedText}
            </motion.span>
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {view?.challengeWindow && (canChallenge || view.challengeWindow.targetId) && (
            <motion.div className="mgame__challenge" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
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
      </motion.main>

      <section className="mgame__actions" aria-label="Game actions">
        <div className="mgame__action-row">
          {canPass ? (
            <>
              <motion.button type="button" className="mgame__action mgame__action--ghost" onClick={passNow} disabled={!canPass} whileTap={{ scale: 0.96 }}>
                KEEP &amp; PASS
              </motion.button>
              {drawnPlayable && (
                <motion.button type="button" className="mgame__action mgame__action--cyan" onClick={() => { buzz(12); onPlayDrawn?.(); }} disabled={busy} whileTap={{ scale: 0.96 }}>
                  PLAY DRAWN
                </motion.button>
              )}
            </>
          ) : (
            <motion.button type="button" className="mgame__action mgame__action--draw" onClick={drawNow} disabled={!canDraw} whileTap={canDraw ? { scale: 0.96 } : undefined}>
              <span className="mgame__action-icon" aria-hidden="true"><DrawIcon /></span>
              {isYourTurn ? 'DRAW CARD' : 'WAITING'}
            </motion.button>
          )}
          <motion.button
            type="button"
            className={`mgame__action mgame__action--uno ${canUno ? 'is-live' : ''}`}
            onClick={unoNow}
            disabled={!canUno || busy}
            whileTap={canUno ? { scale: 0.93 } : undefined}
            title={unoCalled ? 'UNO already called' : 'Call UNO with two or fewer cards'}
          >
            UNO{unoCalled && hand.length === 1 ? ' ✓' : '!'}
          </motion.button>
        </div>
        <p className="mgame__hint"><i /> {hint}</p>
      </section>

      <motion.div
        className="mgame__hand"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
      >
        <MobileHand
          hand={hand}
          playableIds={selfMeta?.legalCardIds || []}
          canAct={isYourTurn}
          hasDrawn={Boolean(selfMeta?.canPass)}
          drawnCardId={view?.drawnCardId}
          onPlay={playNow}
          onReject={() => { playSound('reject'); buzz([12, 28, 12]); }}
          busy={busy}
        />
      </motion.div>

      <AnimatePresence>
        {error && (
          <motion.div className="mgame__toast" initial={{ opacity: 0, y: 18, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.96 }} role="alert">
            <span>{error}</span>
            <button type="button" onClick={onClearError} aria-label="Dismiss error">✕</button>
          </motion.div>
        )}
      </AnimatePresence>

      {connection === 'reconnecting' && (
        <div className="mgame__reconnect">
          <i aria-hidden="true" /> RECONNECTING TO ARENA…
        </div>
      )}

      <AnimatePresence>
        {fx && fxLabel && (
          <motion.div
            className="mgame__fx"
            data-tone={fxTone}
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.16 }}
            transition={{ type: 'spring', stiffness: 240, damping: 20 }}
            aria-hidden="true"
          >
            <span className="mgame__fx-ring" />
            <span className="mgame__fx-ring is-two" />
            <div className="mgame__fx-core">
              <b>{fxLabel}</b>
              <span>{fx.text || ''}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {settingsOpen && (
          <>
            <motion.button
              type="button"
              className="mgame__scrim"
              onClick={() => setSettingsOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-label="Close settings"
            />
            <motion.div
              className="mgame__sheet"
              role="dialog"
              aria-label="Table settings"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            >
              <span className="mgame__sheet-grab" aria-hidden="true" />
              <div className="mgame__sheet-head">
                <div>
                  <span>TABLE CONTROL</span>
                  <b>SETTINGS</b>
                </div>
                <button type="button" onClick={() => setSettingsOpen(false)} aria-label="Close settings">✕</button>
              </div>
              <div className="mgame__sheet-row">
                <span><b>Sound FX</b><em>Cards, turns and callouts</em></span>
                <button type="button" className={`toggle ${soundOn ? 'is-on' : ''}`} onClick={toggleSound} aria-pressed={soundOn}><i /></button>
              </div>
              <div className="mgame__sheet-row">
                <span><b>Music</b><em>Ambient arena loop</em></span>
                <button type="button" className={`toggle ${musicOn ? 'is-on' : ''}`} onClick={toggleMusic} aria-pressed={musicOn}><i /></button>
              </div>
              <div className="mgame__sheet-row">
                <span><b>Haptics</b><em>Touch feedback on plays</em></span>
                <button type="button" className={`toggle ${hapticsOn ? 'is-on' : ''}`} onClick={toggleHaptics} aria-pressed={hapticsOn}><i /></button>
              </div>
              <label className="mgame__sheet-volume">
                <span>VOLUME <b>{Math.round(volume * 100)}%</b></span>
                <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />
              </label>
              <button type="button" className="mgame__sheet-leave" onClick={onLeave}>LEAVE TABLE</button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pendingWild && <ColorPicker card={pendingWild.card} onPick={onChooseColor} onCancel={onCancelWild} />}
        {showPass && mode === 'local' && <PassOverlay player={players.find((player) => player.id === view?.turnPlayerId) || self} onReveal={onReveal} />}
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
