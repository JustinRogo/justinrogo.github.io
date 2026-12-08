# Daily Activity

Justin's daily steps, time in recorded sleep sessions and average heart rate since December 2014. It shows yesterday's numbers, a typical week, a calendar heatmap, year-over-year comparisons, and how sleep relates to the next day's steps.

- Live page: <https://justinrogo.github.io/Pages/Personal/Daily-Activity/>
- Homepage listing: "Daily Activity" in [`data/pages.json`](../../../data/pages.json). It is left out of the sitemap (`scripts/build-site.mjs`).

## Files

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | Page markup, with `#site-shell` and `#site-topbar` slots for the site shell. |
| [`app.js`](app.js) | Loads `daily.json` and draws the canvas charts. |
| [`summary-views.js`](summary-views.js), [`month-by-year.js`](month-by-year.js), [`comparison.js`](comparison.js) | Summary and comparison views. V2 also imports `comparison.js` for its Daily Activity card (`v2/src/components/DailyActivity.jsx`). |
| [`styles.css`](styles.css), [`botanical.css`](botanical.css), [`riso.css`](riso.css) | The Original design, and overrides for the Botanical and Risograph site styles. |
| [`site-style.js`](site-style.js) | Paints the saved site style and light/dark theme before first render. Slopcore uses it too. |
| [`daily.json`](daily.json) | The public data: one object per day with `date` and whichever of steps, sleep minutes (with stages) and heart rate (average, min, max) exist. |

How the page wears the homepage's rail, top bar and Settings sheet is described in [`v2/README.md`](../../../v2/README.md#daily-activity-and-the-site-shell).

## Data

`daily.json` is built from two local exports, Health Connect and Samsung Health, by [`scripts/import-daily-activity.py`](../../../scripts/import-daily-activity.py). Only the date and the daily summary fields are published.

```sh
python scripts/import-daily-activity.py --health-connect <export.zip> --samsung <export.zip> --output Pages/Personal/Daily-Activity/daily.json
python scripts/import-daily-activity.py --check --output Pages/Personal/Daily-Activity/daily.json   # validate only
```

[`scripts/publish-daily-activity.ps1`](../../../scripts/publish-daily-activity.ps1) runs the import, then commits the new `daily.json` and pushes it to `main` (the "Refresh daily activity summaries" commits). The deploy workflow validates the file with `--check` on every build.

The build copies only the files listed in `activityFiles` in `scripts/build-site.mjs`. **Add any new file here to that list**, or it won't be published.

## Develop

Run `npm run dev` and open `/Pages/Personal/Daily-Activity/`. `v2/tests/activity-styles.spec.mjs` covers the three styles.
