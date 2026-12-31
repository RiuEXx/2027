// Little sounds, made on the spot with the Web Audio API: no sound files.
// Phones keep a page silent until the first tap, so the speaker shows crossed out
// until sound is really coming out, and a tap on it always turns sound on.

const STORE = "ny27.sound";
let ctx = null;
let out = null;
let on = read() !== "off";
let woke = 0;
let wasPlaying = false;
let paint = () => {};

// Wire up the mute button and start listening for the first tap.
export function initSound(button) {
  // Was sound coming out when this tap began? Checked before the tap wakes anything up.
  for (const type of ["pointerdown", "keydown"]) {
    addEventListener(type, () => { wasPlaying = playing(); }, { capture: true, passive: true });
  }
  for (const type of ["pointerdown", "pointerup", "touchend", "keydown", "click"]) {
    addEventListener(type, wake, { capture: true, passive: true });
  }
  paint = () => {
    const live = playing();
    button.classList.toggle("off", !live);
    button.setAttribute("aria-pressed", String(live));
    button.setAttribute("aria-label", live ? "sound: on" : "sound: off");
    button.title = live ? "i-mute" : "i-on ang sound";
  };
  tryEarly();
  paint();
  // Tapping the crossed-out speaker always turns sound on. It used to flip the
  // setting instead, so a tap during the silent intro muted the site for good.
  button.addEventListener("click", () => {
    if (wasPlaying) { on = false; write("off"); ctx?.suspend().catch(() => {}); }
    else { on = true; write("on"); wake(); cue("tap"); }
    paint();
  });
}

function playing() {
  return on && ctx?.state === "running";
}

// Sound is wanted, but the phone is still holding it back until a tap.
export function needsTap() {
  return on && !!(window.AudioContext || window.webkitAudioContext) && !playing();
}

// Run fn once sound is actually coming out: now, or after the tap that wakes it.
// Returns a function that cancels the wait.
const waiting = new Set();
export function onLive(fn) {
  if (playing()) { fn(); return () => {}; }
  waiting.add(fn);
  return () => waiting.delete(fn);
}

function changed() {
  paint();
  if (!playing()) return;
  const fns = [...waiting];
  waiting.clear();
  fns.forEach((fn) => fn());
}

function adopt(ac) {
  ctx = ac;
  out = master(ctx, ctx.destination);
  ctx.addEventListener("statechange", changed);
  changed();
}

export function cue(name, arg) {
  if (!on || !ctx || document.hidden) return;
  // Right after the first tap the context is still starting up: a cue asked for
  // then plays as soon as it's up. Any other time, a sleeping context skips it,
  // so cues never pile up and all play at once later.
  if (ctx.state !== "running" && performance.now() - woke > 400) return;
  try { CUES[name]?.(ctx, out, ctx.currentTime + 0.01, arg); } catch { /* sound is a bonus */ }
}

// Some browsers do allow sound before any tap: there the intro gets its sound too.
// Everywhere else this try is dropped, and the first tap starts the sound as before.
function tryEarly() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!on || !AC) return;
  let early;
  try { early = new AC(); } catch { return; }
  setTimeout(() => {
    if (!ctx && on && early.state === "running") {
      adopt(early);
    } else {
      early.close().catch(() => {});
    }
  }, 300);
}

function wake() {
  if (!on) return;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    adopt(new AC());
  }
  if (ctx.state !== "running") {
    woke = performance.now();
    ctx.resume().catch(() => {});
  }
}

// Every cue goes through here: one volume knob, and a low-pass so nothing is shrill.
// (No limiter: Chrome's squashes short cues and pumps up long ones. The levels
// below leave room for several cues at once, so nothing clips without it.)
export function master(ac, dest) {
  const gain = ac.createGain();
  gain.gain.value = 1.0;
  const soft = ac.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 5200;
  gain.connect(soft).connect(dest);
  return gain;
}

/* ---------- the cues ---------- */

// Twelve notes that sound fine in any order: the dots on the countdown clock.
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32];

export const CUES = {
  tap: (ac, d, t) => tone(ac, d, t, { f: 420, to: 900, glide: 0.06, dur: 0.1, vol: 0.28 }),
  back: (ac, d, t) => tone(ac, d, t, { f: 820, to: 380, glide: 0.07, dur: 0.1, vol: 0.26 }),

  // One dot on the clock (0-11), or one circle on the table.
  dot: (ac, d, t, i = 0) => bell(ac, d, t, NOTES[i % 12], 0.22, 0.6),

  // The last ten seconds.
  tick: (ac, d, t, n = 5) => tone(ac, d, t, { f: n <= 3 ? 880 : 660, dur: 0.16, vol: 0.3, type: "triangle" }),

  // A paper horn: buzzy, a bit flat, sliding up.
  torotot: (ac, d, t) => {
    for (const [at, f, dur] of [[0, 311, 0.22], [0.26, 311, 0.22], [0.52, 392, 0.75]]) {
      tone(ac, d, t + at, { f: f * 0.94, to: f, glide: 0.09, dur, vol: 0.13, attack: 0.02, type: "sawtooth", wobble: 7, rate: 24 });
      tone(ac, d, t + at, { f: f * 1.5 * 0.94, to: f * 1.5, glide: 0.09, dur, vol: 0.05, attack: 0.02, type: "sawtooth", wobble: 9, rate: 21 });
    }
  },

  // A rocket going up, then the burst.
  whistle: (ac, d, t) => tone(ac, d, t, { f: 500, to: 1900, dur: 0.5, vol: 0.05, attack: 0.05 }),
  boom: (ac, d, t) => {
    tone(ac, d, t, { f: 120, to: 42, dur: 0.5, vol: 0.4 });
    hiss(ac, d, t, { from: 1400, to: 160, dur: 0.55, vol: 0.22, q: 0.7, kind: "lowpass", attack: 0.004 });
    hiss(ac, d, t + 0.16, { from: 4200, to: 2600, dur: 0.6, vol: 0.05, q: 0.8, flutter: 0.9, rate: 28 });
  },

  jump: (ac, d, t) => tone(ac, d, t, { f: 240, to: 620, glide: 0.18, dur: 0.24, vol: 0.28, type: "triangle" }),
  land: (ac, d, t) => tone(ac, d, t, { f: 150, to: 70, dur: 0.12, vol: 0.3 }),
  nope: (ac, d, t) => {
    tone(ac, d, t, { f: 330, dur: 0.12, vol: 0.2, type: "triangle" });
    tone(ac, d, t + 0.14, { f: 262, dur: 0.2, vol: 0.2, type: "triangle" });
  },
  pen: (ac, d, t) => hiss(ac, d, t, { from: 2600, to: 3400, dur: 0.35, vol: 0.12, q: 1.2, flutter: 0.8, rate: 34 }),
  chord: (ac, d, t) => [261.63, 392, 523.25, 659.25, 783.99].forEach((f, i) => bell(ac, d, t + i * 0.07, f, 0.13, 2.2)),
};

/* ---------- building blocks ---------- */

// One note: pitch glides from f to `to`, volume rises over `attack` then fades out by `dur`.
// `wobble` (Hz) at `rate` (Hz) shakes the pitch, for the boing and the rumble.
function tone(ac, dest, t, { f, to = f, glide, dur = 0.15, vol = 0.2, attack = 0.006, type = "sine", wobble = 0, rate = 0 }) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + (glide ?? dur));
  if (wobble) {
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.value = rate;
    depth.gain.value = wobble;
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  envelope(g.gain, t, attack, dur, vol);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// A soft bell: the note plus a quieter, shorter octave on top.
function bell(ac, dest, t, f, vol, dur) {
  tone(ac, dest, t, { f, dur, vol, attack: 0.004 });
  tone(ac, dest, t, { f: f * 2, dur: dur * 0.4, vol: vol * 0.25, attack: 0.003 });
}

// Filtered noise, for the pen stroke, the rumble and the crack.
// `flutter` (0-1) at `rate` (Hz) shakes the volume: the scratchy texture of a pen.
function hiss(ac, dest, t, { from, to = from, dur = 0.2, vol = 0.1, q = 1, kind = "bandpass", attack = 0.01, flutter = 0, rate = 0 }) {
  const src = ac.createBufferSource();
  src.buffer = noiseFor(ac);
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = kind;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  if (to !== from) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ac.createGain();
  envelope(g.gain, t, attack, dur, vol);
  src.connect(f).connect(g);
  if (flutter) {
    const shake = ac.createGain();
    shake.gain.value = 1 - flutter / 2;
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.type = "triangle";
    lfo.frequency.value = rate;
    depth.gain.value = flutter / 2;
    lfo.connect(depth).connect(shake.gain);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
    g.connect(shake).connect(dest);
  } else {
    g.connect(dest);
  }
  src.start(t);
  src.stop(t + dur + 0.05);
}

function envelope(param, t, attack, dur, vol) {
  param.setValueAtTime(0.0001, t);
  param.exponentialRampToValueAtTime(vol, t + attack);
  param.exponentialRampToValueAtTime(0.0001, t + dur);
}

const noises = new WeakMap();
function noiseFor(ac) {
  let buf = noises.get(ac);
  if (!buf) {
    buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ac, buf);
  }
  return buf;
}

function read() { try { return localStorage.getItem(STORE); } catch { return null; } }
function write(v) { try { localStorage.setItem(STORE, v); } catch { /* private mode */ } }
