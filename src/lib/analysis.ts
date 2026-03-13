// Binance Futures API types & analysis utilities

export const BINANCE_BASE = "https://fapi.binance.com"

export const EXCLUDE_KEYWORDS = [
  "BULL","BEAR","UP","DOWN","DEFI","DOOM","HALF",
  "1000","10000","XAU","XAG","BRENT","OIL","WHEAT",
  "CORN","SOYB","GOLD","SILVER","NIKKEI","FTSE"
]

export interface SymbolInfo {
  symbol: string
  baseAsset: string
  onboardDate: number
}

export interface Ticker {
  symbol: string
  lastPrice: string
  priceChangePercent: string
  quoteVolume: string
  highPrice: string
  lowPrice: string
}

export interface NewestCoin {
  symbol: string
  base: string
  onboardDate: number
  price: number
  change: number
  volume: number
  daysAgo: number
}

export interface EmaCrossResult {
  symbol: string
  price: number
  change: number
  volume: number
  direction: "BULL" | "BEAR"
  spread: string
  tf: string
  ema20: number
  ema100: number
}

export interface BearCandleResult {
  symbol: string
  price: number
  change: number
  bodyPct: number
  dropPct: number
  tf: string
  range: number
}

export interface MultiEmaResult {
  symbol: string
  price: number
  change: number
  volume: number
  direction: "BULL" | "BEAR"
}

export interface PriceCrossResult {
  symbol: string
  price: number
  change: number
  volume: number
  emaValue: number
  tf1hCross: boolean
  tf4hCross: boolean
}

// EMA calculation
export function calcEma(data: number[], period: number): number[] {
  const k = 2 / (period + 1)
  let e = data[0]
  const result: number[] = [e]
  for (let i = 1; i < data.length; i++) {
    e = data[i] * k + e * (1 - k)
    result.push(e)
  }
  return result
}

export function isExcluded(symbol: string): boolean {
  return EXCLUDE_KEYWORDS.some(k => symbol.toUpperCase().includes(k))
}

// Kline field helpers
export const kClose = (k: string[]) => parseFloat(k[4])
export const kOpen  = (k: string[]) => parseFloat(k[1])
export const kHigh  = (k: string[]) => parseFloat(k[2])
export const kLow   = (k: string[]) => parseFloat(k[3])

export function analyzeEmaCross(
  symbol: string,
  klines: string[][],
  ticker: Ticker,
  tf: string
): EmaCrossResult | null {
  if (klines.length < 110) return null
  const closes = klines.map(kClose)
  const e20  = calcEma(closes, 20)
  const e100 = calcEma(closes, 100)
  const n = closes.length
  const curr20 = e20[n-1], curr100 = e100[n-1]
  const prev20 = e20[n-2], prev100 = e100[n-2]
  const bull = prev20 <= prev100 && curr20 > curr100
  const bear = prev20 >= prev100 && curr20 < curr100
  if (!bull && !bear) return null
  return {
    symbol: symbol.replace("USDT",""),
    price: parseFloat(ticker.lastPrice || "0"),
    change: parseFloat(ticker.priceChangePercent || "0"),
    volume: parseFloat(ticker.quoteVolume || "0"),
    direction: bull ? "BULL" : "BEAR",
    spread: (((curr20 - curr100) / curr100) * 100).toFixed(3),
    tf,
    ema20: curr20,
    ema100: curr100,
  }
}

export function analyzeBearCandle(
  symbol: string,
  klines: string[][],
  ticker: Ticker,
  tf: string
): BearCandleResult | null {
  if (klines.length < 3) return null
  const n = klines.length
  // Use the previous COMPLETED bar (n-2, since n-1 is still forming)
  const prev = klines[n-2]
  const h = kHigh(prev), l = kLow(prev), c = kClose(prev)
  const o2 = kOpen(prev)
  const body  = Math.abs(c - o2)
  const range = h - l
  if (range === 0) return null
  const bodyRatio = body / range
  const isBear = c < o2
  const closeNearLow = (c - l) / range < 0.06
  if (!isBear || bodyRatio < 0.70 || !closeNearLow) return null
  return {
    symbol: symbol.replace("USDT",""),
    price: parseFloat(ticker.lastPrice || "0"),
    change: parseFloat(ticker.priceChangePercent || "0"),
    bodyPct: Math.round(bodyRatio * 100),
    dropPct: parseFloat((((o2 - c) / o2) * 100).toFixed(2)),
    tf,
    range,
  }
}

export interface Drop1hResult {
  symbol: string
  price: number
  change: number
  dropPct: number
  volume: number
}

export function analyzeDrop1h(
  symbol: string,
  k1h: string[][],
  ticker: Ticker
): Drop1hResult | null {
  if (k1h.length < 2) return null
  const n = k1h.length
  const cur = k1h[n-1]
  const o = kOpen(cur), c = kClose(cur)
  if (o === 0) return null
  const dropPct = ((o - c) / o) * 100
  if (dropPct < 5) return null
  return {
    symbol: symbol.replace("USDT",""),
    price: parseFloat(ticker.lastPrice || "0"),
    change: parseFloat(ticker.priceChangePercent || "0"),
    dropPct,
    volume: parseFloat(ticker.quoteVolume || "0"),
  }
}

export function analyzePriceCrossDown(
  symbol: string,
  k1h: string[][],
  k4h: string[][],
  ticker: Ticker,
  emaPeriod: number
): PriceCrossResult | null {
  function crossedBelow(klines: string[][]): boolean {
    if (klines.length < emaPeriod + 5) return false
    const closes = klines.map(kClose)
    const ema = calcEma(closes, emaPeriod)
    const n = closes.length
    const pc = closes[n-2], cc = closes[n-1]
    const pe = ema[n-2],    ce = ema[n-1]
    return pc > pe && cc < ce
  }
  const r1h = crossedBelow(k1h)
  const r4h = crossedBelow(k4h)
  if (!r1h && !r4h) return null
  const closes1h = k1h.map(kClose)
  const ema1h = calcEma(closes1h, emaPeriod)
  return {
    symbol: symbol.replace("USDT",""),
    price: parseFloat(ticker.lastPrice || "0"),
    change: parseFloat(ticker.priceChangePercent || "0"),
    volume: parseFloat(ticker.quoteVolume || "0"),
    emaValue: ema1h[ema1h.length-1],
    tf1hCross: r1h,
    tf4hCross: r4h,
  }
}

export function analyzeMultiTfEma(
  symbol: string,
  k15m: string[][],
  k1h: string[][],
  k4h: string[][],
  ticker: Ticker
): MultiEmaResult | null {
  function crossed(klines: string[][]): "above" | "below" | null {
    if (klines.length < 25) return null
    const closes = klines.map(kClose)
    const e20 = calcEma(closes, 20)
    const n = closes.length
    const pc = closes[n-2], cc = closes[n-1]
    const pe = e20[n-2],    ce = e20[n-1]
    if (pc < pe && cc > ce) return "above"
    if (pc > pe && cc < ce) return "below"
    return null
  }
  const r15 = crossed(k15m)
  const r1h = crossed(k1h)
  const r4h = crossed(k4h)
  if (!r15 || !r1h || !r4h) return null
  if (r15 !== r1h || r1h !== r4h) return null
  return {
    symbol: symbol.replace("USDT",""),
    price: parseFloat(ticker.lastPrice || "0"),
    change: parseFloat(ticker.priceChangePercent || "0"),
    volume: parseFloat(ticker.quoteVolume || "0"),
    direction: r15 === "above" ? "BULL" : "BEAR",
  }
}

export function fmtVol(n: number): string {
  if (!n) return "—"
  if (n >= 1e9) return (n/1e9).toFixed(1)+"B"
  if (n >= 1e6) return (n/1e6).toFixed(1)+"M"
  if (n >= 1e3) return (n/1e3).toFixed(0)+"K"
  return n.toFixed(0)
}

export function fmtPrice(v: number): string {
  if (!v) return "—"
  if (v >= 1000) return v.toFixed(2)
  if (v >= 1)    return v.toFixed(4)
  if (v >= 0.01) return v.toFixed(5)
  return v.toFixed(7)
}
