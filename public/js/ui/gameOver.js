// Results modal with medals and confetti.
import { $, escapeHtml } from './screens.js';
import { COLOR_HEX } from '../config.js';
import { confetti } from '../effects.js';
import { sfx } from '../sound.js';

const MEDALS = ['🥇', '🥈', '🥉', '4️⃣'];
let shownFor = null;

export function initGameOver({ onRematch, onExit }) {
  $('#btn-rematch').addEventListener('click', onRematch);
  $('#btn-home').addEventListener('click', onExit);
}

export function showGameOver(room, meId) {
  const key = room.code + JSON.stringify(room.game.rankings);
  if (shownFor === key) return;
  shownFor = key;
  const players = Object.fromEntries(room.players.map((p) => [p.id, p]));
  const ranks = room.game.rankings.map((id) => players[id]).filter(Boolean);
  const winner = ranks[0];
  $('#over-title').textContent = winner ? (winner.id === meId ? 'You won! 🎉' : `${winner.name} wins!`) : 'Game over';
  $('#rank-list').innerHTML = ranks
    .map(
      (p, i) => `<li><span class="medal">${MEDALS[i]}</span><span class="dot" style="background:${COLOR_HEX[p.color]}"></span><b>${escapeHtml(p.name)}</b>${p.id === meId ? '<span class="muted">&nbsp;(you)</span>' : ''}${p.left ? '<span class="muted">&nbsp;left</span>' : ''}</li>`
    )
    .join('');
  const isHost = room.hostId === meId;
  $('#btn-rematch').style.display = isHost ? '' : 'none';
  $('#rematch-wait').style.display = isHost ? 'none' : 'block';
  $('#over-modal').hidden = false;
  confetti();
  sfx.win();
}

export function hideGameOver() {
  $('#over-modal').hidden = true;
  shownFor = null;
}
