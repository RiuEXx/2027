// Shared by the page (browser) and tools/build.mjs (Node), so both sides
// derive the key and read the files exactly the same way.
//
// File format: 12-byte IV, then AES-GCM ciphertext (tag included).
// Key: HKDF-SHA256(16 random bytes, salt) -> AES-256-GCM. Those 16 bytes are the
// part after # in her link (base64url, 22 characters). Browsers never send that
// part to the server, and it isn't in the repo.

const subtle = globalThis.crypto.subtle;

export function newSecret() {
  return bytesToBase64url(globalThis.crypto.getRandomValues(new Uint8Array(16)));
}

export function isSecret(text) {
  return /^[A-Za-z0-9_-]{22}$/.test(String(text));
}

export async function keyFromSecret(secret, saltBytes) {
  if (!isSecret(secret)) throw new Error("not a link key");
  const base = await subtle.importKey("raw", base64urlToBytes(secret), "HKDF", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: saltBytes, info: new TextEncoder().encode("2027 vault v1") },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBytes(key, bytes) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, key, bytes));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv, 0);
  out.set(ct, iv.length);
  return out;
}

// Throws if the key is wrong (AES-GCM checks its tag).
export async function decryptBytes(key, fileBytes) {
  const data = new Uint8Array(fileBytes);
  const iv = data.slice(0, 12);
  const ct = data.slice(12);
  return new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv }, key, ct));
}

export function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function bytesToBase64url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64urlToBytes(text) {
  return base64ToBytes(text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4));
}
