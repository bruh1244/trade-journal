import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { baseNet, computeStats, outcome, rMultiple } from '../lib/calc'
import { useData } from '../lib/data'
import { duration, money, pct, pnlColor } from '../lib/format'
import { Filters, PageHeader } from '../components/Layout'
import { Empty, Stars } from '../components/ui'

export default function Trades() {
  const { filtered, accountMap, setups, openTradeForm } = useData()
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
      </div>

      {!rows.length ? (
        <Empty title="No trades match">
          <button className="btn-primary mt-3" onClick={() => openTradeForm()}>Add a trade</button>
        </Empty>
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
