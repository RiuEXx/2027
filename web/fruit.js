// Twelve round fruits, drawn as small SVGs.

const dot = (r, fill, extra = "") => `<circle cx="50" cy="50" r="${r}" fill="${fill}" ${extra}/>`;
const ring = (n, r, draw, turn = 0) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 360 + turn;
  return `<g transform="rotate(${a} 50 50) translate(50 ${50 - r})">${draw}</g>`;
}).join("");
const seed = (fill, rx = 2.2, ry = 4) => `<ellipse rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const shine = `<ellipse cx="33" cy="30" rx="11" ry="7" fill="#fff" opacity=".45" transform="rotate(-38 33 30)"/>`;
const stem = `<path d="M50 14c0-6 2-9 6-12" stroke="#5b3a1e" stroke-width="5" fill="none" stroke-linecap="round"/>`;
const citrus = (rind, pith, flesh, n) => dot(48, rind) + dot(42, pith) + dot(38, flesh)
  + ring(n, 19, `<rect x="-1.6" y="-20" width="3.2" height="40" fill="${pith}"/>`) + dot(5, pith);

const DRAW = {
  dalandan: () => citrus("#ff8a1f", "#ffe7c2", "#ffab3d", 10),
  suha: () => citrus("#ffc93c", "#fff1dc", "#ff6b81", 11),
  kalamansi: () => citrus("#4f9a2e", "#f4f7c8", "#cfe05a", 8),
  pakwan: () => dot(48, "#1f7a3a") + dot(43, "#dcf5c8") + dot(38, "#f2344b") + ring(9, 24, seed("#2a0f3d")) + ring(4, 9, seed("#2a0f3d"), 30),
  kiwi: () => dot(48, "#8a6236") + dot(43, "#7fbf3f") + dot(17, "#eaf5c4") + ring(16, 23, seed("#2a0f3d", 1.6, 3.2)),
  bayabas: () => dot(48, "#8cc63f") + dot(43, "#fdeedd") + dot(33, "#ff7d8f") + ring(12, 21, seed("#fff0c9", 2, 2.6)) + ring(5, 9, seed("#fff0c9", 2, 2.6)),
  melon: () => dot(48, "#c9b27a") + dot(43, "#a9cf7a") + dot(37, "#ffb066") + dot(15, "#ff9440") + ring(9, 9, seed("#fff0c9", 1.8, 4)),
  ubas: () => dot(47, "#6b2fa0") + `<path d="M12 62a40 40 0 0 0 76 0 47 47 0 0 1-76 0" fill="#4d1f78"/>` + shine + stem,
  mansanas: () => dot(47, "#d81f36") + `<path d="M12 62a40 40 0 0 0 76 0 47 47 0 0 1-76 0" fill="#a81226"/>` + shine + stem
    + `<path d="M56 9c8-9 18-8 23-5-4 8-14 11-23 5" fill="#4f9a2e"/>`,
  lansones: () => dot(47, "#e9cd86") + `<path d="M12 62a40 40 0 0 0 76 0 47 47 0 0 1-76 0" fill="#cfae5f"/>` + shine
    + ring(7, 30, seed("#a5823c", 1.6, 1.6), 12) + `<path d="M43 12q7 7 14 0" stroke="#6b4a22" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  longan: () => dot(48, "#b98244") + dot(42, "#fbf4ea") + dot(20, "#3a1c12") + `<circle cx="43" cy="43" r="5" fill="#fff" opacity=".7"/>`,
  chico: () => dot(48, "#8a5a33") + dot(43, "#c98849") + dot(26, "#dba263") + ring(4, 12, seed("#2a0f3d", 3, 7)),
};

export const fruit = (name) => `<svg viewBox="0 0 100 100" aria-hidden="true">${DRAW[name]()}</svg>`;
export const COLORS = ["#ff8a1f", "#9b5bd6", "#f2344b", "#7fbf3f", "#ffc93c", "#ffb066", "#ff7d8f", "#e3263f", "#fbf4ea", "#c98849", "#e9cd86", "#cfe05a"];
