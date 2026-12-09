import type { AssetClass, Side } from './types'

// Daily reference exchange rates (European Central Bank) via the free Frankfurter API.
const FX_SUPPORTED = new Set(['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF', 'SGD', 'HKD', 'SEK', 'NOK', 'DKK', 'ZAR', 'MXN', 'TRY', 'PLN', 'CNY'])
const cache = new Map<string, Promise<number | null>>()

async function fetchRate(from: string, to: string, date: string): Promise<number | null> {
  const today = new Date().toISOString().slice(0, 10)
  const when = date >= today ? 'latest' : date
  for (const base of ['https://api.frankfurter.dev/v1', 'https://api.frankfurter.app']) {
    try {
      const r = await fetch(`${base}/${when}?from=${from}&to=${to}`)
      if (!r.ok) continue
      const j = await r.json()
      const v = j?.rates?.[to]
      if (typeof v === 'number') return v
    } catch { /* try the next address */ }
  }
  return null
}

/** How many `to` you get for 1 `from` on a date (YYYY-MM-DD). */
export function getRate(from: string, to: string, date: string): Promise<number | null> {
  if (from === to) return Promise.resolve(1)
  const f = from === 'CNH' ? 'CNY' : from, t = to === 'CNH' ? 'CNY' : to
  if (!FX_SUPPORTED.has(f) || !FX_SUPPORTED.has(t)) return Promise.resolve(null)
  const key = `${f}${t}${date}`
  if (!cache.has(key)) cache.set(key, fetchRate(f, t, date).then((v) => { if (v == null) cache.delete(key); return v }))
  return cache.get(key)!
}

/** Units per 1.00 lot, and the currency profit is paid in, for instruments we can price. */
export function contractSpec(symbol: string, asset: AssetClass): { size: number; quote: string } | null {
  const s = symbol.toUpperCase().replace(/[^A-Z]/g, '')
  if (s.startsWith('XAU')) return { size: 100, quote: s.slice(3, 6) || 'USD' }
  if (s.startsWith('XAG')) return { size: 5000, quote: s.slice(3, 6) || 'USD' }
  if (asset === 'forex' && s.length >= 6) return { size: 100000, quote: s.slice(3, 6) }
  return null
}

/** Gross P&L in the account currency from prices and lot size (before commission and swap). */
export async function estimatePnl(p: {
  symbol: string; asset: AssetClass; side: Side; entry: number | null; exit: number | null; lots: number | null; accountCurrency: string; date: string
}): Promise<{ value: number; note: string } | { error: string }> {
  const spec = contractSpec(p.symbol, p.asset)
  if (!spec) return { error: 'Auto P&L works for forex pairs, gold and silver. Enter this one from your broker.' }
  if (p.entry == null || p.exit == null || p.lots == null || !p.lots) return { error: '' }
  const move = p.side === 'long' ? p.exit - p.entry : p.entry - p.exit
  const inQuote = move * p.lots * spec.size
  const rate = await getRate(spec.quote, p.accountCurrency, p.date)
  if (rate == null) return { error: `Couldn't get the ${spec.quote}→${p.accountCurrency} rate. Enter the P&L from your broker.` }
  const note = spec.quote === p.accountCurrency ? '' : `1 ${spec.quote} = ${rate.toFixed(rate < 0.1 ? 6 : 4)} ${p.accountCurrency}`
  return { value: Math.round(inQuote * rate * 100) / 100, note }
}
