// Service Worker der Teamzentrale: empfängt Push-Benachrichtigungen und öffnet beim Antippen die passende Seite.
// Bewusst ohne Offline-Cache, damit nie eine veraltete App-Version angezeigt wird.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'SV Soltau Teamzentrale', {
    body: d.body || '',
    icon: 'bilder/wappen-512.png',
    badge: 'bilder/wappen-64.png',
    tag: d.tag || undefined,
    renotify: Boolean(d.tag),
    data: { url: typeof d.url === 'string' && d.url.startsWith('#') ? d.url : '#/uebersicht' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const ziel = new URL('./' + (e.notification.data?.url || '#/uebersicht'), self.registration.scope).href;
  e.waitUntil((async () => {
    const fenster = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const f of fenster) {
      if (f.url.startsWith(self.registration.scope)) {
        await f.focus();
        try { await f.navigate(ziel); } catch { /* nicht gesteuert – Fokus reicht */ }
        return;
      }
    }
    await self.clients.openWindow(ziel);
  })());
});
