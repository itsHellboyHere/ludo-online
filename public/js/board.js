// Draws the board (SVG) and owns the token elements + their animations.
import { COLOR_HEX, COLOR_SOFT, STEP_MS } from './config.js';
import { TRACK, HOME_COLUMN, SAFE, START, YARD, pointFor, squareKey, yardSlot } from './geometry.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const COLORS = ['red', 'green', 'yellow', 'blue'];
const pct = (v) => `${(v / 15) * 100}%`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Board {
  constructor(root) {
    this.root = root;
    this.root.innerHTML = '';
    this.svg = this.drawBoard();
    this.layer = document.createElement('div');
    this.layer.className = 'token-layer';
    this.root.append(this.svg, this.layer);
    this.tokens = {}; // color -> [el, el, el, el]
    this.progress = {}; // color -> [p, p, p, p]
    this.activeColors = [];
    this.onPick = null;
    this.animating = new Set();
  }

  // ---------------- static board ----------------
  drawBoard() {
    const svg = el('svg', { viewBox: '0 0 15 15', class: 'board-svg' });
    const defs = el('defs');
    defs.innerHTML = `
      <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="0.04" stdDeviation="0.06" flood-opacity="0.18"/>
      </filter>`;
    svg.append(defs);
    svg.append(el('rect', { x: 0, y: 0, width: 15, height: 15, rx: 0.35, fill: '#FFFFFF' }));

    // Track squares
    TRACK.forEach(([r, c], i) => {
      let fill = '#FFFFFF';
      for (const color of COLORS) if (START[color] === i) fill = COLOR_HEX[color];
      svg.append(el('rect', { x: c + 0.04, y: r + 0.04, width: 0.92, height: 0.92, rx: 0.12, fill, stroke: '#E6E8EF', 'stroke-width': 0.04 }));
      if (SAFE.has(i)) {
        const isStart = COLORS.some((col) => START[col] === i);
        svg.append(star(c + 0.5, r + 0.5, isStart ? '#FFFFFF' : '#B7BCCB'));
      }
    });

    // Home columns
    for (const color of COLORS) {
      HOME_COLUMN[color].forEach(([r, c]) => {
        svg.append(el('rect', { x: c + 0.04, y: r + 0.04, width: 0.92, height: 0.92, rx: 0.12, fill: COLOR_HEX[color], opacity: 0.92 }));
      });
    }

    // Start arrows pointing into the home column entrance
    const arrows = { red: [7, 0, 0], green: [0, 7, 90], yellow: [7, 14, 180], blue: [14, 7, 270] };
    for (const color of COLORS) {
      const [r, c, rot] = arrows[color];
      const g = el('g', { transform: `translate(${c + 0.5} ${r + 0.5}) rotate(${rot})` });
      g.append(el('path', { d: 'M -0.22 -0.2 L 0.18 0 L -0.22 0.2', fill: 'none', stroke: COLOR_HEX[color], 'stroke-width': 0.1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      svg.append(g);
    }

    // Yards
    for (const color of COLORS) {
      const [r0, c0] = YARD[color];
      svg.append(el('rect', { x: c0, y: r0, width: 6, height: 6, rx: 0.35, fill: COLOR_HEX[color] }));
      svg.append(el('rect', { x: c0 + 0.7, y: r0 + 0.7, width: 4.6, height: 4.6, rx: 0.5, fill: '#FFFFFF', filter: 'url(#soft)' }));
      for (let i = 0; i < 4; i++) {
        const p = yardSlot(color, i);
        svg.append(el('circle', { cx: p.x, cy: p.y, r: 0.62, fill: COLOR_SOFT[color] }));
        svg.append(el('circle', { cx: p.x, cy: p.y, r: 0.62, fill: 'none', stroke: COLOR_HEX[color], 'stroke-width': 0.06, opacity: 0.35 }));
      }
    }

    // Centre home triangles
    const C = 7.5;
    const tri = {
      red: `6,6 6,9 ${C},${C}`,
      green: `6,6 9,6 ${C},${C}`,
      yellow: `9,6 9,9 ${C},${C}`,
      blue: `6,9 9,9 ${C},${C}`,
    };
    for (const color of COLORS) svg.append(el('polygon', { points: tri[color], fill: COLOR_HEX[color] }));
    svg.append(el('circle', { cx: C, cy: C, r: 0.42, fill: '#FFFFFF', opacity: 0.95 }));
    const crown = el('text', { x: C, y: C + 0.17, 'text-anchor': 'middle', 'font-size': 0.5 });
    crown.textContent = '🏆';
    svg.append(crown);

    // Yard highlight rings (lit when it's that colour's turn)
    this.yardGlow = {};
    for (const color of COLORS) {
      const [r0, c0] = YARD[color];
      const glow = el('rect', { x: c0 + 0.1, y: r0 + 0.1, width: 5.8, height: 5.8, rx: 0.3, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 0.12, class: 'yard-glow' });
      svg.append(glow);
      this.yardGlow[color] = glow;
    }
    return svg;
  }

  setTurn(color) {
    for (const c of COLORS) this.yardGlow[c].classList.toggle('on', c === color);
  }

  // ---------------- tokens ----------------
  /** Place every token where the game state says (no animation) */
  sync(game) {
    if (!game) return;
    const colorsInGame = game.players.filter((p) => !p.left).map((p) => p.color);
    // create / remove token elements
    for (const color of COLORS) {
      const has = colorsInGame.includes(color);
      if (has && !this.tokens[color]) this.createTokens(color);
      if (!has && this.tokens[color]) {
        this.tokens[color].forEach((t) => t.remove());
        delete this.tokens[color];
        delete this.progress[color];
      }
    }
    for (const p of game.players) {
      if (!this.tokens[p.color]) continue;
      this.progress[p.color] = [...p.tokens];
    }
    this.layout();
  }

  createTokens(color) {
    this.tokens[color] = [0, 1, 2, 3].map((i) => {
      const t = document.createElement('button');
      t.className = 'token';
      t.dataset.color = color;
      t.dataset.index = i;
      t.style.setProperty('--c', COLOR_HEX[color]);
      t.setAttribute('aria-label', `${color} token ${i + 1}`);
      t.innerHTML = '<span class="pawn"><span class="pawn-shine"></span></span>';
      t.addEventListener('click', () => {
        if (t.classList.contains('movable') && this.onPick) this.onPick(i);
      });
      this.layer.append(t);
      return t;
    });
    this.progress[color] = [-1, -1, -1, -1];
  }

  /** Position tokens, fanning out ones that share a square */
  layout() {
    const groups = new Map();
    for (const color of Object.keys(this.tokens)) {
      this.progress[color].forEach((p, i) => {
        const key = squareKey(color, p, i);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ color, i, p });
      });
    }
    for (const list of groups.values()) {
      const n = list.length;
      list.forEach(({ color, i, p }, k) => {
        const t = this.tokens[color][i];
        if (this.animating.has(t)) return;
        const base = pointFor(color, p, i);
        let { x, y } = base;
        let scale = 1;
        if (n > 1) {
          const offsets = n === 2 ? [[-0.18, 0], [0.18, 0]] : [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]];
          const [dx, dy] = offsets[k % offsets.length];
          x += dx;
          y += dy;
          scale = 0.72;
        }
        if (p === 56) scale = 0.6;
        t.style.left = pct(x);
        t.style.top = pct(y);
        t.style.setProperty('--s', scale);
        t.style.zIndex = String(Math.round(y * 10) + (n > 1 ? k : 0));
        t.classList.toggle('home', p === 56);
      });
    }
  }

  setMovable(color, indexes) {
    for (const c of Object.keys(this.tokens)) {
      this.tokens[c].forEach((t, i) => t.classList.toggle('movable', c === color && indexes.includes(i)));
    }
  }

  clearMovable() {
    this.setMovable(null, []);
  }

  /** Step-by-step hop animation from progress `from` to `to` */
  async hop(color, i, from, to, onStep) {
    const t = this.tokens[color] && this.tokens[color][i];
    if (!t) return;
    this.animating.add(t);
    t.style.zIndex = '500';
    t.style.setProperty('--s', 1);
    const path = [];
    if (from === -1) path.push(0);
    else for (let p = from + 1; p <= to; p++) path.push(p);

    let prev = pointFor(color, from, i);
    // Leave the stacked spot cleanly
    t.style.left = pct(prev.x);
    t.style.top = pct(prev.y);
    for (const p of path) {
      const next = pointFor(color, p, i);
      const dur = from === -1 ? STEP_MS * 2 : STEP_MS;
      const move = t.animate(
        [
          { left: pct(prev.x), top: pct(prev.y) },
          { left: pct(next.x), top: pct(next.y) },
        ],
        { duration: dur, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'forwards' }
      );
      t.querySelector('.pawn').animate(
        [
          { transform: 'translateY(0) scale(1)' },
          { transform: 'translateY(-38%) scale(1.12)', offset: 0.45 },
          { transform: 'translateY(0) scale(0.94, 1.06)', offset: 0.85 },
          { transform: 'translateY(0) scale(1)' },
        ],
        { duration: dur, easing: 'ease-out' }
      );
      if (onStep) onStep(p);
      await move.finished;
      t.style.left = pct(next.x);
      t.style.top = pct(next.y);
      move.cancel();
      prev = next;
    }
    this.progress[color][i] = to;
    this.animating.delete(t);
    if (to === 56) this.burst(pointFor(color, 56, i), color);
    this.layout();
  }

  /** Captured token flies back to its yard */
  async sendHome(color, i, fromProgress) {
    const t = this.tokens[color] && this.tokens[color][i];
    if (!t) return;
    this.animating.add(t);
    t.style.zIndex = '600';
    const a = pointFor(color, fromProgress, i);
    const b = yardSlot(color, i);
    const frames = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      const x = a.x + (b.x - a.x) * u;
      const y = a.y + (b.y - a.y) * u - Math.sin(Math.PI * u) * 2.2; // arc
      frames.push({ left: pct(x), top: pct(y), transform: `translate(-50%,-50%) rotate(${u * 540}deg) scale(${1 + Math.sin(Math.PI * u) * 0.35})` });
    }
    this.burst(a, 'hit');
    const anim = t.animate(frames, { duration: 650, easing: 'ease-in-out', fill: 'forwards' });
    await anim.finished;
    t.style.left = pct(b.x);
    t.style.top = pct(b.y);
    anim.cancel();
    this.progress[color][i] = -1;
    this.animating.delete(t);
    this.layout();
  }

  /** Little particle pop at a board point */
  burst(point, color) {
    const n = 14;
    for (let k = 0; k < n; k++) {
      const s = document.createElement('span');
      s.className = 'particle';
      s.style.left = pct(point.x);
      s.style.top = pct(point.y);
      s.style.background = color === 'hit' ? (k % 2 ? '#FF5A5F' : '#FFC83D') : COLOR_HEX[color] || '#fff';
      this.layer.append(s);
      const ang = (Math.PI * 2 * k) / n;
      const dist = 30 + Math.random() * 30;
      s.animate(
        [
          { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(0.2)`, opacity: 0 },
        ],
        { duration: 600 + Math.random() * 200, easing: 'cubic-bezier(.2,.7,.3,1)' }
      ).finished.then(() => s.remove());
    }
  }

  shake() {
    this.root.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-6px) rotate(-0.4deg)' },
        { transform: 'translateX(5px) rotate(0.3deg)' },
        { transform: 'translateX(-3px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 380, easing: 'ease-out' }
    );
  }
}

export { wait };

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

function star(cx, cy, fill) {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const r = k % 2 === 0 ? 0.32 : 0.14;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(3)},${(cy + Math.sin(a) * r).toFixed(3)}`);
  }
  return el('polygon', { points: pts.join(' '), fill });
}
