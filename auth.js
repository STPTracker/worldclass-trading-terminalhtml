// TradeBot Local Mode v2: zero Firebase, 100% browser-side Live Feeds (News, Macro Risk, Calendar, Moves, NSE, Lab) + PWA.
window.__fbReady = true;
window.FEED = window.FEED || {};
window.ADMIN = {};

const $ = id => document.getElementById(id);
const PANE = new URLSearchParams(location.search).has('pane');
const IST = 19800;

/* ---------------- local-only stubs ---------------- */
window.syncMark = () => {};
window.paisaAdmin = { is: () => false, save: async () => {} };
window.paisaPush = {
  info() { return { state: 'unsupported' }; },
  async enable() { throw new Error('Cloud push is off in Local Mode. In-app sound, visual, and Jarvis voice alerts work live.'); },
  async prefs() { return false; },
  async disable() {},
  async test() { return { ok: false }; }
};
window.OIF_RULES = null;
window.paisaAlgo = {
  settings: async v => { try { localStorage.setItem('pt.algoSet', JSON.stringify(v)); } catch (e) {} },
  cmd: async () => {},
  oifSet: async v => { try { localStorage.setItem('pt.oifSet', JSON.stringify(v)); } catch (e) {} },
  oifCmd: async () => {}
};
window.paisaFeedGet = async n => {
  try { return (window.FEED && window.FEED[String(n)]) || null; } catch (e) { return null; }
};
window.paisaMembers = {
  call: async () => ({ ok: false, msg: 'Local Owner Mode' }),
  listen: () => {}
};
window.paisaPubRules = async () => {};
window.paisaMyLots = async () => {};
window.paisaChangePassword = async () => {};
window.paisaKronos = {
  load: async () => { try { return JSON.parse(localStorage.getItem('pt.krwatch') || '[]'); } catch (e) { return []; } },
  save: async list => { try { localStorage.setItem('pt.krwatch', JSON.stringify((list || []).slice(0, 10))); } catch (e) {} },
  saveSettings: async st => { try { localStorage.setItem('pt.krset', JSON.stringify(st || {})); } catch (e) {} },
  book: async (key, rec) => {
    try {
      const m = JSON.parse(localStorage.getItem('pt.krmanual') || '{}');
      m[key] = rec;
      localStorage.setItem('pt.krmanual', JSON.stringify(m));
    } catch (e) {}
  },
  watchMine: () => () => {}
};

function emitFeed(name) {
  window.dispatchEvent(new CustomEvent('paisa-feed', { detail: name }));
}

/* ============================================================
   CLIENT-SIDE LIVE FEED ENGINE (100% Free Public APIs, Zero Firebase)
   ============================================================ */
const RSS2J = 'https://api.rss2json.com/v1/api.json?rss_url=';
const HI_RE = /\b(fed|fomc|powell|rbi|cpi|inflation|nfp|payroll|gdp|rate cut|rate hike|recession|war|strike|tariff|sanction|opec|crash|plunge|surge|soar|record high|all-time high|etf|sec|shutdown|default|earnings|results|stimulus|oil spike|gold record)\b/i;
const BULL_RE = /\b(rally|surge|soar|jump|gain|bull|breakout|record high|beat|upgrade|cut rates|dovish|inflow|rebound|climb|rises|higher)\b/i;
const BEAR_RE = /\b(crash|plunge|drop|fall|slump|bear|selloff|sell-off|miss|downgrade|hike|hawkish|outflow|fear|recession|tumble|sinks|lower|slides)\b/i;
const N50_SYMS = ['RELIANCE','TCS','HDFCBANK','ICICIBANK','INFY','SBIN','BHARTIARTL','ITC','LT','BAJFINANCE','AXISBANK','KOTAKBANK','MARUTI','SUNPHARMA','TITAN','TATAMOTORS','TATASTEEL','ADANIENT','ADANIPORTS','WIPRO','HCLTECH','M&M','NTPC','ONGC','POWERGRID','ULTRACEMCO','ASIANPAINT','BAJAJFINSV','TRENT','ZOMATO','ETERNAL','INDIGO','JSWSTEEL','HINDALCO','COALINDIA','CIPLA','DRREDDY','APOLLOHOSP','EICHERMOT','TECHM','GRASIM','BEL','JIOFIN'];

function tagMarkets(text, defMk) {
  const s = new Set(defMk || []);
  if (/\b(nifty|sensex|rbi|india|sebi|bse|nse|rupee|inr|mumbai|dalal)\b/i.test(text)) s.add('india');
  if (/\b(fed|wall street|nasdaq|s&p|dow|us |u\.s\.|treasury|dollar|nvda|nvidia|tesla|apple|powell|fomc)\b/i.test(text)) s.add('us');
  if (/\b(bitcoin|btc|crypto|eth|ethereum|solana|binance|coinbase|altcoin|defi|stablecoin)\b/i.test(text)) s.add('crypto');
  if (/\b(gold|bullion|xau|silver|precious metal)\b/i.test(text)) s.add('gold');
  if (/\b(oil|crude|brent|wti|opec|natural gas|energy)\b/i.test(text)) s.add('oil');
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
    return (j.Data || []).slice(0, 25).map(it => {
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

async function refreshNewsAndNSE() {
  const sources = [
    fetchCryptoCompareNews(),
    fetchRSS('https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms', 'ET Markets', ['india']),
    fetchRSS('https://www.moneycontrol.com/rss/marketreports.xml', 'Moneycontrol', ['india']),
    fetchRSS('https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664', 'CNBC Finance', ['us']),
    fetchRSS('https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5EGSPC,GC=F,CL=F&region=US&lang=en-US', 'Yahoo Finance', ['us', 'gold', 'oil']),
    fetchRSS('https://www.livemint.com/rss/markets', 'Mint Markets', ['india'])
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
  window.FEED.news = { upd: now, feeds: okCount, of: sources.length, items: dedup.slice(0, 90) };
  emitFeed('news');

  const indItems = dedup.filter(x => (x.mk || []).includes('india')).map(x => {
    const up = x.title.toUpperCase();
    const sym = N50_SYMS.find(s => up.includes(s));
    const isRes = /\b(q1|q2|q3|q4|profit|revenue|net profit|earnings|results|dividend|ebitda|margin)\b/i.test(x.title);
    return {
      co: sym || x.src,
      text: x.title,
      url: x.url,
      t: x.t,
      n50: !!sym,
      res: isRes
    };
  });
  window.FEED.nse = { upd: now, items: indItems.slice(0, 60) };
  emitFeed('nse');

  const macroItems = dedup.filter(x => /\b(cpi|inflation|fed|fomc|rbi|gdp|payroll|jobs|unemployment|crude|inventories|pmi|pce|ppi|retail sales)\b/i.test(x.title)).slice(0, 12);
  window.FEED.releases = {
    upd: now,
    latest: {},
    items: macroItems.map((x, idx) => ({
      key: /\boil|crude\b/i.test(x.title) ? 'EIA' : /\bcpi|inflation|pce|ppi\b/i.test(x.title) ? 'CPI' : 'NFP',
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

  const fiiNews = dedup.filter(x => /\b(fii|fpi|dii|foreign investor|institutional)\b/i.test(x.title));
  window.FEED.fii = { upd: now, hist: [], note: fiiNews.length ? fiiNews[0].title : '' };
  emitFeed('fii');

  window.FEED.status = {
    upd: now,
    tasks: {
      news: { ok: okCount > 0, msg: okCount + '/' + sources.length + ' live feeds' },
      macro: { ok: true, msg: 'Direct Upstox + Delta' },
      calendar: { ok: true, msg: 'Live IST schedule' }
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
    if (dow === 2) items.push({ key: 'NIFTY_EXP', name: 'NIFTY Weekly Expiry', ctry: 'IN', imp: 2, t: atIST(d, 15, 30), mk: ['india'], note: 'Higher gamma / pinning near ATM after 2:00 PM IST' });
    if (dow === 3) items.push({ key: 'EIA', name: 'US EIA Crude Oil Inventories', ctry: 'US', imp: 3, t: atIST(d, 20, 0), mk: ['oil', 'india'], note: 'Weekly oil stockpile report — moves Crude & US Oil' });
    if (dow === 4) {
      items.push({ key: 'SENSEX_EXP', name: 'SENSEX Weekly Expiry', ctry: 'IN', imp: 2, t: atIST(d, 15, 30), mk: ['india'], note: 'BSE weekly options expiry' });
      items.push({ key: 'CLAIMS', name: 'US Initial Jobless Claims', ctry: 'US', imp: 2, t: atIST(d, 18, 0), mk: ['us', 'gold', 'crypto'], note: 'Weekly US labor market pulse' });
    }
    if (dow === 5 && dom <= 7) items.push({ key: 'NFP', name: 'US Non-Farm Payrolls (NFP)', ctry: 'US', imp: 3, t: atIST(d, 18, 0), mk: ['us', 'gold', 'crypto', 'india'], note: 'Major monthly US jobs report — high volatility' });
    if ((dom === 12 || dom === 13) && dow > 0 && dow < 6) items.push({ key: 'CPI', name: 'US / India CPI Inflation Window', ctry: 'US/IN', imp: 3, t: atIST(d, 18, 0), mk: ['us', 'india', 'gold', 'crypto'], note: 'Monthly inflation release window' });
  }
  items.sort((a, b) => a.t - b.t);
  window.FEED.calendar = { upd: now, fredOk: true, items };
  emitFeed('calendar');
}

async function refreshMacroRisk() {
  const ind = [];
  const todayStr = new Date(Date.now() + IST * 1000).toISOString().slice(0, 10);
  const backStr = new Date(Date.now() + IST * 1000 - 365 * 86400000).toISOString().slice(0, 10);

  async function upDaily(key) {
    try {
      const r = await fetch(`https://api.upstox.com/v3/historical-candle/${encodeURIComponent(key)}/days/1/${todayStr}/${backStr}`, { headers: { Accept: 'application/json' } });
      if (!r.ok) return [];
      const j = await r.json();
      return (j.data && j.data.candles || []).map(c => ({ d: String(c[0]).slice(0, 10), c: +c[4] })).reverse();
    } catch (e) { return []; }
  }

  async function deltaDaily(sym) {
    try {
      const end = Math.floor(Date.now() / 1000);
      const r = await fetch(`https://api.india.delta.exchange/v2/history/candles?resolution=1d&symbol=${encodeURIComponent(sym)}&start=${end - 260 * 86400}&end=${end}`);
      if (!r.ok) return [];
      const j = await r.json();
      return (j.result || []).map(x => ({ d: new Date(x.time * 1000).toISOString().slice(0, 10), c: +x.close })).sort((a, b) => a.d.localeCompare(b.d));
    } catch (e) { return []; }
  }

  const [nifty, ivix, spx, oil, gold, btc] = await Promise.all([
    upDaily('NSE_INDEX|Nifty 50'),
    upDaily('NSE_INDEX|India VIX'),
    deltaDaily('SPYBUSD'),
    deltaDaily('OILUSD'),
    deltaDaily('XAUTUSD'),
    deltaDaily('BTCUSD')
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

  dmaTile('nifty', 'NIFTY vs 200-DMA', nifty);
  if (ivix.length >= 2) {
    const last = ivix[ivix.length - 1], prev = ivix[ivix.length - 2];
    const v = +last.c.toFixed(2);
    const st = v < 15 ? 'g' : v <= 20 ? 'a' : 'r';
    ind.push({
      k: 'ivix', name: 'India VIX', v, prev: +prev.c.toFixed(2), unit: '', st,
      note: v < 15 ? 'Calm volatility' : v <= 20 ? 'Elevated swings' : 'High fear — size down',
      asof: last.d,
      sp: ivix.slice(-40).map(x => x.c),
      h: ivix.slice(-90).map(x => [x.d, x.c])
    });
  }
  dmaTile('spx', 'S&P 500 vs 200-DMA', spx);
  if (oil.length >= 20) {
    const last = oil[oil.length - 1], prev = oil[oil.length - 2];
    const ref3m = oil[Math.max(0, oil.length - 65)].c;
    const ch3m = ((last.c / ref3m) - 1) * 100;
    const st = (last.c >= 100 || ch3m >= 30) ? 'r' : (last.c >= 90 || ch3m >= 15) ? 'a' : 'g';
    ind.push({
      k: 'brent', name: 'Crude Oil (US Oil)', v: +last.c.toFixed(2), prev: +prev.c.toFixed(2), unit: '$', st,
      note: `3M change ${ch3m >= 0 ? '+' : ''}${ch3m.toFixed(1)}%`,
      asof: last.d,
      sp: oil.slice(-40).map(x => x.c),
      h: oil.slice(-90).map(x => [x.d, x.c])
    });
  }
  dmaTile('gold', 'Gold (XAUT) vs 200-DMA', gold);
  dmaTile('btc', 'Bitcoin vs 200-DMA', btc);

  if (ind.length) {
    const reds = ind.filter(x => x.st === 'r').length;
    const ambers = ind.filter(x => x.st === 'a').length;
    const regime = reds >= 2 ? 'Risk-off' : (reds >= 1 || ambers >= 2) ? 'Caution' : 'Calm';
    window.FEED.macro = { upd: Date.now(), regime, reds, ambers, ind };
    emitFeed('macro');
  }
}

function refreshBigMoves() {
  if (!window.S || !window.S.inst) return;
  const moves = [];
  const heads = (window.FEED.news && window.FEED.news.items) || [];
  for (const it of window.S.inst.values()) {
    if (it.def.opt || it.def.n50 || !it.price || !it.ref) continue;
    const pct = (it.price / it.ref - 1) * 100;
    const thr = it.def.grp === 'crypto' ? 2.5 : 1.1;
    if (Math.abs(pct) >= thr) {
      const tag = it.def.grp === 'commodity' ? (/oil/i.test(it.def.name) ? 'oil' : 'gold') : it.def.grp;
      const rel = heads.filter(h => (h.mk || []).includes(tag)).slice(0, 2);
      moves.push({
        name: it.def.name.split(' · ')[0],
        pct,
        dir: pct >= 0 ? 1 : -1,
        win: '24h / session',
        t: Date.now(),
        tag,
        why: rel.length ? 'Possibly linked to: ' + rel[0].title : `${Math.abs(pct).toFixed(2)}% live move detected on ${it.def.name}.`,
        heads: rel
      });
    }
  }
  moves.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
  window.FEED.moves = { upd: Date.now(), items: moves.slice(0, 8) };
  emitFeed('moves');
}

/* ---------- Client-Side Strategy Lab Backtester ---------- */
function runLocalLab() {
  if (!window.S || !window.S.inst || typeof window.aggBars !== 'function') return;
  const now = Date.now();
  const buildFor = (pairs, isCrypto) => {
    const view = {}, items = [], open = [];
    for (const [ix, instId, mult] of pairs) {
      const it = window.S.inst.get(instId);
      if (!it || !it.b1 || it.b1.length < 180) continue;
      view[ix] = { spot: it.price || it.b1[it.b1.length - 1].c, pcr: 1.0, oi: 0 };
      const b = window.aggBars(it.b1, 5, !isCrypto);
      if (b.length < 60) continue;
      const ind = window.indicators(b, !isCrypto);
      const closes = b.map(x => x.c);
      const mh = window.macdHist(closes);

      const sim = (stratKey, trigFn) => {
        let pos = null;
        for (let i = 50; i < b.length; i++) {
          const x = b[i], atr = ind.at[i] || (x.c * 0.002);
          if (pos) {
            const s = pos.side;
            const hitSL = s > 0 ? x.l <= pos.sl : x.h >= pos.sl;
            const hitT1 = s > 0 ? x.h >= pos.t1 : x.l <= pos.t1;
            const hitT2 = s > 0 ? x.h >= pos.t2 : x.l <= pos.t2;
            const bars = i - pos.i;
            let done = null, r = 0;
            if (hitSL) { done = 'stop'; r = pos.t1Hit ? 0.5 : -1; }
            else if (hitT2) { done = 't2'; r = 1.5; }
            else if (hitT1 && !pos.t1Hit) { pos.t1Hit = true; pos.sl = pos.e; }
            else if (bars >= 24) { done = 'time'; r = ((x.c - pos.e) * s) / pos.d; }
            if (done) {
              const pnl = Math.round(r * pos.d * mult - 165);
              items.push({ s: stratKey, ix, type: s > 0 ? (isCrypto ? 'LONG' : 'CE') : (isCrypto ? 'SHORT' : 'PE'), fut: isCrypto, strike: Math.round(pos.e / 50) * 50, in: pos.t * 1000, out: x.t * 1000, p: pnl, r: +r.toFixed(2), oi: 0, why: done });
              pos = null;
            }
            continue;
          }
          const sig = trigFn(i, x);
          if (sig) {
            const d = Math.max(atr * 1.1, x.c * 0.0015);
            pos = { side: sig, e: x.c, sl: x.c - sig * d, t1: x.c + sig * d, t2: x.c + sig * 2 * d, d, i, t: x.t, t1Hit: false };
          }
        }
        if (pos) open.push({ s: stratKey, ix, type: pos.side > 0 ? (isCrypto ? 'LONG' : 'CE') : (isCrypto ? 'SHORT' : 'PE'), fut: isCrypto, strike: Math.round(pos.e / 50) * 50, e: pos.e, sl: pos.sl, t1: pos.t1 });
      };

      if (it.eng && it.eng.trades) {
        for (const t of it.eng.trades) {
          const pnl = Math.round((t.r || 0) * (t.dist || 1) * mult - 165);
          items.push({ s: 'tb', ix, type: t.side > 0 ? (isCrypto ? 'LONG' : 'CE') : (isCrypto ? 'SHORT' : 'PE'), fut: isCrypto, strike: Math.round(t.entry / 50) * 50, in: t.t * 1000, out: (t.closedAt || (t.t + 1800)) * 1000, p: pnl, r: +(t.r || 0).toFixed(2), oi: 1, why: t.status });
        }
      }
      sim('rsi', (i) => {
        if (ind.r[i] <= 30 && mh[i] > mh[i - 1] && mh[i - 1] > mh[i - 2]) return 1;
        if (ind.r[i] >= 70 && mh[i] < mh[i - 1] && mh[i - 1] < mh[i - 2]) return -1;
        return 0;
      });
      sim('st', (i) => ind.st.dir[i] !== ind.st.dir[i - 1] ? ind.st.dir[i] : 0);
      sim('vwap', (i, x) => {
        if (b[i - 1].c <= ind.vw[i - 1] && x.c > ind.vw[i]) return 1;
        if (b[i - 1].c >= ind.vw[i - 1] && x.c < ind.vw[i]) return -1;
        return 0;
      });
      sim('vol', (i, x) => {
        if (!ind.hasVol || !ind.va[i]) return 0;
        if (x.v > 1.8 * ind.va[i] && x.c > x.o && ind.r[i] < 45) return 1;
        if (x.v > 1.8 * ind.va[i] && x.c < x.o && ind.r[i] > 55) return -1;
        return 0;
      });
    }
    return { upd: now, market: true, view, open, items };
  };

  const indLab = buildFor([['NIFTY', 'u:NSE_INDEX|Nifty 50', 25], ['SENSEX', 'u:BSE_INDEX|SENSEX', 10]], false);
  const cryLab = buildFor([['BTC', 'd:BTCUSD', 2.64], ['GOLD', 'd:XAUTUSD', 88]], true);
  window.FEED.lab = { upd: now, market: true, view: indLab.view, open: indLab.open, notes: ['Local browser backtest'] };
  window.FEED.labhist = { upd: now, items: indLab.items };
  window.FEED.labx = { upd: now, market: true, view: cryLab.view, open: cryLab.open, notes: ['Local browser backtest'] };
  window.FEED.labhistx = { upd: now, items: cryLab.items };
  emitFeed('lab'); emitFeed('labx');
}

window.paisaLab = on => { if (on) setTimeout(runLocalLab, 150); };

let feedTimer = null;
async function refreshAllFeeds() {
  buildCalendar();
  await Promise.allSettled([refreshNewsAndNSE(), refreshMacroRisk()]);
  refreshBigMoves();
  runLocalLab();
}
window.paisaRefresh = async () => {
  await refreshAllFeeds();
  if (window.appToast) window.appToast('Feeds Refreshed', 'Live headlines, macro risk, calendar, and big moves updated.', 3500);
  return { ok: true };
};

function startLocalFeeds() {
  if (feedTimer || PANE) return;
  buildCalendar();
  setTimeout(refreshAllFeeds, 800);
  setTimeout(refreshBigMoves, 5000);
  feedTimer = setInterval(() => {
    refreshNewsAndNSE();
    refreshBigMoves();
  }, 5 * 60 * 1000);
  setInterval(refreshMacroRisk, 30 * 60 * 1000);
}

/* ---------------- instant local owner boot (zero login) ---------------- */
function wireAccount() {
  const who = $('acWho');
  if (who) who.innerHTML = 'Running in <b>Local Owner Mode</b> (No Login · No Firebase · 100% yours)';
  const sync = $('acSync');
  if (sync) sync.textContent = 'All settings, watchlists, drawings, alerts, and logs are saved locally in this browser. Live News, Macro Risk & Lab run directly from free public APIs.';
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
