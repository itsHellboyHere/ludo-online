// Server-authoritative Ludo engine. Pure logic: no sockets, no timers.
const {
  COLORS,
  HOME_PROGRESS,
  LAST_TRACK_PROGRESS,
  TOKENS_PER_PLAYER,
  SAFE_SQUARES,
  absolutePosition,
} = require('./constants');

class LudoGame {
  /**
   * @param {Array<{id:string,name:string,color:string}>} players
   */
  constructor(players) {
    // Keep players in clockwise colour order
    this.players = [...players]
      .sort((a, b) => COLORS.indexOf(a.color) - COLORS.indexOf(b.color))
      .map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        tokens: Array(TOKENS_PER_PLAYER).fill(-1),
        finished: false,
      }));
    this.turnIndex = 0;
    this.phase = 'roll'; // 'roll' | 'move' | 'over'
    this.dice = null;
    this.sixCount = 0;
    this.movable = [];
    this.rankings = []; // player ids in finishing order
    this.moveCount = 0;
  }

  get currentPlayer() {
    return this.players[this.turnIndex];
  }

  playerById(id) {
    return this.players.find((p) => p.id === id);
  }

  /** Token indexes the player could move with this dice value */
  getMovable(player, dice) {
    const result = [];
    player.tokens.forEach((progress, i) => {
      if (progress === -1) {
        if (dice === 6) result.push(i);
      } else if (progress < HOME_PROGRESS && progress + dice <= HOME_PROGRESS) {
        result.push(i);
      }
    });
    return result;
  }

  /**
   * Roll the dice for the current player.
   * @returns {object} event describing what happened
   */
  roll(playerId, forcedValue) {
    const player = this.currentPlayer;
    if (this.phase !== 'roll') throw new Error('Not time to roll');
    if (player.id !== playerId) throw new Error('Not your turn');

    const value = forcedValue || 1 + Math.floor(Math.random() * 6);
    this.dice = value;
    this.sixCount = value === 6 ? this.sixCount + 1 : 0;

    const event = { type: 'rolled', playerId, color: player.color, value, movable: [], passed: false };

    if (this.sixCount === 3) {
      // Three sixes in a row: turn is lost
      event.passed = true;
      event.reason = 'three-sixes';
      this.nextTurn();
      return event;
    }

    this.movable = this.getMovable(player, value);
    event.movable = [...this.movable];

    if (this.movable.length === 0) {
      event.passed = true;
      event.reason = 'no-moves';
      this.nextTurn();
    } else {
      this.phase = 'move';
    }
    return event;
  }

  /**
   * Move a token of the current player by the rolled dice.
   * @returns {object} event describing the move
   */
  move(playerId, tokenIndex) {
    const player = this.currentPlayer;
    if (this.phase !== 'move') throw new Error('Roll first');
    if (player.id !== playerId) throw new Error('Not your turn');
    if (!this.movable.includes(tokenIndex)) throw new Error('That token cannot move');

    const from = player.tokens[tokenIndex];
    const to = from === -1 ? 0 : from + this.dice;
    player.tokens[tokenIndex] = to;
    this.moveCount++;

    // Captures: only on the main track and never on a safe square
    const captured = [];
    const abs = absolutePosition(player.color, to);
    if (abs !== null && !SAFE_SQUARES.has(abs)) {
      for (const other of this.players) {
        if (other.id === player.id) continue;
        other.tokens.forEach((p, i) => {
          if (absolutePosition(other.color, p) === abs) {
            captured.push({ playerId: other.id, color: other.color, token: i, from: p });
            other.tokens[i] = -1;
          }
        });
      }
    }

    const reachedHome = to === HOME_PROGRESS;
    let playerFinished = false;
    if (player.tokens.every((p) => p === HOME_PROGRESS)) {
      player.finished = true;
      playerFinished = true;
      this.rankings.push(player.id);
    }

    const event = {
      type: 'moved',
      playerId,
      color: player.color,
      token: tokenIndex,
      from,
      to,
      dice: this.dice,
      captured,
      reachedHome,
      playerFinished,
      extraTurn: false,
      gameOver: false,
    };

    // Game ends when only one player is still playing
    const stillPlaying = this.players.filter((p) => !p.finished);
    if (stillPlaying.length <= 1) {
      stillPlaying.forEach((p) => {
        p.finished = true;
        this.rankings.push(p.id);
      });
      this.phase = 'over';
      this.movable = [];
      event.gameOver = true;
      event.rankings = [...this.rankings];
      return event;
    }

    const bonus = this.dice === 6 || captured.length > 0 || reachedHome;
    if (bonus && !player.finished) {
      event.extraTurn = true;
      if (this.dice !== 6) this.sixCount = 0;
      this.phase = 'roll';
      this.movable = [];
    } else {
      this.nextTurn();
    }
    return event;
  }

  /** A player leaves for good: their tokens go away and they are out */
  removePlayer(playerId) {
    const idx = this.players.findIndex((p) => p.id === playerId);
    if (idx === -1 || this.phase === 'over') return null;
    const wasTurn = idx === this.turnIndex;
    const player = this.players[idx];
    player.finished = true;
    player.left = true;
    player.tokens = player.tokens.map(() => -1);

    const stillPlaying = this.players.filter((p) => !p.finished);
    if (stillPlaying.length <= 1) {
      stillPlaying.forEach((p) => {
        p.finished = true;
        this.rankings.push(p.id);
      });
      this.phase = 'over';
      return { type: 'over', rankings: [...this.rankings] };
    }
    if (wasTurn) this.nextTurn();
    return { type: 'left', playerId };
  }

  nextTurn() {
    this.sixCount = 0;
    this.movable = [];
    this.phase = 'roll';
    const n = this.players.length;
    for (let step = 1; step <= n; step++) {
      const i = (this.turnIndex + step) % n;
      if (!this.players[i].finished) {
        this.turnIndex = i;
        return;
      }
    }
  }

  toJSON() {
    return {
      players: this.players.map((p) => ({
        id: p.id,
        color: p.color,
        tokens: [...p.tokens],
        finished: p.finished,
        left: !!p.left,
      })),
      turnPlayerId: this.phase === 'over' ? null : this.currentPlayer.id,
      turnColor: this.phase === 'over' ? null : this.currentPlayer.color,
      phase: this.phase,
      dice: this.dice,
      movable: [...this.movable],
      rankings: [...this.rankings],
    };
  }
}

module.exports = LudoGame;
