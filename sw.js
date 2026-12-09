/// Copyright (c) 2026 si-kui-a. All rights reserved. The code is not open source; see README "授權".
// Offline support: every file is cached on first visit. Pages and questions try the network first so
// new cards appear when online, and fall back to the cached copy when offline.
// Another site that runs this app through boot.js sets SITE_CACHE and SITE_FILES and imports this file,
// so both sites share one offline logic (see README "給其他網站共用").
const CACHE = self.SITE_CACHE || "swipe-cards-v19";
// Sites on the same origin share one cache storage: delete only this site's older versions, never another's
const OWN = CACHE.replace(/\d+$/, "");
// scholar portraits shown with the exam progress (engine.test.js checks this list against img/)
const PORTRAITS = ["comte", "marx", "durkheim", "weber", "quetelet", "nightingale", "dubois", "bourdieu", "goffman", "giddens"].map(n => `img/${n}.webp`);
const FILES = self.SITE_FILES || ["./", "index.html", "engine.js", "calc.js", "cards.json", "cards-research.json", "cards-theory.json", "cram.json", "manifest.webmanifest", "icon.svg", "icon-192.png",
               "icon-512.png", "apple-touch-icon.png", ...PORTRAITS];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k.startsWith(OWN)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  const fresh = url.pathname.endsWith("/") || /\.(html|js|json)$/.test(url.pathname);
  if (fresh) {
    // no-cache: revalidate with the server; a plain fetch may take the browser's HTTP cache and serve
    // yesterday's engine.js or cards (2026-10-12: a new grading rule did not load until a hard reload).
    event.respondWith(fetch(event.request, { cache: "no-cache" }).then(res => {
      const copy = res.clone();
      // waitUntil keeps the worker alive until the copy is stored; otherwise it can be stopped first and the offline cache stays one deploy behind
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, copy)));
      return res;
    }).catch(() => caches.match(event.request, { ignoreSearch: true })));
  } else {
    event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
  }
});
