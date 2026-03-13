import { NextResponse } from "next/server"
import {
  isExcluded,
  analyzeBearCandle,
  analyzeMultiTfEma,
  analyzePriceCrossDown,
  analyzeDrop1h,
  SymbolInfo,
  Ticker,
} from "@/lib/analysis"

export const runtime = "nodejs"
// Allow up to 60s for Vercel Pro, 10s for Hobby
export const maxDuration = 60

async function bFetch(path: string) {
  const res = await fetch(`https://fapi.binance.com${path}`, {
    next: { revalidate: 0 },
  })
  if (!res.ok) throw new Error(`Binance ${path} → ${res.status}`)
  return res.json()
}

export async function GET() {
  try {
    // 1. Exchange info + tickers in parallel
    const [exchInfo, tickers]: [{ symbols: unknown[] }, unknown[]] = await Promise.all([
      bFetch("/fapi/v1/exchangeInfo"),
      bFetch("/fapi/v1/ticker/24hr"),
    ])

    // Build ticker map
    const tickMap: Record<string, Ticker> = {}
    ;(tickers as Ticker[]).forEach(t => { tickMap[t.symbol] = t })

    // Filter valid USDT perps
    const allSyms: SymbolInfo[] = (exchInfo.symbols as Record<string,unknown>[])
      .filter((s) =>
        s.quoteAsset === "USDT" &&
        s.status === "TRADING" &&
        s.contractType === "PERPETUAL" &&
        !isExcluded(s.baseAsset as string)
      )
      .map((s) => ({
        symbol: s.symbol as string,
        baseAsset: s.baseAsset as string,
        onboardDate: s.onboardDate as number,
      }))

    // Top 30 newest
    const newest30 = [...allSyms]
      .sort((a, b) => b.onboardDate - a.onboardDate)
      .slice(0, 30)
      .map((c) => {
        const t = tickMap[c.symbol] || {}
        return {
          symbol: c.symbol,
          base: c.baseAsset,
          onboardDate: c.onboardDate,
          price: parseFloat((t as Ticker).lastPrice || "0"),
          change: parseFloat((t as Ticker).priceChangePercent || "0"),
          volume: parseFloat((t as Ticker).quoteVolume || "0"),
          daysAgo: Math.floor((Date.now() - c.onboardDate) / 86400000),
        }
      })

    // Scan symbols — limit to 80 to stay within Vercel timeout
    const LIMIT = 80
    const scanSyms = allSyms.slice(0, LIMIT).map((s) => s.symbol)

    const bear:        ReturnType<typeof analyzeBearCandle>[]     = []
    const multi:       ReturnType<typeof analyzeMultiTfEma>[]     = []
    const cross_ema20: ReturnType<typeof analyzePriceCrossDown>[] = []
    const cross_ema100:ReturnType<typeof analyzePriceCrossDown>[] = []
    const drop1h:      ReturnType<typeof analyzeDrop1h>[]         = []

    // Batch 8 symbols at a time to avoid rate limits
    const BATCH = 8
    for (let i = 0; i < scanSyms.length; i += BATCH) {
      const batch = scanSyms.slice(i, i + BATCH)
      await Promise.all(
        batch.map(async (sym) => {
          try {
            const [k15m, k1h, k4h] = await Promise.all([
              bFetch(`/fapi/v1/klines?symbol=${sym}&interval=15m&limit=120`),
              bFetch(`/fapi/v1/klines?symbol=${sym}&interval=1h&limit=120`),
              bFetch(`/fapi/v1/klines?symbol=${sym}&interval=4h&limit=120`),
            ])
            const tick = tickMap[sym] || ({} as Ticker)

            const b1h = analyzeBearCandle(sym, k1h, tick, "1h")
            const b4h = analyzeBearCandle(sym, k4h, tick, "4h")
            const m    = analyzeMultiTfEma(sym, k15m, k1h, k4h, tick)
            const c20  = analyzePriceCrossDown(sym, k1h, k4h, tick, 20)
            const c100 = analyzePriceCrossDown(sym, k1h, k4h, tick, 100)
            const d1h  = analyzeDrop1h(sym, k1h, tick)

            if (b1h)  bear.push(b1h)
            if (b4h)  bear.push(b4h)
            if (m)    multi.push(m)
            if (c20)  cross_ema20.push(c20)
            if (c100) cross_ema100.push(c100)
            if (d1h)  drop1h.push(d1h)
          } catch {
            // skip symbol on error
          }
        })
      )
    }

    return NextResponse.json({
      newest30,
      bear,
      multi,
      cross_ema20,
      cross_ema100,
      drop1h,
      scanned: scanSyms.length,
      total: allSyms.length,
      ts: Date.now(),
    })
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
