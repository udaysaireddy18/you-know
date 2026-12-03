import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Logo from '../brand/Logo';
import { useSound } from '../../context/SoundContext';
import OpponentSeat from './OpponentSeat';
import TableCenter from './TableCenter';
import PlayerHand from './PlayerHand';
import ColorPicker from './ColorPicker';
import PassOverlay from './PassOverlay';
import GameOverModal from './GameOverModal';
import MobileGameTable from './MobileGameTable';
import useIsMobile from '../../hooks/useIsMobile';

const SEAT_LAYOUT = {
  2: ['top'],
  3: ['left', 'right'],
  4: ['left', 'top', 'right'],
};

const SPECIAL_FX = {
  draw2: { label: '+2', tone: 'cyan', sub: 'DRAW TWO' },
  wild4: { label: '+4', tone: 'magenta', sub: 'WILD DRAW FOUR' },
  skip: { label: 'SKIP', tone: 'amber', sub: 'TURN DENIED' },
  reverse: { label: 'REVERSE', tone: 'purple', sub: 'DIRECTION FLIPPED' },
  wild: { label: 'WILD', tone: 'magenta', sub: 'COLOUR SHIFT' },
  uno: { label: 'UNO!', tone: 'red', sub: 'ONE CARD LEFT' },
  uno_penalty: { label: 'CAUGHT!', tone: 'red', sub: 'UNO PENALTY' },
  challenge: { label: 'CHALLENGE', tone: 'cyan', sub: 'WILD DRAW FOUR' },
  challenge_fail: { label: 'CHALLENGE LOST', tone: 'red', sub: '+2 EXTRA' },
  challenge_win: { label: 'CHALLENGE WON', tone: 'green', sub: 'BLUFF PUNISHED' },
  deal: { label: 'DEAL', tone: 'purple', sub: 'CARDS IN PLAY' },
  round_start: { label: 'ROUND', tone: 'purple', sub: 'NEW HAND' },
  match_started: { label: 'LIVE', tone: 'green', sub: 'MATCH STARTED' },
};

const MODE_LABEL = { single: 'Solo arena', local: 'Local pass & play', online: 'Online match' };

function SoundIcon({ muted }) {
  return muted ? (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="m22 9-6 6M16 9l6 6" />
    </svg>
  ) : (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" />
    </svg>
  );
}

export default function GameTable({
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
  const [intro, setIntro] = useState(true);
  const isMobile = useIsMobile();
  const fxTimer = useRef(null);

  const players = view?.players || [];
  const selfIndex = useMemo(
    () => Math.max(0, players.findIndex((p) => p.id === selfId)),
    [players, selfId],
  );
  const seats = useMemo(() => {
    if (!players.length) return [];
    const layout = SEAT_LAYOUT[players.length] || [];
    return layout.map((position, i) => {
      const player = players[(selfIndex + i + 1) % players.length];
      return { player, position };
    });
  }, [players, selfIndex]);

  const self = players[selfIndex];
  const turnPlayer = players.find((p) => p.id === view?.turnPlayerId);
  const challengePlayer = view?.challengeWindow
    ? players.find((p) => p.id === view.challengeWindow.targetId)
    : null;
  const isYourTurn = Boolean(selfMeta?.isTurn) && view?.status === 'playing';
  const hand = self?.hand || [];
  const drawnCard = hand.find((c) => c.id === view?.drawnCardId);
  const drawnPlayable = Boolean(drawnCard && selfMeta?.legalCardIds?.includes(drawnCard.id));
  const canDraw = Boolean(selfMeta?.canDraw) && isYourTurn && !busy;
  const canPass = Boolean(selfMeta?.canPass) && isYourTurn && !busy;
  const canUno = Boolean(selfMeta?.canCallUno) && Boolean(self) && isYourTurn;
  const unoCalled = Boolean(self?.unoDeclared);

  useEffect(() => {
    document.title = view ? `Round ${view.roundNumber} — YOU KNOW` : 'Live table — YOU KNOW';
  }, [view?.roundNumber]);

  useEffect(() => {
    const t = setTimeout(() => setIntro(false), 1600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!fx) return undefined;
    const label = SPECIAL_FX[fx.card?.value] || SPECIAL_FX[fx.type];
    if (!label) return undefined;
    if (fxTimer.current) clearTimeout(fxTimer.current);
    fxTimer.current = setTimeout(() => onClearFx?.(), 1450);
    return () => {
      if (fxTimer.current) clearTimeout(fxTimer.current);
    };
  }, [fx, onClearFx]);

  // Keyboard shortcuts keep the table fast for desktop players.
  useEffect(() => {
    if (isMobile) return undefined;
    const onKey = (e) => {
      if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'd' && canDraw) { e.preventDefault(); onDraw(); }
      else if (k === 'p' && canPass) { e.preventDefault(); onPass(); }
      else if (k === 'u' && canUno) { e.preventDefault(); onUno(); }
      else if (k === 'escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canDraw, canPass, canUno, onDraw, onPass, onUno, isMobile]);

  const copyCode = async () => {
    if (!room?.code) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      onCopyCode?.();
    } catch { /* clipboard unavailable */ }
  };

  const hint = (() => {
    if (view?.status !== 'playing') return 'Round complete — check the scoreboard.';
    if (canPass && !drawnPlayable) return 'You drew a card. Keep it and pass the turn.';
    if (canPass && drawnPlayable) return 'Play the drawn card, or keep it and pass.';
    if (selfMeta?.canDraw && isYourTurn) return 'No move? Draw a card and see what the deck gives you.';
    if (!isYourTurn) return `${turnPlayer?.name || 'A rival'} is on the clock. Watch the table.`;
    return 'Pick a matching card, or draw from the pile.';
  })();

  const specialFx = fx ? (SPECIAL_FX[fx.card?.value] || SPECIAL_FX[fx.type]) : null;
  const feedItems = (feed && feed.length ? feed : [...(view?.log || [])].reverse()).slice(0, 4);

  // Phones get a purpose-built touch table instead of the desktop HUD scaled down.
  if (isMobile) {
    return (
      <MobileGameTable
        view={view}
        selfId={selfId}
        selfMeta={selfMeta}
        mode={mode}
        room={room}
        turnSeconds={turnSeconds}
        connection={connection}
        busy={busy}
        error={error}
        fx={fx}
        feed={feed}
        isHost={isHost}
        rematchVotes={rematchVotes}
        humanCount={humanCount}
        showPass={showPass}
        onReveal={onReveal}
        onPlay={onPlay}
        onPlayDrawn={onPlayDrawn}
        onDraw={onDraw}
        onPass={onPass}
        onUno={onUno}
        onCatchUno={onCatchUno}
        onChallenge={onChallenge}
        onDismissChallenge={onDismissChallenge}
        onChooseColor={onChooseColor}
        onCancelWild={onCancelWild}
        pendingWild={pendingWild}
        onNextRound={onNextRound}
        onRestart={onRestart}
        onLeave={onLeave}
        onRematch={onRematch}
        onVoteRematch={onVoteRematch}
        onClearError={onClearError}
        onClearFx={onClearFx}
        onCopyCode={onCopyCode}
      />
    );
  }

  return (
    <div className={`game ${mode === 'online' ? 'game--online' : ''}`}>
      <div className="game__aurora" aria-hidden="true" />
      <div className="game__grid" aria-hidden="true" />

      <header className="gamebar">
        <Link to="/" className="gamebar__brand" aria-label="YOU KNOW home">
          <Logo size={32} wordmark={false} />
          <span className="gamebar__wordmark font-display">YOU <b>KNOW</b></span>
        </Link>

        <div className="gamebar__meta">
          <span className="badge gamebar__mode">
            <i className={`gamebar__mode-dot ${connection === 'reconnecting' ? 'is-warn' : ''}`} />
            {MODE_LABEL[mode] || mode}
          </span>
          {room?.code && (
            <button type="button" className="gamebar__code" onClick={copyCode} title="Copy room code">
              <span>ROOM</span>
              <b>{room.code}</b>
              <em>{copied ? 'COPIED' : 'COPY'}</em>
            </button>
          )}
          <span className="gamebar__stat">ROUND <b>{view?.roundNumber ?? 1}</b></span>
          <span className="gamebar__stat">TARGET <b>{view?.targetScore ?? 500}</b></span>
        </div>

        <div className="gamebar__actions">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleSound}
            aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
            title={soundOn ? 'Sound on' : 'Sound off'}
          >
            <SoundIcon muted={!soundOn} />
          </button>
          <button
            type="button"
            className={`icon-btn ${settingsOpen ? 'is-active' : ''}`}
            onClick={() => setSettingsOpen((v) => !v)}
            aria-label="Table settings"
            aria-expanded={settingsOpen}
            title="Settings"
          >
            <GearIcon />
          </button>
          <button type="button" className="btn btn-sm btn-ghost gamebar__leave" onClick={onLeave}>
            Leave
          </button>
        </div>

        <AnimatePresence>
          {settingsOpen && (
            <motion.div
              className="game-settings glass"
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
            >
              <div className="game-settings__row">
                <span>Sound effects</span>
                <button type="button" className={`toggle ${soundOn ? 'is-on' : ''}`} onClick={toggleSound} aria-pressed={soundOn}>
                  <i />
                </button>
              </div>
              <div className="game-settings__row">
                <span>Ambient music</span>
                <button type="button" className={`toggle ${musicOn ? 'is-on' : ''}`} onClick={toggleMusic} aria-pressed={musicOn}>
                  <i />
                </button>
              </div>
              <label className="game-settings__row game-settings__volume">
                <span>Volume</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                />
              </label>
              <div className="game-settings__keys">
                <span><kbd>D</kbd> draw</span>
                <span><kbd>P</kbd> pass</span>
                <span><kbd>U</kbd> UNO</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <section className="matchhud" aria-label="Match scoreboard">
        <div className="matchhud__label">
          <span>LIVE MATCH</span>
          <b>ROUND {view?.roundNumber ?? 1}</b>
        </div>
        <div className="matchhud__players">
          {players.map((player) => (
            <div
              key={player.id}
              className={`matchhud__player ${player.id === selfId ? 'is-self' : ''} ${view?.turnPlayerId === player.id && view?.status === 'playing' ? 'is-turn' : ''} ${player.connected === false ? 'is-off' : ''}`}
              style={{ '--accent': `var(--${player.color || 'purple'})` }}
              title={`${player.name} — ${player.score} pts`}
            >
              <span className="matchhud__dot" />
              <span className="matchhud__name">{player.name}</span>
              <b>{player.handCount}</b><em>cards</em>
            </div>
          ))}
        </div>
        <div className="matchhud__target">
          TARGET <b>{view?.targetScore ?? 500}</b>
        </div>
      </section>

      <main className="game__stage">
        <div className="game__table">
          <div className="game__table-glow" aria-hidden="true" />
          <div className="arena">
            <div className="arena__table" aria-hidden="true" />
            <div className="arena__axis" aria-hidden="true" />
            {seats.map(({ player, position }) => (
              <OpponentSeat
                key={player.id}
                player={{
                  ...player,
                  vulnerable: view?.unoVulnerable === player.id,
                }}
                position={position}
                isTurn={view?.turnPlayerId === player.id && view?.status === 'playing'}
                direction={view?.direction}
                onCatchUno={() => onCatchUno?.(player.id)}
              />
            ))}

            <TableCenter
              lastCard={view?.lastCard}
              currentColor={view?.currentColor}
              direction={view?.direction ?? 1}
              deckCount={view?.deckCount ?? 0}
              turnPlayer={turnPlayer}
              isYourTurn={isYourTurn}
              status={view?.status}
              turnStartedAt={view?.turnStartedAt}
              turnSeconds={turnSeconds}
              challengeWindow={view?.challengeWindow}
              isChallengeTarget={Boolean(view?.challengeWindow?.canChallenge)}
              onChallenge={onChallenge}
              onDismissChallenge={view?.challengeWindow?.canChallenge ? onDismissChallenge : null}
            />

            <div className={`self-seat ${isYourTurn ? 'is-turn' : ''}`}>
              <div className="self-seat__panel glass">
                <div className="self-seat__avatar" data-color={self?.color || 'purple'}>{self?.avatar || '◈'}</div>
                <div className="self-seat__meta">
                  <span className="self-seat__name">
                    {self?.name || 'You'}
                    <em>YOU</em>
                  </span>
                  <span className="self-seat__sub">
                    <b>{self?.score ?? 0}</b> pts
                    {isYourTurn && <span className="self-seat__turn">YOUR TURN</span>}
                  </span>
                </div>
                {unoCalled && hand.length === 1 && <span className="self-seat__uno">UNO ✓</span>}
              </div>
            </div>
          </div>
        </div>

        <div className="game__dock">
          <div className="game__controls">
            <div className="game__control-head">
              <span className="game__control-led" />
              COMMAND DECK <b>{isYourTurn ? 'YOUR TURN' : 'STANDBY'}</b>
              <em>{hand.length} IN HAND</em>
            </div>
            <div className="game__control-main">
              {selfMeta?.canPass ? (
                <>
                  <button type="button" className="btn btn-ghost" onClick={onPass} disabled={!canPass}>
                    Keep &amp; pass
                  </button>
                  {drawnPlayable && (
                    <button type="button" className="btn btn-cyan" onClick={onPlayDrawn} disabled={busy}>
                      Play drawn card
                    </button>
                  )}
                </>
              ) : (
                <button type="button" className="btn btn-cyan" onClick={onDraw} disabled={!canDraw}>
                  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4" y="3.5" width="12" height="17" rx="2.2" />
                    <path d="M8 7h4M8 10h4" />
                    <path d="M17 6.5h1.5A1.5 1.5 0 0 1 20 8v11a1.5 1.5 0 0 1-1.5 1.5H10" opacity=".7" />
                  </svg>
                  Draw card <kbd>D</kbd>
                </button>
              )}

              <button
                type="button"
                className={`btn btn-uno ${canUno ? 'is-live' : ''}`}
                onClick={onUno}
                disabled={!canUno || busy}
                title={unoCalled ? 'UNO already called' : 'Call UNO with two or fewer cards'}
              >
                UNO!
              </button>

              {view?.unoVulnerable && view.unoVulnerable !== selfId && (
                <span className="game__catch-note">
                  {players.find((p) => p.id === view.unoVulnerable)?.name} missed UNO — use CATCH on their seat.
                </span>
              )}
            </div>
            <p className="game__hint">
              <span className="game__hint-dot" />
              {hint}
            </p>
          </div>

          <div className="game__feed" aria-live="polite">
            {feedItems.length ? feedItems.map((entry) => (
              <div key={entry.id} className={`feedline feedline--${entry.type}`}>
                <span>{entry.text}</span>
              </div>
            )) : (
              <div className="feedline"><span>Table ready. Waiting for the first move.</span></div>
            )}
          </div>
        </div>

        <PlayerHand
          hand={hand}
          playableIds={selfMeta?.legalCardIds || []}
          canAct={isYourTurn}
          hasDrawn={Boolean(selfMeta?.canPass)}
          drawnCardId={view?.drawnCardId}
          onPlay={onPlay}
          busy={busy}
        />

        <AnimatePresence>
          {error && (
            <motion.div
              className="game__toast"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              role="alert"
            >
              <span>{error}</span>
              <button type="button" onClick={onClearError} aria-label="Dismiss error">✕</button>
            </motion.div>
          )}
        </AnimatePresence>

        {connection === 'reconnecting' && (
          <div className="game__reconnect">Reconnecting to the arena…</div>
        )}
      </main>

      <AnimatePresence>
        {intro && (
          <motion.div
            className="game__intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            aria-hidden="true"
          >
            <span className="game__intro-label">ROUND {view?.roundNumber ?? 1}</span>
            <span className="game__intro-title font-display">{isYourTurn ? 'YOUR MOVE.' : 'DEALING IN.'}</span>
            <span className="game__intro-line" />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {specialFx && (
          <motion.div
            key={fx.id}
            className="game__fx"
            data-tone={specialFx.tone}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.15 }}
            transition={{ type: 'spring', stiffness: 240, damping: 18 }}
            aria-hidden="true"
          >
            <span className="game__fx-label font-display">{specialFx.label}</span>
            <span className="game__fx-sub">{specialFx.sub}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pendingWild && (
          <ColorPicker card={pendingWild.card} onPick={onChooseColor} onCancel={onCancelWild} />
        )}
        {showPass && mode === 'local' && (
          <PassOverlay player={challengePlayer || turnPlayer || self} onReveal={onReveal} />
        )}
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

      <div className={`game__turnring ${isYourTurn ? 'is-on' : ''}`} aria-hidden="true" />
    </div>
  );
}
