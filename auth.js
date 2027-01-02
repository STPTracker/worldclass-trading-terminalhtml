// TradeBot v21 Pure Delta Edition: zero Login, zero Firebase, pure Delta — 100% Free Public Crypto/Gold/Macro APIs + PWA.
window.__fbReady = true;
window.FEED = window.FEED || {};
window.ADMIN = {};
window.OIF_RULES = null;

const $ = id => document.getElementById(id);
const PANE = new URLSearchParams(location.search).has('pane');
const IST = 19800;

/* ---------------- local-only stubs ---------------- */
window.syncMark = () => {};
window.paisaAdmin = { is: () => false, save: async () => {} };
const PUSH_PREF_KEY = 'pt.pushLocal';
window.paisaPush = {
  info() {
    if (!('Notification' in window)) return { state: 'unsupported' };
    if (Notification.permission === 'denied') return { state: 'blocked' };
    const on = localStorage.getItem(PUSH_PREF_KEY) === '1' && Notification.permission === 'granted';
    return { state: on ? 'on' : 'off' };
  },
  async enable(prefs) {
    if (!('Notification' in window)) throw new Error('Notifications are not supported in this browser.');
    const p = await Notification.requestPermission();
    if (p !== 'granted') throw new Error(p === 'denied' ? 'Notifications are blocked in browser settings.' : 'Notification permission was not granted.');
    localStorage.setItem(PUSH_PREF_KEY, '1');
    await this.notify('TradeBot v21 Alerts Active', 'You will get native alerts for BTC, ETH, Gold signals & API failures.');
    return true;
  },
  async prefs() { return localStorage.getItem(PUSH_PREF_KEY) === '1'; },
  async disable() { localStorage.removeItem(PUSH_PREF_KEY); },
  async notify(title, body, opts = {}) {
    if (!('Notification' in window) || Notification.permission !== 'granted' || localStorage.getItem(PUSH_PREF_KEY) !== '1') return false;
    const payload = {
      body: String(body || ''),
      icon: './icon-192.png',
      badge: './favicon-32.png',
      tag: opts.tag || 'tradebot',
      renotify: true,
      vibrate: [140, 60, 140],
      data: { url: opts.url || './' }
    };
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) { await reg.showNotification(title, payload); return true; }
      }
      new Notification(title, payload);
      return true;
    } catch (e) { return false; }
  },
  async test() {
    const ok = await this.notify('TradeBot v21 Test Alert', 'Native phone notifications are working!');
    if (window.pushImportant) await window.pushImportant('api', 'TradeBot v21 Test Alert', 'Important notifications + phone push verified!', { force: true, priority: 4, tags: 'white_check_mark' });
    return { ok };
  }
};
window.paisaAlgo = {
  settings: async v => { try { localStorage.setItem('pt.algoSet', JSON.stringify(v)); } catch (e) {} },
  cmd: async () => {},
  oifSet: async () => {},
  oifCmd: async () => {}
};
window.paisaFeedGet = async n => {
  try { return (window.FEED && window.FEED[String(n)]) || null; } catch (e) { return null; }
};
window.paisaMembers = { call: async () => ({ ok: false }), listen: () => {} };
window.paisaPubRules = async () => {};
window.paisaMyLots = async () => {};
window.paisaChangePassword = async () => {};
window.paisaKronos = {
  load: async () => [],
  save: async () => {},
  saveSettings: async () => {},
  book: async () => {},
  watchMine: () => () => {}
};

function emitFeed(name) {
  window.dispatchEvent(new CustomEvent('paisa-feed', { detail: name }));
}

/* ============================================================
   PURE CRYPTO + GOLD + GLOBAL MACRO FEED ENGINE (Pure Delta)
   ============================================================ */
const RSS2J = 'https://api.rss2json.com/v1/api.json?rss_url=';
const HI_RE = /\b(fed|fomc|powell|cpi|inflation|nfp|payroll|gdp|rate cut|rate hike|recession|war|strike|tariff|sanction|crash|plunge|surge|soar|record high|all-time high|etf|sec|bitcoin|ethereum|gold|bullion|xau)\b/i;
const BULL_RE = /\b(rally|surge|soar|jump|gain|bull|breakout|record high|beat|upgrade|cut rates|dovish|inflow|rebound|climb|rises|higher)\b/i;
const BEAR_RE = /\b(crash|plunge|drop|fall|slump|bear|selloff|sell-off|miss|downgrade|hike|hawkish|outflow|fear|recession|tumble|sinks|lower|slides)\b/i;

function tagMarkets(text, defMk) {
  const s = new Set(defMk || []);
  if (/\b(fed|wall street|nasdaq|s&p|dow|us |u\.s\.|treasury|dollar|powell|fomc|cpi|nfp|gdp)\b/i.test(text)) s.add('us');
  if (/\b(bitcoin|btc|crypto|eth|ethereum|etf|binance|coinbase|altcoin|defi|stablecoin|whale)\b/i.test(text)) s.add('crypto');
  if (/\b(gold|bullion|xau|xaut|precious metal|central bank gold)\b/i.test(text)) s.add('gold');
  return [...s];
}

function sentimentOf(text) {
  const b = (text.match(BULL_RE) || []).length;
  const r = (text.match(BEAR_RE) || []).length;
  return b > r ? 1 : r > b ? -1 : 0;
}

async function fetchRSS(url, srcName, defMk) {
  try {
    const r = await fetch(RSS2J + encodeURIComponent(url));
    if (!r.ok) return [];
    const j = await r.json();
    if (j.status !== 'ok' || !Array.isArray(j.items)) return [];
    return j.items.slice(0, 18).map(it => {
      const title = (it.title || '').replace(/<[^>]+>/g, '').trim();
      const t = Date.parse(it.pubDate || '') || Date.now();
      return {
        title,
        url: it.link || it.guid || '#',
        src: srcName,
        t,
        mk: tagMarkets(title, defMk),
        imp: HI_RE.test(title) ? 3 : 2,
        sent: sentimentOf(title)
      };
    }).filter(x => x.title);
  } catch (e) { return []; }
}

async function fetchCryptoCompareNews() {
  try {
    const r = await fetch('https://min-api.cryptocompare.com/data/v2/news/?lang=EN');
    if (!r.ok) return [];
    const j = await r.json();
    return (j.Data || []).slice(0, 30).map(it => {
      const title = (it.title || '').trim();
      return {
        title,
        url: it.url || '#',
        src: (it.source_info && it.source_info.name) || it.source || 'CryptoCompare',
        t: (it.published_on || Math.floor(Date.now() / 1000)) * 1000,
        mk: tagMarkets(title, ['crypto']),
        imp: HI_RE.test(title) ? 3 : 2,
        sent: sentimentOf(title)
      };
    }).filter(x => x.title);
  } catch (e) { return []; }
}

async function refreshNews() {
  const sources = [
    fetchCryptoCompareNews(),
    fetchRSS('https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664', 'CNBC Macro', ['us']),
    fetchRSS('https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F,BTC-USD,ETH-USD&region=US&lang=en-US', 'Yahoo Gold & Crypto', ['gold', 'crypto']),
    fetchRSS('https://www.kitco.com/rss/category/commodities/gold', 'Kitco Gold', ['gold'])
  ];
  const res = await Promise.allSettled(sources);
  let okCount = 0;
  const all = [];
  for (const r of res) {
    if (r.status === 'fulfilled' && r.value.length) {
      okCount++;
      all.push(...r.value);
    }
  }
  const seen = new Set();
  const dedup = [];
  for (const item of all.sort((a, b) => b.t - a.t)) {
    const k = item.title.toLowerCase().slice(0, 65);
    if (seen.has(k)) continue;
    seen.add(k);
    dedup.push(item);
  }
  const now = Date.now();
  window.FEED.news = { upd: now, feeds: okCount, of: sources.length, items: dedup.slice(0, 80) };
  emitFeed('news');

  const macroItems = dedup.filter(x => /\b(cpi|inflation|fed|fomc|gdp|payroll|jobs|unemployment|pmi|pce|ppi|retail sales|rate)\b/i.test(x.title)).slice(0, 12);
  window.FEED.releases = {
    upd: now,
    latest: {},
    items: macroItems.map((x, idx) => ({
      key: /\bcpi|inflation|pce|ppi\b/i.test(x.title) ? 'CPI' : 'NFP',
      name: x.src + ' Macro Flash',
      period: new Date(x.t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      prev: 'Live Feed',
      head: x.title.slice(0, 90),
      det: 'Source: ' + x.src + ' · Direct browser feed',
      tone: x.sent > 0 ? 'cool' : x.sent < 0 ? 'hot' : '',
      toneTxt: x.sent > 0 ? 'Risk-On' : x.sent < 0 ? 'Caution' : 'Headline',
      t: x.t,
      fresh: idx < 6
    }))
  };
  emitFeed('releases');

  window.FEED.status = {
    upd: now,
    tasks: {
      news: { ok: okCount > 0, msg: okCount + '/' + sources.length + ' live feeds' },
      macro: { ok: true, msg: 'Direct Delta Public API' },
      calendar: { ok: true, msg: 'Global Macro IST schedule' }
    }
  };
  emitFeed('status');
}

function buildCalendar() {
  const now = Date.now();
  const items = [];
  const baseDay = new Date(now + IST * 1000);
  baseDay.setUTCHours(0, 0, 0, 0);
  const startMs = baseDay.getTime() - IST * 1000;
  const atIST = (dayOff, hh, mm) => startMs + dayOff * 86400000 + (hh * 60 + mm) * 60000;

  for (let d = 0; d < 21; d++) {
    const dt = new Date(startMs + d * 86400000 + IST * 1000);
    const dow = dt.getUTCDay();
    const dom = dt.getUTCDate();
    if (dow === 4) {
      items.push({ key: 'CLAIMS', name: 'US Initial Jobless Claims', ctry: 'US', imp: 2, t: atIST(d, 18, 0), mk: ['us', 'gold', 'crypto'], note: 'Weekly US labor pulse — moves USD, Gold & BTC' });
    }
    if (dow === 5) {
      items.push({ key: 'BTC_EXP', name: 'Delta Weekly Crypto Options Expiry', ctry: 'GLOBAL', imp: 2, t: atIST(d, 17, 30), mk: ['crypto'], note: 'BTC & ETH weekly options settlement at 5:30 PM IST' });
    }
    if (dow === 5 && dom <= 7) {
      items.push({ key: 'NFP', name: 'US Non-Farm Payrolls (NFP)', ctry: 'US', imp: 3, t: atIST(d, 18, 0), mk: ['us', 'gold', 'crypto'], note: 'Major monthly US jobs report — sharp Gold & Crypto volatility' });
    }
    if ((dom === 12 || dom === 13) && dow > 0 && dow < 6) {
      items.push({ key: 'CPI', name: 'US CPI Inflation Release Window', ctry: 'US', imp: 3, t: atIST(d, 18, 0), mk: ['us', 'gold', 'crypto'], note: 'Monthly US inflation data — major Gold & BTC catalyst' });
    }
  }
  items.sort((a, b) => a.t - b.t);
  window.FEED.calendar = { upd: now, fredOk: true, items };
  emitFeed('calendar');
}

async function refreshMacroRisk() {
  const ind = [];
  async function deltaDaily(sym) {
    try {
      const end = Math.floor(Date.now() / 1000);
      const r = await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=1d&symbol=${encodeURIComponent(sym)}&start=${end - 260 * 86400}&end=${end}`);
      if (!r.ok) return [];
      const j = await r.json();
      return (j.result || []).map(x => ({ d: new Date(x.time * 1000).toISOString().slice(0, 10), c: +x.close })).sort((a, b) => a.d.localeCompare(b.d));
    } catch (e) { return []; }
  }

  const [btc, eth, gold] = await Promise.all([
    deltaDaily('BTCUSD'),
    deltaDaily('ETHUSD'),
    deltaDaily('XAUTUSD')
  ]);

  const dmaTile = (k, name, arr) => {
    if (arr.length < 30) return;
    const win = Math.min(200, arr.length);
    const avg = arr.slice(-win).reduce((s, x) => s + x.c, 0) / win;
    const last = arr[arr.length - 1], prev = arr[arr.length - 2] || last;
    const dist = +(((last.c / avg) - 1) * 100).toFixed(2);
    const pDist = +(((prev.c / avg) - 1) * 100).toFixed(2);
    const st = dist >= 2 ? 'g' : dist <= -2 ? 'r' : 'a';
    ind.push({
      k, name, v: dist, prev: pDist, unit: '%', st,
      note: dist >= 2 ? 'Above 200-DMA uptrend' : dist <= -2 ? 'Below 200-DMA downtrend' : 'Near 200-DMA pivot',
      asof: last.d,
      sp: arr.slice(-40).map(x => x.c),
      h: arr.slice(-90).map(x => [x.d, x.c])
    });
  };

  dmaTile('btc', 'Bitcoin vs 200-DMA', btc);
  dmaTile('eth', 'Ethereum vs 200-DMA', eth);
  dmaTile('gold', 'Gold (XAUT) vs 200-DMA', gold);

  if (ind.length) {
    const reds = ind.filter(x => x.st === 'r').length;
    const ambers = ind.filter(x => x.st === 'a').length;
    const regime = reds >= 2 ? 'Risk-off' : (reds >= 1 || ambers >= 2) ? 'Caution' : 'Risk-on';
    window.FEED.macro = { upd: Date.now(), regime, reds, ambers, ind };
    emitFeed('macro');
  }
}

function refreshBigMoves() {
  if (!window.S || !window.S.inst) return;
  const moves = [];
  const heads = (window.FEED.news && window.FEED.news.items) || [];
  for (const it of window.S.inst.values()) {
    if (!it.price || !it.ref) continue;
    const pct = (it.price / it.ref - 1) * 100;
    const thr = it.def.grp === 'crypto' ? 2.0 : 0.9;
    if (Math.abs(pct) >= thr) {
      const tag = it.def.grp === 'gold' ? 'gold' : 'crypto';
      const rel = heads.filter(h => (h.mk || []).includes(tag)).slice(0, 2);
      moves.push({
        name: it.def.name.split(' · ')[0],
        pct,
        dir: pct >= 0 ? 1 : -1,
        win: '24h move',
        t: Date.now(),
        tag,
        why: rel.length ? 'Possibly linked to: ' + rel[0].title : `${Math.abs(pct).toFixed(2)}% live move on ${it.def.name}.`,
        heads: rel
      });
    }
  }
  moves.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
  window.FEED.moves = { upd: Date.now(), items: moves.slice(0, 6) };
  emitFeed('moves');
}

/* ---------- Pure Delta Strategy Lab Backtester (BTC, ETH, Gold · Option 1 Shrinking Trailing SL -> T1) ---------- */
function runLocalLab() {
  if (!window.S || !window.S.inst || typeof window.aggBars !== 'function') return;
  const now = Date.now();
  const pairs = [['BTC', 'd:BTCUSD', 0.88], ['ETH', 'd:ETHUSD', 8.8], ['GOLD', 'd:XAUTUSD', 8.8]];
  const view = {}, items = [], open = [];
  for (const [ix, instId, mult] of pairs) {
    const it = window.S.inst.get(instId);
    if (!it || !it.b1 || it.b1.length < 120) continue;
    const spot = Number(it.price || it.b1[it.b1.length - 1].c) || 0;
    view[ix] = { spot, pcr: 1.0, oi: 0 };
    const b = window.aggBars(it.b1, 5, false);
    if (b.length < 55) continue;
    const ind = window.indicators(b, false);
    const mh = window.macdHist(b.map(x => x.c));

    const sim = (stratKey, trigFn) => {
      let pos = null;
      for (let i = 50; i < b.length; i++) {
        const x = b[i];
        const atr = isFinite(ind.at[i]) && ind.at[i] > 0 ? ind.at[i] : (x.c * 0.002);
        if (pos) {
          const s = pos.side;
          const fav = s > 0 ? x.h : x.l;
          pos.best = s > 0 ? Math.max(pos.best, fav) : Math.min(pos.best, fav);
          const curBestR = ((pos.best - pos.e) * s) / pos.d;
          pos.bR = Math.max(pos.bR || 0, isFinite(curBestR) ? curBestR : 0);

          const hitSL = s > 0 ? x.l <= pos.slCur : x.h >= pos.slCur;
          const hitT1 = s > 0 ? x.h >= pos.t1 : x.l <= pos.t1;
          const bars = i - pos.i;
          let done = null, r = 0, exitPx = x.c;
          if (hitSL) {
            exitPx = pos.slCur;
            r = ((exitPx - pos.e) * s) / pos.d;
            done = r > 0.05 ? 'trail' : r >= -0.05 ? 'be' : 'stop';
          } else if (hitT1) {
            done = 't1'; r = 1.0; exitPx = pos.t1;
          } else if (bars >= 24) {
            done = 'time'; exitPx = x.c; r = ((exitPx - pos.e) * s) / pos.d;
          } else {
            const p = Math.max(0, Math.min(1, ((pos.best - pos.e) * s) / pos.d));
            const buf = p <= 0.5 ? pos.d * (1.0 - p) : pos.d * (0.80 - 0.60 * p);
            const cand = pos.best - s * buf;
            pos.slCur = s > 0 ? Math.max(pos.slCur, cand) : Math.min(pos.slCur, cand);
          }
          if (done) {
            const rClean = isFinite(r) ? Math.max(-1.5, Math.min(2.0, r)) : 0;
            const pnl = Math.round(rClean * pos.d * mult - 20);
            const tIn = pos.t * 1000, tOut = x.t * 1000;
            items.push({
              s: stratKey, ix, type: s > 0 ? 'LONG' : 'SHORT', fut: true,
              strike: Math.round(pos.e), at: tIn, in: tIn, out: tOut,
              fill: +pos.e.toFixed(2), exit: +exitPx.toFixed(2),
              pnl, p: pnl, r: +rClean.toFixed(2), bR: +pos.bR.toFixed(2),
              lk: pos.bR >= 0.5 && pnl < 0, oi: 0, why: done, t1hit: done === 't1'
            });
            pos = null;
          }
          continue;
        }
        const sig = trigFn(i, x);
        if (sig) {
          const d = Math.max(atr * 1.1, x.c * 0.0015);
          pos = { side: sig, e: x.c, sl: x.c - sig * d, slCur: x.c - sig * d, best: x.c, bR: 0, t1: x.c + sig * d, d, i, t: x.t };
        }
      }
      if (pos) {
        const ltp = spot || b[b.length - 1].c;
        const openPnl = Math.round(((ltp - pos.e) * pos.side) * mult - 20);
        open.push({
          s: stratKey, ix, type: pos.side > 0 ? 'LONG' : 'SHORT', fut: true,
          strike: Math.round(pos.e), fill: +pos.e.toFixed(2), ltp: +ltp.toFixed(2),
          pnl: isFinite(openPnl) ? openPnl : 0, sl: +pos.slCur.toFixed(2), t1: +pos.t1.toFixed(2), t1hit: false
        });
      }
    };

    if (it.eng && Array.isArray(it.eng.trades)) {
      for (const t of it.eng.trades) {
        const rv = Number(t.r);
        const dist = Number(t.dist) || Math.abs((Number(t.entry) || 0) - (Number(t.sl) || 0)) || (spot * 0.002);
        if (!isFinite(rv) || !(dist > 0)) continue;
        const pnl = Math.round(rv * dist * mult - 20);
        const fill = Number(t.entry) || spot;
        const exitPx = fill + (t.side || 1) * rv * dist;
        const tIn = (t.t || Math.floor(now / 1000)) * 1000;
        const tOut = (t.closedAt || (t.t + 1800)) * 1000;
        items.push({
          s: 'tb', ix, type: t.side > 0 ? 'LONG' : 'SHORT', fut: true,
          strike: Math.round(fill), at: tIn, in: tIn, out: tOut,
          fill: +fill.toFixed(2), exit: +exitPx.toFixed(2),
          pnl, p: pnl, r: +rv.toFixed(2), bR: isFinite(Number(t.bR)) ? +Number(t.bR).toFixed(2) : null,
          lk: !!t.lk, oi: 1, why: t.status || 'closed', t1hit: t.status === 't1'
        });
      }
    }
    sim('rsi', i => {
      if (isFinite(ind.r[i]) && ind.r[i] <= 32 && mh[i] > mh[i - 1] && mh[i - 1] > mh[i - 2]) return 1;
      if (isFinite(ind.r[i]) && ind.r[i] >= 68 && mh[i] < mh[i - 1] && mh[i - 1] < mh[i - 2]) return -1;
      return 0;
    });
    sim('st', i => ind.st.dir[i] && ind.st.dir[i - 1] && ind.st.dir[i] !== ind.st.dir[i - 1] ? ind.st.dir[i] : 0);
    sim('vwap', (i, x) => {
      if (!isFinite(ind.vw[i]) || !isFinite(ind.vw[i - 1])) return 0;
      if (b[i - 1].c <= ind.vw[i - 1] && x.c > ind.vw[i]) return 1;
      if (b[i - 1].c >= ind.vw[i - 1] && x.c < ind.vw[i]) return -1;
      return 0;
    });
    sim('vol', (i, x) => {
      if (!ind.hasVol || !isFinite(ind.va[i]) || !ind.va[i]) return 0;
      if (x.v > 1.8 * ind.va[i] && x.c > x.o && ind.r[i] < 45) return 1;
      if (x.v > 1.8 * ind.va[i] && x.c < x.o && ind.r[i] > 55) return -1;
      return 0;
    });
  }
  const since = items.length ? Math.min(...items.map(x => x.at)) : now;
  window.FEED.labx = { upd: now, market: true, view, open, notes: ['Live 5m Option-1 Backtest (BTC · ETH · Gold)'] };
  window.FEED.labhistx = { upd: now, since, items };
  window.FEED.lab = window.FEED.labx;
  window.FEED.labhist = window.FEED.labhistx;
  emitFeed('lab'); emitFeed('labx');
}

window.paisaLab = on => { if (on) setTimeout(runLocalLab, 150); };

let feedTimer = null;
async function refreshAllFeeds() {
  buildCalendar();
  await Promise.allSettled([refreshNews(), refreshMacroRisk()]);
  refreshBigMoves();
  runLocalLab();
}
window.paisaRefresh = async () => {
  await refreshAllFeeds();
  if (window.appToast) window.appToast('Feeds Refreshed', 'Live Crypto/Gold headlines, macro risk, calendar, and big moves updated.', 3500);
  return { ok: true };
};

function startLocalFeeds() {
  if (feedTimer || PANE) return;
  buildCalendar();
  setTimeout(refreshAllFeeds, 800);
  setTimeout(() => { refreshBigMoves(); runLocalLab(); }, 5500);
  feedTimer = setInterval(() => {
    refreshNews();
    refreshBigMoves();
  }, 5 * 60 * 1000);
  setInterval(refreshMacroRisk, 30 * 60 * 1000);
}

/* ---------------- instant local owner boot (zero login) ---------------- */
function wireAccount() {
  const who = $('acWho');
  if (who) who.innerHTML = 'Running in <b>Pure Paper AI Owner Mode</b> (BTC · ETH · Gold · Zero Login)';
  const sync = $('acSync');
  if (sync) sync.textContent = 'All settings, Delta API keys, drawings, alerts, and paper logs stay locally in your browser. Market feeds stream 24/7 from free public Delta APIs.';
  const sn = $('acSyncNow');
  if (sn) {
    sn.textContent = 'Save Backup';
    sn.onclick = () => { const bk = $('bkSave'); if (bk) bk.click(); };
  }
  const out = $('acOut');
  if (out) {
    out.textContent = 'Reload App';
    out.onclick = () => location.reload();
  }
}

function enterApp() {
  wireAccount();
  if (window.startApp) window.startApp();
  startLocalFeeds();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => setTimeout(enterApp, 0));
} else {
  setTimeout(enterApp, 0);
}

/* ---------------- installable PWA + automatic update prompt ---------------- */
if ('serviceWorker' in navigator && !PANE) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) { refreshing = true; location.reload(); }
  });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => {
      const b = document.createElement('div');
      b.className = 'upd';
      b.innerHTML = '<span>A new version of TradeBot v21 is ready.</span><button type="button">Update</button>';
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
