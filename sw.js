// Service worker: a small script the phone keeps running in the background for this app.
// It saves a copy of the app's files so the app opens without internet.
//
// Strategy ("stale-while-revalidate"):
//   1. Answer instantly from the saved copy (works offline, feels fast).
//   2. Meanwhile, if online, fetch the latest version and save it for next time.
// So after you publish an update, the phone shows it the *second* time you open the app.
//
// Your expenses are NOT stored here; they live in localStorage (see js/store.js).
// Bump CACHE only if you rename or remove files from the list below.

const CACHE = 'budget-v1';
const APP_FILES = [
  './',
  'index.html',
  'css/styles.css',
  'js/app.js',
  'js/store.js',
  'js/utils.js',
  'js/week.js',
  'js/settings.js',
  'js/csv.js',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

// First install: download and save every app file.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_FILES)));
  self.skipWaiting(); // start working straight away
});

// Clean up copies saved under an older CACHE name.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// Every request the app makes passes through here.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved =
      (await cache.match(request, { ignoreSearch: true })) ||
      (request.mode === 'navigate' ? await cache.match('./') : undefined);

    // cache: 'no-cache' asks the server whether the file changed, instead of trusting
    // the browser's own short-term cache (GitHub Pages sets 10 minutes).
    const fresh = fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response.ok) cache.put(request, response.clone());
        return response;
      })
      .catch(() => undefined); // offline: that's fine, we have the saved copy

    if (saved) {
      event.waitUntil(fresh); // keep updating in the background
      return saved;
    }
    return (await fresh) || new Response('You are offline and this file was not saved yet.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain' },
    });
  })());
});
