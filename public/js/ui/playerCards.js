// The four player cards around the board + the turn timer ring.
import { $, $$, escapeHtml } from './screens.js';
import { COLOR_HEX, COLOR_LABEL } from '../config.js';

let ringAnim = null;
let ringFor = null;

export function renderPlayerCards(room, meId) {
  const game = room.game;
  const byColor = {};
  room.players.forEach((p) => p.color && (byColor[p.color] = p));
  const gp = {};
  if (game) game.players.forEach((p) => (gp[p.color] = p));

  $$('.pcard').forEach((card) => {
    const color = card.dataset.color;
    const p = byColor[color];
    if (!p) {
      card.classList.add('empty');
      card.innerHTML = '';
      return;
    }
    const g = gp[color];
    const home = g ? g.tokens.filter((t) => t === 56).length : 0;
    const status = p.left ? 'Left' : !p.connected ? 'Offline' : p.isBot ? 'Bot' : p.id === meId ? 'You' : COLOR_LABEL[color];
    const key = `${p.name}|${status}|${home}`;
    if (card.dataset.key !== key) {
      card.dataset.key = key;
      card.innerHTML = `
        <div class="pav">${p.isBot ? '🤖' : escapeHtml(p.name[0].toUpperCase())}
          <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/></svg>
          <span class="pmic">🎙</span>
        </div>
        <div class="pinfo">
          <span class="pname">${escapeHtml(p.name)}</span>
          <span class="pmeta">${status} <span class="dots">${[0, 1, 2, 3].map((k) => `<i class="${k < home ? 'done' : ''}"></i>`).join('')}</span></span>
        </div>`;
    }
    card.style.setProperty('--c', COLOR_HEX[color]);
    card.classList.remove('empty');
    card.classList.toggle('turn', !!game && game.turnColor === color);
    card.classList.toggle('offline', !p.connected || p.left);
    card.classList.toggle('finished', !!g && g.finished && !p.left);
  });

  const turnPlayer = game && room.players.find((p) => p.id === game.turnPlayerId);
  $('#turn-label').textContent = turnPlayer ? (turnPlayer.id === meId ? 'Your turn!' : `${turnPlayer.name}'s turn`) : '';
  $('#turn-label').style.color = turnPlayer ? COLOR_HEX[turnPlayer.color] : '';
  $('#turn-label').classList.toggle('mine', !!turnPlayer && turnPlayer.id === meId);
}

/** Countdown ring on the current player's avatar */
export function renderTimer(room, clockOffset) {
  const game = room.game;
  const color = game && game.turnColor;
  const deadline = room.turnDeadline ? room.turnDeadline - clockOffset : null;
  const id = `${color}|${deadline}`;
  if (id === ringFor) return;
  ringFor = id;
  if (ringAnim) ringAnim.cancel();
  ringAnim = null;
  $$('.pcard .pav circle').forEach((c) => (c.style.strokeDashoffset = '0'));
  if (!color || !deadline) return;
  const circle = $(`.pcard[data-color="${color}"] .pav circle`);
  if (!circle) return;
  const total = 20000;
  const remaining = Math.max(0, deadline - Date.now());
  const startFrac = 1 - Math.min(1, remaining / total);
  ringAnim = circle.animate(
    [{ strokeDashoffset: `${145 * startFrac}`, stroke: COLOR_HEX[color] }, { strokeDashoffset: '145', stroke: '#FF4D4D' }],
    { duration: remaining, fill: 'forwards', easing: 'linear' }
  );
}
