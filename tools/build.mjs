// Builds dist/: copies web/, then encrypts private/content.json and the photos
// into dist/vault/. Nothing readable from private/ ever reaches dist/.
//
//   node tools/build.mjs
//
// The key lives in private/link-key.txt (made on the first build, then kept, so
// her link keeps working). Her link is the site address + "#" + that key.

import { execFileSync } from "node:child_process";
import {
  cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  base64ToBytes, bytesToBase64, decryptBytes, encryptBytes, isSecret, keyFromSecret, newSecret,
} from "../web/vault.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const WEB = join(ROOT, "web");
const PRIVATE = join(ROOT, "private");
const DIST = join(ROOT, "dist");
const VAULT = join(DIST, "vault");
const SITE = "https://riuexx.github.io/2027/";

const content = JSON.parse(readFileSync(join(PRIVATE, "content.json"), "utf8"));
const KEYFILE = join(PRIVATE, "link-key.txt");
let secret = "";
try { secret = readFileSync(KEYFILE, "utf8").trim(); } catch { /* first build */ }
if (!secret) {
  secret = newSecret();
  writeFileSync(KEYFILE, secret + "\n");
  console.log("made a new link key in private/link-key.txt (her old link, if any, stops working)");
}
if (!isSecret(secret)) throw new Error("private/link-key.txt isn't a link key (22 characters: A-Z a-z 0-9 - _)");

// 1. Fresh dist/ with the public files. Empty it rather than delete it: a
// preview server running inside dist/ keeps the folder itself locked.
mkdirSync(DIST, { recursive: true });
for (const f of readdirSync(DIST)) rmSync(join(DIST, f), { recursive: true, force: true });
cpSync(WEB, DIST, { recursive: true });
writeFileSync(join(DIST, ".nojekyll"), "");
mkdirSync(VAULT, { recursive: true });

// 2. Key from the link key. The salt is made once and kept: phones cache files for
// ten minutes, and with a new salt an old file next to a new one wouldn't open.
const SALTFILE = join(PRIVATE, "salt.txt");
let salt;
try { salt = base64ToBytes(readFileSync(SALTFILE, "utf8").trim()); } catch {
  salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  writeFileSync(SALTFILE, bytesToBase64(salt) + "\n");
}
const key = await keyFromSecret(secret, salt);

// 3. Photos: crop to a square (Python/Pillow), then encrypt each one.
const withPhoto = content.table.items.filter((i) => i.photo);
const tmp = join(PRIVATE, "build");
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
const jobs = withPhoto.map((item, i) => ({
  src: join(content.photoDir, item.photo.file),
  out: join(tmp, `${String(i + 1).padStart(2, "0")}.jpg`),
  crop: item.photo.crop,
}));
writeFileSync(join(tmp, "jobs.json"), JSON.stringify(jobs));
execFileSync("python", [join(ROOT, "tools", "crop.py"), join(tmp, "jobs.json")], { stdio: "inherit" });
let total = 0;
for (const [i, item] of withPhoto.entries()) {
  const src = `vault/p${String(i + 1).padStart(2, "0")}.bin`;
  const enc = await encryptBytes(key, readFileSync(jobs[i].out));
  writeFileSync(join(DIST, src), enc);
  total += enc.length;
  // File names and crops stay here; the page only needs where to find it.
  item.photo = { src, ...(item.photo.jumper && { jumper: true }) };
}
console.log(`photos: ${withPhoto.length}, ${(total / 1024).toFixed(0)} KB encrypted`);

// 4. The words.
delete content.photoDir;
const plain = new TextEncoder().encode(JSON.stringify(content));
writeFileSync(join(VAULT, "c.bin"), await encryptBytes(key, plain));
writeFileSync(join(VAULT, "meta.json"), JSON.stringify({
  v: 1, kdf: "HKDF-SHA256", salt: bytesToBase64(salt),
}));

// 5. Self-check: read it back with a freshly derived key, and make sure a wrong
// key fails.
const again = await keyFromSecret(secret, salt);
const back = new TextDecoder().decode(await decryptBytes(again, readFileSync(join(VAULT, "c.bin"))));
if (back !== new TextDecoder().decode(plain)) throw new Error("self-check: content mismatch");
let wrongFailed = false;
try {
  await decryptBytes(await keyFromSecret(newSecret(), salt), readFileSync(join(VAULT, "c.bin")));
} catch { wrongFailed = true; }
if (!wrongFailed) throw new Error("self-check: a wrong key decrypted the vault");

// 6. Nothing private in plain text anywhere in dist/. What to look for comes from
// private/ itself, so this public file never has to name any of it: the link key,
// a piece of every longer line in content.json, and the words in private/probes.txt
// (one per line: names, places, anything too short to be caught the second way).
const probes = new Set([secret]);
const collect = (v) => {
  if (typeof v === "string") {
    for (const line of v.split("\n")) if (line.trim().length >= 16) probes.add(line.trim().slice(0, 24));
  } else if (v && typeof v === "object") Object.values(v).forEach(collect);
};
collect(JSON.parse(readFileSync(join(PRIVATE, "content.json"), "utf8")));
for (const w of readFileSync(join(PRIVATE, "probes.txt"), "utf8").split(/\r?\n/)) if (w.trim()) probes.add(w.trim());
const leaks = [];
for (const f of readdirSync(DIST, { recursive: true })) {
  if (statSync(join(DIST, f)).isDirectory()) continue;
  const bytes = readFileSync(join(DIST, f));
  const text = bytes.toString("utf8");
  for (const p of probes) if (text.includes(p)) leaks.push(`${f}: "${p}"`);
  // A vault file is all ciphertext, so it can't start like a raw JPEG.
  if (f.endsWith(".bin") && ((bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    || bytes.subarray(4, 8).toString("latin1") === "ftyp")) leaks.push(`${f}: unencrypted photo`);
}
if (leaks.length) throw new Error("plain text leaked into dist/:\n" + leaks.join("\n"));

console.log(`content: ${plain.length} bytes -> vault/c.bin`);
console.log(`self-check passed: right key decrypts, wrong key fails, no plain text in dist/ (${probes.size} probes)`);
console.log(`her link: ${SITE}#${secret}`);
