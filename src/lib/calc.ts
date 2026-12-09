import type { Account, AssetClass, Side, Trade } from './types'

export const BASE_CURRENCY = 'SGD'

const FX_CODES = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF', 'SGD', 'HKD', 'CNH', 'SEK', 'NOK', 'DKK', 'ZAR', 'MXN', 'TRY', 'PLN']

export const COMMON_SYMBOLS = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF',
  'EURJPY', 'GBPJPY', 'EURGBP', 'AUDJPY', 'EURAUD', 'GBPAUD', 'CADJPY', 'CHFJPY',
  'XAUUSD', 'XAGUSD', 'USOIL', 'US30', 'NAS100', 'SPX500', 'GER40', 'UK100', 'JP225',
  'BTCUSD', 'ETHUSD', 'ES', 'NQ', 'YM', 'GC', 'CL', 'MES', 'MNQ',
]

export function detectAssetClass(symbol: string): AssetClass {
  const s = symbol.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (/^(XAU|XAG|XPT|XPD|USOIL|UKOIL|WTI|BRENT|NGAS)/.test(s)) return 'commodity'
  if (/^(BTC|ETH|SOL|XRP|LTC|DOGE|ADA)/.test(s)) return 'crypto'
  if (/^(US30|NAS100|USTEC|SPX500|US500|GER40|DE40|UK100|JP225|AUS200|HK50|FRA40|EU50)/.test(s)) return 'index'
  if (/^(ES|NQ|YM|RTY|MES|MNQ|MYM|M2K|GC|MGC|CL|MCL|SI|ZB|ZN|6E|6B|6J)([A-Z]\d{1,2})?$/.test(s)) return 'futures'
  if (s.length >= 6 && FX_CODES.includes(s.slice(0, 3)) && FX_CODES.includes(s.slice(3, 6))) return 'forex'
  return 'forex'
}

/** Size of one pip for forex and metals; other instruments are measured in points (1.0). */
export function pipSize(symbol: string, asset: AssetClass): number {
  const s = symbol.toUpperCase()
  if (asset === 'forex') return s.includes('JPY') ? 0.01 : 0.0001
  if (s.startsWith('XAU')) return 0.1
  if (s.startsWith('XAG')) return 0.01
  return 1
}

export function pipLabel(asset: AssetClass, symbol: string): 'pips' | 'points' {
  if (asset === 'forex') return 'pips'
  if (asset === 'commodity' && /^(XAU|XAG)/i.test(symbol)) return 'pips'
  return 'points'
}

export function calcPips(symbol: string, asset: AssetClass, side: Side, entry?: number | null, exit?: number | null): number | null {
  if (entry == null || exit == null || isNaN(entry) || isNaN(exit)) return null
  const diff = side === 'long' ? exit - entry : entry - exit
  return Math.round((diff / pipSize(symbol, asset)) * 10) / 10
}

/** Trading session from the open time (based on UTC hours). */
export function detectSession(iso: string): string {
  const h = new Date(iso).getUTCHours()
  if (h >= 12 && h < 16) return 'London/NY'
  if (h >= 7 && h < 12) return 'London'
  if (h >= 16 && h < 21) return 'New York'
  return 'Asia'
}
export const SESSIONS = ['Asia', 'London', 'London/NY', 'New York']

/** R-multiple: P&L divided by money risked, or the price move divided by the stop distance. */
export function rMultiple(t: Trade): number | null {
  const risk = num(t.risk_amount)
  if (risk && risk > 0) return num(t.net_pnl) / risk
  const e = t.entry_price, x = t.exit_price, sl = t.stop_loss
  if (e == null || x == null || sl == null) return null
  const stop = Math.abs(Number(e) - Number(sl))
  if (!stop) return null
  const move = t.side === 'long' ? Number(x) - Number(e) : Number(e) - Number(x)
  return move / stop
}

export function plannedRR(t: Pick<Trade, 'entry_price' | 'stop_loss' | 'take_profit'>): number | null {
  const { entry_price: e, stop_loss: sl, take_profit: tp } = t
  if (e == null || sl == null || tp == null) return null
  const stop = Math.abs(Number(e) - Number(sl))
  return stop ? Math.abs(Number(tp) - Number(e)) / stop : null
}

export function num(v: unknown): number {
  const n = Number(v)
  return isFinite(n) ? n : 0
}

/** Net P&L converted to the base currency (SGD) using the account's rate. */
export function baseNet(t: Trade, accounts: Map<string, Account>): number {
  const acc = t.account_id ? accounts.get(t.account_id) : undefined
  return num(t.net_pnl) * (acc ? num(acc.rate_to_base) || 1 : 1)
}

export function outcome(net: number): 'win' | 'loss' | 'be' {
  if (net > 0.004) return 'win'
  if (net < -0.004) return 'loss'
  return 'be'
}

export interface Stats {
  count: number
  wins: number
  losses: number
  breakeven: number
  net: number
  grossWin: number
  grossLoss: number
  winRate: number
  profitFactor: number
  avgWin: number
  avgLoss: number
  winLossRatio: number
  expectancy: number
  largestWin: number
  largestLoss: number
  maxDrawdown: number
  avgR: number | null
  totalPips: number
  dayWinRate: number
  tradingDays: number
  currentDayStreak: number // positive = green days in a row, negative = red
  currentTradeStreak: number
  bestDayStreak: number
  worstDayStreak: number
}

export function dayKey(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function computeStats(trades: Trade[], accounts: Map<string, Account>): Stats {
  const sorted = [...trades].sort((a, b) => a.open_time.localeCompare(b.open_time))
  let wins = 0, losses = 0, be = 0, grossWin = 0, grossLoss = 0, largestWin = 0, largestLoss = 0
  let equity = 0, peak = 0, maxDD = 0, rSum = 0, rCount = 0, pips = 0
  let tradeStreak = 0
  for (const t of sorted) {
    const n = baseNet(t, accounts)
    const o = outcome(n)
    if (o === 'win') { wins++; grossWin += n; largestWin = Math.max(largestWin, n) }
    else if (o === 'loss') { losses++; grossLoss += n; largestLoss = Math.min(largestLoss, n) }
    else be++
    if (o === 'win') tradeStreak = tradeStreak > 0 ? tradeStreak + 1 : 1
    else if (o === 'loss') tradeStreak = tradeStreak < 0 ? tradeStreak - 1 : -1
    equity += n
    peak = Math.max(peak, equity)
    maxDD = Math.min(maxDD, equity - peak)
    const r = rMultiple(t)
    if (r != null && isFinite(r)) { rSum += r; rCount++ }
    if (t.pips != null) pips += num(t.pips)
  }
  const days = dailyTotals(sorted, accounts)
  const dayVals = [...days.values()].sort((a, b) => a.day.localeCompare(b.day))
  let dayStreak = 0, best = 0, worst = 0
  for (const d of dayVals) {
    const o = outcome(d.net)
    if (o === 'win') dayStreak = dayStreak > 0 ? dayStreak + 1 : 1
    else if (o === 'loss') dayStreak = dayStreak < 0 ? dayStreak - 1 : -1
    best = Math.max(best, dayStreak)
    worst = Math.min(worst, dayStreak)
  }
  const decided = wins + losses
  const avgWin = wins ? grossWin / wins : 0
  const avgLoss = losses ? grossLoss / losses : 0
  const greenDays = dayVals.filter((d) => d.net > 0.004).length
  return {
    count: sorted.length, wins, losses, breakeven: be,
    net: grossWin + grossLoss, grossWin, grossLoss,
    winRate: decided ? wins / decided : 0,
    profitFactor: grossLoss ? grossWin / Math.abs(grossLoss) : grossWin > 0 ? Infinity : 0,
    avgWin, avgLoss,
    winLossRatio: avgLoss ? avgWin / Math.abs(avgLoss) : avgWin > 0 ? Infinity : 0,
    expectancy: sorted.length ? (grossWin + grossLoss) / sorted.length : 0,
    largestWin, largestLoss, maxDrawdown: maxDD,
    avgR: rCount ? rSum / rCount : null,
    totalPips: pips,
    dayWinRate: dayVals.length ? greenDays / dayVals.length : 0,
    tradingDays: dayVals.length,
    currentDayStreak: dayStreak, currentTradeStreak: tradeStreak,
    bestDayStreak: best, worstDayStreak: worst,
  }
}

export interface DayTotal { day: string; net: number; count: number; wins: number; losses: number; r: number }

export function dailyTotals(trades: Trade[], accounts: Map<string, Account>): Map<string, DayTotal> {
  const map = new Map<string, DayTotal>()
  for (const t of trades) {
    const k = dayKey(t.close_time ?? t.open_time)
    const d = map.get(k) ?? { day: k, net: 0, count: 0, wins: 0, losses: 0, r: 0 }
    const n = baseNet(t, accounts)
    d.net += n
    d.count++
    const o = outcome(n)
    if (o === 'win') d.wins++
    if (o === 'loss') d.losses++
    d.r += rMultiple(t) ?? 0
    map.set(k, d)
  }
  return map
}

/** 0–100 score from four ingredients; shown as a radar chart on the dashboard. */
export function flowScore(s: Stats) {
  const clamp = (v: number) => Math.max(0, Math.min(100, v))
  const parts = {
    'Win %': clamp(s.winRate * 100 / 0.6),
    'Profit factor': clamp(((isFinite(s.profitFactor) ? s.profitFactor : 3) / 2.5) * 100),
    'Avg win/loss': clamp(((isFinite(s.winLossRatio) ? s.winLossRatio : 3) / 2) * 100),
    'Consistency': clamp(s.dayWinRate * 100 / 0.6),
  }
  const vals = Object.values(parts)
  return { parts, score: s.count ? vals.reduce((a, b) => a + b, 0) / vals.length : 0 }
}

export interface Group { key: string; trades: Trade[]; stats: Stats }

export function groupBy(trades: Trade[], accounts: Map<string, Account>, keyFn: (t: Trade) => string | string[] | null): Group[] {
  const buckets = new Map<string, Trade[]>()
  for (const t of trades) {
    let keys = keyFn(t)
    if (keys == null) continue
    if (!Array.isArray(keys)) keys = [keys]
    for (const k of keys) {
      if (!k) continue
      const arr = buckets.get(k) ?? []
      arr.push(t)
      buckets.set(k, arr)
    }
  }
  return [...buckets.entries()].map(([key, ts]) => ({ key, trades: ts, stats: computeStats(ts, accounts) }))
}

/** Day a trade belongs to in the journal and calendar (the day it closed). */
export function tradeDay(t: Trade): string {
  return dayKey(t.close_time ?? t.open_time)
}

/** "Trade #2" = the second trade opened on its journal day. */
export function tradeNumber(t: Trade, all: Trade[]): number {
  const d = tradeDay(t)
  const same = all.filter((x) => tradeDay(x) === d).sort((a, b) => a.open_time.localeCompare(b.open_time) || a.created_at.localeCompare(b.created_at))
  return same.findIndex((x) => x.id === t.id) + 1
}
