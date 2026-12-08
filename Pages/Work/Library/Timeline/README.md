# UConn School of Law Library Centennial Timeline

An illustrated timeline of the UConn School of Law Library's first hundred years, from the early 1920s to today. Entries cover buildings, people, services and collections, technology, student life, and events, with photos of the library's past homes.

- Live page: <https://justinrogo.github.io/Pages/Work/Library/Timeline/>
- Homepage listing: "UConn School of Law Library Centennial Timeline" in [`data/pages.json`](../../../../data/pages.json)

## How it works

Everything is in [`index.html`](index.html): markup, styles and a small script.

- Each entry is written directly in the HTML with a `data-category` attribute. The filter buttons ("Filter timeline by category") show or hide entries by that attribute: Buildings & Spaces, Events & Milestones, Library Services & Collections, People, Students & Daily Life, Technology & Research Tools, or Everything.
- Some entries hold a small photo gallery; clicking a photo opens it larger.
- The photos load from the library's LibGuides image hosts (`d2jv02qf7xgjwx.cloudfront.net`, `libapps.s3.amazonaws.com`). If one of them is removed there, it breaks here too.

Outside resources: Google Fonts and Google Analytics.

## Add an entry

Copy a nearby entry in `index.html`, keep it in date order, and set `data-category` to one of the category values the filter buttons use.

## Develop

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/Work/Library/Timeline/`.

Until December 2026 this page was `Pages/Work/Library/Timeline_LawLib.html`. `404.html` forwards the old address.
