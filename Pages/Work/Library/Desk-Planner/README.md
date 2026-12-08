# Front Desk Planner

A staff scheduling tool for the Law Library front desk. Staff sign in to see who is covering the desk by day, week or month, ask for coverage or swap shifts, and record leave and recurring remote days. Admins manage staff, library hours, hour schedules and exceptions.

- Live page: <https://justinrogo.github.io/Pages/Work/Library/Desk-Planner/>
- Homepage listing: "Front Desk Planner" in [`data/pages.json`](../../../../data/pages.json). It is left out of the sitemap (`scripts/build-site.mjs`).

## Files

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | Sign-in screen and the app: Schedule, Hours, Trades, Staff, Remote days and Leave tabs. |
| [`app.js`](app.js) | All app logic: Supabase sign-in, loading and saving data, the calendar views, auto-fill and copy-to-next-week, and `.ics` calendar exports for desk shifts and leave. |
| [`styles.css`](styles.css) | Styles. |
| [`supabase-config.js`](supabase-config.js) | The Supabase project URL and publishable (anon) key. |
| [`supabase-config.example.js`](supabase-config.example.js) | Template for a new project. |
| `.nojekyll` | Left from when this folder was published on its own. |

## Backend

Data lives in a Supabase project of its own (not the AI Corner's). `index.html` loads supabase-js 2 from jsDelivr, and staff sign in with email and password. The app uses the tables `staff`, `shifts`, `shift_requests`, `leave_entries`, `hour_schedules` and `exceptions`. Each person's `access_role` decides what they can edit: an administrator can edit everything, a staff user only their own entries. Administrators create logins and reset passwords through the `admin-users` Edge Function.

The publishable key in `supabase-config.js` is meant to be public. What protects the data is Row Level Security on those tables, so any change to the tables needs matching policies in Supabase. To point the planner at another project, copy `supabase-config.example.js` over `supabase-config.js` and fill in that project's values.

Google Analytics is loaded.

## Caching

`index.html` loads `styles.css`, `app.js` and `supabase-config.js` with version query strings (`?v=17`, `?v=1`). Bump the number when you change a file, so browsers don't keep the old copy.

## Develop

Serve the repository root over HTTP (for example `npm run dev`) and open `/Pages/Work/Library/Desk-Planner/`. Signing in uses the live Supabase project; there is no local test database.

Until December 2026 this folder was `Pages/Work/Library/Desk Planner/`. `404.html` forwards the old address.
