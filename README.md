# 2027

**Live demo:** [riuexx.github.io/2027](https://riuexx.github.io/2027/) (it's locked. That's the point.)

A New Year page for one person. It counts down to midnight, then opens by itself.

- Built out of circles: polka dots and 12 round fruits, the way we do New Year at home.
- Phone first. Plain HTML, CSS and JS, no framework.
- Fireworks are dots on a canvas. Tap the sky to launch one.
- All the sounds (paper horn, booms, the notes on the clock) are made in the browser, no audio
  files.
- Everything personal is encrypted. The key is in the link I sent, after the `#`: browsers
  never send that part to the server, and it isn't in this repo.

## How it works

- `web/`: the page. `vault.js` does AES-256-GCM with a key from HKDF-SHA256, and the page and
  the build import the same file.
- `tools/build.mjs` (Node 20+, Python + Pillow): crops the photos, strips their metadata,
  encrypts everything into `dist/vault/`, then checks itself: the right key opens it, a wrong
  one doesn't, and no plain text ended up in `dist/`.
- `private/` (the words, the photo list, the key) is gitignored.
- `dist/` goes to the `gh-pages` branch.

```
node tools/build.mjs
```

Fonts: Bowlby One and Rubik, both under the SIL Open Font License.
