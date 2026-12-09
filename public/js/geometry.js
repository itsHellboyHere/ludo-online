// Board geometry on a 15x15 grid. Points are {x, y} in grid units (cell centres = n + 0.5).
// Must mirror server/game/constants.js (START indexes, 52-square track).

export const START = { red: 0, green: 13, yellow: 26, blue: 39 };
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// [row, col] of the 52 track squares, clockwise from red's start square
export const TRACK = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0],
];

export const HOME_COLUMN = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

// Where finished tokens rest (inside the centre triangles)
export const FINISH = {
  red: { x: 6.55, y: 7.5 },
  green: { x: 7.5, y: 6.55 },
  yellow: { x: 8.45, y: 7.5 },
  blue: { x: 7.5, y: 8.45 },
};

// Top-left [row, col] of each 6x6 yard
export const YARD = { red: [0, 0], green: [0, 9], yellow: [9, 9], blue: [9, 0] };

const center = ([r, c]) => ({ x: c + 0.5, y: r + 0.5 });

export function yardSlot(color, i) {
  const [r0, c0] = YARD[color];
  const dx = i % 2 === 0 ? 2 : 4;
  const dy = i < 2 ? 2 : 4;
  return { x: c0 + dx, y: r0 + dy };
}

/** Screen point for a token of `color` at `progress` (-1..56) */
export function pointFor(color, progress, tokenIndex) {
  if (progress < 0) return yardSlot(color, tokenIndex);
  if (progress <= 50) return center(TRACK[(START[color] + progress) % 52]);
  if (progress <= 55) return center(HOME_COLUMN[color][progress - 51]);
  return { ...FINISH[color] };
}

/** Stable key for "same square" grouping */
export function squareKey(color, progress, tokenIndex) {
  if (progress < 0) return `yard-${color}-${tokenIndex}`;
  if (progress <= 50) return `t${(START[color] + progress) % 52}`;
  if (progress <= 55) return `h-${color}-${progress}`;
  return `f-${color}`;
}
