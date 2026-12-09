import { BASE_CURRENCY } from './calc'

export function money(v: number, currency = BASE_CURRENCY, opts: { sign?: boolean; compact?: boolean } = {}): string {
  if (!isFinite(v)) return '—'
  const abs = Math.abs(v)
  const s = opts.compact && abs >= 1000
    ? new Intl.NumberFormat('en-SG', { notation: 'compact', maximumFractionDigits: 2 }).format(abs)
    : abs.toLocaleString('en-SG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const sym = currency === 'SGD' ? 'S$' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency + ' '
  const sign = v < 0 ? '-' : opts.sign && v > 0 ? '+' : ''
  return `${sign}${sym}${s}`
}

export function pct(v: number, digits = 1): string {
  return isFinite(v) ? `${(v * 100).toFixed(digits)}%` : '—'
}

export function ratio(v: number | null | undefined, digits = 2): string {
  if (v == null) return '—'
  return isFinite(v) ? v.toFixed(digits) : '∞'
}

export function pnlColor(v: number): string {
  return v > 0.004 ? 'text-win' : v < -0.004 ? 'text-loss' : 'text-ink-300'
}

export function dt(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-SG', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
}

export function duration(a: string, b: string | null): string {
  if (!b) return '—'
  const mins = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000)
  if (mins < 0) return '—'
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  if (h < 24) return `${h}h ${mins % 60}m`
  return `${Math.floor(h / 24)}d ${h % 24}h`
}

/** ISO string -> value for <input type="datetime-local"> in the viewer's timezone. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  const off = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - off).toISOString().slice(0, 16)
}
export function fromLocalInput(v: string): string | null {
  return v ? new Date(v).toISOString() : null
}

/** Profit factor in words instead of "∞". */
export function pfText(s: { wins: number; losses: number; profitFactor: number }): string {
  if (!s.wins && !s.losses) return '—'
  if (!s.losses) return 'No losses'
  if (!s.wins) return '0.00'
  return s.profitFactor.toFixed(2)
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Pixels for a size given at the 1440px reference width (charts need pixel numbers). */
export function px(n: number): number {
  return n * (parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1)
}
