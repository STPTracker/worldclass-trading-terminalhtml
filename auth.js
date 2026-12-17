// TradeBot local bootstrap (Firebase disconnected, no login required) + PWA service worker updates.
window.__fbReady = true;
window.__fbConnected = false;
window.FEED = window.FEED || {};
window.ADMIN = window.ADMIN || {};

const PANE = new URLSearchParams(location.search).has('pane');

// All app state is already saved directly in localStorage by index.html.
window.syncMark = () => {};

// Local-only stubs so optional panels never throw errors or ask to sign in.
window.paisaAdmin = {
  is: () => false,
  save: async () => { throw new Error('Firebase is disconnected (local mode).'); },
};

window.paisaLab = () => {};

window.paisaPush = {
  info: () => ({ state: 'disconnected' }),
  enable: async () => { throw new Error('Push notifications are off because Firebase is disconnected.'); },
  prefs: async () => false,
  disable: async () => {},
  test: async () => ({ sent: false, msg: 'Firebase is disconnected (local mode).' }),
};

// Keep Kronos watchlist/settings/manual bookings working locally in localStorage.
const krRead = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const krWrite = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
window.paisaKronos = {
  load: async () => krRead('pt.kr.watch', []),
  save: async list => { krWrite('pt.kr.watch', (list || []).slice(0, 10)); },
  saveSettings: async st => { krWrite('pt.kr.settings', { ...(st || {}), updatedAt: Date.now() }); },
  book: async (key, rec) => {
    const cur = krRead('pt.kr.manual', { b: {} });
    cur.b = { ...(cur.b || {}), [key]: rec };
    krWrite('pt.kr.manual', cur);
  },
  watchMine: cb => {
    try {
      cb('settings', krRead('pt.kr.settings', null));
      cb('manual', krRead('pt.kr.manual', null));
      cb('book', krRead('pt.kr.book', null));
    } catch (e) {}
    return () => {};
  },
};

// Handle deep-link messages from service worker notifications (if any).
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', e => {
    const d = e.data;
    if (d && d.type === 'paisa-open') window.dispatchEvent(new CustomEvent('paisa-open', { detail: d.url }));
  });
}

// Start the app immediately without any login gate.
function bootLocal() {
  document.body.classList.remove('locked');
  if (typeof window.startApp === 'function') window.startApp();
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootLocal, { once: true });
} else {
  bootLocal();
}

/* ---------------- installable PWA + updates ---------------- */
if ('serviceWorker' in navigator && !PANE) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) { refreshing = true; location.reload(); }
  });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => {
      const b = document.createElement('div');
      b.className = 'upd';
      b.innerHTML = '<span>A new version of TradeBot is ready.</span><button type="button">Update</button>';
      b.querySelector('button').onclick = () => {
        b.querySelector('button').textContent = 'Updating…';
        w.postMessage('skipWaiting');
      };
      document.body.appendChild(b);
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
      });
    });
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
  }).catch(() => {});
}
