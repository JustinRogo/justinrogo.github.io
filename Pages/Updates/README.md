# AI Corner (Updates)

Justin's micro-blog of AI notes, projects and discoveries: rich-text posts, drafts, image uploads, reader comments and an RSS feed. A compact read-only view is embedded in Confluence (`https://uconn.atlassian.net`).

- Live page: <https://justinrogo.vercel.app/updates> (the homepage links here)
- Embed: `/updates/embed` · Feed: `/updates/feed.xml`
- Homepage listing: "AI Corner Blog" in [`data/pages.json`](../../data/pages.json)

## How it works

The page is static, but posting, comments and the feed need the Vercel API route [`api/updates.mjs`](../../api/updates.mjs) and a Supabase project of their own (not the Desk Planner's). On GitHub Pages the files are served, but the page needs that API, so the homepage links to the Vercel address. `vercel.json` maps `/updates`, `/updates/embed` and `/updates/feed.xml` to the files here and to the API, and limits who may frame the embed.

| File | Purpose |
| --- | --- |
| [`index.html`](index.html), [`updates.js`](updates.js), [`updates.css`](updates.css) | The reader and author page. |
| [`embed.html`](embed.html), [`embed.js`](embed.js) | The read-only iframe view for Confluence. |
| [`post-embeds.js`](post-embeds.js) | Turns links in posts into embeds (for example YouTube, using youtube-nocookie.com). |
| [`preview.js`](preview.js) | `?preview=1`: a labelled local author preview with sample posts kept in session storage, no database needed. |
| [`fonts/`](fonts/) | Source Serif 4 Semibold and its licence. |
| `vendor/` | Quill, DOMPurify and supabase-js, copied from `node_modules` by the build (`vendorUpdates` in `scripts/build-site.mjs`). Ignored by Git. |
| [`DESIGN.md`](DESIGN.md) | Design notes for this section. |

Browser storage: `updates-theme` and `updates-comment-name` in local storage.

## Set up and develop

Setup, environment variables and the database schema are in [`docs/updates-setup.md`](../../docs/updates-setup.md) and [`supabase/updates.sql`](../../supabase/updates.sql).

```sh
npm ci
npm run dev            # then open /updates?preview=1
npm run test:updates   # API, sanitizing, permissions and link-preview tests
```

`scripts/update-ai-corner.mjs` refreshes the AI Corner snapshot the homepage shows (`data/ai-corner.json`).
