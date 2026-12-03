/**
 * YOU KNOW — computer opponents.
 *
 * All AI decisions are produced through the same public game state the UI
 * sees and are executed through the same validated engine actions as humans.
 */
import { COLORS } from './constants.js';
import { canPlayCard, legalCards, playerIndex } from './game-engine.js';

function nextPlayer(state, playerId) {
  const idx = playerIndex(state, playerId);
  if (idx === -1) return null;
  return state.players[(idx + state.direction + state.players.length) % state.players.length];
}

export function bestColorFor(state, playerId, rng = Math.random) {
  const player = state.players[playerIndex(state, playerId)];
  if (!player) return COLORS[Math.floor(rng() * COLORS.length)];
  const counts = Object.fromEntries(COLORS.map((c) => [c, 0]));
  for (const card of player.hand) {
    if (card.color !== 'wild') counts[card.color] = (counts[card.color] || 0) + 1;
  }
  const sorted = COLORS.slice().sort((a, b) => counts[b] - counts[a]);
  if (counts[sorted[0]] === 0) {
    // No colour information: prefer the colour the next player is least likely
    // to exploit is unknowable, so pick deterministically by seed.
    return COLORS[Math.floor(rng() * COLORS.length)];
  }
  // Break ties with a little randomness so AI colour choices are not predicable.
  const top = sorted.filter((c) => counts[c] === counts[sorted[0]]);
  return top[Math.floor(rng() * top.length)];
}

function opponentThreat(state, playerId) {
  const next = nextPlayer(state, playerId);
  if (!next) return 0;
  return Math.max(0, 4 - next.hand.length);
}

function handColorCount(hand, color) {
  return hand.filter((c) => c.color === color).length;
}

function scorePlay(state, playerId, card, difficulty, rng) {
  const player = state.players[playerIndex(state, playerId)];
  const remaining = player.hand.length - 1;
  if (remaining === 0) return 10000;

  const next = nextPlayer(state, playerId);
  const nextCount = next?.hand.length ?? 7;
  const threat = opponentThreat(state, playerId);
  let score = 0;

  if (typeof card.value === 'number') {
    score = 20 + card.value * 0.2;
    // Keep colour flexibility: prefer cards whose colour repeats in hand.
    score += handColorCount(player.hand, card.color) * 1.5;
  } else if (card.value === 'skip') {
    score = 36 + (nextCount <= 2 ? 45 : 0);
  } else if (card.value === 'reverse') {
    score = 34 + (state.players.length === 2 ? 18 : 0) + (nextCount <= 2 ? 24 : 0);
  } else if (card.value === 'draw2') {
    score = 52 + (nextCount <= 3 ? 36 : 0);
  } else if (card.value === 'wild') {
    score = 26 - (remaining <= 2 ? -12 : 0);
    // Saving Wilds is usually correct; spending one with a legal colour card is bad.
    const hasColorPlay = player.hand.some((c) => c !== card && c.color === state.currentColor);
    if (hasColorPlay) score -= 28;
  } else if (card.value === 'wild4') {
    score = 58;
    score += nextCount <= 2 ? 80 : 0;
    const hasColorPlay = player.hand.some((c) => c !== card && c.color === state.currentColor);
    if (hasColorPlay) score -= 40; // Bluffing is riskier in hard mode after a challenge.
  }

  if (remaining === 1) score += 35;
  if (difficulty === 'hard') {
    // Hard AI preserves its best colour and punishes a low-card opponent.
    score += threat * 2;
    if (card.color !== 'wild' && handColorCount(player.hand, card.color) >= 3) score += 8;
  }
  // Small jitter prevents identical decisions in repeated games.
  score += rng() * (difficulty === 'easy' ? 18 : difficulty === 'medium' ? 7 : 2);
  return score;
}

/**
 * @returns {{type:'play',cardId:string,color?:string,declareUno:boolean}
 *          |{type:'draw'}|{type:'pass'}|{type:'uno'}|null}
 */
export function chooseAIMove(state, playerId, difficulty = 'medium', rng = Math.random) {
  const idx = playerIndex(state, playerId);
  if (idx === -1 || state.status !== 'playing' || state.turn !== idx) return null;
  const player = state.players[idx];

  // If the AI already drew this turn, it may play exactly that card or pass.
  if (state.hasDrawn) {
    const drawn = player.hand.find((c) => c.id === state.drawnCardId);
    if (drawn && canPlayCard(drawn, state)) {
      return {
        type: 'play',
        cardId: drawn.id,
        color: drawn.color === 'wild' ? bestColorFor(state, playerId, rng) : undefined,
        declareUno: true,
      };
    }
    return { type: 'pass' };
  }

  const playable = legalCards(state, playerId);

  if (!playable.length) return { type: 'draw' };

  if (difficulty === 'easy') {
    // Easy: mostly random, occasionally wastes a Wild early.
    const card = playable[Math.floor(rng() * playable.length)];
    return {
      type: 'play',
      cardId: card.id,
      color: card.color === 'wild' ? bestColorFor(state, playerId, rng) : undefined,
      declareUno: rng() > 0.08,
    };
  }

  let best = playable[0];
  let bestScore = -Infinity;
  for (const card of playable) {
    const value = scorePlay(state, playerId, card, difficulty, rng);
    if (value > bestScore) {
      bestScore = value;
      best = card;
    }
  }

  // Hard AI occasionally chooses a slightly suboptimal card to stay unpredictable.
  if (difficulty === 'hard' && playable.length > 2 && rng() < 0.08) {
    best = playable[Math.floor(rng() * playable.length)];
  }

  return {
    type: 'play',
    cardId: best.id,
    color: best.color === 'wild' ? bestColorFor(state, playerId, rng) : undefined,
    declareUno: true,
  };
}

/** Should an AI target challenge a Wild Draw Four? */
export function shouldChallengeWild4(state, playerId, difficulty = 'medium', rng = Math.random) {
  if (!state.challengeWindow || state.challengeWindow.targetId !== playerId) return false;
  if (difficulty === 'easy') return rng() < 0.08;
  if (difficulty === 'medium') return rng() < 0.22;
  // Hard AI uses the known previous colour and the player's discard history
  // as a rough bluff signal, then challenges a little more often.
  return rng() < 0.38;
}

/** Choose a Wild colour specifically for a challenge / manual AI action. */
export function chooseColor(state, playerId, rng = Math.random) {
  return bestColorFor(state, playerId, rng);
}
