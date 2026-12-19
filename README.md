# TradeBot — Local Owner Edition (Jarvis + Institutional Mode)

Standalone, 100% browser-based market scanner, charting terminal, options OI analyzer, and Jarvis AI voice/command assistant — **zero Firebase, zero external backend, and zero personal API keys required**.

## What's Included
- `index.html` — Complete web app with Jarvis voice/text assistant & Institutional Quant Mode
- `auth.js` — Lightweight local session & PWA update handler (Firebase completely removed)
- `sw.js` & `manifest.webmanifest` — Installable PWA support
- `robot.webp`, `logo-head.webp`, `jarvis.webp`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `maskable-192.png`, `maskable-512.png`, `logo.svg`, `coin.svg` — All icons and avatars fixed

## Free Live APIs Kept
- **Delta Exchange (Free Public REST + WebSocket)**: Live BTC, ETH, Gold (XAUT), US Oil, S&P 500, Nasdaq, NVIDIA, Tesla, Apple, L2 Orderbook & Whale Tape
- **Upstox Public Historical Candles**: Indian indices (NIFTY 50, BANK NIFTY, SENSEX) 1-min candles without login (optional: paste your own daily Upstox token in Settings for live ticks & option chains)
- **Finnhub (Optional)**: Paste your own free Finnhub key in Settings for US30

## Jarvis & Institutional Mode
1. Tap the floating **Jarvis** button on the main screen (or enable Wake Word `"Jarvis"` in Settings).
2. Speak or type **`enter institutional mode`** to launch the Bloomberg-style pitch-black Institutional Quant Terminal:
   - Multi-Timeframe Confluence Matrix (1m / 5m / 15m trend, RSI, ADX, Supertrend, VWAP Δ, ATR %)
   - Live Delta Exchange L2 Orderbook Imbalance, CVD & Whale Tape
   - Liquidity Sweep, Volatility Squeeze & Volume Spike Radar
   - Quant Kelly Criterion & 1,000-Path Monte Carlo Risk-of-Ruin Simulator
3. Say **`exit institutional mode`** or press **`ESC`** / **`✕ EXIT INSTITUTIONAL`** to return to the main screen.

## Deploy to Your Own GitHub Pages
1. Create a new GitHub repository (e.g. `tradebot-jarvis`).
2. Upload all files from this ZIP directly to the root of the repository.
3. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `/root`)**.
4. Your app will be live in ~1 minute at `https://<your-username>.github.io/<repo-name>/`.

*Educational tool, not investment advice.*
