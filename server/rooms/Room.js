// One game room: lobby players, the running game and its turn timer.
const crypto = require('crypto');
const LudoGame = require('../game/LudoGame');
const { pickMove } = require('../game/bot');
const { SEATING } = require('../game/constants');
const Comms = require('./Comms');

const TURN_MS = 20000;          // a human gets 20s per action
const DISCONNECTED_DELAY = 1500; // auto-play speed for offline players
const BOT_ROLL_DELAY = 900;
const BOT_MOVE_DELAY = 650;
const STEP_MS = 170;             // must match client hop speed (public/js/config.js)
const DICE_ANIM_MS = 750;
const AUTO_SINGLE_MOVE_DELAY = 450;
const BOT_NAMES = ['Bot Raju', 'Bot Pinky', 'Bot Chintu', 'Bot Golu'];

class Room {
  constructor(code, io, onEmpty) {
    this.code = code;
    this.io = io;
    this.onEmpty = onEmpty;
    this.players = []; // {id, name, socketId, connected, isBot}
    this.hostId = null;
    this.game = null;
    this.timer = null;
    this.turnDeadline = null;
    this.status = 'lobby'; // lobby | playing | over
    this.lastActive = Date.now();
    this.comms = new Comms(this);
  }

  // ---------- lobby ----------
  addHuman(name, socketId) {
    if (this.status !== 'lobby') throw new Error('Game already started');
    if (this.players.length >= 4) throw new Error('Room is full (4 players)');
    const player = {
      id: crypto.randomUUID(),
      name: cleanName(name),
      socketId,
      connected: true,
      isBot: false,
    };
    this.players.push(player);
    if (!this.hostId) this.hostId = player.id;
    return player;
  }

  addBot(requesterId) {
    this.assertHost(requesterId);
    if (this.status !== 'lobby') throw new Error('Game already started');
    if (this.players.length >= 4) throw new Error('Room is full');
    const used = new Set(this.players.map((p) => p.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) || 'Bot';
    this.players.push({ id: crypto.randomUUID(), name, socketId: null, connected: true, isBot: true });
    this.broadcastState();
  }

  kick(requesterId, playerId) {
    this.assertHost(requesterId);
    if (this.status !== 'lobby') throw new Error('Cannot remove during a game');
    const target = this.players.find((p) => p.id === playerId);
    if (!target || target.id === this.hostId) return;
    this.players = this.players.filter((p) => p.id !== playerId);
    if (target.socketId) this.io.to(target.socketId).emit('room:kicked');
    this.broadcastState();
  }

  start(requesterId) {
    this.assertHost(requesterId);
    if (this.status === 'playing') throw new Error('Already playing');
    if (this.players.length < 2) throw new Error('Need at least 2 players (add a bot or invite a friend)');
    const colors = SEATING[this.players.length];
    this.players.forEach((p, i) => (p.color = colors[i]));
    this.game = new LudoGame(this.players);
    this.status = 'playing';
    this.broadcastState();
    this.emitEvent({ type: 'start' });
    this.scheduleTurn(600);
  }

  rematch(requesterId) {
    this.assertHost(requesterId);
    // players that left are dropped, others stay
    this.players = this.players.filter((p) => p.isBot || p.connected);
    this.clearTimer();
    this.game = null;
    this.status = 'lobby';
    this.broadcastState();
  }

  // ---------- connections ----------
  reconnect(playerId, socketId) {
    const p = this.players.find((x) => x.id === playerId && !x.isBot);
    if (!p) return null;
    p.socketId = socketId;
    p.connected = true;
    this.lastActive = Date.now();
    this.emptySince = null;
    if (this.status === 'playing' && this.game) {
      // Resume the game loop (it pauses when everyone is offline) and give
      // a returning player their full turn time back.
      if (!this.timer || this.game.currentPlayer.id === p.id) this.scheduleTurn(300);
    }
    this.broadcastState();
    return p;
  }

  disconnect(socketId) {
    const p = this.players.find((x) => x.socketId === socketId);
    if (!p) return;
    this.comms.leaveVoice(p.id);
    p.connected = false;
    p.socketId = null;
    if (this.status === 'lobby') {
      // In lobby, just drop them after a grace period if they don't come back
      setTimeout(() => {
        if (!p.connected && this.status === 'lobby') this.removeFromLobby(p.id);
      }, 15000);
    } else if (this.game && this.game.currentPlayer.id === p.id) {
      this.scheduleTurn(DISCONNECTED_DELAY);
    }
    this.broadcastState();
    this.checkEmpty();
  }

  leave(playerId) {
    const p = this.players.find((x) => x.id === playerId);
    if (!p) return;
    this.comms.leaveVoice(playerId);
    if (this.status === 'lobby') {
      this.removeFromLobby(playerId);
      return;
    }
    p.connected = false;
    p.socketId = null;
    p.left = true;
    if (this.game && this.status === 'playing') {
      const ev = this.game.removePlayer(playerId);
      if (ev && ev.type === 'over') this.finish();
      else this.scheduleTurn(400);
      this.emitEvent({ type: 'left', playerId, name: p.name });
    }
    this.broadcastState();
    this.checkEmpty();
  }

  removeFromLobby(playerId) {
    this.comms.leaveVoice(playerId);
    this.players = this.players.filter((p) => p.id !== playerId);
    if (this.hostId === playerId) {
      const nextHost = this.players.find((p) => !p.isBot);
      this.hostId = nextHost ? nextHost.id : null;
    }
    this.broadcastState();
    this.checkEmpty();
  }

  checkEmpty() {
    const humansOnline = this.players.some((p) => !p.isBot && p.connected);
    if (!humansOnline) {
      this.clearTimer();
      this.onEmpty(this);
    }
  }

  // ---------- game actions ----------
  roll(playerId) {
    if (!this.game || this.status !== 'playing') throw new Error('Game not running');
    const ev = this.game.roll(playerId);
    this.lastActive = Date.now();
    this.emitEvent(ev);
    this.afterRoll(ev);
  }

  move(playerId, token) {
    if (!this.game || this.status !== 'playing') throw new Error('Game not running');
    const ev = this.game.move(playerId, token);
    this.lastActive = Date.now();
    this.emitEvent(ev);
    if (ev.gameOver) return this.finish();
    const steps = ev.from === -1 ? 1 : ev.to - ev.from;
    const animTime = steps * STEP_MS + (ev.captured.length ? 700 : 0) + 250;
    this.scheduleTurn(animTime);
  }

  afterRoll(ev) {
    if (ev.passed) {
      this.scheduleTurn(DICE_ANIM_MS + 700);
      return;
    }
    // Auto-move if there is only one real choice
    const player = this.game.currentPlayer;
    const distinct = new Set(ev.movable.map((t) => player.tokens[t]));
    if (distinct.size === 1) {
      this.setTimer(DICE_ANIM_MS + AUTO_SINGLE_MOVE_DELAY, () => this.safe(() => this.move(player.id, ev.movable[0])));
      this.turnDeadline = null;
      this.broadcastState();
      return;
    }
    this.scheduleTurn(DICE_ANIM_MS);
  }

  /** Decide who acts next and when (bots, offline players, timeouts) */
  scheduleTurn(delay = 0) {
    this.clearTimer();
    if (!this.game || this.status !== 'playing') return;
    const g = this.game;
    const current = this.players.find((p) => p.id === g.currentPlayer.id);
    const auto = current.isBot || !current.connected || current.left;

    if (auto) {
      const actDelay = current.isBot
        ? delay + (g.phase === 'roll' ? BOT_ROLL_DELAY : BOT_MOVE_DELAY)
        : delay + DISCONNECTED_DELAY;
      this.turnDeadline = null;
      this.setTimer(actDelay, () => this.safe(() => this.autoAct()));
    } else {
      this.turnDeadline = Date.now() + delay + TURN_MS;
      this.setTimer(delay + TURN_MS, () => this.safe(() => this.autoAct()));
    }
    this.broadcastState();
  }

  autoAct() {
    const g = this.game;
    if (!g || this.status !== 'playing') return;
    const id = g.currentPlayer.id;
    if (g.phase === 'roll') this.roll(id);
    else if (g.phase === 'move') this.move(id, pickMove(g));
  }

  finish() {
    this.clearTimer();
    this.status = 'over';
    this.turnDeadline = null;
    this.broadcastState();
  }

  // ---------- helpers ----------
  safe(fn) {
    try {
      fn();
    } catch (e) {
      console.error(`[room ${this.code}]`, e.message);
    }
  }

  setTimer(ms, fn) {
    this.clearTimer();
    this.timer = setTimeout(fn, ms);
  }

  clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  assertHost(id) {
    if (id !== this.hostId) throw new Error('Only the host can do that');
  }

  emitEvent(ev) {
    this.io.to(this.code).emit('game:event', { ...ev, state: this.snapshot() });
  }

  broadcastState() {
    this.io.to(this.code).emit('room:state', this.snapshot());
  }

  snapshot() {
    return {
      code: this.code,
      status: this.status,
      hostId: this.hostId,
      turnDeadline: this.turnDeadline,
      serverNow: Date.now(),
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color || null,
        isBot: p.isBot,
        connected: p.connected,
        left: !!p.left,
      })),
      game: this.game ? this.game.toJSON() : null,
      voice: this.comms.voiceList(),
    };
  }
}

function cleanName(name) {
  const n = String(name || '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14);
  return n || 'Player';
}

module.exports = Room;
