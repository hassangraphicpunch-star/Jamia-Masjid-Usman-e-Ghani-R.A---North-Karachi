/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

declare let self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// Never cache Admin, Auth, or Export routes
registerRoute(
  ({ url }) =>
    url.pathname.startsWith('/api/admin') ||
    url.pathname.startsWith('/api/analytics') ||
    url.pathname.startsWith('/api/push') ||
    url.pathname.startsWith('/api/pwa'),
  new NetworkOnly()
);

// Cache critical public Mosque data with NetworkFirst for offline availability
registerRoute(
  ({ url, request }) =>
    request.method === 'GET' &&
    (url.pathname === '/api/prayer-times' ||
      url.pathname === '/api/admin-settings' ||
      url.pathname === '/api/today-hijri' ||
      url.pathname === '/api/emergency/active'),
  new NetworkFirst({
    cacheName: 'masjid-public-api-cache',
    networkTimeoutSeconds: 4,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 7 * 24 * 60 * 60,
      }),
    ],
  })
);

// Cache Google Fonts stylesheets and font files
registerRoute(
  ({ url }) =>
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com',
  new StaleWhileRevalidate({
    cacheName: 'masjid-google-fonts',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 30 * 24 * 60 * 60,
      }),
    ],
  })
);

// Cache local images
registerRoute(
  ({ request }) => request.destination === 'image',
  new CacheFirst({
    cacheName: 'masjid-images',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 60,
        maxAgeSeconds: 30 * 24 * 60 * 60,
      }),
    ],
  })
);

// Controlled Service Worker update activation (triggered when user clicks "Update Now")
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Web Push Notification handler
self.addEventListener('push', (event) => {
  let payload: {
    id?: number;
    title?: string;
    body?: string;
    url?: string;
    tag?: string;
    requireInteraction?: boolean;
  } = {};

  try {
    if (event.data) {
      payload = event.data.json();
    }
  } catch {
    payload = {
      title: 'Jamia Masjid Usman-e-Ghani R.A.',
      body: event.data ? event.data.text() : 'Important Mosque Announcement',
    };
  }

  const title = payload.title || 'Jamia Masjid Usman-e-Ghani R.A.';
  const options: NotificationOptions = {
    body: payload.body || 'New announcement published.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag || 'jamia-masjid-notice',
    requireInteraction: Boolean(payload.requireInteraction),
    data: {
      url: payload.url || '/',
      id: payload.id || null,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Notification click handler - focuses or opens the relevant announcement URL
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({ type: 'EMERGENCY_NOTIFICATION_CLICK', url: targetUrl });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
