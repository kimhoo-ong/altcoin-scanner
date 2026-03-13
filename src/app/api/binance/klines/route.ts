import { NextResponse } from "next/server"
import { NextRequest } from "next/server"

export const runtime = "edge"
export const revalidate = 0

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const symbol   = searchParams.get("symbol") || ""
  const interval = searchParams.get("interval") || "1h"
  const limit    = searchParams.get("limit") || "120"

  if (!symbol) {
    return NextResponse.json({ error: "symbol required" }, { status: 400 })
  }

  try {
    const url = `https://fapi.binance.com/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`
    const res = await fetch(url, { next: { revalidate: 0 } })
    const data = await res.json()
    return NextResponse.json(data)
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
