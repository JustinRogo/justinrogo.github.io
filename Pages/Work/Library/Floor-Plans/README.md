# Law Library Floor Plans

An interactive map of the Thomas J. Meskill Law Library, drawn from the historical floor plans. Pick one of the five floors, zoom and pan, and switch map layers on and off. Edit mode adds tools for drawing walls, doors, stairwells, shelving ranges, furniture and fixtures, plus text labels, room numbers, highlights and area measurements.

- Live page: <https://justinrogo.github.io/Pages/Work/Library/Floor-Plans/>
- Homepage listing: "Law Library Floor Plans" in [`data/pages.json`](../../../../data/pages.json)

## How it works

Everything is in [`index.html`](index.html), about 3 MB, because each floor is drawn as inline SVG paths in the file. The page needs no other files and keeps working if you save it somewhere else.

- **Layers.** Walls, doors, stairwells, room numbers, stacks, furniture, highlights and labels are separate layers. You can add up to two layers of your own, shared by all five floors.
- **Edits.** Each change is saved in local storage under `meskill-floor-editor:v1:<draft id>:`, one entry per floor and item, and is kept between visits on the same device. Undo and redo work per floor.
- **Starting draft.** A JSON block with the id `embedded-draft` holds the drawing the page starts from. **Save editable copy** downloads a standalone HTML file with your edits written into that block, which is how you hand a marked-up plan to someone else.
- **Export.** **Export visible SVG** downloads the current floor with only the visible layers.

## Embedding (Confluence and other pages)

Add `?embed` to the address for a read-only view made for an iframe: the map, the floor buttons, zoom and Fit, and a small key of the layers shown. Editing, the layer panel and the save buttons are hidden, and it always shows the published plan (the `embedded-draft` block), never edits saved on the viewer's device.

- `floor=1` to `5` picks the floor it opens on. Viewers can still switch floors.
- `layers=walls,doors,stairwells,room-numbers,stacks,furniture,highlights,labels` (any subset, plus user layer ids) picks the layers shown. Leave it out to show them all.
- In the full page, **Copy embed link** copies this address for the current floor and the layers that are ticked.

Example: <https://justinrogo.github.io/Pages/Work/Library/Floor-Plans/?embed&floor=2&layers=walls,doors,stairwells,room-numbers,labels>

In Confluence Cloud, add an **iFrame** macro and paste the link (an admin may need to allow `justinrogo.github.io`). On Confluence Data Center, use an HTML macro with `<iframe src="…" width="100%" height="600" style="border:0"></iframe>`.

Edits made in the editor only reach the embed once they are in this file: use **Save editable copy** and commit the downloaded file as `index.html`.

Press `?` in the page for the keyboard shortcuts (W wall, D door, T table, M measure, Ctrl+D duplicate and so on).

There are no outside resources and no analytics.

## Develop

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/Work/Library/Floor-Plans/`. Because the file is large, search it for the part you need (for example `layerTitles`, `embedded-draft`, `meskill-floor-editor`) instead of scrolling.

Until December 2026 this page was `Pages/Work/Library/floor-plans.html`. `404.html` forwards the old address.
