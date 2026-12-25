/*! coi-serviceworker for GitHub Pages (enables SharedArrayBuffer for Fairy-Stockfish WASM) */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;

    const url = new URL(req.url);
    // 僅針對同源頁面與同源資源補上 COOP/COEP 標頭，不攔截 Google Apps Script 與外部 API
    if (url.origin !== self.location.origin) return;

    event.respondWith(
      fetch(req)
        .then((res) => {
          if (!res || res.status === 0) return res;
          const headers = new Headers(res.headers);
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
          headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
          return new Response(res.body, {
            status: res.status,
            statusText: res.statusText,
            headers
          });
        })
        .catch((err) => {
          console.error('[coi-sw] fetch failed:', err);
          throw err;
        })
    );
  });
} else {
  (() => {
    const reloadKey = 'pukapuka_coi_reloaded_v1';
    if (window.crossOriginIsolated) {
      try { sessionStorage.removeItem(reloadKey); } catch (_) {}
      return;
    }
    if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') return;

    const currentScript = document.currentScript;
    const swUrl = (currentScript && currentScript.src) ? currentScript.src : './coi-serviceworker.js';

    const tryReloadOnce = () => {
      try {
        if (!sessionStorage.getItem(reloadKey)) {
          sessionStorage.setItem(reloadKey, '1');
          window.location.reload();
        }
      } catch (_) {}
    };

    const trackWorker = (worker) => {
      if (!worker) return;
      if (worker.state === 'activated') {
        tryReloadOnce();
        return;
      }
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated' && !window.crossOriginIsolated) {
          tryReloadOnce();
        }
      });
    };

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!window.crossOriginIsolated) tryReloadOnce();
    });

    navigator.serviceWorker
      .register(swUrl)
      .then((reg) => {
        if (reg.active && !navigator.serviceWorker.controller) {
          tryReloadOnce();
        } else if (reg.installing) {
          trackWorker(reg.installing);
        } else if (reg.waiting) {
          trackWorker(reg.waiting);
        } else {
          reg.addEventListener('updatefound', () => trackWorker(reg.installing));
        }
      })
      .catch((err) => {
        console.warn('[coi-sw] Service Worker 註冊略過（將自動使用內建 JS 引擎）:', err);
      });
  })();
}
