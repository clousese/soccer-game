// audio.js — every sound is synthesised with the Web Audio API: no audio
// files, no network. A kick thump, a referee whistle, a crowd roar on goals,
// and a small click for the menus. Audio only starts after a user gesture.

let ctx = null;
let master = null;
let crowdGain = null;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.0;
    crowdGain.connect(master);
  } catch {
    ctx = null;
  }
  return ctx;
}

// Call from any user gesture (key, click) so the browser lets sound play.
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensureContext();
  if (!c || !master) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq) {
  const c = ensureContext();
  if (!c || !master) return;
  const t = c.currentTime;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.6;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t);
}

export function playKick(power) {
  tone(150, 0.09, 'sine', 0.5 * Math.min(1, 0.4 + power), 55);
  noiseBurst(0.05, 0.12, 900);
}

export function playWhistle(blasts) {
  // A referee whistle: one long blast, or two short ones for full time.
  const c = ensureContext();
  if (!c) return;
  let at = 0;
  for (let i = 0; i < blasts; i++) {
    const dur = i === blasts - 1 ? 0.7 : 0.28;
    setTimeout(() => tone(2350, dur, 'square', 0.10), at * 1000);
    at += dur + 0.16;
  }
}

export function playCheer() {
  // The crowd roars: filtered noise swelling, then fading over two seconds.
  noiseBurst(2.2, 0.5, 700);
  noiseBurst(1.4, 0.3, 1400);
  tone(392, 0.5, 'triangle', 0.08);
  tone(523, 0.7, 'triangle', 0.06);
}

export function playClick() {
  tone(660, 0.06, 'triangle', 0.15);
}

export function playBounce() {
  tone(220, 0.05, 'sine', 0.12, 110);
}

// A low crowd bed that swells with excitement; call every frame.
export function setCrowdBed(excitement) {
  if (!crowdGain || !ctx) return;
  const target = 0.05 + excitement * 0.10;
  crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
}
