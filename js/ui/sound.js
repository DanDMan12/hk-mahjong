// Sound effects: ElevenLabs recordings in sounds/*.mp3, with synthesised Web Audio fallbacks.
import { whoMustAct } from '../core/game.js';

const MELDS = ['pung', 'chow', 'kong', 'concealedKong', 'addKong'];
const offered = s => s.phase === 'claim' && whoMustAct(s).includes(0);

// Which sounds a state change makes. Pure, so it can be tested.
export function soundFor(prev, next) {
  if (!prev || !next || next.log.length <= prev.log.length) return [];
  const out = [];
  for (const a of next.log.slice(prev.log.length)) {
    if (a.type === 'discard') out.push('discard');
    else if (MELDS.includes(a.type)) out.push('meld');
  }
  if (next.phase === 'handOver' && prev.phase !== 'handOver') {
    const w = next.result.winner;
    out.push(w === null ? 'drawn' : w === 0 ? 'win' : 'lose');
  } else if (offered(next) && !offered(prev)) out.push('alert');
  return out;
}

let ctx = null;
export const audioState = () => ctx?.state ?? 'not started';
const ac = () => {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};

// Browsers only let audio start inside a tap/click/key press, so switch it on at the first one.
export function unlockAudio() {
  const go = () => {
    try {
      const c = ac(), b = c.createBufferSource(); load(c);
      b.buffer = c.createBuffer(1, 1, 22050); b.connect(c.destination); b.start(0); // silent blip (iOS needs it)
      if (c.state === 'running') ['pointerdown', 'keydown', 'touchend'].forEach(ev => document.removeEventListener(ev, go, true));
    } catch (e) { console.warn('sound', e); }
  };
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => document.addEventListener(ev, go, true));
}

function clack(t, pitch = 1, vol = 0.5) {
  const c = ac();
  // the "click" of tile on tile: a short burst of filtered noise
  const len = Math.floor(c.sampleRate * 0.06);
  const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4;
  const n = c.createBufferSource(); n.buffer = buf;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600 * pitch; bp.Q.value = 1.2;
  const g = c.createGain(); g.gain.value = vol;
  n.connect(bp).connect(g).connect(c.destination); n.start(t);
  // the "knock" of the table underneath
  const o = c.createOscillator(), og = c.createGain();
  o.frequency.setValueAtTime(230 * pitch, t); o.frequency.exponentialRampToValueAtTime(110 * pitch, t + 0.07);
  og.gain.setValueAtTime(vol * 0.6, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  o.connect(og).connect(c.destination); o.start(t); o.stop(t + 0.09);
}

function tone(t, freq, dur, vol = 0.18, type = 'triangle') {
  const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}

const SOUNDS = {
  discard: t => clack(t),
  meld: t => { clack(t, 0.85, 0.55); clack(t + 0.08, 0.8, 0.55); clack(t + 0.16, 0.75, 0.6); },
  alert: t => { tone(t, 660, 0.14); tone(t + 0.12, 990, 0.2); },
  win: t => [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.11, f, i === 3 ? 0.7 : 0.18, 0.2)),
  lose: t => [392, 330, 262].forEach((f, i) => tone(t + i * 0.16, f, 0.3, 0.14, 'sine')),
  drawn: t => { tone(t, 330, 0.35, 0.12, 'sine'); tone(t + 0.2, 294, 0.45, 0.12, 'sine'); },
};

// Recorded sounds, decoded on first use; until one is ready (or if it fails) the synth plays.
const recs = {};
function load(c) {
  if (Object.keys(recs).length) return;
  for (const n of Object.keys(SOUNDS)) {
    recs[n] = null;
    fetch(new URL(`../../sounds/${n}.mp3`, import.meta.url)).then(r => r.arrayBuffer())
      .then(b => c.decodeAudioData(b)).then(buf => { recs[n] = buf; }).catch(() => {});
  }
}
function rec(c, buf, t) {
  const b = c.createBufferSource(); b.buffer = buf; b.connect(c.destination); b.start(t);
}

export function playAll(names, on = true) {
  if (!on || !names.length || typeof window === 'undefined') return;
  try {
    const c = ac(), t = c.currentTime + 0.01;
    load(c);
    names.forEach((n, i) => recs[n] ? rec(c, recs[n], t + i * 0.12) : SOUNDS[n]?.(t + i * 0.12));
  } catch (e) { console.warn('sound', e); } // no audio available
}
