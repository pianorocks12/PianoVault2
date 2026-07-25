/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// __BUILD_VERSION__ will be replaced during the production build step with a unique value (timestamp)
const BUILD_VERSION = "__BUILD_VERSION__";
const CACHE_NAME = `piano-collection-${BUILD_VERSION}`;

// Precache list for critical shell assets
const PRECACHE_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/favicon.ico",
  "/piano_icon.jpg",
  "/icon.jpg",
  "/icons/icon-72.png",
  "/icons/icon-96.png",
  "/icons/icon-128.png",
  "/icons/icon-144.png",
  "/icons/icon-152.png",
  "/icons/icon-180.png",
  "/icons/icon-192.png",
  "/icons/icon-256.png",
  "/icons/icon-384.png",
  "/icons/icon-512.png",
  "/icons/maskable-192.png",
  "/icons/maskable-512.png"
];

// Install Event - Pre-cache critical files
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(PRECACHE_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate Event - Clean up ALL outdated caches, keeping only the current one
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log(`[Service Worker] Deleting outdated cache: ${cacheName}`);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Helper to determine if a request is a static asset suited for Cache First
function isCacheFirstAsset(url) {
  const pathname = url.pathname;
  
  // Font files
  if (
    pathname.includes("/fonts/") || 
    url.host.includes("fonts.gstatic.com") || 
    url.host.includes("fonts.googleapis.com") || 
    pathname.endsWith(".woff") || 
    pathname.endsWith(".woff2") || 
    pathname.endsWith(".ttf") || 
    pathname.endsWith(".otf")
  ) {
    return true;
  }
  
  // Icons/Manifest/Static Assets (images, svg, json config etc.)
  if (
    pathname.endsWith(".png") ||
    pathname.endsWith(".jpg") ||
    pathname.endsWith(".jpeg") ||
    pathname.endsWith(".svg") ||
    pathname.endsWith(".gif") ||
    pathname.endsWith(".ico") ||
    pathname.endsWith(".webp") ||
    pathname.endsWith("manifest.json")
  ) {
    return true;
  }

  return false;
}

// Fetch Event
self.addEventListener("fetch", (event) => {
  const request = event.request;
  
  // Only handle GET requests
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // Skip browser extensions, chrome://, and external non-static API/Auth requests
  // But allow fonts from googleapis/gstatic
  const isExternalFont = url.host.includes("fonts.gstatic.com") || url.host.includes("fonts.googleapis.com");
  if (!url.origin.startsWith(self.location.origin) && !isExternalFont) {
    return;
  }

  // Never cache API responses or dynamic paths (e.g. firebase auth, sync, or any /api/)
  if (
    url.pathname.includes("/api/") || 
    url.pathname.includes("/identitytoolkit/") || 
    url.pathname.includes("/firestore/") ||
    url.searchParams.has("apiKey")
  ) {
    return;
  }

  // 1. Network First strategy for HTML, JS, CSS bundles
  const isHtml = request.mode === "navigate" || url.pathname.endsWith("/index.html") || url.pathname === "/";
  const isJsOrCss = url.pathname.endsWith(".js") || url.pathname.endsWith(".css");

  if (isHtml || isJsOrCss) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // Offline fallback
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) {
              return cachedResponse;
            }
            // If offline and navigate mode, fallback to index.html/root
            if (request.mode === "navigate") {
              return caches.match("/");
            }
          });
        })
    );
    return;
  }

  // 2. Cache First strategy for fonts, icons, manifest, static assets
  if (isCacheFirstAsset(url)) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          // Serve from cache immediately
          return cachedResponse;
        }

        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseToCache);
            });
          }
          return networkResponse;
        }).catch((err) => {
          console.warn(`[Service Worker] Fetch failed for cache-first asset: ${request.url}`, err);
          throw err;
        });
      })
    );
    return;
  }

  // 3. Default fallback strategy: Network First
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(request);
      })
  );
});
