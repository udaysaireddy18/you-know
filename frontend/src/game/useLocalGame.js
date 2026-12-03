import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createGame,
  getPlayerView,
  getSelfMeta,
  playCard,
  drawCard,
  passTurn,
  callUno,
  catchUno,
  challengeWild4,
  startRound,
  playerIndex,
  GameError,
} from '../../../shared/game-engine.js';
import { chooseAIMove, shouldChallengeWild4 } from '../../../shared/ai.js';

// Keep the table moving. Bots should feel decisive, not like they are
// waiting on a slow network. Difficulty still changes move quality, not pace.
const AI_DELAY = { easy: 620, medium: 470, hard: 340 };
const CHALLENGE_DELAY = 650;
const UNO_CATCH_DELAY = 1000;

function viewerFor(state, mode) {
  if (mode === 'local') {
    // A Wild Draw Four challenge belongs to the target, even though the turn
    // has already skipped past them. Let that player resolve it on their device.
    if (state.challengeWindow) {
      const target = state.players.find((p) => p.id === state.challengeWindow.targetId);
      if (target && !target.isAI) return target.id;
    }
    return state.players[state.turn]?.id || state.players[0].id;
  }
  return state.players.find((p) => !p.isAI)?.id || state.players[0].id;
}

/**
 * Client-side game controller for Single Player and Local pass-and-play.
 *
 * The browser owns the round, but every mutation goes through the same shared
 * engine the online server uses, so the rules are identical everywhere.
 */
export default function useLocalGame({ setup, onEvent, onFinish }) {
  const setupRef = useRef(setup);
  const onEventRef = useRef(onEvent);
  const onFinishRef = useRef(onFinish);
  onEventRef.current = onEvent;
  onFinishRef.current = onFinish;

  const buildGame = useCallback(() => createGame({
    players: setupRef.current.players,
    mode: setupRef.current.mode,
    targetScore: setupRef.current.targetScore,
    id: `${setupRef.current.mode}_${Date.now()}`,
  }), []);

  const stateRef = useRef(null);
  if (!stateRef.current) stateRef.current = buildGame();

  const [view, setView] = useState(() => getPlayerView(stateRef.current, viewerFor(stateRef.current, setup.mode)));
  const [selfMeta, setSelfMeta] = useState(() => getSelfMeta(stateRef.current, viewerFor(stateRef.current, setup.mode)));
  const [tick, setTick] = useState(0);
  const [error, setError] = useState('');
  const [fx, setFx] = useState(null);
  const [feed, setFeed] = useState([]);
  const [pendingWild, setPendingWild] = useState(null);
  const [showPass, setShowPass] = useState(setup.mode === 'local');
  const [aiThinking, setAiThinking] = useState(false);
  const [busy, setBusy] = useState(false);

  const lastLogRef = useRef(null);
  const announcedTurnRef = useRef(-1);
  const viewerRef = useRef(null);
  const finishedRef = useRef(false);

  const sync = useCallback((extra = {}) => {
    const state = stateRef.current;
    const viewerId = viewerFor(state, setupRef.current.mode);
    const nextView = getPlayerView(state, viewerId);
    const meta = getSelfMeta(state, viewerId);

    // Local pass-and-play must hide the previous hand whenever custody changes,
    // including when a challenge is resolved by the +4 target.
    if (setupRef.current.mode === 'local' && viewerRef.current && viewerRef.current !== viewerId && state.status === 'playing') {
      setShowPass(true);
    }
    viewerRef.current = viewerId;

    setView(nextView);
    setSelfMeta(meta);
    setTick((t) => t + 1);
    if (extra.fx) setFx({ id: `fx_${Date.now()}_${Math.random()}`, ...extra.fx });
    if (extra.error) setError(extra.error);

    const last = state.log[state.log.length - 1];
    if (last && last.id !== lastLogRef.current) {
      lastLogRef.current = last.id;
      setFeed((prev) => [last, ...prev].slice(0, 7));
      onEventRef.current?.(last, state);
    }
    return { nextView, meta };
  }, []);

  const act = useCallback((fn, { fx: fxSpec, sound } = {}) => {
    setBusy(true);
    setError('');
    try {
      fn();
      sync({ fx: fxSpec });
      if (sound) onEventRef.current?.({ type: sound }, stateRef.current);
    } catch (err) {
      const message = err instanceof GameError ? err.message : 'That action could not be completed.';
      setError(message);
      onEventRef.current?.({ type: 'error', text: message });
    } finally {
      setBusy(false);
    }
  }, [sync]);

  /* --------------------------- Match completion --------------------------- */

  useEffect(() => {
    if (view?.status !== 'match_over' || finishedRef.current) return;
    finishedRef.current = true;
    const winner = view.players.find((p) => p.id === view.matchWinnerId);
    const humanId = setupRef.current.mode === 'local'
      ? setupRef.current.players[0]?.id
      : setupRef.current.players.find((p) => !p.isAI)?.id;
    const human = view.players.find((p) => p.id === humanId);
    onFinishRef.current?.({
      won: winner?.id === humanId,
      winner,
      human,
      players: view.players,
      mode: setupRef.current.mode,
      score: human?.score || 0,
      winnerScore: winner?.score || 0,
      rounds: view.roundNumber,
    });
  }, [view?.status, view?.matchWinnerId, view?.roundNumber]);

  /* ------------------------------- AI turns ------------------------------- */

  useEffect(() => {
    const state = stateRef.current;
    if (!state || state.status !== 'playing') {
      setAiThinking(false);
      return undefined;
    }
    const current = state.players[state.turn];
    if (!current?.isAI) {
      setAiThinking(false);
      return undefined;
    }
    setAiThinking(true);
    const difficulty = current.difficulty || setupRef.current.difficulty || 'medium';
    const delay = AI_DELAY[difficulty] || AI_DELAY.medium;

    const timer = setTimeout(() => {
      setAiThinking(false);
      try {
        // A bot targeted by a Wild Draw Four may challenge before playing.
        if (state.challengeWindow) {
          const target = state.players[playerIndex(state, state.challengeWindow.targetId)];
          if (target?.isAI && shouldChallengeWild4(state, target.id, target.difficulty || difficulty)) {
            challengeWild4(state, target.id);
          } else {
            state.challengeWindow = null;
          }
          sync();
          return;
        }
        if (current.hand.length <= 2 && !current.unoDeclared) {
          callUno(state, current.id);
        }
        const move = chooseAIMove(state, current.id, difficulty);
        if (!move) return;
        if (move.type === 'play') {
          playCard(state, current.id, move.cardId, {
            color: move.color,
            declareUno: move.declareUno,
          });
        } else if (move.type === 'draw') {
          drawCard(state, current.id);
        } else if (move.type === 'pass') {
          passTurn(state, current.id);
        }
        sync();
      } catch (err) {
        console.warn('[ai] action failed', err);
        // Never let a bot stall the match: forfeit it.
        try {
          const state2 = stateRef.current;
          if (state2.status === 'playing') {
            state2.players[state2.turn].connected = false;
            passTurn(state2, state2.players[state2.turn].id);
            sync({ error: 'A rival glitched and lost their turn.' });
          }
        } catch { /* ignore */ }
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [tick, sync]);

  // Resolve the challenge window when an AI is the +4 target (solo mode).
  useEffect(() => {
    const state = stateRef.current;
    if (!state?.challengeWindow || state.status !== 'playing') return undefined;
    const target = state.players[playerIndex(state, state.challengeWindow.targetId)];
    if (!target?.isAI) return undefined;
    const difficulty = target.difficulty || setupRef.current.difficulty || 'medium';
    const timer = setTimeout(() => {
      const live = stateRef.current;
      if (!live.challengeWindow) return;
      try {
        if (shouldChallengeWild4(live, target.id, difficulty)) {
          challengeWild4(live, target.id);
          sync();
        } else {
          live.challengeWindow = null;
          sync();
        }
      } catch { /* window already closed */ }
    }, CHALLENGE_DELAY);
    return () => clearTimeout(timer);
  }, [tick, view?.challengeWindow?.byId, sync]);

  // Solo rivals punish a missed UNO call after a short grace period.
  useEffect(() => {
    const state = stateRef.current;
    if (state.status !== 'playing' || !state.unoVulnerable) return undefined;
    const vulnerable = state.players[playerIndex(state, state.unoVulnerable.playerId)];
    if (!vulnerable || vulnerable.isAI) return undefined;
    const bot = state.players.find((p) => p.isAI);
    if (!bot) return undefined;
    const chance = { easy: 0.35, medium: 0.62, hard: 0.85 }[bot.difficulty || 'medium'] ?? 0.62;
    if (Math.random() > chance) return undefined;
    const timer = setTimeout(() => {
      const live = stateRef.current;
      if (!live.unoVulnerable || live.unoVulnerable.playerId !== vulnerable.id) return;
      try {
        catchUno(live, bot.id, vulnerable.id);
        sync({ fx: { type: 'uno_penalty', text: `${bot.name} catches ${vulnerable.name} without UNO!` } });
      } catch { /* vulnerability expired */ }
    }, UNO_CATCH_DELAY);
    return () => clearTimeout(timer);
  }, [tick, view?.unoVulnerable, sync]);

  // Local pass-and-play privacy curtain on every fresh turn.
  useEffect(() => {
    const state = stateRef.current;
    if (setupRef.current.mode !== 'local' || state.status !== 'playing') return;
    if (state.turnCount !== announcedTurnRef.current) {
      announcedTurnRef.current = state.turnCount;
      setShowPass(true);
    }
  }, [tick]);

  /* -------------------------------- Actions ------------------------------- */

  const chooseColor = useCallback((color) => {
    if (!pendingWild) return;
    const { cardId } = pendingWild;
    setPendingWild(null);
    act(() => {
      playCard(stateRef.current, viewerFor(stateRef.current, setupRef.current.mode), cardId, { color });
    });
  }, [pendingWild, act]);

  const play = useCallback((card) => {
    const state = stateRef.current;
    const viewerId = viewerFor(state, setupRef.current.mode);
    if (!card) return;
    if (card.color === 'wild') {
      setPendingWild({ cardId: card.id, card });
      return;
    }
    act(() => playCard(state, viewerId, card.id), {
      fx: { type: card.value, card, playerId: viewerId },
    });
  }, [act]);

  const playDrawn = useCallback(() => {
    const state = stateRef.current;
    const viewerId = viewerFor(state, setupRef.current.mode);
    const player = state.players[playerIndex(state, viewerId)];
    const card = player?.hand.find((c) => c.id === state.drawnCardId);
    if (card) play(card);
  }, [play]);

  const draw = useCallback(() => {
    act(() => {
      const state = stateRef.current;
      drawCard(state, viewerFor(state, setupRef.current.mode));
    }, { sound: 'draw' });
  }, [act]);

  const pass = useCallback(() => {
    act(() => {
      const state = stateRef.current;
      passTurn(state, viewerFor(state, setupRef.current.mode));
    }, { sound: 'pass' });
  }, [act]);

  const uno = useCallback(() => {
    act(() => {
      const state = stateRef.current;
      callUno(state, viewerFor(state, setupRef.current.mode));
    }, { fx: { type: 'uno', text: 'UNO!' } });
  }, [act]);

  const reportUno = useCallback((targetId) => {
    act(() => {
      const state = stateRef.current;
      const viewerId = viewerFor(state, setupRef.current.mode);
      catchUno(state, viewerId, targetId);
    }, { fx: { type: 'uno_penalty', text: 'UNO penalty!' } });
  }, [act]);

  const challenge = useCallback(() => {
    act(() => {
      const state = stateRef.current;
      challengeWild4(state, viewerFor(state, setupRef.current.mode));
    }, { fx: { type: 'challenge', text: 'Challenge!' } });
  }, [act]);

  const dismissChallenge = useCallback(() => {
    const state = stateRef.current;
    if (!state.challengeWindow) return;
    state.challengeWindow = null;
    sync();
  }, [sync]);

  const nextRound = useCallback(() => {
    act(() => startRound(stateRef.current), { fx: { type: 'deal', text: 'New round' } });
  }, [act]);

  const restart = useCallback(() => {
    stateRef.current = createGame({
      players: setupRef.current.players,
      mode: setupRef.current.mode,
      targetScore: setupRef.current.targetScore,
      id: `${setupRef.current.mode}_${Date.now()}`,
    });
    lastLogRef.current = null;
    announcedTurnRef.current = -1;
    finishedRef.current = false;
    setFeed([]);
    setFx(null);
    setError('');
    setPendingWild(null);
    setShowPass(setupRef.current.mode === 'local');
    sync();
  }, [sync]);

  const revealTurn = useCallback(() => setShowPass(false), []);
  const clearError = useCallback(() => setError(''), []);
  const clearFx = useCallback(() => setFx(null), []);

  return {
    view,
    selfMeta,
    selfId: view ? viewerFor(stateRef.current, setupRef.current.mode) : null,
    mode: setupRef.current.mode,
    setup: setupRef.current,
    status: view?.status || 'idle',
    error,
    fx,
    feed,
    pendingWild,
    showPass,
    aiThinking,
    busy,
    clearError,
    clearFx,
    actions: {
      play,
      playDrawn,
      draw,
      pass,
      uno,
      reportUno,
      challenge,
      dismissChallenge,
      chooseColor,
      cancelWild: () => setPendingWild(null),
      nextRound,
      restart,
      revealTurn,
    },
  };
}
