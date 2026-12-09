const assert = require('assert');
const LudoGame = require('../server/game/LudoGame');
const { pickMove } = require('../server/game/bot');
const { SEATING } = require('../server/game/constants');

// 1) Full simulated games finish for 2,3,4 players
let total = 0;
for (const n of [2, 3, 4]) {
  for (let g = 0; g < 150; g++) {
    const game = new LudoGame(SEATING[n].map((c, i) => ({ id: 'p' + i, name: 'P' + i, color: c })));
    let guard = 0;
    while (game.phase !== 'over' && guard++ < 20000) {
      const pid = game.currentPlayer.id;
      game.roll(pid);
      if (game.phase === 'move') game.move(pid, pickMove(game));
    }
    assert.strictEqual(game.phase, 'over', 'game did not finish');
    assert.strictEqual(game.rankings.length, n);
    total++;
  }
}
// 2) Capture + safe square rules
const g = new LudoGame([{ id: 'a', name: 'A', color: 'red' }, { id: 'b', name: 'B', color: 'yellow' }]);
g.players[0].tokens[0] = 24;           // red abs 24
g.players[1].tokens[0] = 50;           // yellow abs (26+50)%52 = 24  -> wait, set different
g.players[1].tokens[0] = 0 + 0;        // yellow abs 26 (start square, safe)
g.players[1].tokens[1] = 27;           // yellow abs (26+27)%52 = 1
g.roll('a', 2);                        // red 24 -> 26 (yellow start, safe)
g.move('a', 0);
assert.strictEqual(g.players[1].tokens[0], 0, 'safe square must not capture');
// red's turn ended; yellow rolls 1 and moves token1 from abs1 -> abs2
// now set up capture for red
g.turnIndex = 0; g.phase = 'roll';
g.players[0].tokens[1] = 0;            // red abs 0
g.roll('a', 1);                        // red token1 0->1 lands on yellow token1 (abs 1)
const ev = g.move('a', g.movable.includes(1) ? 1 : g.movable[0]);
assert.ok(ev.captured.length === 1 && g.players[1].tokens[1] === -1, 'capture failed');
assert.ok(ev.extraTurn, 'capture must give extra turn');
// 3) Exact roll needed for home
const h = new LudoGame([{ id: 'a', name: 'A', color: 'red' }, { id: 'b', name: 'B', color: 'green' }]);
h.players[0].tokens = [53, -1, -1, -1];
h.roll('a', 5);
assert.deepStrictEqual(h.movable, [], 'overshoot should not be allowed');
console.log('OK —', total, 'simulated games finished, rule checks passed');
