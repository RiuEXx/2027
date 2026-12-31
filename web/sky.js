// Fireworks made of plain round dots. launch(x, y) sends one up to that point.
import { cue } from "./sound.js";
import { COLORS } from "./fruit.js";

const canvas = document.getElementById("sky");
const g = canvas.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let rockets = [];
let sparks = [];
let raf = 0;
let last = 0;
let dpr = 1;

function fit() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
}
fit();
addEventListener("resize", fit);

export function launch(x, y, quiet = false) {
  if (rockets.length > 7) return;
  rockets.push({ x, y: innerHeight + 10, from: innerHeight + 10, to: y, t: 0, dur: calm.matches ? 0.05 : 0.55, quiet, c: pick() });
  if (!quiet) cue("whistle");
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
}

export function clearSky() { rockets = []; sparks = []; }

const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)];

function burst(r) {
  if (!r.quiet) cue("boom");
  const size = Math.min(innerWidth, 620) * (0.3 + Math.random() * 0.14);
  const second = pick();
  // Three rings of dots, each a little slower: it opens up like a polka-dot flower.
  [[1, 20, 5.5, r.c], [0.66, 14, 4.5, second], [0.33, 8, 3.6, "#fff3f8"]].forEach(([k, n, rad, c]) => {
    const turn = Math.random() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * 6.283;
      sparks.push({ x: r.x, y: r.to, dx: Math.cos(a) * size * k, dy: Math.sin(a) * size * k, t: 0, life: 1.5 + Math.random() * 0.4, rad, c });
    }
  });
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, innerWidth, innerHeight);
  rockets = rockets.filter((r) => {
    r.t += dt / r.dur;
    if (r.t >= 1) { burst(r); return false; }
    for (let k = 0; k < 5; k++) {
      const p = Math.max(0, r.t - k * 0.05);
      ball(r.x, r.from + (r.to - r.from) * (1 - (1 - p) ** 2), 4.5 - k * 0.8, r.c);
    }
    return true;
  });
  sparks = sparks.filter((s) => {
    s.t += dt / s.life;
    if (s.t >= 1) return false;
    const out = 1 - (1 - s.t) ** 3;
    ball(s.x + s.dx * out, s.y + s.dy * out + 70 * s.t * s.t, s.rad * (1 - s.t ** 2.2), s.c);
    return true;
  });
  if (rockets.length || sparks.length) raf = requestAnimationFrame(frame);
  else { raf = 0; g.clearRect(0, 0, innerWidth, innerHeight); }
}

function ball(x, y, r, c) {
  if (r <= 0) return;
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 6.2832);
  g.fill();
}
