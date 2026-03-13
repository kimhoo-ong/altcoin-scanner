import { NextResponse } from "next/server"

export const runtime = "edge"
export const revalidate = 0

export async function GET() {
  try {
    const res = await fetch("https://fapi.binance.com/fapi/v1/exchangeInfo", {
      next: { revalidate: 0 },
    })
    const data = await res.json()
    return NextResponse.json(data)
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
