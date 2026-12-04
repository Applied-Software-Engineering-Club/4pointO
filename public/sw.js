/*
 * 4pointO service worker: lets the installed app open without a connection.
 *
 * - Pages always come from the network. With no connection, the offline page shows instead of the
 *   browser's error. Pages are never stored: they hold grades and assignments, and a shared
 *   computer shouldn't keep them after someone signs out.
 * - The app's own code, fonts and icons are stored after first use, so they load fast next time.
 *   Next.js names that code by its contents, so a stored copy is never out of date. In development
 *   (registered with ?dev) nothing is stored, so edits show up as usual.
 * - Everything else (data, sign-in, uploads, other sites) goes straight to the network.
 */
const version = "v1";
const staticCache = `4pointo-static-${version}`;
const offlinePage = "/offline.html";
const development = new URL(self.location.href).searchParams.has("dev");
const keepAtMost = 200;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(staticCache).then((cache) => cache.addAll([offlinePage, "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("4pointo-") && name !== staticCache).map((name) => caches.delete(name)));
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

const isStatic = (url) => url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/");

async function fromNetworkOrOffline(event) {
  try {
    const preloaded = await event.preloadResponse;
    if (preloaded) return preloaded;
    return await fetch(event.request);
  } catch {
    return (await caches.match(offlinePage)) ?? Response.error();
  }
}

async function fromCacheFirst(request) {
  const cache = await caches.open(staticCache);
  const stored = await cache.match(request);
  if (stored) return stored;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    // Oldest first: trim what earlier versions of the app left behind.
    await Promise.all(keys.slice(0, Math.max(0, keys.length - keepAtMost)).filter((key) => !key.url.endsWith(offlinePage)).map((key) => cache.delete(key)));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") { event.respondWith(fromNetworkOrOffline(event)); return; }
  if (!development && isStatic(url)) event.respondWith(fromCacheFirst(request));
});
