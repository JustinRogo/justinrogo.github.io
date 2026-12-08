# Slopcore

Justin's AI-generated songs ("the genre of fully AI generated content"): links to the tracks on Suno, three lyric videos, and the lyrics to read along. The lyrics are mostly generated, the music entirely, and the videos were made with ChatGPT and other tools.

- Live page: <https://justinrogo.github.io/Pages/Personal/Slopcore/>
- Homepage listing: "Slopcore" in [`data/pages.json`](../../../data/pages.json), and a link on the V2 Home view

## Files

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | Page layout and the Suno song list. |
| [`gallery.js`](gallery.js) | The lyrics (the `lyrics` object, one template literal per song) and the video gallery (the `videos` list). |
| [`styles.css`](styles.css) | Page styles. |
| [`media/`](media/) | Each video as an `.mp4` and a `.jpg` poster with the same name. |

The page wears the site shell like Daily Activity does: it loads `/v2/assets/shell.js` and `shell.css`, and paints the saved site style first with [`../Daily-Activity/site-style.js`](../Daily-Activity/site-style.js). The Suno song is embedded from suno.com.

## Add a video or song

1. Put `Name.mp4` and a `Name.jpg` poster in `media/`.
2. Add `{ file: "Name", … }` to `videos` in `gallery.js`. `gallery.js` finds `media/` from its own address, so the page can move without changes.
3. Add the lyrics under the song's title in `lyrics`.

## Develop

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/Personal/Slopcore/`. The shell needs a V2 build (`npm run build:v2`) for `/v2/assets/shell.js` to exist.

Until December 2026 this page was `Pages/Personal/Slopcore.html`, with its files in `Pages/Personal/Lyric-Videos/`. `404.html` forwards both old addresses.
