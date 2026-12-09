// Toasts, confetti and floating emoji reactions.

export function toast(text, kind = '') {
  const host = document.getElementById('toasts');
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = text;
  host.append(t);
  t.animate(
    [
      { transform: 'translateY(-12px) scale(.96)', opacity: 0 },
      { transform: 'translateY(0) scale(1)', opacity: 1 },
    ],
    { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }
  );
  setTimeout(() => {
    t.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 250 }).finished.then(() => t.remove());
  }, 1800);
}

export function confetti(duration = 3500) {
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const resize = () => {
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
  };
  resize();
  const colors = ['#F0454B', '#20B26B', '#F7B500', '#2F7BF5', '#FFFFFF'];
  const parts = Array.from({ length: 160 }, () => ({
    x: Math.random() * canvas.width,
    y: -Math.random() * canvas.height * 0.6,
    w: (6 + Math.random() * 6) * dpr,
    h: (8 + Math.random() * 10) * dpr,
    vy: (2 + Math.random() * 3) * dpr,
    vx: (Math.random() - 0.5) * 2 * dpr,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.2,
    c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const start = performance.now();
  (function frame(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of parts) {
      p.x += p.vx + Math.sin((now + p.y) / 300) * 0.6;
      p.y += p.vy;
      p.r += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)));
      ctx.restore();
    }
    if (now - start < duration) requestAnimationFrame(frame);
    else canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).finished.then(() => canvas.remove());
  })(start);
}

/** Float an emoji up from an element */
export function floatEmoji(anchor, emoji) {
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  const e = document.createElement('div');
  e.className = 'float-emoji';
  e.textContent = emoji;
  e.style.left = `${r.left + r.width / 2}px`;
  e.style.top = `${r.top + r.height / 2}px`;
  document.body.append(e);
  e.animate(
    [
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
      { transform: 'translate(-50%,-90%) scale(1.3)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%,-260%) scale(1)', opacity: 0 },
    ],
    { duration: 1600, easing: 'cubic-bezier(.2,.7,.3,1)' }
  ).finished.then(() => e.remove());
}
