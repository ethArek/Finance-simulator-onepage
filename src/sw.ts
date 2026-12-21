/// <reference lib="webworker" />
export {}
declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: { url: string; revision?: string }[] }
const entries = self.__WB_MANIFEST
const root = self.registration.scope
const prefix = 'finora-shell-' + root
const cacheName = prefix + entries.map((x) => x.revision || x.url).join('|')
const index = new URL('index.html', root).href
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      await cache.addAll(
        [...new Set(entries.map((x) => x.url))].map(
          (url) => new Request(new URL(url, root), { cache: 'reload' }),
        ),
      )
    })(),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('message', (e) => {
  if (e.data === 'activate') void self.skipWaiting()
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || !req.url.startsWith(root) || req.url.startsWith(root + 'data/')) return
  e.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      return (
        (await cache.match(req.mode === 'navigate' ? index : req.url, { ignoreVary: true })) ||
        fetch(req)
      )
    })(),
  )
})
