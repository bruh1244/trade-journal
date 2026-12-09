import { useEffect, useState } from 'react'
import { listAllScreenshotRows, signUrls } from './screenshots'
import type { Screenshot, ShotKind, Trade } from './types'

export type CoverPref = 'h4' | 'h1' | 'm15' | 'm5' | 'result'
const FALLBACK: ShotKind[] = ['m5', 'ltf', 'm15', 'h1', 'mtf', 'h4', 'htf', 'result', 'other']

/** Loads one cover image per trade (the preferred slot, else any other). */
export function useCovers(trades: Trade[], pref: CoverPref, version: unknown) {
  const [rows, setRows] = useState<Screenshot[] | null>(null)
  const [urls, setUrls] = useState<Map<string, { url: string; kind: ShotKind; timeframe: string | null; count: number }>>(new Map())

  useEffect(() => { listAllScreenshotRows().then(setRows).catch(() => setRows([])) }, [version])

  const ids = trades.map((t) => t.id).join(',')
  useEffect(() => {
    if (!rows) return
    const byTrade = new Map<string, Screenshot[]>()
    for (const r of rows) byTrade.set(r.trade_id, [...(byTrade.get(r.trade_id) ?? []), r])
    const picks = new Map<string, Screenshot & { count: number }>()
    for (const t of trades) {
      const list = byTrade.get(t.id)
      if (!list?.length) continue
      const order = [pref, ...FALLBACK.filter((k) => k !== pref)]
      const pick = order.map((k) => list.find((s) => s.kind === k)).find(Boolean)!
      picks.set(t.id, { ...pick, count: list.length })
    }
    let cancelled = false
    signUrls([...picks.values()].map((p) => p.path)).then((signed) => {
      if (cancelled) return
      const out = new Map<string, { url: string; kind: ShotKind; timeframe: string | null; count: number }>()
      for (const [id, p] of picks) { const u = signed.get(p.path); if (u) out.set(id, { url: u, kind: p.kind, timeframe: p.timeframe, count: p.count }) }
      setUrls(out)
    }).catch(() => {})
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, ids, pref])

  return { covers: urls, loading: rows == null }
}
