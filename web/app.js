import { base64ToBytes, decryptBytes, isSecret, keyFromSecret } from "./vault.js";
import { cue, initSound } from "./sound.js";
import { COLORS, fruit } from "./fruit.js";
import { clearSky, launch } from "./sky.js";

const app = document.getElementById("app");
const STORE = "ny27.key";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let C;            // the words, once decrypted
let photos = {};  // file -> blob url
let current = null;
let at = [innerWidth / 2, innerHeight / 2]; // where the last tap landed

addEventListener("pointerdown", (e) => { at = [e.clientX, e.clientY]; }, { capture: true, passive: true });
initSound(document.querySelector(".sound"));

/* ---------- small helpers ---------- */

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
const wait = (ms) => new Promise((r) => setTimeout(r, calm ? Math.min(ms, 250) : ms));
function button(cls, text, fn, sound = "tap") {
  const b = el("button", cls, text);
  b.type = "button";
  b.addEventListener("click", () => { if (sound) cue(sound); fn(b); });
  return b;
}
const bubbles = (list) => list.map(([who, text]) => el("p", `msg ${who}`, text));

// Every new screen opens as a circle growing out of the last tap.
function show(scene) {
  const old = current;
  current = scene;
  if (old) { old.inert = true; old.dispatchEvent(new Event("leave")); }
  app.append(scene);
  const done = () => old?.remove();
  if (!old || calm || !scene.animate) return done();
  const [x, y] = at;
  scene.animate(
    [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)` }],
    { duration: 620, easing: "cubic-bezier(.5,0,.3,1)" },
  ).finished.then(done, done);
}

/* ---------- 1. the countdown ---------- */

function countdown(peeking) {
  const T = Date.parse(C.opensAt);
  const s = el("section", "scene night");
  const head = el("h1", "head", C.count.head);
  const sub = el("p", "lead", C.count.sub);
  const clock = el("div", "clock");
  const time = el("div", "time");
  time.setAttribute("role", "timer");
  const dots = COLORS.map((c, i) => {
    const b = button("", null, () => { b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 160); }, null);
    b.addEventListener("pointerdown", () => cue("dot", i));
    b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") cue("dot", i); });
    b.setAttribute("aria-label", `bilog ${i + 1}`);
    b.style.setProperty("--c", c);
    const a = ((i + 1) / 12) * Math.PI * 2 - Math.PI / 2;
    b.style.left = `${50 + 43 * Math.cos(a)}%`;
    b.style.top = `${50 + 43 * Math.sin(a)}%`;
    b.append(el("i"));
    return b;
  });
  clock.append(...dots, time);
  const foot = el("p", "small", C.count.hint);
  s.append(head, sub, clock, foot);

  let timer = 0;
  let lastSec = null;
  const ready = () => {
    head.textContent = C.count.openHead;
    sub.textContent = C.count.openSub;
    time.className = "time";
    time.textContent = "12:00";
    dots.forEach((d) => d.classList.add("lit"));
    foot.replaceWith(button("go", C.count.button, () => show(happy()), null));
  };
  const tick = () => {
    const left = Math.ceil((T - Date.now()) / 1000);
    if (left === lastSec) return;
    const first = lastSec === null;
    lastSec = left;
    if (left <= 0) {
      clearInterval(timer);
      // Watching when it hits 12: it opens by itself. A tab that slept through it gets the button.
      if (!first && left > -5 && !document.hidden) { at = [innerWidth / 2, innerHeight / 2]; show(happy()); }
      else ready();
      return;
    }
    const h = Math.floor(left / 3600);
    const mm = String(Math.floor(left / 60) % 60).padStart(2, "0");
    const ss = String(left % 60).padStart(2, "0");
    time.classList.toggle("last", left <= 10);
    time.textContent = left <= 10 ? left : h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
    // One dot every five seconds, so the ring fills once a minute.
    const lit = left <= 10 ? 12 : Math.floor((60 - (left % 60 || 60)) / 5) + 1;
    dots.forEach((d, i) => d.classList.toggle("lit", i < lit));
    if (left <= 10) cue("tick", left);
  };
  if (peeking || Date.now() >= T) ready();
  else { tick(); timer = setInterval(tick, 100); }
  s.addEventListener("leave", () => clearInterval(timer));
  return s;
}

/* ---------- 2. happy new year ---------- */

function happy() {
  const s = el("section", "scene night hny");
  const next = button("go late", C.hny.button, () => show(table()));
  s.append(el("h1", "head", C.hny.head), el("p", "lead", C.hny.hint), next);
  s.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    launch(e.clientX, Math.min(e.clientY, innerHeight * 0.8));
  });
  cue("torotot");
  const spots = [[0.5, 0.26], [0.24, 0.4], [0.78, 0.36], [0.5, 0.18], [0.2, 0.2], [0.8, 0.2]];
  const timers = spots.map(([x, y], i) => setTimeout(() => launch(innerWidth * x, innerHeight * y, i > 2), 500 + i * 420));
  timers.push(setTimeout(() => next.classList.add("in"), 3000));
  // Keep the sky alive, quietly, until she moves on.
  const more = setInterval(() => {
    if (!document.hidden && !calm) launch(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.12 + Math.random() * 0.35), true);
  }, 1700);
  s.addEventListener("leave", () => { timers.forEach(clearTimeout); clearInterval(more); clearSky(); });
  return s;
}

/* ---------- 3. twelve circles ---------- */

function table() {
  const t = C.table;
  const s = el("section", "scene day");
  const sub = el("p", "lead", t.sub);
  const grid = el("div", "fruits");
  const foot = el("div", "row");
  const go = button("quiet", t.skip, () => show(jump()));
  foot.append(go);
  const seen = new Set();

  const slots = t.items.map((item, i) => {
    const b = button("", null, () => open(i), null);
    b.innerHTML = fruit(item.fruit);
    b.setAttribute("aria-label", `${i + 1}: ${item.fruit}`);
    grid.append(b);
    return b;
  });

  const box = el("dialog");
  const body = el("div", "peek");
  box.append(body);
  box.addEventListener("close", () => slots.find((b, i) => !seen.has(i))?.focus({ preventScroll: true }));

  function open(i) {
    const item = t.items[i];
    cue("dot", i);
    seen.add(i);
    const disc = el("div", item.photo ? "disc" : "disc talk");
    if (item.photo) {
      const img = el("img");
      img.src = photos[item.photo.src];
      img.alt = "";
      disc.append(img);
    } else disc.append(...bubbles(item.say));
    const acts = el("div", "row");
    const left = t.items.map((_, k) => k).filter((k) => !seen.has(k));
    // The next one she hasn't opened, going around the table.
    const following = left.find((k) => k > i) ?? left[0];
    if (following !== undefined) {
      acts.append(button("go", `${t.next} (${seen.size}/12)`, () => open(following), null),
        button("quiet", t.close, () => box.close(), "back"));
    } else {
      acts.append(button("go", t.close, () => box.close(), "chord"));
    }
    body.replaceChildren(disc, el("time", "", item.date), el("p", "cap", item.cap), acts);
    box.scrollTop = 0;
    if (!box.open) box.showModal();
    acts.firstChild.focus({ preventScroll: true });
    paint(i);
  }
  // An opened fruit turns into what was inside it.
  function paint(i) {
    const item = t.items[i];
    const b = slots[i];
    b.classList.add("open");
    b.replaceChildren();
    if (item.photo) b.style.backgroundImage = `url(${photos[item.photo.src]})`;
    else b.append(el("span", "", item.say[0][1]));
    if (seen.size === t.items.length) {
      sub.textContent = t.doneSub;
      go.textContent = t.button;
      go.className = "go";
    }
  }
  s.append(el("h1", "head", t.head), sub, grid, foot, box);
  return s;
}

/* ---------- 4. talon ---------- */

function jump() {
  const j = C.jump;
  const s = el("section", "scene day");
  const head = el("h1", "head", j.head);
  const said = el("p", "lead said", j.sub);
  const wall = el("div", "wall");
  const line = el("div", "line");
  line.append(el("b", "", j.mark), el("span", "", j.markWho));
  const next = button("go late", j.button, () => show(claim()));
  let n = 0;
  let busy = false;
  const who = button("jumper", null, async () => {
    if (busy) return;
    busy = true;
    n += 1;
    cue("jump");
    who.style.setProperty("--h", `${-50 - Math.min(n, 5) * 14}px`);
    who.classList.add("hop");
    await wait(540);
    cue("land");
    await wait(90);
    who.classList.remove("hop");
    if (n <= j.says.length) said.textContent = j.says[n - 1];
    if (n === j.says.length + 1) {
      head.textContent = j.endHead;
      said.textContent = j.endSub;
      cue("nope");
      next.classList.add("in");
    }
    busy = false;
  }, null);
  who.setAttribute("aria-label", j.head);
  const img = el("img");
  img.src = photos[C.table.items.find((i) => i.photo?.jumper).photo.src];
  img.alt = "";
  who.append(img);
  wall.append(line, who);
  s.append(head, said, wall, next);
  return s;
}

/* ---------- 5. whose year ---------- */

function claim() {
  const c = C.claim;
  const s = el("section", "scene night");
  const chat = el("div", "chat");
  const msgs = bubbles(c.chat);
  chat.append(...msgs);
  const year = el("p", "big year late", c.year);
  const whose = el("p", "whose");
  whose.setAttribute("aria-live", "polite");
  const next = button("go late", c.button, () => show(list()));
  s.append(el("p", "small", c.date), chat, year, whose, next);
  let live = true;
  s.addEventListener("leave", () => { live = false; });
  (async () => {
    await wait(900);
    for (const m of msgs) { if (!live) return; m.classList.add("in"); cue("tap"); await wait(1300); }
    await wait(500);
    if (!live) return;
    year.classList.add("in");
    await wait(700);
    for (const [i, w] of c.words.entries()) {
      if (!live) return;
      const last = i === c.words.length - 1;
      const n = el(last ? "b" : "s", "", w);
      whose.append(n);
      if (last) { cue("chord"); launch(innerWidth * 0.3, innerHeight * 0.2, true); launch(innerWidth * 0.75, innerHeight * 0.16); }
      else { cue("dot", i * 2); await wait(900); n.classList.add("cut"); cue("pen"); await wait(600); }
    }
    await wait(1200);
    next.classList.add("in");
  })();
  return s;
}

/* ---------- 6. the list ---------- */

function list() {
  const l = C.list;
  const s = el("section", "scene day");
  const ul = el("ul", "todo");
  const soon = el("p", "soon");
  soon.setAttribute("aria-live", "polite");
  l.items.forEach((text, i) => {
    const li = el("li");
    const b = button("", null, () => {
      soon.textContent = l.soon[i];
      b.classList.remove("no");
      void b.offsetWidth;
      b.classList.add("no");
    }, "nope");
    b.append(el("i"), el("span", "", text));
    li.append(b);
    ul.append(li);
  });
  s.append(el("h1", "head", l.head), el("p", "lead", l.sub), ul, soon, button("go", l.button, () => show(letter())));
  return s;
}

/* ---------- 7. the letter ---------- */

function letter() {
  const l = C.letter;
  const s = el("section", "scene letter");
  const p = el("div", "in");
  p.append(el("h1", "to", l.to));
  l.paras.forEach((t, i) => p.append(el("p", i === l.paras.length - 1 ? "love" : "", t)));
  const sign = el("div");
  sign.append(el("p", "", l.sign), el("p", "name", l.name), el("p", "small", l.ps));
  const acts = el("div", "acts");
  const a = el("a", "go", l.reply);
  a.href = l.replyUrl;
  a.rel = "noopener";
  acts.append(a, button("quiet", l.replay, () => show(happy())));
  p.append(sign, acts);
  s.append(p);
  cue("chord");
  return s;
}

/* ---------- start ---------- */

async function get(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r;
}

async function start() {
  // Link: #<22-character key>, plus ".silip" to look inside before midnight.
  const [, fromLink, silip] = location.hash.match(/^#([A-Za-z0-9_-]{22})(\.silip)?/) || [];
  let saved = "";
  try { saved = localStorage.getItem(STORE) || ""; } catch { /* private mode */ }
  const loading = document.getElementById("loading");
  for (const secret of [fromLink, saved]) {
    if (!isSecret(secret || "")) continue;
    let key;
    try {
      const meta = await (await get("vault/meta.json")).json();
      key = await keyFromSecret(secret, base64ToBytes(meta.salt));
      const words = await (await get("vault/c.bin")).arrayBuffer();
      C = JSON.parse(new TextDecoder().decode(await decryptBytes(key, words)));
    } catch (e) {
      if (e.name === "OperationError") continue; // wrong key: try the saved one
      loading.replaceChildren(button("go", "Mahina signal. Tap para ulitin.", () => location.reload()));
      return;
    }
    try { localStorage.setItem(STORE, secret); } catch { /* private mode */ }
    const files = C.table.items.filter((i) => i.photo).map((i) => i.photo.src);
    const load = async (src) => {
      const bytes = await decryptBytes(key, await (await get(src)).arrayBuffer());
      photos[src] = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
    };
    try { await Promise.all(files.map((f) => load(f).catch(() => load(f)))); }
    catch {
      loading.replaceChildren(button("go", "Mahina signal. Tap para ulitin.", () => location.reload()));
      return;
    }
    loading.remove();
    show(countdown(Boolean(silip)));
    return;
  }
  loading.remove();
  document.getElementById("lock").hidden = false;
}
start();
