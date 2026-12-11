// TradeBot v45.0 OMEGA PRO Service Worker (Standalone PWA + Offline Manual-Trade Watchdog)
const VERSION = 'tradebot-v45-omega-zerolag';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];
const LIBS = ['unpkg.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION).then(cache =>
      Promise.allSettled(SHELL.map(url => cache.add(url)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
  if (e.data === 'NUKE_CACHE') {
    e.waitUntil(
      caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).then(() => self.skipWaiting())
    );
  }
});

function readOpenTradesIDB() {
  return new Promise(resolve => {
    try {
      const req = indexedDB.open('tb_autopilot_db', 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv');
      };
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction('kv', 'readonly');
          const g = tx.objectStore('kv').get('openTrades');
          g.onsuccess = () => { req.result.close(); resolve(Array.isArray(g.result) ? g.result : []); };
          g.onerror = () => { req.result.close(); resolve([]); };
        } catch (err) { resolve([]); }
      };
      req.onerror = () => resolve([]);
    } catch (err) { resolve([]); }
  });
}

async function backgroundMarketCheck() {
  try {
    const end = Math.floor(Date.now() / 1000);
    const start = end - 30 * 300;
    // 1. Watch active Manual & Auto trades from IndexedDB while app is closed!
    const openTrades = await readOpenTradesIDB();
    for (const tr of openTrades) {
      if (!tr || tr.src !== 'delta' || !tr.sym) continue;
      const res = await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=1m&symbol=${encodeURIComponent(tr.sym)}&start=${end - 900}&end=${end}`);
      if (!res.ok) continue;
      const j = await res.json();
      const bars = (j.result || []).sort((a, b) => a.time - b.time);
      if (!bars.length) continue;
      const hi = Math.max(...bars.map(x => +x.high));
      const lo = Math.min(...bars.map(x => +x.low));
      const px = +bars[bars.length - 1].close;
      const s = tr.side;
      const hitSL = s > 0 ? lo <= tr.slCur : hi >= tr.slCur;
      const hitT2 = tr.t2 && (s > 0 ? hi >= tr.t2 : lo <= tr.t2);
      const hitT1 = tr.t1 && (s > 0 ? hi >= tr.t1 : lo <= tr.t1);
      const rNow = tr.dist ? ((px - tr.entry) * s / tr.dist) : 0;
      const lbl = tr.manual ? 'Manual Trade' : 'Auto Trade';
      if (hitSL || hitT2 || hitT1 || rNow >= 1.25) {
        const title = hitT2 ? `🏆 TARGET 2 HIT · ${tr.name}` : hitT1 ? `🎯 TARGET 1 HIT · ${tr.name}` : hitSL ? `🛑 STOP / SHIELD HIT · ${tr.name}` : `🛡️ PROFIT SHIELD ALERT · ${tr.name}`;
        await self.registration.showNotification(title, {
          body: `${lbl} (${s > 0 ? 'BUY' : 'SELL'}) @ ${px.toLocaleString('en-IN')} (${rNow >= 0 ? '+' : ''}${rNow.toFixed(2)}R). Open TradeBot to sync Autopilot exit.`,
          icon: './icon-192.png',
          tag: `tb-ap-${tr.id}-${hitT2 ? 't2' : hitSL ? 'sl' : hitT1 ? 't1' : 'pf'}`,
          data: { url: './' }
        });
      }
    }
    // 2. General breakout check for Gold & BTC
    for (const [sym, label] of [['XAUTUSD', 'Gold · XAUT'], ['BTCUSD', 'Bitcoin']]) {
      const res = await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=5m&symbol=${sym}&start=${start}&end=${end}`);
      if (!res.ok) continue;
      const j = await res.json();
      const bars = (j.result || []).sort((a, b) => a.time - b.time);
      if (bars.length < 15) continue;
      const last = bars[bars.length - 1];
      const prev5 = bars.slice(-6, -1);
      const hi5 = Math.max(...prev5.map(x => +x.high));
      const lo5 = Math.min(...prev5.map(x => +x.low));
      const c = +last.close;
      if (c > hi5 || c < lo5) {
        const side = c > hi5 ? 'BUY BREAKOUT' : 'SELL BREAKOUT';
        await self.registration.showNotification(`⚡ ${side} · ${label}`, {
          body: `Price ${c.toLocaleString('en-IN')} broke 5-bar range. Tap to open Autopilot.`,
          icon: './icon-192.png',
          tag: `tb-bg-${sym}-${Math.floor(end / 900)}`,
          data: { url: './' }
        });
      }
    }
  } catch (e) {}
}

self.addEventListener('periodicsync', e => {
  if (e.tag === 'tradebot-bg-scan') e.waitUntil(backgroundMarketCheck());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('manifest.webmanifest')) {
      e.respondWith(
        fetch(req, { cache: 'reload' })
          .then(res => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then(c => c.put(req, copy));
            }
            return res;
          })
          .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
      );
    } else {
      e.respondWith(
        caches.match(req).then(hit => hit || fetch(req).then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then(c => c.put(req, copy));
          }
          return res;
        }))
      );
    }
    return;
  }

  if (LIBS.includes(url.hostname)) {
    e.respondWith(
      caches.open(VERSION).then(async c => {
        const hit = await c.match(req);
        const net = fetch(req).then(res => {
          if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
      const c = cs.find(x => x.url.startsWith(self.registration.scope));
      if (c) return c.focus();
      return self.clients.openWindow(new URL(url, self.registration.scope).href);
    })
  );
});
