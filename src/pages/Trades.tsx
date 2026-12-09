import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, CheckCircle2, LayoutGrid, List } from 'lucide-react'
import { format } from 'date-fns'
import DaySection from '../components/DaySection'
import { supabase } from '../lib/supabase'
import type { DailyJournal } from '../lib/types'
import { baseNet, computeStats, dayKey, outcome, rMultiple, tradeDay } from '../lib/calc'
import { X } from 'lucide-react'
import { useCovers, type CoverPref } from '../lib/useCovers'
import TradeCard from '../components/TradeCard'
import { useData } from '../lib/data'
import { duration, money, pct, pnlColor } from '../lib/format'
import { Filters, PageHeader } from '../components/Layout'
import { Empty, Stars } from '../components/ui'

export default function Trades() {
  const { filtered, accountMap, setups, openTradeForm, trades } = useData()
  type View = 'days' | 'gallery' | 'table'
  const [params] = useSearchParams()
  const focusDay = params.get('day')
  const [view, setView] = useState<View>(() => (focusDay ? 'days' : (localStorage.getItem('flow.tradesView2') as View) ?? 'days'))
  const [journals, setJournals] = useState<Map<string, DailyJournal>>(new Map())
  const [dayLimit, setDayLimit] = useState(10)
  const [pref, setPref] = useState<CoverPref>(() => (localStorage.getItem('flow.cover2') as CoverPref) ?? 'm5')
  const [limit, setLimit] = useState(48)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [q, setQ] = useState('')
  const [result, setResult] = useState<'all' | 'win' | 'loss' | 'be'>('all')
  const [side, setSide] = useState<'all' | 'long' | 'short'>('all')
  const [setup, setSetup] = useState('all')
  const navigate = useNavigate()
  const setupMap = useMemo(() => new Map(setups.map((s) => [s.id, s])), [setups])

  const rows = useMemo(() => filtered
    .filter((t) => !q || t.symbol.includes(q.toUpperCase()) || t.tags.some((x) => x.toLowerCase().includes(q.toLowerCase())) || (t.notes ?? '').toLowerCase().includes(q.toLowerCase()))
    .filter((t) => result === 'all' || outcome(baseNet(t, accountMap)) === result)
    .filter((t) => side === 'all' || t.side === side)
    .filter((t) => setup === 'all' || (setup === 'none' ? !t.setup_id : t.setup_id === setup))
    .filter((t) => { const d = dayKey(t.open_time); return (!from || d >= from) && (!to || d <= to) })
    .sort((a, b) => b.open_time.localeCompare(a.open_time)), [filtered, q, result, side, setup, accountMap, from, to])
  const s = computeStats(rows, accountMap)
  const shown = rows.slice(0, limit)

  useEffect(() => {
    supabase.from('daily_journals').select('*').order('day', { ascending: false }).then(({ data }) => setJournals(new Map((data ?? []).map((j) => [j.day, j as DailyJournal]))))
  }, [])

  // Days view: every day with trades (after filters) plus days that only have a journal entry, newest first.
  const filtersOn = !!(q || result !== 'all' || side !== 'all' || setup !== 'all')
  const allDays = useMemo(() => {
    const byDay = new Map<string, typeof rows>()
    for (const t of rows) { const k = tradeDay(t); byDay.set(k, [...(byDay.get(k) ?? []), t]) }
    for (const list of byDay.values()) list.sort((a, b) => a.open_time.localeCompare(b.open_time) || a.created_at.localeCompare(b.created_at))
    const keys = new Set(byDay.keys())
    if (!filtersOn) {
      for (const d of journals.keys()) if ((!from || d >= from) && (!to || d <= to)) keys.add(d)
      keys.add(format(new Date(), 'yyyy-MM-dd'))
    }
    if (focusDay) keys.add(focusDay)
    return [...keys].sort((a, b) => b.localeCompare(a)).map((d) => ({ day: d, trades: byDay.get(d) ?? [] }))
  }, [rows, journals, filtersOn, from, to, focusDay])
  const focusIndex = focusDay ? allDays.findIndex((d) => d.day === focusDay) : -1
  const days = allDays.slice(0, Math.max(dayLimit, focusIndex + 1))
  useEffect(() => {
    if (focusDay && view === 'days') setTimeout(() => document.getElementById(`day-${focusDay}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
  }, [focusDay, view])

  const coverTrades = view === 'gallery' ? shown : view === 'days' ? days.flatMap((d) => d.trades) : []
  const { covers } = useCovers(coverTrades, view === 'days' ? 'm5' : pref, trades)

  return (
    <>
      <PageHeader title="Journal" subtitle={`${rows.length} trade${rows.length === 1 ? '' : 's'} · ${money(s.net, undefined, { sign: true })} · ${pct(s.winRate)} win rate`}>
        <div className="flex flex-wrap gap-2">
          <div className="flex flex-wrap gap-2">
          {view === 'gallery' && (
            <select className="field !w-auto" value={pref} onChange={(e) => { setPref(e.target.value as CoverPref); localStorage.setItem('flow.cover2', e.target.value) }} aria-label="Card picture">
              <option value="h4">Show 4H chart</option><option value="h1">Show 1H chart</option><option value="m15">Show 15m chart</option><option value="m5">Show 5m chart</option><option value="result">Show result screenshot</option>
            </select>
          )}
          <div className="flex rounded-lg border border-ink-700 p-0.5">
            {([['days', CalendarDays, 'By day'], ['gallery', LayoutGrid, 'Gallery'], ['table', List, 'Table']] as const).map(([k, Icon, label]) => (
              <button key={k} onClick={() => { setView(k); localStorage.setItem('flow.tradesView2', k) }} aria-label={label} title={label}
                className={`rounded-md px-2.5 py-1.5 cursor-pointer flex items-center gap-1.5 text-sm ${view === k ? 'bg-ink-700 text-ink-100' : 'text-ink-400'}`}><Icon size={16} /><span className="hidden xl:inline">{label}</span></button>
            ))}
            </div>
          </div>
          <Filters />
        </div>
      </PageHeader>
      <div className="card p-2.5 flex flex-wrap items-center gap-2 mb-4">
        <input className="field !w-auto flex-1 min-w-48" placeholder="Search pair, tag or note" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field !w-auto" value={result} onChange={(e) => setResult(e.target.value as typeof result)}>
          <option value="all">All results</option><option value="win">Wins</option><option value="loss">Losses</option><option value="be">Breakeven</option>
        </select>
        <select className="field !w-auto" value={side} onChange={(e) => setSide(e.target.value as typeof side)}>
          <option value="all">Long & short</option><option value="long">Long</option><option value="short">Short</option>
        </select>
        <select className="field !w-auto" value={setup} onChange={(e) => setSetup(e.target.value)}>
          <option value="all">All setups</option><option value="none">No setup</option>
          {setups.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <div className="flex items-center gap-1.5">
          <input type="date" className="field !w-auto" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" title="From date" />
          <span className="text-ink-400 text-sm">to</span>
          <input type="date" className="field !w-auto" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" title="To date" />
          {(from || to) && <button className="btn-ghost !p-1.5" onClick={() => { setFrom(''); setTo('') }} aria-label="Clear dates"><X size={16} /></button>}
        </div>
      </div>

      {view === 'days' ? (
        <div className="space-y-4">
          {days.map((d) => (
            <DaySection key={d.day} day={d.day} trades={d.trades} entry={journals.get(d.day)} covers={covers} highlight={d.day === focusDay}
              onSaved={(j) => setJournals((m) => new Map(m).set(j.day, j))}
              onDeleted={(d) => setJournals((m) => { const n = new Map(m); n.delete(d); return n })} />
          ))}
          {allDays.length > days.length && <div className="text-center"><button className="btn-outline" onClick={() => setDayLimit((l) => l + 10)}>Show earlier days</button></div>}
          {!days.length && <Empty title="No trades match these filters" />}
        </div>
      ) : !rows.length ? (
        <Empty title="No trades match">
          <button className="btn-primary mt-3" onClick={() => openTradeForm()}>Add a trade</button>
        </Empty>
      ) : view === 'gallery' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3">
            {shown.map((t) => <TradeCard key={t.id} t={t} cover={covers.get(t.id)} />)}
          </div>
          {rows.length > limit && <div className="text-center"><button className="btn-outline" onClick={() => setLimit((l) => l + 36)}>Show more trades</button></div>}
        </div>
      ) : (
        <>
          {/* Phone: cards */}
          <div className="md:hidden space-y-2">
            {rows.map((t) => {
              const n = baseNet(t, accountMap)
              return (
                <Link key={t.id} to={`/trades/${t.id}`} className="card p-3 flex items-center justify-between">
                  <div>
                    <div className="font-semibold">{t.symbol} <span className={`text-xs ${t.side === 'long' ? 'text-win' : 'text-loss'}`}>{t.side.toUpperCase()}</span></div>
                    <div className="text-xs text-ink-400">{new Date(t.open_time).toLocaleString('en-SG', { dateStyle: 'medium', timeStyle: 'short' })} · {t.session ?? ''}</div>
                    {t.setup_id && <div className="text-xs text-ink-300 mt-0.5">{setupMap.get(t.setup_id)?.name}</div>}
                  </div>
                  <div className="text-right">
                    <div className={`font-semibold ${pnlColor(n)}`}>{money(n, undefined, { sign: true })}</div>
                    <div className="text-xs text-ink-400">{t.pips != null ? `${t.pips} pips` : ''}</div>
                  </div>
                </Link>
              )
            })}
          </div>
          {/* Desktop: table */}
          <div className="hidden md:block card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-ink-400 border-b border-ink-800">
                <tr className="[&>th]:px-3 [&>th]:py-3 [&>th]:text-left [&>th]:font-medium">
                  <th>Open date</th><th>Symbol</th><th>Side</th><th>Account</th><th>Setup</th><th>Lots</th><th>Pips</th><th>R</th><th>Duration</th><th>Rating</th><th className="!text-right">Net P&L</th><th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => {
                  const n = baseNet(t, accountMap), r = rMultiple(t)
                  return (
                    <tr key={t.id} onClick={() => navigate(`/trades/${t.id}`)} className="border-b border-ink-800/60 last:border-0 hover:bg-ink-850 cursor-pointer [&>td]:px-3 [&>td]:py-2.5">
                      <td className="text-ink-300 whitespace-nowrap">{new Date(t.open_time).toLocaleString('en-SG', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                      <td className="font-semibold">{t.symbol}</td>
                      <td><span className={`chip ${t.side === 'long' ? 'bg-win-soft text-win' : 'bg-loss-soft text-loss'}`}>{t.side.toUpperCase()}</span></td>
                      <td className="text-ink-300">{t.account_id ? accountMap.get(t.account_id)?.name : '—'}</td>
                      <td>{t.setup_id ? <span className="chip" style={{ background: setupMap.get(t.setup_id)?.color + '33', color: setupMap.get(t.setup_id)?.color }}>{setupMap.get(t.setup_id)?.name}</span> : <span className="text-ink-600">—</span>}</td>
                      <td>{t.size ?? '—'}</td>
                      <td className={pnlColor(Number(t.pips ?? 0))}>{t.pips ?? '—'}</td>
                      <td>{r != null ? r.toFixed(2) + 'R' : '—'}</td>
                      <td className="text-ink-300">{duration(t.open_time, t.close_time)}</td>
                      <td><Stars value={t.rating ?? 0} size={13} /></td>
                      <td className={`text-right font-semibold ${pnlColor(n)}`}>{money(n, undefined, { sign: true })}</td>
                      <td>{t.reviewed && <CheckCircle2 size={16} className="text-brand" aria-label="Reviewed" />}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
