/**
 * YOU KNOW — authoritative game engine.
 *
 * Pure, deterministic rules implementation shared by the browser (solo/local)
 * and the Socket.IO server (online). No UI imports, no network, no globals.
 */
import {
  COLORS,
  INITIAL_HAND_SIZE,
  MATCH_TARGET_SCORE,
  MAX_PLAYERS,
  MIN_PLAYERS,
  cardPoints,
} from './constants.js';

export class GameError extends Error {
  constructor(message, code = 'INVALID_MOVE') {
    super(message);
    this.name = 'GameError';
    this.code = code;
  }
}

/* ------------------------------------------------------------------ */
/* Random + deck                                                       */
/* ------------------------------------------------------------------ */

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleInPlace(array, rng = Math.random) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/** Build the classic 108-card deck: 25 per colour + 4 Wild + 4 Wild Draw Four. */
export function createDeck() {
  const deck = [];
  let seq = 0;
  const add = (color, value, copies) => {
    for (let c = 0; c < copies; c += 1) {
      seq += 1;
      deck.push({
        id: `c${seq}`,
        color,
        value,
        points: cardPoints({ value }),
      });
    }
  };

  for (const color of COLORS) {
    add(color, 0, 1);
    for (let n = 1; n <= 9; n += 1) add(color, n, 2);
    add(color, 'skip', 2);
    add(color, 'reverse', 2);
    add(color, 'draw2', 2);
  }
  add('wild', 'wild', 4);
  add('wild', 'wild4', 4);
  return deck;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const mod = (n, m) => ((n % m) + m) % m;

export function playerIndex(state, playerId) {
  return state.players.findIndex((p) => p.id === playerId);
}

export function canPlayCard(card, state) {
  if (!card) return false;
  if (card.color === 'wild') return true;
  if (card.color === state.currentColor) return true;
  return state.lastCard ? card.value === state.lastCard.value : false;
}

export function legalCards(state, playerId) {
  const p = state.players[playerIndex(state, playerId)];
  if (!p) return [];
  return p.hand.filter((card) => canPlayCard(card, state));
}

export function handPoints(hand) {
  return hand.reduce((sum, card) => sum + cardPoints(card), 0);
}

function log(state, type, text, playerId = null) {
  state.log.push({
    id: `log_${state.log.length + 1}`,
    type,
    playerId,
    text,
    turn: state.turnCount,
    at: Date.now(),
  });
  if (state.log.length > 80) state.log = state.log.slice(-80);
}

function nextIndex(state, steps = 1) {
  const n = state.players.length;
  return mod(state.turn + state.direction * steps, n);
}

function addToHand(state, pIndex, card) {
  const player = state.players[pIndex];
  player.hand.push(card);
  if (player.hand.length > 1) player.unoDeclared = false;
  if (state.unoVulnerable?.playerId === player.id) state.unoVulnerable = null;
}

function drawOne(state, pIndex) {
  if (!state.deck.length) reshuffleDiscard(state);
  if (!state.deck.length) return null;
  const card = state.deck.pop();
  addToHand(state, pIndex, card);
  return card;
}

function drawMany(state, pIndex, count) {
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    const card = drawOne(state, pIndex);
    if (!card) break;
    drawn.push(card);
  }
  return drawn;
}

function reshuffleDiscard(state) {
  if (state.discard.length <= 1) return;
  const top = state.discard[state.discard.length - 1];
  const rest = state.discard.slice(0, -1);
  state.deck = shuffleInPlace(rest, state.rng);
  state.discard = [top];
  state.reshuffles += 1;
  log(state, 'reshuffle', 'Draw pile exhausted — discard pile reshuffled.');
}

function ensureDeck(state, minimum = 1) {
  let guard = 0;
  while (state.deck.length < minimum && guard < 8) {
    const before = state.deck.length;
    reshuffleDiscard(state);
    if (state.deck.length === before) break;
    guard += 1;
  }
}

function randomColor(state) {
  return COLORS[Math.floor(state.rng() * COLORS.length)];
}

function assertPlaying(state) {
  if (state.status !== 'playing') throw new GameError('This round is not active.', 'NOT_ACTIVE');
}

function assertTurn(state, playerId) {
  assertPlaying(state);
  const index = playerIndex(state, playerId);
  if (index === -1) throw new GameError('Player is not in this game.', 'NOT_IN_GAME');
  if (index !== state.turn) throw new GameError('It is not your turn.', 'NOT_YOUR_TURN');
  return index;
}

/* ------------------------------------------------------------------ */
/* Game setup                                                          */
/* ------------------------------------------------------------------ */

export function createGame({
  players,
  mode = 'single',
  targetScore = MATCH_TARGET_SCORE,
  rng = Math.random,
  id = `game_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
  autoStart = true,
} = {}) {
  if (!Array.isArray(players) || players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new GameError(`A game needs ${MIN_PLAYERS}–${MAX_PLAYERS} players.`, 'BAD_PLAYERS');
  }
  const ids = new Set();
  for (const p of players) {
    if (!p?.id || !p?.name) throw new GameError('Every player needs an id and name.', 'BAD_PLAYERS');
    if (ids.has(p.id)) throw new GameError('Duplicate player id.', 'BAD_PLAYERS');
    ids.add(p.id);
  }

  const state = {
    id,
    mode,
    status: 'playing',
    targetScore,
    roundNumber: 1,
    players: players.map((p, i) => ({
      id: p.id,
      name: String(p.name).slice(0, 24),
      avatar: p.avatar || '◈',
      color: p.color || 'purple',
      isAI: Boolean(p.isAI),
      difficulty: p.difficulty || 'medium',
      connected: p.connected !== false,
      hand: [],
      score: 0,
      unoDeclared: false,
      seat: i,
    })),
    deck: [],
    discard: [],
    currentColor: null,
    lastCard: null,
    direction: 1,
    turn: 0,
    turnCount: 0,
    reshuffles: 0,
    statusBeforePause: null,
    hasDrawn: false,
    drawnCardId: null,
    unoVulnerable: null,
    challengeWindow: null,
    roundWinnerId: null,
    matchWinnerId: null,
    lastRoundPoints: 0,
    lastAction: null,
    log: [],
    rng,
    createdAt: Date.now(),
  };

  if (autoStart) startRound(state, { firstRound: true });
  return state;
}

/** Deal a fresh round while keeping cumulative match scores. */
export function startRound(state, { firstRound = false } = {}) {
  if (!firstRound && state.status !== 'round_over') {
    throw new GameError('The current round is still in progress.', 'ROUND_ACTIVE');
  }
  if (!firstRound) state.roundNumber += 1;
  state.status = 'playing';
  state.deck = shuffleInPlace(createDeck(), state.rng);
  state.discard = [];
  state.currentColor = null;
  state.lastCard = null;
  state.direction = 1;
  state.hasDrawn = false;
  state.drawnCardId = null;
  state.unoVulnerable = null;
  state.challengeWindow = null;
  state.roundWinnerId = null;
  state.lastRoundPoints = 0;
  state.lastAction = null;
  state.log = [];
  state.turnCount = 0;

  for (const player of state.players) {
    player.hand = [];
    player.unoDeclared = false;
  }

  // Deal round-robin so the deck order stays natural.
  const order = state.players.map((_, i) => i);
  for (let round = 0; round < INITIAL_HAND_SIZE; round += 1) {
    for (const i of order) {
      const card = state.deck.pop();
      if (card) state.players[i].hand.push(card);
    }
  }

  // Flip the first discard. Wilds choose a starting colour.
  let first = state.deck.pop();
  while (first && first.value === 'wild4' && state.deck.length > 30) {
    // A Wild Draw Four as the opening card is reshuffled in classic play.
    state.deck.unshift(first);
    first = state.deck.pop();
  }
  state.discard = [first];
  state.lastCard = first;
  if (first.color === 'wild') {
    state.currentColor = randomColor(state);
    log(state, 'color', `Opening Wild sets the colour to ${state.currentColor}.`);
  } else {
    state.currentColor = first.color;
  }

  state.turn = 0;
  state.status = 'playing';

  // Opening action cards apply to the first player.
  if (first.value === 'skip') {
    log(state, 'skip', `${state.players[0].name} is skipped by the opening Skip.`, state.players[0].id);
    state.turn = nextIndex(state, 1);
    state.turnCount += 1;
  } else if (first.value === 'reverse') {
    state.direction = -1;
    state.turn = mod(state.players.length - 1, state.players.length);
    log(state, 'reverse', 'Opening Reverse flips play direction.');
    state.turnCount += 1;
  } else if (first.value === 'draw2') {
    const drawn = drawMany(state, 0, 2);
    log(state, 'draw2', `${state.players[0].name} draws ${drawn.length} from the opening Draw Two.`, state.players[0].id);
    state.turn = nextIndex(state, 1);
    state.turnCount += 1;
  }

  state.turnStartedAt = Date.now();
  log(state, 'deal', `Round ${state.roundNumber} — ${state.players[state.turn].name} starts.`, state.players[state.turn].id);
  return state;
}

/* ------------------------------------------------------------------ */
/* Turn actions                                                        */
/* ------------------------------------------------------------------ */

function beforeAction(state) {
  // A Wild Draw Four challenge is only available before the next player acts.
  state.challengeWindow = null;
}

function afterPlayAdvance(state, steps = 1) {
  state.turn = mod(state.turn + state.direction * steps, state.players.length);
  state.turnCount += 1;
  state.turnStartedAt = Date.now();
  state.hasDrawn = false;
  state.drawnCardId = null;
  // Clear stale UNO vulnerability once the vulnerable player's turn comes back.
  if (state.unoVulnerable && state.players[state.unoVulnerable.playerIndex]?.id === state.players[state.turn].id) {
    state.unoVulnerable = null;
  }
}

function settleRound(state, winnerIndex) {
  const winner = state.players[winnerIndex];
  const points = state.players.reduce((sum, p, i) => (i === winnerIndex ? sum : sum + handPoints(p.hand)), 0);
  winner.score += points;
  state.lastRoundPoints = points;
  state.roundWinnerId = winner.id;
  state.status = 'round_over';
  log(state, 'round_win', `${winner.name} wins round ${state.roundNumber} for ${points} points.`, winner.id);

  const champion = state.players.find((p) => p.score >= state.targetScore);
  if (champion) {
    state.status = 'match_over';
    state.matchWinnerId = champion.id;
    log(state, 'match_win', `${champion.name} reaches ${champion.score} points and wins the match!`, champion.id);
  }
}

export function playCard(state, playerId, cardId, options = {}) {
  const pIndex = assertTurn(state, playerId);
  const player = state.players[pIndex];
  const cardIndex = player.hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) throw new GameError('That card is not in your hand.', 'CARD_NOT_FOUND');
  const card = player.hand[cardIndex];

  if (state.hasDrawn && state.drawnCardId && state.drawnCardId !== cardId) {
    throw new GameError('After drawing you may only play the card you drew, or pass.', 'ONLY_DRAWN_CARD');
  }
  if (!canPlayCard(card, state)) {
    throw new GameError(`That card cannot be played on ${state.currentColor} ${state.lastCard?.value}.`, 'ILLEGAL_CARD');
  }

  let chosenColor = null;
  if (card.color === 'wild') {
    chosenColor = options.color;
    if (!COLORS.includes(chosenColor)) {
      throw new GameError('Choose a colour for the Wild card.', 'COLOR_REQUIRED');
    }
  }

  beforeAction(state);

  // For challenge resolution: was the Wild Draw Four legal?
  const previousColor = state.currentColor;
  const wasLegalWild4 = card.value === 'wild4'
    ? !player.hand.some((c) => c !== card && c.color === previousColor)
    : true;

  // Remove + place on discard.
  player.hand.splice(cardIndex, 1);
  state.discard.push(card);
  state.lastCard = card;
  state.currentColor = card.color === 'wild' ? chosenColor : card.color;
  state.lastAction = {
    type: 'play',
    playerId,
    card: { ...card },
    color: state.currentColor,
    at: Date.now(),
  };
  log(
    state,
    'play',
    `${player.name} plays ${card.color === 'wild' ? `Wild${card.value === 'wild4' ? ' Draw Four' : ''} → ${chosenColor}` : `${card.color} ${card.value}`}.`,
    playerId,
  );

  const nextP = state.players[nextIndex(state)];

  // Round finished?
  if (player.hand.length === 0) {
    player.unoDeclared = false;
    settleRound(state, pIndex);
    return state;
  }

  // UNO tracking. Players may pre-declare or declare with the play.
  if (player.hand.length === 1) {
    if (options.declareUno || player.unoDeclared) {
      player.unoDeclared = true;
      state.unoVulnerable = null;
      log(state, 'uno_safe', `${player.name} calls UNO!`, playerId);
    } else {
      player.unoDeclared = false;
      state.unoVulnerable = { playerId, playerIndex: pIndex, sinceTurn: state.turnCount };
      log(state, 'uno_vulnerable', `${player.name} has one card and has not called UNO.`, playerId);
    }
  }

  // Card effects.
  switch (card.value) {
    case 'skip': {
      log(state, 'skip', `${nextP.name} is skipped.`, nextP.id);
      afterPlayAdvance(state, 2);
      break;
    }
    case 'reverse': {
      state.direction *= -1;
      // With two players a Reverse acts as a Skip.
      const steps = state.players.length === 2 ? 2 : 1;
      log(state, 'reverse', `Direction reversed. ${state.players[nextIndex(state, steps)].name} plays next.`);
      afterPlayAdvance(state, steps);
      break;
    }
    case 'draw2': {
      const drawn = drawMany(state, nextIndex(state), 2);
      log(state, 'draw2', `${nextP.name} draws ${drawn.length} and is skipped.`, nextP.id);
      afterPlayAdvance(state, 2);
      break;
    }
    case 'wild': {
      log(state, 'color', `Colour is now ${chosenColor}.`);
      afterPlayAdvance(state, 1);
      break;
    }
    case 'wild4': {
      const targetIndex = nextIndex(state);
      const drawn = drawMany(state, targetIndex, 4);
      state.challengeWindow = {
        byId: playerId,
        targetId: state.players[targetIndex].id,
        previousColor,
        wasLegal: wasLegalWild4,
      };
      log(
        state,
        'wild4',
        `${player.name} plays Wild Draw Four. ${state.players[targetIndex].name} draws ${drawn.length} and may challenge.`,
        playerId,
      );
      afterPlayAdvance(state, 2);
      // afterPlayAdvance clears stale windows, not this fresh one.
      break;
    }
    default: {
      afterPlayAdvance(state, 1);
    }
  }

  return state;
}

export function drawCard(state, playerId) {
  const pIndex = assertTurn(state, playerId);
  if (state.hasDrawn) throw new GameError('You already drew this turn. Play the drawn card or pass.', 'ALREADY_DRAWN');

  beforeAction(state);
  ensureDeck(state, 1);
  const card = drawOne(state, pIndex);
  if (!card) throw new GameError('The draw pile is empty.', 'DECK_EMPTY');

  state.hasDrawn = true;
  state.drawnCardId = card.id;
  state.lastAction = { type: 'draw', playerId, at: Date.now() };
  log(state, 'draw', `${state.players[pIndex].name} draws a card.`, playerId);

  // A drawn Wild may still be played, but needs a colour, so it waits for input.
  return state;
}

export function passTurn(state, playerId) {
  const pIndex = assertTurn(state, playerId);
  if (!state.hasDrawn) {
    throw new GameError('Draw a card before passing.', 'MUST_DRAW');
  }
  beforeAction(state);
  const player = state.players[pIndex];
  log(state, 'pass', `${player.name} passes.`, playerId);
  state.hasDrawn = false;
  state.drawnCardId = null;
  state.turn = mod(state.turn + state.direction, state.players.length);
  state.turnCount += 1;
  state.turnStartedAt = Date.now();
  return state;
}

/** Declare UNO. Allowed while holding 1–2 cards on your own turn. */
export function callUno(state, playerId) {
  assertPlaying(state);
  const pIndex = playerIndex(state, playerId);
  if (pIndex === -1) throw new GameError('Player is not in this game.', 'NOT_IN_GAME');
  const player = state.players[pIndex];
  if (player.hand.length > 2) throw new GameError('You can only call UNO when you are down to two cards.', 'UNO_TOO_EARLY');
  player.unoDeclared = true;
  if (player.hand.length === 1 && state.unoVulnerable?.playerId === playerId) state.unoVulnerable = null;
  log(state, 'uno_call', `${player.name} calls UNO!`, playerId);
  return state;
}

/** Catch a player who forgot to declare UNO. Penalty: two cards. */
export function catchUno(state, reporterId, targetId) {
  assertPlaying(state);
  if (reporterId === targetId) throw new GameError('You cannot report yourself.', 'SELF_REPORT');
  if (!state.unoVulnerable || state.unoVulnerable.playerId !== targetId) {
    throw new GameError('That player is not vulnerable to a UNO catch.', 'NO_UNO_CATCH');
  }
  const targetIndex = playerIndex(state, targetId);
  if (targetIndex === -1) throw new GameError('Player not found.', 'NOT_IN_GAME');
  const target = state.players[targetIndex];
  if (target.hand.length !== 1) {
    state.unoVulnerable = null;
    throw new GameError('That player no longer has one card.', 'NO_UNO_CATCH');
  }
  const reporter = state.players[playerIndex(state, reporterId)];
  const drawn = drawMany(state, targetIndex, 2);
  state.unoVulnerable = null;
  log(
    state,
    'uno_penalty',
    `${reporter?.name || 'A rival'} catches ${target.name} — UNO penalty, draw ${drawn.length}.`,
    targetId,
  );
  return state;
}

/**
 * Challenge a Wild Draw Four.
 * Wrong challenge: challenger draws 2 extra (6 total with the +4).
 * Guilty player: draws 4 penalty; the +4 target keeps their four.
 */
export function challengeWild4(state, challengerId) {
  assertPlaying(state);
  const window = state.challengeWindow;
  if (!window) throw new GameError('There is no Wild Draw Four to challenge.', 'NO_CHALLENGE');
  if (window.targetId !== challengerId) throw new GameError('Only the target of the +4 may challenge.', 'NOT_CHALLENGE_TARGET');

  const by = state.players[playerIndex(state, window.byId)];
  const challengerIndex = playerIndex(state, challengerId);
  const challenger = state.players[challengerIndex];
  if (!by || !challenger) throw new GameError('Player not found.', 'NOT_IN_GAME');

  if (window.wasLegal) {
    const drawn = drawMany(state, challengerIndex, 2);
    log(state, 'challenge_fail', `${challenger.name} challenges and loses — draws ${drawn.length} extra.`, challengerId);
    state.lastAction = {
      type: 'challenge_failed',
      playerId: challengerId,
      targetId: window.byId,
      at: Date.now(),
    };
  } else {
    const drawn = drawMany(state, playerIndex(state, window.byId), 4);
    log(state, 'challenge_win', `Challenge successful — ${by.name} was holding ${window.previousColor} and draws ${drawn.length}.`, window.byId);
    state.lastAction = {
      type: 'challenge_success',
      playerId: challengerId,
      targetId: window.byId,
      at: Date.now(),
    };
  }
  state.challengeWindow = null;
  return state;
}

/** Forfeit / disconnect timeout in online games. */
export function forfeitPlayer(state, playerId, { automatic = false } = {}) {
  const pIndex = playerIndex(state, playerId);
  if (pIndex === -1) throw new GameError('Player not found.', 'NOT_IN_GAME');
  if (state.status === 'match_over' || state.status === 'round_over') return state;
  const player = state.players[pIndex];
  player.connected = false;
  player.hand = [];
  const remaining = state.players.filter((p) => p.connected && !p.isAI || p.isAI);
  const candidates = state.players.filter((p) => p.connected);
  log(state, 'forfeit', `${player.name} ${automatic ? 'disconnected and forfeits' : 'forfeits'}.`, playerId);
  if (candidates.length <= 1) {
    const winner = candidates[0] || state.players.find((p) => p.isAI);
    state.status = 'match_over';
    state.matchWinnerId = winner?.id || null;
    state.roundWinnerId = winner?.id || null;
    if (winner) {
      winner.score = Math.max(winner.score, state.targetScore);
      log(state, 'match_win', `${winner.name} wins by forfeit.`, winner.id);
    }
    return state;
  }
  if (state.turn === pIndex) {
    state.turn = mod(state.turn + state.direction, state.players.length);
    state.turnCount += 1;
    state.turnStartedAt = Date.now();
    state.hasDrawn = false;
    state.drawnCardId = null;
  }
  return state;
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

export function publicPlayer(player, { revealHand = false, isSelf = false } = {}) {
  return {
    id: player.id,
    name: player.name,
    avatar: player.avatar,
    color: player.color,
    isAI: player.isAI,
    difficulty: player.difficulty,
    connected: player.connected,
    handCount: player.hand.length,
    score: player.score,
    seat: player.seat,
    unoDeclared: player.unoDeclared,
    hand: revealHand || isSelf ? player.hand.map((c) => ({ ...c })) : undefined,
  };
}

/**
 * Strip every hidden hand before state leaves the server. In local/ solo mode
 * the caller can request `revealAll` for the shared-device UI.
 */
export function getPlayerView(state, viewerId, { revealAll = false } = {}) {
  const viewerIndex = playerIndex(state, viewerId);
  return {
    id: state.id,
    mode: state.mode,
    status: state.status,
    roundNumber: state.roundNumber,
    targetScore: state.targetScore,
    players: state.players.map((p, i) => publicPlayer(p, {
      revealHand: revealAll,
      isSelf: i === viewerIndex,
    })),
    deckCount: state.deck.length,
    discard: state.discard.map((c) => ({ ...c })),
    lastCard: state.lastCard ? { ...state.lastCard } : null,
    currentColor: state.currentColor,
    direction: state.direction,
    turn: state.turn,
    turnPlayerId: state.players[state.turn]?.id || null,
    turnCount: state.turnCount,
    turnStartedAt: state.turnStartedAt || null,
    hasDrawn: viewerIndex === state.turn ? state.hasDrawn : false,
    drawnCardId: viewerIndex === state.turn ? state.drawnCardId : null,
    unoVulnerable: state.unoVulnerable?.playerId || null,
    challengeWindow: state.challengeWindow
      ? {
        byId: state.challengeWindow.byId,
        targetId: state.challengeWindow.targetId,
        previousColor: state.challengeWindow.previousColor,
        canChallenge: state.challengeWindow.targetId === viewerId,
      }
      : null,
    roundWinnerId: state.roundWinnerId,
    matchWinnerId: state.matchWinnerId,
    lastRoundPoints: state.lastRoundPoints,
    lastAction: state.lastAction,
    log: state.log.slice(-30),
  };
}

/** Convenience metadata for the client UI. */
export function getSelfMeta(state, viewerId) {
  const idx = playerIndex(state, viewerId);
  if (idx === -1) return null;
  const isTurn = idx === state.turn;
  const player = state.players[idx];
  return {
    isTurn,
    handCount: player.hand.length,
    legalCardIds: isTurn ? legalCards(state, viewerId).map((c) => c.id) : [],
    canDraw: isTurn && !state.hasDrawn,
    canPass: isTurn && state.hasDrawn,
    canCallUno: player.hand.length <= 2 && !player.unoDeclared,
    canChallenge: state.challengeWindow?.targetId === viewerId,
    mustChooseColor: false,
  };
}
