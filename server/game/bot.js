// Simple but sensible move picker. Used for bots and for auto-play
// when a human runs out of time or disconnects.
const { HOME_PROGRESS, LAST_TRACK_PROGRESS, SAFE_SQUARES, absolutePosition } = require('./constants');

function isThreatened(game, color, progress) {
  const abs = absolutePosition(color, progress);
  if (abs === null || SAFE_SQUARES.has(abs)) return false;
  // Any opponent token 1..6 squares behind this square?
  for (const other of game.players) {
    if (other.color === color || other.finished) continue;
    for (const p of other.tokens) {
      const oAbs = absolutePosition(other.color, p);
      if (oAbs === null) continue;
      const gap = (abs - oAbs + 52) % 52;
      if (gap >= 1 && gap <= 6) return true;
    }
  }
  return false;
}

function scoreMove(game, player, tokenIndex) {
  const from = player.tokens[tokenIndex];
  const to = from === -1 ? 0 : from + game.dice;
  let score = to * 0.5; // prefer advancing far tokens a little

  if (from === -1) score += 60; // open a new token
  if (to === HOME_PROGRESS) score += 90;
  if (from <= LAST_TRACK_PROGRESS && to > LAST_TRACK_PROGRESS) score += 40; // into safe home stretch

  const abs = absolutePosition(player.color, to);
  if (abs !== null) {
    if (SAFE_SQUARES.has(abs)) score += 25;
    else {
      // capture?
      for (const other of game.players) {
        if (other.id === player.id) continue;
        if (other.tokens.some((p) => absolutePosition(other.color, p) === abs)) score += 120;
      }
    }
    if (isThreatened(game, player.color, to)) score -= 35;
  }
  if (from >= 0 && isThreatened(game, player.color, from)) score += 30; // run away
  return score;
}

function pickMove(game) {
  const player = game.currentPlayer;
  let best = game.movable[0];
  let bestScore = -Infinity;
  for (const t of game.movable) {
    const s = scoreMove(game, player, t) + Math.random(); // tiny randomness
    if (s > bestScore) {
      bestScore = s;
      best = t;
    }
  }
  return best;
}

module.exports = { pickMove };
