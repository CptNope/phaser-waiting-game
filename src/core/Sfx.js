// Sound for the game, synthesised with WebAudio — no audio files to load,
// cache or license. Short effects (Sfx.play('cash')) and a quiet generated
// background loop (Sfx.music(true)). Browsers only allow audio after a user
// gesture, so the context is created/resumed lazily on the first play()
// that follows one; Sfx.unlock() is wired to the first pointer/key press.
import { Pad } from './Gamepad.js';
import { Settings } from './Settings.js';

let ctx = null, sfxBus = null, musicBus = null;
let musicOn = false, musicTimer = null, nextBarAt = 0, bar = 0;
let intensity = 0;   // 0 = quiet room … 1 = full rush (set by the game)

// Phone vibration and controller rumble for the moments that matter
// (patterns in ms; off in Settings).
const HAPTICS = {
  serve: [12], cash: [18], order: [8], pickup: [8],
  angry: [60, 40, 60], alert: [30, 30, 30], error: [40], fanfare: [20, 30, 20, 30, 40],
};

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    sfxBus = ctx.createGain(); sfxBus.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.connect(ctx.destination);
    applyVolumes(Settings.get());
    Settings.onChange(applyVolumes);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function applyVolumes(s) {
  if (!ctx) return;
  sfxBus.gain.setTargetAtTime(s.sfx, ctx.currentTime, 0.02);
  musicBus.gain.setTargetAtTime(s.music * 0.5, ctx.currentTime, 0.1);
}

/** One enveloped oscillator note. */
function tone(freq, start, dur, { type = 'sine', gain = 0.3, bus = sfxBus, glide = null } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g); g.connect(bus);
  o.start(start); o.stop(start + dur + 0.02);
}

/** A burst of filtered noise (clinks, cash drawer, hats). */
function noise(start, dur, { gain = 0.2, freq = 4000, q = 1, type = 'bandpass', bus = sfxBus } = {}) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(f); f.connect(g); g.connect(bus);
  src.start(start);
}

const SOUNDS = {
  // UI / interaction
  click:  (t) => tone(660, t, 0.06, { type: 'square', gain: 0.08 }),
  blip:   (t) => tone(880, t, 0.07, { type: 'triangle', gain: 0.15 }),
  error:  (t) => { tone(220, t, 0.12, { type: 'square', gain: 0.1 }); tone(180, t + 0.1, 0.14, { type: 'square', gain: 0.1 }); },
  // service
  order:  (t) => { tone(740, t, 0.08, { type: 'triangle', gain: 0.18 }); tone(988, t + 0.07, 0.1, { type: 'triangle', gain: 0.18 }); },
  pickup: (t) => { noise(t, 0.05, { freq: 6000, q: 6, gain: 0.25 }); tone(1320, t, 0.08, { gain: 0.08 }); },
  serve:  (t) => { tone(784, t, 0.12, { gain: 0.2 }); tone(1047, t + 0.08, 0.18, { gain: 0.2 }); },
  cash:   (t) => { noise(t, 0.06, { freq: 3000, q: 2, gain: 0.25 }); tone(1568, t + 0.05, 0.12, { type: 'triangle', gain: 0.2 }); tone(2093, t + 0.12, 0.25, { type: 'triangle', gain: 0.18 }); },
  dishes: (t) => { for (let i = 0; i < 3; i++) noise(t + i * 0.05, 0.05, { freq: 5000 + i * 700, q: 8, gain: 0.18 }); },
  // guests
  door:   (t) => { tone(1318, t, 0.4, { gain: 0.12 }); tone(1046, t + 0.18, 0.5, { gain: 0.12 }); },
  angry:  (t) => tone(300, t, 0.35, { type: 'sawtooth', gain: 0.12, glide: 120 }),
  alert:  (t) => { tone(988, t, 0.1, { type: 'square', gain: 0.12 }); tone(988, t + 0.16, 0.1, { type: 'square', gain: 0.12 }); },
  thanks: (t) => { tone(523, t, 0.1, { gain: 0.15 }); tone(659, t + 0.08, 0.1, { gain: 0.15 }); tone(784, t + 0.16, 0.16, { gain: 0.15 }); },
  // shift
  phone:  (t) => { for (let i = 0; i < 8; i++) tone(i % 2 ? 1180 : 940, t + i * 0.045, 0.045, { type: 'square', gain: 0.05 }); },
  thunder:(t) => { noise(t, 1.4, { freq: 120, q: 0.7, type: 'lowpass', gain: 0.5 }); noise(t + 0.15, 0.9, { freq: 300, q: 0.5, type: 'lowpass', gain: 0.25 }); },
  bell:   (t) => { tone(1046, t, 0.8, { gain: 0.2 }); tone(1568, t, 0.6, { gain: 0.08 }); },
  fanfare:(t) => [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.12, 0.3, { type: 'triangle', gain: 0.18 })),
};

// Gentle jazz-ish loop: a I–vi–ii–V progression, walking bass, soft keys
// and brushed hats, scheduled a bar ahead so timers can be lazy.
// Tempo climbs with the rush: 96 BPM when quiet, up to 120 when slammed.
const bpm = () => 96 + 24 * intensity;
let BEAT = 60 / 96;
const CHORDS = [
  [261.63, 329.63, 392.0, 493.88],   // Cmaj7
  [220.0, 261.63, 329.63, 392.0],    // Am7
  [293.66, 349.23, 440.0, 523.25],   // Dm7
  [196.0, 246.94, 293.66, 349.23],   // G7
];
function scheduleBar(t) {
  BEAT = 60 / bpm();
  const chord = CHORDS[bar % CHORDS.length];
  const root = chord[0] / 2;
  [root, root * 1.25, root * 1.5, root * 1.335].forEach((f, i) =>
    tone(f, t + i * BEAT, BEAT * 0.9, { type: 'triangle', gain: 0.22, bus: musicBus }));
  for (const beat of [0, 2.5]) chord.forEach(f => tone(f, t + beat * BEAT, BEAT * 1.4, { gain: 0.045, bus: musicBus }));
  for (let i = 0; i < 8; i++) noise(t + i * BEAT / 2 + (i % 2 ? BEAT * 0.08 : 0), 0.04, { freq: 8000, q: 1, type: 'highpass', gain: i % 2 ? 0.05 : 0.03, bus: musicBus });
  if (intensity > 0.45) {
    // Busy: a quick arpeggio over the chord and a kick on the beat.
    chord.forEach((f, i) => tone(f * 2, t + (i * 2 + 1) * BEAT / 2, BEAT * 0.35, { type: 'square', gain: 0.025 * intensity, bus: musicBus }));
    for (let i = 0; i < 4; i++) tone(55, t + i * BEAT, 0.12, { type: 'sine', gain: 0.18 * intensity, bus: musicBus });
  }
  bar++;
}
function pumpMusic() {
  if (!musicOn || !ctx) return;
  while (nextBarAt < ctx.currentTime + 1.5) {
    if (nextBarAt < ctx.currentTime) nextBarAt = ctx.currentTime + 0.05;
    scheduleBar(nextBarAt);
    nextBarAt += BEAT * 4;
  }
}

export const Sfx = {
  /** Call from a user gesture so later sounds are allowed. */
  unlock() { ensure(); if (musicOn) pumpMusic(); },
  play(name) {
    const buzz = HAPTICS[name];
    if (buzz && Settings.get().vibrate) {
      try { navigator.vibrate?.(buzz); } catch { /* not allowed */ }
      Pad.rumble(buzz.reduce((a, b) => a + b, 0), name === 'angry' ? 0.8 : 0.4);
    }
    if (!SOUNDS[name] || Settings.get().sfx <= 0) return;
    if (!ensure() || ctx.state !== 'running') return;
    SOUNDS[name](ctx.currentTime + 0.005);
  },
  /** How busy the restaurant is, 0-1: speeds the music up and adds layers. */
  setIntensity(v) { intensity = Math.max(0, Math.min(1, v)); },
  music(on) {
    musicOn = on;
    clearInterval(musicTimer);
    if (!on) return;
    if (ensure()) { nextBarAt = ctx.currentTime + 0.1; pumpMusic(); }
    musicTimer = setInterval(pumpMusic, 400);
  },
};
