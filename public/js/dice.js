// 3D CSS dice with a tumbling roll animation.
import { COLOR_HEX, DICE_MS } from './config.js';

// Rotation that brings each face to the front
const FACE_ROT = {
  1: [0, 0],
  2: [0, -90],
  3: [-90, 0],
  4: [90, 0],
  5: [0, 90],
  6: [0, 180],
};

const PIPS = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

export class Dice {
  constructor(root, onRoll) {
    this.root = root;
    this.root.innerHTML = `
      <button class="dice-btn" aria-label="Roll dice">
        <span class="dice-shadow"></span>
        <span class="dice-cube">
          ${[1, 6, 2, 5, 3, 4].map((n) => `<span class="face f${n}">${this.pips(n)}</span>`).join('')}
        </span>
      </button>
      <span class="dice-hint">Tap to roll</span>`;
    this.btn = this.root.querySelector('.dice-btn');
    this.cube = this.root.querySelector('.dice-cube');
    this.hint = this.root.querySelector('.dice-hint');
    this.btn.addEventListener('click', () => {
      if (this.root.classList.contains('ready') && onRoll) onRoll();
    });
    this.extra = { x: 0, y: 0 };
    this.show(6, false);
  }

  pips(n) {
    return Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i + 1) ? 'on' : ''}"></i>`).join('');
  }

  setColor(color) {
    this.root.style.setProperty('--dc', COLOR_HEX[color] || '#888');
  }

  setReady(ready, hint = 'Tap to roll') {
    this.root.classList.toggle('ready', ready);
    this.hint.textContent = hint;
  }

  show(value, animate = true) {
    const [rx, ry] = FACE_ROT[value];
    this.cube.style.transition = animate ? '' : 'none';
    this.cube.style.transform = `rotateX(${rx + this.extra.x}deg) rotateY(${ry + this.extra.y}deg)`;
  }

  /** Spin wildly then land on `value`. Resolves when done. */
  roll(value) {
    return new Promise((resolve) => {
      this.root.classList.remove('ready');
      this.root.classList.add('rolling');
      // add whole turns so it always tumbles forward
      this.extra.x += 720;
      this.extra.y += 1080;
      this.cube.style.transition = `transform ${DICE_MS}ms cubic-bezier(.15,.6,.25,1)`;
      const [rx, ry] = FACE_ROT[value];
      this.cube.style.transform = `rotateX(${rx + this.extra.x}deg) rotateY(${ry + this.extra.y}deg)`;
      this.btn.animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(-34px)', offset: 0.35 },
          { transform: 'translateY(0)', offset: 0.7 },
          { transform: 'translateY(-8px)', offset: 0.85 },
          { transform: 'translateY(0)' },
        ],
        { duration: DICE_MS, easing: 'ease-out' }
      );
      setTimeout(() => {
        this.root.classList.remove('rolling');
        if (value === 6) this.root.animate([{ filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 500 });
        resolve();
      }, DICE_MS);
    });
  }
}
