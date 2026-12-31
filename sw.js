/*
 * Service worker: keeps a copy of the app so it starts without internet.
 *
 * App files are fetched from the network first, so updates show up as soon
 * as the device is online; the stored copy is used when the network is down
 * or slow (4 seconds). It removes only its own old copies (those named
 * CACHE_PREFIX...). The recordings (audio/) are not its business: the page
 * keeps them itself, in the copy named AUDIO_CACHE. Change CACHE when the list of app files changes.
 * Taken from MaxApki.
 */
const CACHE = 'perski-v9';
const CACHE_PREFIX = 'perski-';
const AUDIO_CACHE = 'perski-audio';
const APP_FILES = [
  './',
  './index.html',
  './srs.js',
  './persian.js',
  './said.js',
  './answer.js',
  './cards.js',
  './level.js',
  './data/fixed.js',
  './browse.js',
  './sync.js',
  './read.js',
  './sound.js',
  './data/phrases.js',
  './data/words.js',
  './data/audio.js',
  './data/version.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './fonts/fonts.css',
  './fonts/lexend-latin.woff2',
  './fonts/lexend-latin-ext.woff2',
  './fonts/vazirmatn-arabic.woff2',
];
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(APP_FILES)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.pathname.includes('/audio/')) return;
  if (url.origin === self.location.origin) event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const fromNetwork = fetch(new Request(request.url, { cache: 'no-cache' })).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  });
  fromNetwork.catch(() => {});
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  try {
    const response = await Promise.race([fromNetwork, timeout]);
    if (response) return response;
  } catch (e) {
    // offline: fall through to the stored copy
  }
  const stored =
    (await cache.match(request, { ignoreSearch: true })) ||
    (request.mode === 'navigate' ? await cache.match('./index.html') : undefined);
  return stored || fromNetwork;
}
