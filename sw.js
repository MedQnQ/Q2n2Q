const V = 'medqnq-v2';
const STATIC_ASSETS = [
  '/fonts.css',
  '/manifest.webmanifest',
  '/icons/favicon.svg',
  '/fonts/PlexLat-400.woff2',
  '/fonts/PlexLat-500.woff2',
  '/fonts/PlexLat-600.woff2',
  '/fonts/PlexLat-700.woff2',
  '/fonts/PlexMono-500.woff2',
  '/fonts/PlexMono-700.woff2',
  '/fonts/Archivo-400.woff2',
  '/fonts/NotoLat-400.woff2',
  '/fonts/NotoLat-700.woff2',
  '/fonts/Vazirmatn-Regular.woff2',
  '/fonts/Vazirmatn-Medium.woff2',
  '/fonts/Vazirmatn-SemiBold.woff2',
  '/fonts/Vazirmatn-Bold.woff2',
  '/fonts/Vazirmatn-ExtraBold.woff2',
  '/fonts/Vazirmatn-Black.woff2'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(V).then(c => c.addAll(STATIC_ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;

  // Never intercept Next.js runtime/RSC requests, API routes, backend proxy, control panel, or page navigations
  if (
    u.pathname.startsWith('/_next/') ||
    u.pathname.startsWith('/api/') ||
    u.pathname.startsWith('/backend-api/') ||
    u.pathname.startsWith('/admin') ||
    u.pathname.startsWith('/cp-') ||
    u.searchParams.has('_rsc') ||
    r.headers.get('RSC') === '1' ||
    r.headers.get('Next-Router-Prefetch') === '1' ||
    r.mode === 'navigate'
  ) {
    return;
  }

  // Only Cache-First for immutable static fonts, icons, and manifest
  const isStaticAsset =
    u.pathname.startsWith('/fonts/') ||
    u.pathname.startsWith('/icons/') ||
    u.pathname === '/fonts.css' ||
    u.pathname === '/manifest.webmanifest';

  if (!isStaticAsset) return;

  e.respondWith(
    caches.open(V).then(c =>
      c.match(r, { ignoreSearch: true }).then(hit => {
        const net = fetch(r)
          .then(res => {
            if (res.ok) c.put(r, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || net;
      })
    )
  );
});
