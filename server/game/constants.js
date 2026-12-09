// Board rules shared by the game engine and bots.
// Track = 52 squares numbered clockwise. Each colour enters at its START index.
// A token's "progress" is relative to its own colour:
//   -1        -> still in the yard
//   0 .. 50   -> on the shared main track
//   51 .. 55  -> on its own coloured home stretch
//   56        -> reached HOME (finished)

const COLORS = ['red', 'green', 'yellow', 'blue']; // clockwise turn order

const START = { red: 0, green: 13, yellow: 26, blue: 39 };

const TRACK_LENGTH = 52;
const LAST_TRACK_PROGRESS = 50; // last main-track square before home stretch
const HOME_PROGRESS = 56;
const TOKENS_PER_PLAYER = 4;

// Safe squares: every start square + every star square (start + 8)
const SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// Which colours play for a given player count (opposite corners for 2 players)
const SEATING = {
  2: ['red', 'yellow'],
  3: ['red', 'green', 'yellow'],
  4: ['red', 'green', 'yellow', 'blue'],
};

function absolutePosition(color, progress) {
  if (progress < 0 || progress > LAST_TRACK_PROGRESS) return null;
  return (START[color] + progress) % TRACK_LENGTH;
}

module.exports = {
  COLORS,
  START,
  TRACK_LENGTH,
  LAST_TRACK_PROGRESS,
  HOME_PROGRESS,
  TOKENS_PER_PLAYER,
  SAFE_SQUARES,
  SEATING,
  absolutePosition,
};
