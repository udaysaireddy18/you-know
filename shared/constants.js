export const COLORS = ['red', 'blue', 'green', 'yellow'];

export const VALUE_LABELS = {
  skip: 'Skip',
  reverse: 'Reverse',
  draw2: 'Draw Two',
  wild: 'Wild',
  wild4: 'Wild Draw Four',
};

export const ACTION_VALUES = ['skip', 'reverse', 'draw2'];
export const WILD_VALUES = ['wild', 'wild4'];

export const MATCH_TARGET_SCORE = 500;
export const INITIAL_HAND_SIZE = 7;
export const MAX_PLAYERS = 4;
export const MIN_PLAYERS = 2;

export const DIFFICULTIES = {
  easy: { label: 'Easy', reactionMs: 950 },
  medium: { label: 'Medium', reactionMs: 850 },
  hard: { label: 'Hard', reactionMs: 700 },
};

export const MODES = {
  single: 'single',
  online: 'online',
  local: 'local',
};

export function labelForValue(value) {
  if (typeof value === 'number' || /^\d$/.test(String(value))) return String(value);
  return VALUE_LABELS[value] || String(value);
}

export function cardPoints(card) {
  if (!card) return 0;
  if (typeof card.value === 'number') return card.value;
  if (card.value === 'wild' || card.value === 'wild4') return 50;
  return 20;
}

export function sortHand(hand, colorOrder = COLORS) {
  const wildRank = 5;
  const valueRank = (v) => {
    if (typeof v === 'number') return v;
    return { skip: 10, reverse: 11, draw2: 12, wild: 13, wild4: 14 }[v] ?? 20;
  };
  return [...hand].sort((a, b) => {
    const ca = colorOrder.indexOf(a.color);
    const cb = colorOrder.indexOf(b.color);
    const ra = ca === -1 ? wildRank : ca;
    const rb = cb === -1 ? wildRank : cb;
    if (ra !== rb) return ra - rb;
    return valueRank(a.value) - valueRank(b.value);
  });
}
