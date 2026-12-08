# Murmuration

An evolving predator-and-prey flock on a dusk sky. Prey flock, breed and pass on mutated genes; predators hunt and starve. You tune the ecosystem, paint walls for the birds to steer around, and watch the genes drift over generations.

- Live page: <https://justinrogo.github.io/Pages/For%20Fun/Birds/>
- Homepage listing: "Murmuration" in [`data/pages.json`](../../../data/pages.json)

## What you can do

- Adjust the ecosystem live: prey breed speed, predator starve rate, population cap, base speed, max speed, flee panic, separation and chase force.
- Paint walls with a brush, or clear them all.
- Follow the population chart and the average prey genes as they change.

## How it works

Everything is in [`index.html`](index.html): markup, styles and one script. The simulation is a boids model drawn on a `<canvas>`. Each bird carries its own genes (speed, agility and similar traits); offspring inherit their parent's genes with small mutations, so the averages shift as some birds outlive others. Simulation and drawing run on a fixed time step, so the speed doesn't depend on the display's refresh rate.

Outside resources: Google Fonts and Google Analytics. Nothing is saved between visits.

## Develop and test

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/For Fun/Birds/`.

[`tests/birds.test.cjs`](../../../tests/birds.test.cjs) loads this page's script in Node with a stubbed canvas and checks the simulation:

```sh
node tests/birds.test.cjs
node tests/birds.test.cjs --benchmark   # compares CPU time with the last committed version
```

Until December 2026 this page was `Pages/For Fun/Birds.html`. `404.html` forwards the old address.
