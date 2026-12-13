"use strict";
/* Đọc Sách Nguyên Văn — offline app shell cache. Relative paths only,
   so it works under a GitHub Pages repo subpath. */
var CACHE_NAME = "doc-sach-nguyen-van-v12";
var APP_SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(APP_SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE_NAME ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // The pinned pdf.js / JSZip readers (loaded lazily on first
    // PDF/EPUB) are runtime-cached so later files work
    // offline. Nothing else cross-origin is intercepted.
    if (url.origin === "https://cdnjs.cloudflare.com" &&
        (url.pathname.indexOf("/ajax/libs/pdf.js/") === 0 || url.pathname.indexOf("/ajax/libs/jszip/") === 0)) {
      event.respondWith(
        caches.match(req, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          return fetch(req).then(function (res) {
            if (res && (res.ok || res.type === "opaque")) {
              var copy = res.clone();
              caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
            }
            return res;
          });
        })
      );
    }
    return;
  }

  if (req.mode === "navigate") {
    // Network first for the page itself, cached shell when offline.
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put("index.html", copy);
        });
        return res;
      }).catch(function () {
        return caches.match("index.html", { ignoreSearch: true });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});
