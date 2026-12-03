import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  playCard,
  drawCard,
  passTurn,
  callUno,
  catchUno,
  challengeWild4,
  startRound,
  playerIndex,
  legalCards,
  mulberry32,
} from '../shared/game-engine.js';
import { chooseAIMove, bestColorFor, shouldChallengeWild4 } from '../shared/ai.js';

function players(n = 4) {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: i === 0 ? 'Human' : `AI ${i}`,
    isAI: i !== 0,
    difficulty: ['easy', 'medium', 'hard'][i % 3],
  }));
}

function driveGame(seed, difficulty) {
  const rng = mulberry32(seed);
  const state = createGame({ players: players(4), rng });
  let actions = 0;
  let rounds = 1;

  while (state.status !== 'match_over' && actions < 6000) {
    actions += 1;

    // Resolve an open challenge before anyone acts.
    if (state.challengeWindow) {
      const target = state.players[playerIndex(state, state.challengeWindow.targetId)];
      if (target?.isAI) {
        if (shouldChallengeWild4(state, target.id, difficulty, rng)) {
          challengeWild4(state, target.id);
          continue;
        }
        state.challengeWindow = null;
      }
    }

    if (state.status === 'round_over') {
      startRound(state);
      rounds += 1;
      continue;
    }

    const current = state.players[state.turn];

    if (current.hand.length === 1 && !current.unoDeclared) {
      // Rivals sometimes catch a missed UNO call.
      if (rng() < 0.25) {
        const rival = state.players.find((p) => p.id !== current.id);
        catchUno(state, rival.id, current.id);
        continue;
      }
    }

    if (current.isAI) {
      if (current.hand.length <= 2 && !current.unoDeclared) callUno(state, current.id);
      const move = chooseAIMove(state, current.id, difficulty, rng);
      if (!move) break;
      if (move.type === 'play') {
        playCard(state, current.id, move.cardId, { color: move.color, declareUno: move.declareUno });
      } else if (move.type === 'draw') {
        drawCard(state, current.id);
      } else if (move.type === 'pass') {
        passTurn(state, current.id);
      }
    } else {
      // Simulated human: random legal move or draw + pass.
      const legal = legalCards(state, current.id);
      if (state.hasDrawn) {
        const drawn = current.hand.find((c) => c.id === state.drawnCardId);
        if (drawn && legal.some((c) => c.id === drawn.id)) {
          const color = drawn.color === 'wild' ? bestColorFor(state, current.id, rng) : undefined;
          playCard(state, current.id, drawn.id, { color, declareUno: true });
        } else {
          passTurn(state, current.id);
        }
      } else if (legal.length) {
        const card = legal[Math.floor(rng() * legal.length)];
        const color = card.color === 'wild' ? bestColorFor(state, current.id, rng) : undefined;
        playCard(state, current.id, card.id, { color, declareUno: true });
      } else {
        drawCard(state, current.id);
      }
    }
  }

  return { state, actions, rounds };
}

for (const difficulty of ['easy', 'medium', 'hard']) {
  test(`${difficulty} AI completes full matches legally`, () => {
    for (const seed of [1, 7, 21, 88]) {
      const { state, actions } = driveGame(seed, difficulty);
      assert.ok(actions < 6000, 'game should terminate');
      assert.equal(state.status, 'match_over', `seed ${seed} should reach match over`);
      assert.ok(state.players.some((p) => p.score >= state.targetScore));
      assert.ok(state.matchWinnerId);
      if (state.unoVulnerable) {
        assert.ok(state.players.some((p) => p.id === state.unoVulnerable.playerId));
      }
    }
  });
}

test('AI picks the colour it holds most often', () => {
  const state = createGame({
    players: players(4),
    rng: mulberry32(5),
  });
  state.players[0].hand = [
    { id: 'a', color: 'green', value: 1 },
    { id: 'b', color: 'green', value: 2 },
    { id: 'c', color: 'green', value: 3 },
    { id: 'd', color: 'blue', value: 4 },
  ];
  assert.equal(bestColorFor(state, 'p0', () => 0.1), 'green');
});

test('AI returns null when it is not its turn', () => {
  const state = createGame({ players: players(4), rng: mulberry32(5) });
  const notTurn = state.players.find((_, i) => i !== state.turn);
  assert.equal(chooseAIMove(state, notTurn.id, 'hard'), null);
});

test('AI plays a legal card through the public engine', () => {
  const state = createGame({ players: players(4), rng: mulberry32(9) });
  state.turn = 1;
  state.players[1].hand = [
    { id: 'x1', color: state.currentColor, value: 'skip' },
    { id: 'x2', color: 'wild', value: 'wild' },
  ];
  state.players[2].hand = [{ id: 'y1', color: 'red', value: 1 }];
  const move = chooseAIMove(state, 'p1', 'hard', mulberry32(1));
  assert.equal(move.type, 'play');
  assert.ok(['x1', 'x2'].includes(move.cardId));
  assert.doesNotThrow(() => playCard(state, 'p1', move.cardId, { color: move.color, declareUno: true }));
});
