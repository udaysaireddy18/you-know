import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import BackgroundFX from '../components/landing/BackgroundFX';
import SiteHeader from '../components/layout/SiteHeader';
import Footer from '../components/layout/Footer';
import GameTable from '../components/game/GameTable';
import OnlineLobby from '../components/game/OnlineLobby';
import { useSound } from '../context/SoundContext';
import { useAuth } from '../context/AuthContext';
import useLocalGame from '../game/useLocalGame';
import useOnlineRoom from '../game/useOnlineRoom';
import { IS_LOCAL_HOST } from '../services/socket';

const SETUP_KEY = 'yk_game_setup';
const INTENT_KEY = 'yk_online_intent';
const ROOM_KEY = 'yk_room_session';

function readJson(key) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** One-tap Solo table used by the phone Quick Match card. */
function buildQuickSetup(profile) {
  const stamp = Date.now();
  return {
    mode: 'single',
    difficulty: 'medium',
    targetScore: 500,
    players: [
      {
        id: `human_${stamp}`,
        name: profile?.username || 'Player',
        avatar: profile?.avatar || '◈',
        color: profile?.color || 'purple',
        isAI: false,
      },
      { id: 'ai_nova_medium', name: 'Nova', avatar: '✦', color: 'purple', isAI: true, difficulty: 'medium' },
      { id: 'ai_echo_medium', name: 'Echo', avatar: '◍', color: 'cyan', isAI: true, difficulty: 'medium' },
      { id: 'ai_vex_medium', name: 'Vex', avatar: '⟁', color: 'magenta', isAI: true, difficulty: 'medium' },
    ],
  };
}

function soundForEvent(event, state) {
  if (!event) return 'click';
  const card = event.card || state?.lastAction?.card;
  switch (event.type) {
    case 'draw': return 'draw';
    case 'deal':
    case 'round_start':
    case 'match_started': return 'deal';
    case 'draw2':
    case 'wild4':
    case 'uno_penalty':
    case 'player_forfeited': return 'attack';
    case 'skip':
    case 'reverse':
    case 'challenge':
    case 'challenge_win':
    case 'challenge_fail':
    case 'wild':
      return 'special';
    case 'uno':
    case 'uno_call':
    case 'uno_safe': return 'uno';
    case 'round_win':
    case 'match_win': {
      const human = state?.players?.find((p) => !p.isAI);
      const winnerId = state?.matchWinnerId || state?.roundWinnerId || event.playerId;
      return human && winnerId === human.id ? 'win' : 'lose';
    }
    case 'play':
      return card && ['skip', 'reverse', 'draw2', 'wild', 'wild4'].includes(card.value) ? 'special' : 'play';
    case 'error':
    case 'timeout': return 'error';
    case 'pass': return 'click';
    default: return 'notify';
  }
}

function EmptyGame() {
  return (
    <div className="page">
      <BackgroundFX variant="inner" />
      <SiteHeader variant="inner" />
      <main className="container game-empty">
        <span className="eyebrow">No table found</span>
        <h1 className="font-display">THE DECK IS <span className="gradient-text">WAITING.</span></h1>
        <p>There is no match in progress on this device. Choose a mode and deal a new table.</p>
        <Link to="/play" className="btn btn-primary btn-lg">Choose a mode</Link>
      </main>
      <Footer />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Single player + local pass-and-play                                        */
/* -------------------------------------------------------------------------- */

function LocalGame({ setup }) {
  const navigate = useNavigate();
  const { playSound } = useSound();
  const { recordMatch } = useAuth();
  const recorded = useRef(false);

  const handleEvent = useCallback((event, state) => {
    playSound(soundForEvent(event, state));
  }, [playSound]);

  const handleFinish = useCallback((result) => {
    if (recorded.current) return;
    recorded.current = true;
    playSound(result.won ? 'win' : 'lose');
    const points = result.won
      ? Math.max(24, Math.round(result.winnerScore / 3))
      : Math.max(8, Math.round(result.score / 6));
    recordMatch({
      result: result.won ? 'win' : 'loss',
      mode: setup.mode,
      score: result.score,
      points,
      opponents: result.players.filter((p) => p.isAI || p.id !== result.human?.id).map((p) => ({ name: p.name, avatar: p.avatar })),
    }).catch(() => { /* local progression is already saved */ });
  }, [playSound, recordMatch, setup.mode]);

  const game = useLocalGame({ setup, onEvent: handleEvent, onFinish: handleFinish });
  const { view } = game;

  const leave = () => {
    if (view?.status === 'playing' && !window.confirm('Leave the table? This match will be lost.')) return;
    navigate('/play');
  };

  const restart = () => {
    recorded.current = false;
    game.actions.restart();
  };

  return (
    <GameTable
      view={view}
      selfId={game.selfId}
      selfMeta={game.selfMeta}
      mode={setup.mode}
      busy={game.busy}
      error={game.error}
      fx={game.fx}
      feed={game.feed}
      showPass={game.showPass}
      pendingWild={game.pendingWild}
      onReveal={game.actions.revealTurn}
      onPlay={game.actions.play}
      onPlayDrawn={game.actions.playDrawn}
      onDraw={game.actions.draw}
      onPass={game.actions.pass}
      onUno={game.actions.uno}
      onCatchUno={game.actions.reportUno}
      onChallenge={game.actions.challenge}
      onDismissChallenge={game.actions.dismissChallenge}
      onChooseColor={game.actions.chooseColor}
      onCancelWild={game.actions.cancelWild}
      onNextRound={game.actions.nextRound}
      onRestart={restart}
      onLeave={leave}
      onClearError={game.clearError}
      onClearFx={game.clearFx}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Online multiplayer                                                         */
/* -------------------------------------------------------------------------- */

function LoadingTable({ label = 'Linking to the arena…', detail }) {
  return (
    <div className="page">
      <BackgroundFX variant="inner" />
      <SiteHeader variant="inner" />
      <main className="container game-loading">
        <div className="game-loading__ring" aria-hidden="true" />
        <h1 className="font-display">CONNECTING</h1>
        <p>{label}</p>
        {detail && <span>{detail}</span>}
        <Link to="/play" className="btn btn-ghost btn-sm">Back to modes</Link>
      </main>
      <Footer />
    </div>
  );
}

function OnlineGame() {
  const navigate = useNavigate();
  const { playSound } = useSound();
  const { recordMatch } = useAuth();
  const [fx, setFx] = useState(null);
  const [pendingWild, setPendingWild] = useState(null);
  const [busy, setBusy] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const startedRef = useRef(false);
  const recordedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const handleEvent = useCallback((event) => {
    setFx({
      id: `evt_${event.at || Date.now()}_${Math.random()}`,
      type: event.type,
      card: event.card,
      text: event.text,
      playerId: event.playerId,
    });
    playSound(soundForEvent(event));
  }, [playSound]);

  const roomApi = useOnlineRoom({ onEvent: handleEvent });
  const {
    status, state, room, game, selfId, error, closed,
    createRoom, joinRoom, leave,
  } = roomApi;

  const run = useCallback(async (fn) => {
    setBusy(true);
    try {
      return await fn();
    } catch {
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  // Create or join once the socket is live. Auto-reconnect handles reloads.
  useEffect(() => {
    if (startedRef.current || status !== 'connected') return;
    let hasSession = false;
    try { hasSession = Boolean(sessionStorage.getItem(ROOM_KEY)); } catch { hasSession = false; }
    const intent = readJson(INTENT_KEY);
    if (!intent || hasSession) return;
    startedRef.current = true;

    // A free-tier host can still be booting when the first request fires, so
    // retry transient join/create failures instead of dropping the player out.
    const runIntent = async () => {
      setRetrying(true);
      try {
        for (let attempt = 0; attempt < 4; attempt += 1) {
          try {
            if (intent.action === 'create') await createRoom(intent.payload);
            else await joinRoom(intent.payload);
            try { sessionStorage.removeItem(INTENT_KEY); } catch { /* ignore */ }
            return;
          } catch (err) {
            const retryable = /did not respond|arena server|timed out|timeout|network|fetch|waking/i.test(err?.message || '');
            if (!mountedRef.current || !retryable || attempt === 3) throw err;
            await new Promise((resolve) => setTimeout(resolve, 2_500 * (attempt + 1)));
          }
        }
      } finally {
        if (mountedRef.current) setRetrying(false);
      }
    };

    runIntent().catch(() => {
      // Keep startedRef latched so a late socket status change cannot restart
      // the same join in a loop. The error screen's Retry reloads and retries.
    });
  }, [status, createRoom, joinRoom]);

  useEffect(() => {
    if (!game || game.status !== 'match_over') return;
    const won = game.matchWinnerId === selfId;
    playSound(won ? 'win' : 'lose');
    if (recordedRef.current) return;
    recordedRef.current = true;
    const selfPlayer = game.players.find((p) => p.id === selfId);
    const winner = game.players.find((p) => p.id === game.matchWinnerId);
    recordMatch({
      result: won ? 'win' : 'loss',
      mode: 'online',
      score: selfPlayer?.score || 0,
      points: won ? Math.max(24, Math.round((winner?.score || 0) / 3)) : Math.max(8, Math.round((selfPlayer?.score || 0) / 6)),
      opponents: game.players.filter((p) => p.id !== selfId).map((p) => ({ name: p.name, avatar: p.avatar })),
    }).catch(() => { /* result persistence is best-effort */ });
  }, [game?.status, game?.matchWinnerId, selfId, playSound, recordMatch]);

  useEffect(() => {
    if (closed) {
      const t = setTimeout(() => navigate('/play'), 2600);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [closed, navigate]);

  const self = room?.players.find((p) => p.id === selfId);
  const isHost = Boolean(self?.isHost);
  const humans = room?.players.filter((p) => !p.isAI).length || 1;

  const leaveTable = useCallback(async () => {
    if (game && game.status === 'playing' && !window.confirm('Leave the live match? Your seat will forfeit.')) return;
    await run(async () => {
      await leave();
      navigate('/play');
    });
  }, [game, leave, navigate, run]);

  const handlePlay = useCallback((card) => {
    if (!card) return;
    if (card.color === 'wild') {
      setPendingWild({ cardId: card.id, card });
      return;
    }
    run(() => roomApi.action.play(card.id, undefined, false));
  }, [roomApi, run]);

  const playDrawn = useCallback(() => {
    const drawn = game?.hand?.find((c) => c.id === game?.drawnCardId);
    if (!drawn) return;
    if (drawn.color === 'wild') {
      setPendingWild({ cardId: drawn.id, card: drawn });
      return;
    }
    run(() => roomApi.action.play(drawn.id, undefined, false));
  }, [game, roomApi, run]);

  const chooseColor = useCallback((color) => {
    const pending = pendingWild;
    setPendingWild(null);
    if (!pending) return;
    run(() => roomApi.action.play(pending.cardId, color, false));
  }, [pendingWild, roomApi, run]);

  const declineChallenge = useCallback(() => {
    run(() => roomApi.action.declineChallenge());
  }, [roomApi, run]);

  if (closed) {
    return (
      <div className="page">
        <BackgroundFX variant="inner" />
        <SiteHeader variant="inner" />
        <main className="container game-empty">
          <span className="eyebrow">Room closed</span>
          <h1 className="font-display">THE TABLE <span className="gradient-text">PACKED UP.</span></h1>
          <p>{error || 'The host closed the room. Return to the arena to find another table.'}</p>
          <Link to="/play" className="btn btn-primary btn-lg">Find a table</Link>
        </main>
        <Footer />
      </div>
    );
  }

  if (!state && (retrying || !error || status === 'connecting' || status === 'reconnecting')) {
    return (
      <LoadingTable
        label={IS_LOCAL_HOST ? 'Linking to the arena…' : 'Waking the arena server…'}
        detail={error || (IS_LOCAL_HOST
          ? 'Negotiating a private, server-authoritative room.'
          : 'The free arena server may be asleep. The first connection can take up to a minute — hold tight, we retry automatically.')}
      />
    );
  }

  if (!state && error) {
    const roomIssue = /not found|check the code|room is full|already started|already in|left this room|invalid/i.test(error);
    return (
      <div className="page">
        <BackgroundFX variant="inner" />
        <SiteHeader variant="inner" />
        <main className="container game-empty">
          <span className="eyebrow">{roomIssue ? 'Could not join' : 'Connection error'}</span>
          <h1 className="font-display">
            {roomIssue
              ? <>THIS TABLE <span className="gradient-text">ISN&apos;T OPEN.</span></>
              : <>THE ARENA IS <span className="gradient-text">OFFLINE.</span></>}
          </h1>
          <p>{error}</p>
          <p className="game-empty__hint">
            {roomIssue
              ? 'Check the code with your host, or head back and create a fresh room.'
              : IS_LOCAL_HOST
                ? <>Online play needs the backend running. From the project root, run <code>npm run dev</code>.</>
                : 'The hosted arena server may still be waking up. Wait a few seconds, then hit retry.'}
          </p>
          <div className="game-empty__actions">
            <Link to="/play" className="btn btn-primary">Back to modes</Link>
            <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>Retry</button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (room && (!game || room.status === 'lobby')) {
    return (
      <OnlineLobby
        room={room}
        selfId={selfId}
        busy={busy}
        error={error}
        connection={status}
        onReady={(ready) => run(() => roomApi.action.ready(ready))}
        onAddBot={(difficulty) => run(() => roomApi.action.addBot(difficulty))}
        onRemoveBot={(botId) => run(() => roomApi.action.removeBot(botId))}
        onStart={() => run(() => roomApi.action.start())}
        onLeave={leaveTable}
        onCopy={() => playSound('click')}
      />
    );
  }

  if (!game) {
    return <LoadingTable label="Preparing the table…" />;
  }

  return (
    <GameTable
      view={game}
      selfId={selfId}
      selfMeta={game.selfMeta}
      mode="online"
      room={room}
      turnSeconds={room?.settings?.turnTimer || 0}
      connection={status}
      busy={busy}
      error={error}
      fx={fx}
      isHost={isHost}
      humanCount={humans}
      rematchVotes={room?.rematchVotes?.length || 0}
      pendingWild={pendingWild}
      onPlay={handlePlay}
      onPlayDrawn={playDrawn}
      onDraw={() => run(() => roomApi.action.draw())}
      onPass={() => run(() => roomApi.action.pass())}
      onUno={() => run(() => roomApi.action.uno())}
      onCatchUno={(targetId) => run(() => roomApi.action.catchUno(targetId))}
      onChallenge={() => run(() => roomApi.action.challenge(game.challengeWindow?.byId))}
      onDismissChallenge={declineChallenge}
      onChooseColor={chooseColor}
      onCancelWild={() => setPendingWild(null)}
      onNextRound={() => run(() => roomApi.action.nextRound())}
      onLeave={leaveTable}
      onRematch={() => run(() => roomApi.action.rematch())}
      onVoteRematch={() => run(() => roomApi.action.voteRematch())}
      onClearError={roomApi.clearError}
      onClearFx={() => setFx(null)}
    />
  );
}

/* -------------------------------------------------------------------------- */

export default function GamePage() {
  const location = useLocation();
  const { profile } = useAuth();
  const quick = new URLSearchParams(location.search).get('quick') === '1';
  const [setup] = useState(() => (quick ? buildQuickSetup(profile) : readJson(SETUP_KEY)));
  const onlineUrl = new URLSearchParams(location.search).get('mode') === 'online';
  const hasRoom = useMemo(() => {
    if (quick) return false;
    try { return Boolean(sessionStorage.getItem(ROOM_KEY)); } catch { return false; }
  }, [quick]);
  const hasIntent = useMemo(() => (quick ? false : Boolean(readJson(INTENT_KEY))), [quick]);
  const isOnline = onlineUrl || hasRoom;

  useEffect(() => {
    document.title = 'Live table — YOU KNOW';
  }, []);

  // Quick match is a fresh solo table: persist it so a refresh keeps the same
  // seats, and drop any stale room pointers that could hijack the route.
  useEffect(() => {
    if (!quick || !setup) return;
    try {
      sessionStorage.setItem(SETUP_KEY, JSON.stringify(setup));
      sessionStorage.removeItem(ROOM_KEY);
      sessionStorage.removeItem(INTENT_KEY);
    } catch { /* storage may be blocked */ }
  }, [quick, setup]);

  if (isOnline && onlineUrl && !hasRoom && !hasIntent) return <EmptyGame />;
  if (isOnline) return <OnlineGame />;
  if (!setup) return <EmptyGame />;
  return <LocalGame setup={setup} />;
}
