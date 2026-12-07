const CACHE_NAME = "fintrack-pwa-v2";
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./signup.html",
  "./dashboard.html",
  "./transactions.html",
  "./budget.html",
  "./daily-budget.html",
  "./profile.html",
  "./css/style.css",
  "./js/storage.js",
  "./js/auth.js",
  "./js/signup.js",
  "./js/data.js",
  "./js/dashboard.js",
  "./js/transactions.js",
  "./js/budget.js",
  "./js/daily-budget.js",
  "./js/profile.js",
  "./images/logo.png.png",
  "./images/login_bg.jpeg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          if (event.request.method === "GET") {
            cache.put(event.request, clone);
          }
        });
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});