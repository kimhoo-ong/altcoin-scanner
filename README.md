# ALTSCANNER — Binance Futures Tracker

Real-time Binance Futures altcoin scanner built with Next.js 14 (App Router).

## Features

1. **Top 30 Newest Altcoin Futures** — sorted by listing date, excl. stocks/metals/leveraged tokens
2. **EMA20 × EMA100 Cross (1H)** — golden/death cross on last completed 1H bar
3. **EMA20 × EMA100 Cross (4H)** — golden/death cross on last completed 4H bar
4. **Huge Bear Candle at Low** — prev bar body >70% range, close within 6% of low (1H + 4H)
5. **Price Crosses All EMA20** — simultaneous EMA20 cross on 15M + 1H + 4H

## Local Development

```bash
npm install
npm run dev
# Open http://localhost:3000
```

## Deploy to Vercel

### Option 1: Vercel CLI
```bash
npm i -g vercel
vercel
```

### Option 2: GitHub
1. Push this folder to a GitHub repo
2. Go to https://vercel.com/new
3. Import the repo — Vercel auto-detects Next.js
4. Click Deploy ✅

## Notes

- All Binance API calls are proxied through `/api/scan` (server-side) to avoid CORS
- Scans up to 80 symbols per request to stay within Vercel's 10s Hobby timeout
- Vercel Pro users: set `maxDuration = 60` in `src/app/api/scan/route.ts` for more coverage
- No API key required — uses Binance public endpoints only
