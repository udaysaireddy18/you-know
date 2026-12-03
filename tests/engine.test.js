import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDeck,
  createGame,
  playCard,
  drawCard,
  passTurn,
  callUno,
  catchUno,
  challengeWild4,
  startRound,
  getPlayerView,
  legalCards,
  canPlayCard,
  mulberry32,
  GameError,
} from '../shared/game-engine.js';

const C = (id, color, value) => ({ id, color, value, points: 0 });

function makePlayers(n = 4) {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `Player ${i}`,
    avatar: '◈',
    isAI: i > 0,
    difficulty: 'medium',
  }));
}

function controlled({
  hands = [[], [], [], []],
  top = C('top', 'red', 5),
  deck = [],
  turn = 0,
  colors = 'red',
} = {}) {
  const state = createGame({ players: makePlayers(hands.length), rng: mulberry32(42) });
  state.status = 'playing';
  state.turn = turn;
  state.direction = 1;
  state.discard = [top];
  state.lastCard = top;
  state.currentColor = colors;
  state.deck = deck.length ? deck : Array.from({ length: 30 }, (_, i) => C(`fill${i}`, 'blue', String(i % 10)));
  state.hasDrawn = false;
  state.drawnCardId = null;
  state.unoVulnerable = null;
  state.challengeWindow = null;
  state.players.forEach((p, i) => {
    p.hand = hands[i] || [];
    p.score = 0;
    p.unoDeclared = false;
  });
  return state;
}

test('classic deck has all 108 cards with correct colour distribution', () => {
  const deck = createDeck();
  assert.equal(deck.length, 108);
  for (const color of ['red', 'blue', 'green', 'yellow']) {
    const cards = deck.filter((c) => c.color === color);
    assert.equal(cards.length, 25);
    assert.equal(cards.filter((c) => c.value === 0).length, 1);
    assert.equal(cards.filter((c) => c.value === 'skip').length, 2);
    assert.equal(cards.filter((c) => c.value === 'draw2').length, 2);
  }
  assert.equal(deck.filter((c) => c.value === 'wild').length, 4);
  assert.equal(deck.filter((c) => c.value === 'wild4').length, 4);
  assert.equal(new Set(deck.map((c) => c.id)).size, 108);
});

test('new game deals seven cards and flips a valid discard', () => {
  const state = createGame({ players: makePlayers(4), rng: mulberry32(7) });
  assert.equal(state.players.length, 4);
  for (const p of state.players) assert.equal(p.hand.length, 7);
  assert.equal(state.discard.length, 1);
  assert.ok(['red', 'blue', 'green', 'yellow'].includes(state.currentColor));
  assert.equal(state.status, 'playing');
});

test('matching by colour or value is legal; mismatches are rejected', () => {
  const state = controlled({
    hands: [[C('a', 'red', 7), C('b', 'blue', 5), C('c', 'green', 2)], [C('d', 'red', 1)], [C('e', 'red', 2)], [C('f', 'red', 3)]],
    top: C('top', 'red', 5),
  });
  assert.equal(canPlayCard(state.players[0].hand[0], state), true);
  assert.equal(canPlayCard(state.players[0].hand[1], state), true);
  assert.equal(canPlayCard(state.players[0].hand[2], state), false);
  assert.throws(() => playCard(state, 'p0', 'c'), (err) => err instanceof GameError && err.code === 'ILLEGAL_CARD');
});

test('playing a matching card advances turn and updates the discard', () => {
  const state = controlled({
    hands: [[C('a', 'red', 7), C('x', 'blue', 1)], [C('d', 'red', 1)], [C('e', 'red', 2)], [C('f', 'red', 3)]],
  });
  playCard(state, 'p0', 'a');
  assert.equal(state.discard.at(-1).id, 'a');
  assert.equal(state.turn, 1);
  assert.equal(state.players[0].hand.length, 1);
});

test('out of turn actions are rejected', () => {
  const state = controlled({ hands: [[C('a', 'red', '7')], [C('b', 'red', '1')], [C('c', 'red', '2')], [C('d', 'red', '3')]] });
  assert.throws(() => playCard(state, 'p1', 'b'), (err) => err.code === 'NOT_YOUR_TURN');
  assert.throws(() => drawCard(state, 'p2'), (err) => err.code === 'NOT_YOUR_TURN');
});

test('wild card requires a colour and sets current colour', () => {
  const state = controlled({
    hands: [[C('w', 'wild', 'wild'), C('x', 'red', '9')], [C('a', 'red', '1')], [C('b', 'red', '2')], [C('c', 'red', '3')]],
  });
  assert.throws(() => playCard(state, 'p0', 'w'), (err) => err.code === 'COLOR_REQUIRED');
  playCard(state, 'p0', 'w', { color: 'green' });
  assert.equal(state.currentColor, 'green');
  assert.equal(state.turn, 1);
});

test('after drawing the player may only play the drawn card or pass', () => {
  const state = controlled({
    hands: [[C('a', 'red', 7), C('b', 'red', 8)], [C('c', 'red', 1)], [C('d', 'red', 2)], [C('e', 'red', 3)]],
    deck: [...Array.from({ length: 20 }, (_, i) => C(`d${i}`, 'blue', 1)), C('draw1', 'green', 4)],
  });
  drawCard(state, 'p0');
  assert.equal(state.hasDrawn, true);
  assert.equal(state.drawnCardId, 'draw1');
  assert.throws(() => playCard(state, 'p0', 'a'), (err) => err.code === 'ONLY_DRAWN_CARD');
  passTurn(state, 'p0');
  assert.equal(state.turn, 1);
  assert.equal(state.hasDrawn, false);
});

test('draw two makes the next player draw two and skips them', () => {
  const state = controlled({
    hands: [[C('a', 'red', 'draw2'), C('x', 'blue', '9')], [C('b', 'red', '1')], [C('c', 'red', '2')], [C('d', 'red', '3')]],
  });
  playCard(state, 'p0', 'a');
  assert.equal(state.players[1].hand.length, 3);
  assert.equal(state.turn, 2);
});

test('reverse flips direction; with two players it acts as a skip', () => {
  const state = controlled({
    hands: [[C('r', 'red', 'reverse'), C('x', 'blue', '1')], [C('b', 'red', '1')]],
    top: C('top', 'red', '5'),
  });
  playCard(state, 'p0', 'r');
  assert.equal(state.direction, -1);
  assert.equal(state.turn, 0);
});

test('skip jumps the next player', () => {
  const state = controlled({
    hands: [[C('s', 'red', 'skip'), C('x', 'blue', '1')], [C('b', 'red', '1')], [C('c', 'red', '2')], [C('d', 'red', '3')]],
  });
  playCard(state, 'p0', 's');
  assert.equal(state.turn, 2);
});

test('UNO call protects a player; failing to call allows a two-card catch', () => {
  const state = controlled({
    hands: [[C('a', 'red', '7'), C('b', 'blue', '2')], [C('c', 'red', '1')], [C('d', 'red', '2')], [C('e', 'red', '3')]],
  });
  callUno(state, 'p0');
  playCard(state, 'p0', 'a');
  assert.equal(state.players[0].hand.length, 1);
  assert.equal(state.unoVulnerable, null);

  const state2 = controlled({
    hands: [[C('a', 'red', '7'), C('b', 'blue', '2')], [C('c', 'red', '1')], [C('d', 'red', '2')], [C('e', 'red', '3')]],
  });
  playCard(state2, 'p0', 'a');
  assert.equal(state2.unoVulnerable.playerId, 'p0');
  catchUno(state2, 'p1', 'p0');
  assert.equal(state2.players[0].hand.length, 3);
  assert.equal(state2.unoVulnerable, null);
});

test('winning a round scores opponents hands and advances the match', () => {
  const state = controlled({
    hands: [
      [C('a', 'red', 7)],
      [C('b', 'blue', 5), C('c', 'wild', 'wild')],
      [C('d', 'green', 'skip')],
      [C('e', 'yellow', 9)],
    ],
    top: C('top', 'red', 5),
  });
  playCard(state, 'p0', 'a');
  assert.equal(state.status, 'round_over');
  assert.equal(state.roundWinnerId, 'p0');
  // 5 + 50 + 20 + 9 = 84
  assert.equal(state.players[0].score, 84);
  assert.equal(state.lastRoundPoints, 84);
  startRound(state);
  assert.equal(state.roundNumber, 2);
  assert.equal(state.status, 'playing');
  assert.equal(state.players[0].score, 84);
});

test('reaching the target score ends the match', () => {
  const state = controlled({
    hands: [[C('a', 'red', 7)], [C('b', 'wild', 'wild')], [C('c', 'red', 1)], [C('d', 'red', 2)]],
  });
  state.targetScore = 100;
  state.players[0].score = 60;
  playCard(state, 'p0', 'a');
  assert.equal(state.players[0].score, 113);
  assert.equal(state.status, 'match_over');
  assert.equal(state.matchWinnerId, 'p0');
});

test('legal Wild Draw Four can be challenged — challenger draws two extra', () => {
  const state = controlled({
    hands: [[C('w', 'wild', 'wild4'), C('x', 'blue', '9')], [C('b', 'red', '1')], [C('c', 'red', '2')], [C('d', 'red', '3')]],
    colors: 'red',
  });
  // No red cards held, so the +4 is legal.
  playCard(state, 'p0', 'w', { color: 'green' });
  assert.equal(state.players[1].hand.length, 5, 'target draws four');
  assert.equal(state.challengeWindow.targetId, 'p1');
  challengeWild4(state, 'p1');
  assert.equal(state.players[1].hand.length, 7, 'wrong challenge draws two more');
  assert.equal(state.challengeWindow, null);
});

test('illegal Wild Draw Four challenge penalises the bluffer', () => {
  const state = controlled({
    hands: [[C('w', 'wild', 'wild4'), C('x', 'red', '9')], [C('b', 'red', '1')], [C('c', 'red', '2')], [C('d', 'red', '3')]],
    colors: 'red',
  });
  playCard(state, 'p0', 'w', { color: 'green' });
  assert.equal(state.challengeWindow.wasLegal, false);
  const before = state.players[0].hand.length;
  challengeWild4(state, 'p1');
  assert.equal(state.players[0].hand.length, before + 4);
  assert.equal(state.players[1].hand.length, 5);
});

test('draw pile reshuffles the discard pile when exhausted', () => {
  const state = controlled({
    hands: [[C('a', 'red', '7')], [C('b', 'red', '1')], [C('c', 'red', '2')], [C('d', 'red', '3')]],
    deck: [],
  });
  state.deck = [];
  state.discard = [C('x1', 'blue', '1'), C('x2', 'green', '2'), C('x3', 'yellow', '3'), C('top', 'red', '5')];
  state.lastCard = state.discard.at(-1);
  drawCard(state, 'p0');
  assert.equal(state.reshuffles, 1);
  assert.equal(state.players[0].hand.length, 2);
});

test('player views never expose other hands', () => {
  const state = createGame({ players: makePlayers(4), rng: mulberry32(3) });
  const view = getPlayerView(state, 'p0');
  assert.equal(view.players[0].hand.length, 7);
  assert.equal(view.players[1].hand, undefined);
  assert.equal(view.players[2].hand, undefined);
  const local = getPlayerView(state, 'p0', { revealAll: true });
  assert.equal(local.players[1].hand.length, 7);
});

test('legalCards only returns playable cards', () => {
  const state = controlled({
    hands: [[C('a', 'red', 7), C('b', 'green', 5), C('c', 'blue', 2)], [C('d', 'red', 1)]],
  });
  assert.deepEqual(legalCards(state, 'p0').map((c) => c.id), ['a', 'b']);
});
