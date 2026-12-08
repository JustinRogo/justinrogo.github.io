# Multi-Gen Strategic Framework

The UConn Law Library & IT strategic framework for 2026 (vision, mission, values and strategies), with a switch that rewrites the whole plan for each generation: Standard, Gen X, Gen Y, Gen Z and Gen Alpha. The homepage pitch: "Chat, take this plan and make it brainrot."

- Live page: <https://justinrogo.github.io/Pages/For%20Fun/Strategic-Framework/>
- Homepage listing: "Multi-Gen Strategic Framework" in [`data/pages.json`](../../../data/pages.json)

## How it works

Everything is in [`index.html`](index.html). It is a small React app compiled in the browser:

- React, ReactDOM and Babel load from unpkg, Tailwind CSS from its CDN, and the icons from Lucide.
- Every piece of text exists once per generation in a content object in the script. The selected generation picks which version to show and which colour theme to use.

There is no build step, but the page needs those CDNs, so it doesn't work offline. Google Analytics is loaded too.

## Develop

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/For Fun/Strategic-Framework/`. To change the wording, edit the content object for each generation; keep the same keys in all five.

Until December 2026 this page was `Pages/For Fun/StrategicFramework2.html`. `404.html` forwards the old address.
