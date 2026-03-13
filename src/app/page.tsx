"use client"
import { useState, useEffect, useRef, useCallback } from "react"
import styles from "./page.module.css"
import { fmtVol, fmtPrice } from "@/lib/analysis"

interface NewestCoin {
  symbol: string; base: string; onboardDate: number
  price: number; change: number; volume: number; daysAgo: number
}
interface BearCandle {
  symbol: string; price: number; change: number
  bodyPct: number; dropPct: number; tf: string
}
interface MultiEma {
  symbol: string; price: number; change: number
  volume: number; direction: "BULL"|"BEAR"
}
interface PriceCross {
  symbol: string; price: number; change: number
  volume: number; emaValue: number; tf1hCross: boolean; tf4hCross: boolean
}
interface Drop1h {
  symbol: string; price: number; change: number; dropPct: number; volume: number
}
interface ScanResult {
  newest30: NewestCoin[]
  bear: BearCandle[]; multi: MultiEma[]
  cross_ema20: PriceCross[]; cross_ema100: PriceCross[]
  drop1h: Drop1h[]
  scanned: number; total: number; ts: number
  error?: string
}

function pct(v: number) {
  const cls = v >= 0 ? styles.pos : styles.neg
  return <span className={cls}>{v >= 0 ? "+" : ""}{v.toFixed(2)}%</span>
}

function DirBadge({ d }: { d: "BULL"|"BEAR" }) {
  return (
    <span className={`${styles.badge} ${d === "BULL" ? styles.bBull : styles.bBear}`}>
      {d === "BULL" ? "▲" : "▼"} {d}
    </span>
  )
}

function TfChip({ tf }: { tf: string }) {
  const cls = tf === "1h" ? styles.tf1h : tf === "4h" ? styles.tf4h : styles.tf15m
  return <span className={`${styles.tf} ${cls}`}>{tf.toUpperCase()}</span>
}

function Panel({ title, sub, count, children }: {
  title: React.ReactNode; sub: string; count: number; children: React.ReactNode
}) {
  return (
    <div className={styles.panel}>
      <div className={styles.ph}>
        <div className={styles.ptitle}>
          {title}
          <span className={styles.cnt}>{count}</span>
        </div>
        <span className={styles.psub}>{sub}</span>
      </div>
      <div className={styles.tw}>{children}</div>
    </div>
  )
}

function Empty({ icon, msg }: { icon: string; msg: string }) {
  return (
    <div className={styles.empty}>
      <span className={styles.ico}>{icon}</span>
      {msg}
    </div>
  )
}

export default function Home() {
  const [data, setData]       = useState<ScanResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState("")
  const [lastTs, setLastTs]   = useState("")
  const [autoSec, setAutoSec] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const scan = useCallback(async () => {
    if (loading) return
    setLoading(true)
    setError("")
    try {
      const res = await fetch("/api/scan")
      const json: ScanResult = await res.json()
      if (json.error) throw new Error(json.error)
      setData(json)
      setLastTs(new Date(json.ts).toLocaleTimeString())
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Scan failed"
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [loading])

  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (autoSec > 0) {
      timerRef.current = setInterval(scan, autoSec * 1000)
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [autoSec, scan])

  return (
    <div className={styles.app}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.logo}>ALT<span>SCAN</span>NER</div>
        <div className={styles.hmeta}>
          <div className={`${styles.dot} ${loading ? styles.dotActive : ""}`} />
          <span>{loading ? "SCANNING…" : lastTs ? `LAST: ${lastTs}` : "READY"}</span>
          <span>|</span>
          <span>BINANCE FUTURES</span>
        </div>
      </header>

      {/* Controls */}
      <div className={styles.ctrl}>
        <button
          className={`${styles.btn} ${styles.btnGo}`}
          onClick={scan}
          disabled={loading}
        >
          {loading ? "⏳ SCANNING…" : "▶ SCAN NOW"}
        </button>
        <select
          className={styles.select}
          value={autoSec}
          onChange={e => setAutoSec(Number(e.target.value))}
        >
          <option value={0}>Manual only</option>
          <option value={60}>Auto · 1 min</option>
          <option value={180}>Auto · 3 min</option>
          <option value={300}>Auto · 5 min</option>
        </select>
        {loading && (
          <div className={styles.scanInfo}>
            <div className={styles.spinner} />
            <span>Fetching klines from Binance…</span>
          </div>
        )}
        {data && !loading && (
          <span className={styles.scanInfo}>
            Scanned {data.scanned} / {data.total} symbols
          </span>
        )}
      </div>

      {error && (
        <div className={styles.errbox}>⚠ {error}</div>
      )}

      {/* Panels grid */}
      <div className={styles.grid}>

        {/* 4 — Bear Candle */}
        <div className={styles.panelWrap}>
          <Panel
            title={<>🕯️ HUGE BEAR CANDLE AT LOW</>}
            sub="Prev bar: body >70% range, close within 6% of low · 1H & 4H"
            count={data?.bear.length ?? 0}
          >
            {!data ? <Empty icon="🕯️" msg="Waiting for scan…" /> :
             data.bear.length === 0 ? <Empty icon="🕯️" msg="No huge bear candles found" /> : (
              <table className={styles.table}>
                <thead><tr>
                  <th>SYMBOL</th><th>PRICE</th><th>BODY %</th>
                  <th>DROP %</th><th>TF</th><th>24H %</th>
                </tr></thead>
                <tbody>
                  {data.bear.map((r, i) => (
                    <tr key={`${r.symbol}-${r.tf}-${i}`} className={styles.flash}>
                      <td><span className={styles.sym}>{r.symbol}</span></td>
                      <td className={styles.bright}>{fmtPrice(r.price)}</td>
                      <td className={styles.neg}>{r.bodyPct}%</td>
                      <td className={styles.neg}>-{r.dropPct}%</td>
                      <td><TfChip tf={r.tf} /></td>
                      <td>{pct(r.change)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        {/* 5 — Multi TF EMA Cross */}
        <div className={styles.panelWrap}>
          <Panel
            title={<>⚡ PRICE × ALL EMA20</>}
            sub="Simultaneous cross on 15M + 1H + 4H"
            count={data?.multi.length ?? 0}
          >
            {!data ? <Empty icon="⚡" msg="Waiting for scan…" /> :
             data.multi.length === 0 ? <Empty icon="⚡" msg="No multi-TF EMA20 crosses" /> : (
              <table className={styles.table}>
                <thead><tr>
                  <th>SYMBOL</th><th>PRICE</th><th>24H %</th>
                  <th>VOLUME</th><th>DIR</th><th>TFs</th>
                </tr></thead>
                <tbody>
                  {data.multi.map(r => (
                    <tr key={r.symbol} className={styles.flash}>
                      <td><span className={styles.sym}>{r.symbol}</span></td>
                      <td className={styles.bright}>{fmtPrice(r.price)}</td>
                      <td>{pct(r.change)}</td>
                      <td className={styles.dim}>{fmtVol(r.volume)}</td>
                      <td><DirBadge d={r.direction} /></td>
                      <td>
                        <TfChip tf="15m" />{" "}
                        <TfChip tf="1h" />{" "}
                        <TfChip tf="4h" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        {/* 6 — Price crosses EMA20 downward (1H / 4H) */}
        <div className={styles.panelWrap}>
          <Panel
            title={<>📉 PRICE CROSS ↓ EMA20</>}
            sub="Price crossed below EMA20 on 1H or 4H"
            count={data?.cross_ema20.length ?? 0}
          >
            {!data ? <Empty icon="📉" msg="Waiting for scan…" /> :
             data.cross_ema20.length === 0 ? <Empty icon="📉" msg="No price × EMA20 down crosses" /> : (
              <table className={styles.table}>
                <thead><tr>
                  <th>SYMBOL</th><th>PRICE</th><th>EMA20</th>
                  <th>24H %</th><th>VOLUME</th><th>TFs</th>
                </tr></thead>
                <tbody>
                  {data.cross_ema20.map(r => (
                    <tr key={r.symbol} className={styles.flash}>
                      <td><span className={styles.sym}>{r.symbol}</span></td>
                      <td className={styles.bright}>{fmtPrice(r.price)}</td>
                      <td className={styles.neg}>{fmtPrice(r.emaValue)}</td>
                      <td>{pct(r.change)}</td>
                      <td className={styles.dim}>{fmtVol(r.volume)}</td>
                      <td>
                        {r.tf1hCross && <><TfChip tf="1h" />{" "}</>}
                        {r.tf4hCross && <TfChip tf="4h" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        {/* 7 — Price crosses EMA100 downward (1H / 4H) */}
        <div className={styles.panelWrap}>
          <Panel
            title={<>📉 PRICE CROSS ↓ EMA100</>}
            sub="Price crossed below EMA100 on 1H or 4H"
            count={data?.cross_ema100.length ?? 0}
          >
            {!data ? <Empty icon="📉" msg="Waiting for scan…" /> :
             data.cross_ema100.length === 0 ? <Empty icon="📉" msg="No price × EMA100 down crosses" /> : (
              <table className={styles.table}>
                <thead><tr>
                  <th>SYMBOL</th><th>PRICE</th><th>EMA100</th>
                  <th>24H %</th><th>VOLUME</th><th>TFs</th>
                </tr></thead>
                <tbody>
                  {data.cross_ema100.map(r => (
                    <tr key={r.symbol} className={styles.flash}>
                      <td><span className={styles.sym}>{r.symbol}</span></td>
                      <td className={styles.bright}>{fmtPrice(r.price)}</td>
                      <td className={styles.neg}>{fmtPrice(r.emaValue)}</td>
                      <td>{pct(r.change)}</td>
                      <td className={styles.dim}>{fmtVol(r.volume)}</td>
                      <td>
                        {r.tf1hCross && <><TfChip tf="1h" />{" "}</>}
                        {r.tf4hCross && <TfChip tf="4h" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        {/* 8 — 1H bar drop > 5% */}
        <div className={styles.panelWrap}>
          <Panel
            title={<>🔻 1H BAR DROP &gt; 5%</>}
            sub="Current 1H candle open→close drop exceeds 5%"
            count={data?.drop1h.length ?? 0}
          >
            {!data ? <Empty icon="🔻" msg="Waiting for scan…" /> :
             data.drop1h.length === 0 ? <Empty icon="🔻" msg="No 1H drops over 5%" /> : (
              <table className={styles.table}>
                <thead><tr>
                  <th>SYMBOL</th><th>PRICE</th><th>DROP %</th>
                  <th>24H %</th><th>VOLUME</th>
                </tr></thead>
                <tbody>
                  {data.drop1h.sort((a,b) => a.dropPct - b.dropPct).map(r => (
                    <tr key={r.symbol} className={styles.flash}>
                      <td><span className={styles.sym}>{r.symbol}</span></td>
                      <td className={styles.bright}>{fmtPrice(r.price)}</td>
                      <td className={styles.neg}>{r.dropPct.toFixed(2)}%</td>
                      <td>{pct(r.change)}</td>
                      <td className={styles.dim}>{fmtVol(r.volume)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        {/* 1 — Newest coins (full width, moved to bottom) */}
        <div className={`${styles.panelWrap} ${styles.full}`}>
          <Panel
            title={<>🆕 TOP 30 NEWEST ALTCOIN FUTURES</>}
            sub="Excl. stocks · metals · leveraged tokens · Sorted by listing date"
            count={data?.newest30.length ?? 0}
          >
            {!data ? <Empty icon="📡" msg="Press SCAN NOW to begin" /> : (
              <table className={styles.table}>
                <thead><tr>
                  <th>#</th><th>SYMBOL</th><th>BASE</th>
                  <th>PRICE</th><th>24H %</th><th>VOLUME</th>
                  <th>LISTED</th><th>AGE</th>
                </tr></thead>
                <tbody>
                  {data.newest30.map((c, i) => (
                    <tr key={c.symbol} className={styles.flash}>
                      <td className={styles.dim}>{i+1}</td>
                      <td><span className={styles.sym}>{c.symbol}</span></td>
                      <td className={styles.bright}>{c.base}</td>
                      <td className={styles.bright}>{fmtPrice(c.price)}</td>
                      <td>{pct(c.change)}</td>
                      <td className={styles.dim}>{fmtVol(c.volume)}</td>
                      <td className={styles.dim}>{new Date(c.onboardDate).toISOString().slice(0,10)}</td>
                      <td>
                        <span className={`${styles.badge} ${styles.bNew}`}>
                          {c.daysAgo}d {c.daysAgo < 7 ? "🔥" : ""}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

      </div>
    </div>
  )
}
