/* Smart Choice service worker v3
   2026-12-28: network-first for JSON; each page cached under its own path.
   Never cache /api/. */
var CACHE = "smart-choice-v3";
var CORE = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function save(event, key, res) {
  if (!res || !res.ok) return;
  var copy = res.clone();
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.put(key, copy); })
      .catch(function () {})
  );
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/api/") === 0) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        save(event, url.pathname, res);
        return res;
      }).catch(function () {
        return caches.match(url.pathname)
          .then(function (hit) { return hit || caches.match(url.pathname.replace(/\.html$/, "")); })
          .then(function (hit) { return hit || caches.match("/"); })
          .then(function (hit) { return hit || Response.error(); });
      })
    );
    return;
  }

  if (/\.json$/.test(url.pathname)) {
    event.respondWith(
      fetch(req, { cache: "no-cache" }).then(function (res) {
        if (res.ok) {
          save(event, url.pathname, res);
          return res;
        }
        return caches.match(url.pathname).then(function (hit) { return hit || res; });
      }).catch(function () {
        return caches.match(url.pathname).then(function (hit) { return hit || Response.error(); });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        save(event, req, res);
        return res;
      });
    })
  );
});
