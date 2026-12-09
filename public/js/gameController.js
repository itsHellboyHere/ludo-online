// Plays server game events one after another as animations,
// then keeps the board, dice and cards in sync with the server truth.
import { Board } from './board.js';
import { Dice } from './dice.js';
import { sfx, buzz } from './sound.js';
import { toast } from './effects.js';
import { renderPlayerCards, renderTimer } from './ui/playerCards.js';
import { $ } from './ui/screens.js';
import { COLOR_LABEL } from './config.js';

export class GameController {
  constructor({ onRoll, onMove }) {
    this.board = new Board($('#board'));
    this.dice = new Dice($('#dice'), () => {
      sfx.unlock();
      this.dice.setReady(false, '');
      onRoll();
    });
    this.board.onPick = (token) => {
      this.board.clearMovable();
      onMove(token);
    };
    this.queue = [];
    this.busy = false;
    this.room = null; // latest room snapshot from server
    this.meId = null;
    this.clockOffset = 0;
    this.wasMyTurn = false;
    this.lastDice = null;
  }

  setMe(id) {
    this.meId = id;
  }

  myColor() {
    const p = this.room && this.room.players.find((x) => x.id === this.meId);
    return p && p.color;
  }

  nameOf(id) {
    const p = this.room && this.room.players.find((x) => x.id === id);
    return p ? (p.id === this.meId ? 'You' : p.name) : 'Someone';
  }

  /** Fresh room snapshot from the server */
  setRoom(room) {
    this.room = room;
    this.clockOffset = room.serverNow - Date.now();
    if (!this.busy) this.render();
  }

  reset() {
    this.queue = [];
    this.busy = false;
    this.lastDice = null;
    this.wasMyTurn = false;
  }

  enqueue(ev) {
    this.queue.push(ev);
    if (!this.busy) this.drain();
  }

  async drain() {
    this.busy = true;
    while (this.queue.length) {
      const ev = this.queue.shift();
      // If we fell far behind (e.g. tab was in background), skip animations
      const fast = this.queue.length > 6 || document.hidden;
      try {
        await this.play(ev, fast);
      } catch (e) {
        console.error(e);
      }
      // The event carries the state right after it happened
      if (ev.state) this.applyGame(ev.state);
    }
    this.busy = false;
    this.render();
  }

  async play(ev, fast) {
    switch (ev.type) {
      case 'start':
        this.board.sync(ev.state.game);
        toast('Game on! Roll a 6 to open 🎲');
        break;

      case 'rolled': {
        this.dice.setColor(ev.color);
        this.dice.setReady(false, '');
        if (fast) {
          this.dice.show(ev.value, false);
        } else {
          sfx.dice();
          await this.dice.roll(ev.value);
        }
        this.lastDice = ev.value;
        if (ev.value === 6 && !ev.passed) sfx.six();
        if (ev.passed) {
          sfx.pass();
          const who = this.nameOf(ev.playerId);
          if (ev.reason === 'three-sixes') toast(`${who} rolled three 6s — turn lost!`);
          else if (ev.playerId === this.meId) toast('No moves this time');
        }
        break;
      }

      case 'moved': {
        this.board.clearMovable();
        if (fast) break;
        if (ev.from === -1) sfx.enter();
        await this.board.hop(ev.color, ev.token, ev.from, ev.to, (p) => sfx.hop(p));
        if (ev.captured.length) {
          sfx.capture();
          buzz([40, 30, 80]);
          this.board.shake();
          const victim = ev.captured[0];
          toast(`${this.nameOf(ev.playerId)} cut ${COLOR_LABEL[victim.color]}! ✂️`);
          await Promise.all(ev.captured.map((c) => this.board.sendHome(c.color, c.token, c.from)));
        }
        if (ev.reachedHome) sfx.home();
        if (ev.playerFinished && !ev.gameOver) toast(`${this.nameOf(ev.playerId)} finished! 👑`, 'good');
        else if (ev.extraTurn && ev.playerId === this.meId) toast(ev.captured.length ? 'Cut bonus — roll again!' : ev.reachedHome ? 'Home bonus — roll again!' : 'Six — roll again!');
        break;
      }

      case 'left':
        toast(`${ev.name} left the game`);
        break;
    }
  }

  applyGame(state) {
    if (state && state.game) this.board.sync(state.game);
  }

  /** Paint everything from the latest server snapshot */
  render() {
    const room = this.room;
    if (!room || !room.game) return;
    const game = room.game;
    this.board.sync(game);
    this.board.setTurn(game.turnColor);
    renderPlayerCards(room, this.meId);
    renderTimer(room, this.clockOffset);

    if (game.turnColor) this.dice.setColor(game.turnColor);
    if (game.dice && this.lastDice == null) {
      this.dice.show(game.dice, false);
      this.lastDice = game.dice;
    }

    const myTurn = room.status === 'playing' && game.turnPlayerId === this.meId;
    if (myTurn && game.phase === 'roll') {
      this.dice.setReady(true, 'Tap to roll');
      this.board.clearMovable();
    } else if (myTurn && game.phase === 'move') {
      this.dice.setReady(false, 'Pick a token');
      this.board.setMovable(this.myColor(), game.movable);
    } else {
      this.dice.setReady(false, '');
      this.board.clearMovable();
    }

    if (myTurn && !this.wasMyTurn) {
      sfx.turn();
      buzz(30);
    }
    this.wasMyTurn = myTurn;
  }
}
