# Midnight Tarot

A tarot reader. Choose a reflective spread, cut the deck, draw from all 78 cards, or set up a custom reading. You can also browse the whole deck. It installs as an app and works offline.

- Live page: <https://justinrogo.github.io/Pages/For%20Fun/Tarot/>
- Homepage listing: "Tarot Reading" in [`data/pages.json`](../../../data/pages.json) (V2 calls it "Midnight Tarot")

## Files

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | Page markup: choose a reading, cut the deck, draw, read, explore the cards. |
| [`deck.js`](deck.js) | The 78 cards: names, arcana, suits and upright and reversed meanings. |
| [`app.js`](app.js) | Spreads, shuffling and drawing, the reading view and the card browser; registers the service worker. |
| [`styles.css`](styles.css) | Styles. |
| [`cards/`](cards/) | One WebP image per card, named like `0-Fool.webp` or `Queen-Cups.webp`. |
| [`manifest.webmanifest`](manifest.webmanifest), [`icons/`](icons/) | Install metadata and app icons. |
| [`sw.js`](sw.js) | Offline cache (prefix `midnight-tarot`). |

## Caching

`index.html` loads its CSS and JS with version query strings (`?v=…`), and `sw.js` lists the same strings in its app shell. When you change one of those files:

1. Bump its `?v=` in `index.html` and in `sw.js`.
2. Bump `CACHE_VERSION` in `sw.js`, so installed copies drop the old cache.

Google Analytics is loaded. Readings aren't saved or sent anywhere.

## Develop

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/For Fun/Tarot/`. The homepage tests check that the homepage links here (`tests/homepage.spec.mjs`).
