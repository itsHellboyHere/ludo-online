// Tiny synthesized sound effects (no audio files needed).
let ctx = null;
let muted = (() => {
  try {
    return localStorage.getItem('ludo.muted') === '1';
  } catch {
    return false;
  }
})();

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', vol = 0.15, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.12, delay = 0) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 2200;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(a.currentTime + delay);
}

export const sfx = {
  unlock: () => ac(),
  dice() {
    for (let k = 0; k < 6; k++) noise(0.05, 0.18, k * 0.09 + Math.random() * 0.03);
  },
  six: () => {
    tone(660, 0.12, { type: 'triangle', vol: 0.12 });
    tone(990, 0.18, { type: 'triangle', vol: 0.12, delay: 0.1 });
  },
  hop: (step = 0) => tone(420 + (step % 6) * 40, 0.07, { type: 'triangle', vol: 0.08 }),
  enter: () => tone(300, 0.25, { type: 'sine', slide: 500, vol: 0.14 }),
  capture: () => {
    tone(700, 0.35, { type: 'sawtooth', slide: -560, vol: 0.09 });
    noise(0.2, 0.2);
  },
  home: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.11, delay: i * 0.08 })),
  turn: () => {
    tone(880, 0.1, { vol: 0.1 });
    tone(1320, 0.14, { vol: 0.08, delay: 0.09 });
  },
  pass: () => tone(260, 0.25, { type: 'sine', slide: -80, vol: 0.08 }),
  win: () => [523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.12, delay: i * 0.12 })),
  pop: () => tone(900, 0.06, { vol: 0.07 }),
  isMuted: () => muted,
  toggle() {
    muted = !muted;
    try {
      localStorage.setItem('ludo.muted', muted ? '1' : '0');
    } catch {}
    return muted;
  },
};

export function buzz(pattern) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}
