"use strict";

// The Law Library Heatmap moved from /Pages/Work/Library/heatmap.html to
// /Pages/Work/Library/Heatmap/ in December 2026. Devices that opened or
// installed it still run the old worker registered here, whose scope covers
// every page in the Library folder. This file replaces that worker. It:
// - deletes the old heatmap caches (version v4 and earlier; the new worker
//   uses v5 and up, so its cache is left alone),
// - sends loads of the old heatmap address to the new one, with the query
//   string and hash,
// - unregisters itself, so the Library pages go straight to the network.
// 404.html also forwards the old address. Remove this file after June 2027.

const OLD_CACHES = /^library-occupancy-heatmap-v[1-4]$/;
const oldPage = new URL("./heatmap.html", self.location).pathname;
const newPage = new URL("./Heatmap/", self.location).pathname;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => OLD_CACHES.test(name)).map((name) => caches.delete(name)));
    await self.registration.unregister();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  const url = new URL(event.request.url);
  if (url.pathname !== oldPage) return;
  url.pathname = newPage;
  event.respondWith(Response.redirect(url.href, 302));
});
