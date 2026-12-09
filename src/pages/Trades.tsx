import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, LayoutGrid, List } from 'lucide-react'
import { baseNet, computeStats, dayKey, outcome, rMultiple } from '../lib/calc'
import { useCovers, type CoverPref } from '../lib/useCovers'
import TradeCard from '../components/TradeCard'
import { useData } from '../lib/data'
import { duration, money, pct, pnlColor } from '../lib/format'
import { Filters, PageHeader } from '../components/Layout'
import { Empty, Stars } from '../components/ui'

export default function Trades() {
  const { filtered, accountMap, setups, openTradeForm, trades } = useData()
  const [view, setView] = useState<'gallery' | 'table'>(() => (localStorage.getItem('flow.tradesView') as 'gallery' | 'table') ?? 'gallery')
  const [pref, setPref] = useState<CoverPref>(() => (localStorage.getItem('flow.cover') as CoverPref) ?? 'ltf')
  const [limit, setLimit] = useState(36)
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
    .sort((a, b) => b.open_time.localeCompare(a.open_time)), [filtered, q, result, side, setup, accountMap])
  const s = computeStats(rows, accountMap)
  const shown = rows.slice(0, limit)
  const { covers } = useCovers(view === 'gallery' ? shown : [], pref, trades)
  const days = useMemo(() => {
    const out: { day: string; trades: typeof rows }[] = []
    for (const t of shown) {
      const k = dayKey(t.open_time)
      if (out.at(-1)?.day === k) out.at(-1)!.trades.push(t)
      else out.push({ day: k, trades: [t] })
    }
    return out
  }, [shown])

  return (
    <>
      <PageHeader title="Trades" subtitle={`${rows.length} trades · ${money(s.net, undefined, { sign: true })} · ${pct(s.winRate)} win rate`}><Filters /></PageHeader>
      <div className="flex flex-wrap gap-2 mb-4">
        <input className="field !w-full sm:!w-56" placeholder="Search pair, tag or note" value={q} onChange={(e) => setQ(e.target.value)} />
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
        <div className="flex gap-2 sm:ml-auto">
          {view === 'gallery' && (
            <select className="field !w-auto" value={pref} onChange={(e) => { setPref(e.target.value as CoverPref); localStorage.setItem('flow.cover', e.target.value) }} aria-label="Card picture">
              <option value="htf">Show HTF chart</option><option value="mtf">Show MTF chart</option><option value="ltf">Show LTF chart</option><option value="result">Show result screenshot</option>
            </select>
          )}
          <div className="flex rounded-lg border border-ink-700 p-0.5">
            {([['gallery', LayoutGrid, 'Gallery'], ['table', List, 'Table']] as const).map(([k, Icon, label]) => (
              <button key={k} onClick={() => { setView(k); localStorage.setItem('flow.tradesView', k) }} aria-label={label}
                className={`rounded-md px-2.5 py-1.5 cursor-pointer ${view === k ? 'bg-ink-700 text-ink-100' : 'text-ink-400'}`}><Icon size={16} /></button>
            ))}
          </div>
        </div>
      </div>

      {!rows.length ? (
        <Empty title="No trades match">
          <button className="btn-primary mt-3" onClick={() => openTradeForm()}>Add a trade</button>
        </Empty>
      ) : view === 'gallery' ? (
        <div className="space-y-6">
          {days.map(({ day, trades: dts }) => {
            const ds = computeStats(dts, accountMap)
            return (
              <section key={day}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5 border-b border-ink-800 pb-2">
                  <h2 className="font-semibold">{new Date(day + 'T00:00').toLocaleDateString('en-SG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>
                  <div className="flex gap-3 text-sm">
                    <span className="text-ink-400">{ds.count} trade{ds.count > 1 ? 's' : ''}</span>
                    <span className="text-ink-400">{pct(ds.winRate, 0)} win</span>
                    <span className={`font-semibold ${pnlColor(ds.net)}`}>{money(ds.net, undefined, { sign: true })}</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
                  {dts.map((t) => <TradeCard key={t.id} t={t} cover={covers.get(t.id)} />)}
                </div>
              </section>
            )
          })}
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
