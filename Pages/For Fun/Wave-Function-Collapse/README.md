# WFC Studio

A tile-based Wave Function Collapse playground with no dependencies, inspired by [Maxim Gumin's original project](https://github.com/mxgmn/WaveFunctionCollapse). Generate circuits, islands or ribbon loops, or paint a small sample and let the page learn its patterns.

- Live page: <https://justinrogo.github.io/Pages/For%20Fun/Wave-Function-Collapse/>
- Homepage listing: "Wave Function Collapse" in [`data/pages.json`](../../../data/pages.json)

## What you can do

- Generate a built-in world, then pause, step, or guide a cell by clicking it (or with the keyboard).
- Replay a deterministic seed ("same seed, same world") and save the canvas as a PNG.
- Choose "Paint your own" to draw a 24 × 24 sample with swatches, a colour picker, pencil, fill, erase and undo. The page learns 2 × 2 or 3 × 3 patterns from it, optionally with rotations.
- Share the URL: it records the world, grid detail and seed, and for custom worlds the drawing and palette.

If the visitor prefers reduced motion, the playground starts paused.

## Files

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | Page markup and controls. |
| [`engine.js`](engine.js) | The solver: weighted Shannon entropy, adjacency propagation, the built-in presets, and deterministic retries (up to 24) after a contradiction. |
| [`painter.js`](painter.js) | The sample editor and reading a sample into patterns. Older 12 × 12 drawings load as 2 × 2 blocks. |
| [`app.js`](app.js) | Connects the UI, URL state, local storage and canvas drawing. |
| [`styles.css`](styles.css) | Styles. |
| [`icons.svg`](icons.svg), [`icons-LICENSE.txt`](icons-LICENSE.txt) | Icon sprite and its licence. |
| [`fonts/`](fonts/) | Geist and Geist Mono, served locally, with the OFL licence. |
| [`DESIGN.md`](DESIGN.md) | Design audit and asset sources. |

Paintings and learning settings are saved in local storage when it is available.

## Develop and test

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/For Fun/Wave-Function-Collapse/`.

```sh
node --test tests/wfc.test.cjs
```

Until December 2026 the page was `Pages/For Fun/Wave-Function-Collapse.html`, with these files beside it in this folder. `404.html` forwards the old address, including the query string that holds a shared world.
