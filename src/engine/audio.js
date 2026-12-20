// Sound effects synthesised with Web Audio: no audio files to download.
const SOUNDS = {
  blip: { type: 'square', f: [660, 660], d: 0.05, v: 0.25 },
  hit: { type: 'square', f: [440, 520], d: 0.06, v: 0.3 },
  wall: { type: 'square', f: [220, 200], d: 0.05, v: 0.2 },
  score: { type: 'triangle', f: [520, 1040], d: 0.15, v: 0.35 },
  coin: { type: 'square', f: [880, 1320], d: 0.12, v: 0.25, step: true },
  power: { type: 'triangle', f: [300, 1200], d: 0.3, v: 0.3 },
  flap: { type: 'triangle', f: [260, 420], d: 0.08, v: 0.25 },
  jump: { type: 'square', f: [300, 600], d: 0.1, v: 0.2 },
  lock: { type: 'square', f: [160, 120], d: 0.06, v: 0.25 },
  clear: { type: 'square', f: [523, 1046], d: 0.25, v: 0.3, step: true },
  select: { type: 'square', f: [440, 440], d: 0.04, v: 0.2 },
  rotate: { type: 'triangle', f: [500, 700], d: 0.05, v: 0.25 },
  lose: { type: 'sawtooth', f: [400, 60], d: 0.6, v: 0.3 },
  boom: { noise: true, d: 0.4, v: 0.45 },
  win: { type: 'square', f: [523, 1568], d: 0.5, v: 0.3, step: true },
};

export const SOUND_NAMES = Object.keys(SOUNDS);

let ctx = null;
let master = null;
let noiseBuffer = null;
let volume = 0.6;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  applyVolume();
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return ctx;
}

function applyVolume() {
  if (master) master.gain.value = muted ? 0 : volume;
}

/** Browsers only allow sound after a user gesture; call from one. */
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

export function setAudioSettings({ volume: v, muted: m }) {
  volume = v;
  muted = m;
  applyVolume();
}

export function playSound(name) {
  const s = SOUNDS[name];
  if (!s || muted || volume === 0 || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(s.v, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + s.d);
  gain.connect(master);
  let src;
  if (s.noise) {
    src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
  } else {
    src = ctx.createOscillator();
    src.type = s.type;
    src.frequency.setValueAtTime(s.f[0], t);
    if (s.step) src.frequency.setValueAtTime(s.f[1], t + s.d / 2);
    else src.frequency.exponentialRampToValueAtTime(s.f[1], t + s.d);
  }
  src.connect(gain);
  src.start(t);
  src.stop(t + s.d + 0.02);
}
