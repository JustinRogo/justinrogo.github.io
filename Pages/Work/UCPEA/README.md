# UCPEA (old address)

The UCPEA Member Dashboard moved to its own repository, [JustinRogo/UCPEA](https://github.com/JustinRogo/UCPEA), in November 2026, and is served at <https://justinrogo.github.io/UCPEA/>. Make dashboard changes there, not here.

This folder holds only [`sw.js`](sw.js), a stub that replaces the old dashboard's service worker on devices that still have it. It:

- clears the old dashboard caches,
- redirects every page load to the same page, query string and hash under `/UCPEA/`,
- keeps showing notifications sent to subscriptions made at the old address until the new app moves them over.

`404.html` forwards links to the old pages. `data/pages.json` keeps the old `Pages/Work/UCPEA/…` paths as the entries' IDs and links to the new address through `href`.

**Delete this folder after May 2027.** The `404.html` redirect can stay.
