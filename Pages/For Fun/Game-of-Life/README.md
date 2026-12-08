# Game of Life · Ultimate Cosmos

A two-faction take on Conway's Game of Life. Paint colonies for Indigo and Cyan, rewrite the birth and survival rules, and watch the two fight for the grid.

- Live page: <https://justinrogo.github.io/Pages/For%20Fun/Game-of-Life/>
- Homepage listing: "Game of Life - Ultimate Cosmos" in [`data/pages.json`](../../../data/pages.json)

## What you can do

- Play, pause, or step one generation at a time.
- Paint cells for either faction, seed both at random, or clear the grid.
- Change the rule in Birth/Survival notation (`B3/S23` is Conway's Life; presets such as HighLife are included).
- Change the speed, pan the universe, and recenter the camera.

Keyboard: Space plays or pauses, → steps, R seeds, C clears, F recenters.

## How it works

Everything is in [`index.html`](index.html): markup, styles and one script. The grid is drawn on a `<canvas>`. Each step applies the chosen B/S rule to every cell and tracks which faction owns each live cell. Toggles under "Traits & Mutations" change how the factions interact; with "Warfare Rules" on, opposing factions steal births.

Outside resources: Google Fonts and Google Analytics. Nothing is saved between visits.

## Develop

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/For Fun/Game-of-Life/`.

Until December 2026 this page was `Pages/For Fun/Game-of-Life.html`. `404.html` forwards the old address.
