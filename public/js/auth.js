// Self-healing Service Worker cache buster for browsers migrating from legacy static index.html
(function () {
  try {
    if ('caches' in window) {
      caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      });
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        return Promise.all(regs.map(function (r) { return r.unregister(); }));
      }).then(function () {
        window.location.reload();
      });
    } else {
      window.location.reload();
    }
  } catch (e) {}
})();
