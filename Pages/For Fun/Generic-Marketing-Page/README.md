# Dwellwise (generic marketing page)

A landing page for a made-up smart-home product, "Dwellwise". It looks like every startup template (hero, features, testimonials, setup steps, pricing, FAQ, newsletter) until you scroll to the end. Then the page turns "haunted": the copy rewrites itself ("Your home, but ours."), the door shows as unlocked, and the presence tile reports one more person home than there should be. It isn't linked from the homepage or listed in `data/pages.json`.

- Address: <https://justinrogo.github.io/Pages/For%20Fun/Generic-Marketing-Page/>

## Files

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | Page content. |
| [`styles.css`](styles.css) | Styles, including the `.haunted` state. |
| [`app.js`](app.js) | Scroll scenes, the canvas animation and the `haunt()` switch. The haunted state lasts for the browser tab through session storage (`dwellwise-haunted`); close the tab to reset it. |

The newsletter form sends nothing: it only answers that you were "already subscribed". No outside resources; the favicon is an inline SVG.

## Develop

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/For Fun/Generic-Marketing-Page/`. To see the normal page again, close the tab or run `sessionStorage.removeItem('dwellwise-haunted')` in the console and reload.

Until December 2026 this folder was `Pages/For Fun/generic marketing page/`. `404.html` forwards the old address.
