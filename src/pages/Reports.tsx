import { useMemo, useState } from 'react'
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { groupBy, SESSIONS, type Group } from '../lib/calc'
import { useData } from '../lib/data'
import { money, pct, pnlColor, ratio } from '../lib/format'
import type { Trade } from '../lib/types'
import { Filters, PageHeader } from '../components/Layout'
import { Empty } from '../components/ui'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

type Dim = { key: string; label: string; fn: (t: Trade) => string | string[] | null; order?: string[] }

export default function Reports() {
  const { filtered, accountMap, setups } = useData()
  const setupName = useMemo(() => new Map(setups.map((s) => [s.id, s.name])), [setups])
  const dims: Dim[] = [
    { key: 'symbol', label: 'Pair', fn: (t) => t.symbol },
    { key: 'session', label: 'Session', fn: (t) => t.session, order: SESSIONS },
    { key: 'weekday', label: 'Day of week', fn: (t) => WEEKDAYS[new Date(t.open_time).getDay()], order: WEEKDAYS },
    { key: 'hour', label: 'Hour opened', fn: (t) => String(new Date(t.open_time).getHours()).padStart(2, '0') + ':00' },
    { key: 'setup', label: 'Setup', fn: (t) => (t.setup_id ? setupName.get(t.setup_id) ?? 'Unknown' : 'No setup') },
    { key: 'side', label: 'Long vs short', fn: (t) => t.side },
    { key: 'emotion', label: 'Feeling before', fn: (t) => (t.emotions_before.length ? t.emotions_before : ['Not logged']) },
    { key: 'mistake', label: 'Mistakes', fn: (t) => (t.mistakes.length ? t.mistakes : ['Not logged']) },
    { key: 'rating', label: 'Trade rating', fn: (t) => (t.rating ? '★'.repeat(t.rating) : 'Unrated') },
    { key: 'account', label: 'Account', fn: (t) => (t.account_id ? accountMap.get(t.account_id)?.name ?? '—' : 'No account') },
    { key: 'tag', label: 'Tags', fn: (t) => t.tags },
  ]
  const [dimKey, setDimKey] = useState('symbol')
  const dim = dims.find((d) => d.key === dimKey)!

  const groups: Group[] = useMemo(() => {
    const g = groupBy(filtered, accountMap, dim.fn)
    if (dim.order) return g.sort((a, b) => dim.order!.indexOf(a.key) - dim.order!.indexOf(b.key))
    if (dim.key === 'hour') return g.sort((a, b) => a.key.localeCompare(b.key))
    return g.sort((a, b) => b.stats.net - a.stats.net)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, accountMap, dimKey, setupName])

  const chart = groups.map((g) => ({ name: g.key, net: Math.round(g.stats.net * 100) / 100 }))
  const best = [...groups].sort((a, b) => b.stats.net - a.stats.net)[0]
  const worst = [...groups].sort((a, b) => a.stats.net - b.stats.net)[0]

  return (
    <>
      <PageHeader title="Reports" subtitle="Find out what makes — and loses — you money."><Filters /></PageHeader>
      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-4 -mx-1 px-1">
        {dims.map((d) => (
          <button key={d.key} onClick={() => setDimKey(d.key)} className={`chip !px-3 !py-1.5 !text-sm whitespace-nowrap cursor-pointer border ${d.key === dimKey ? 'bg-brand-soft text-[#c9bcff] border-brand/50' : 'border-ink-700 text-ink-400 hover:text-ink-100'}`}>{d.label}</button>
        ))}
      </div>
      {!groups.length ? <Empty title="No trades in this range yet" /> : (
        <>
          {groups.length > 1 && (
            <div className="grid sm:grid-cols-2 gap-3 mb-4">
              <div className="card p-4"><div className="text-xs text-ink-400">Best {dim.label.toLowerCase()}</div><div className="text-lg font-semibold mt-1">{best.key} <span className={pnlColor(best.stats.net)}>{money(best.stats.net, undefined, { sign: true })}</span></div></div>
              <div className="card p-4"><div className="text-xs text-ink-400">Worst {dim.label.toLowerCase()}</div><div className="text-lg font-semibold mt-1">{worst.key} <span className={pnlColor(worst.stats.net)}>{money(worst.stats.net, undefined, { sign: true })}</span></div></div>
            </div>
          )}
          <div className="card p-4 mb-4">
            <h3 className="font-semibold text-sm mb-3">Net P&L by {dim.label.toLowerCase()}</h3>
            <div style={{ height: Math.max(220, Math.min(chart.length, 20) * 30) }}>
              <ResponsiveContainer>
                <BarChart data={chart.slice(0, 20)} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <XAxis type="number" tick={{ fill: '#7d869e', fontSize: 11 }} stroke="#272d3f" />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fill: '#a3abc0', fontSize: 12 }} stroke="#272d3f" />
                  <ReferenceLine x={0} stroke="#3a4259" />
                  <Tooltip contentStyle={{ background: '#161a25', border: '1px solid #272d3f', borderRadius: 10, fontSize: 12 }} formatter={(v) => money(Number(v))} cursor={{ fill: '#1c2130' }} />
                  <Bar isAnimationActive={false} dataKey="net" radius={[0, 4, 4, 0]}>{chart.slice(0, 20).map((d) => <Cell key={d.name} fill={d.net >= 0 ? '#22c993' : '#f2555a'} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-ink-400 border-b border-ink-800">
                <tr className="[&>th]:px-3 [&>th]:py-3 [&>th]:text-left [&>th]:font-medium">
                  <th>{dim.label}</th><th>Trades</th><th>Win %</th><th>Profit factor</th><th>Avg win</th><th>Avg loss</th><th>Expectancy</th><th className="!text-right">Net P&L</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.key} className="border-b border-ink-800/60 last:border-0 [&>td]:px-3 [&>td]:py-2.5">
                    <td className="font-medium whitespace-nowrap">{g.key}</td>
                    <td>{g.stats.count}</td>
                    <td>{pct(g.stats.winRate)}</td>
                    <td>{ratio(g.stats.profitFactor)}</td>
                    <td className="text-win">{money(g.stats.avgWin)}</td>
                    <td className="text-loss">{money(g.stats.avgLoss)}</td>
                    <td className={pnlColor(g.stats.expectancy)}>{money(g.stats.expectancy)}</td>
                    <td className={`text-right font-semibold ${pnlColor(g.stats.net)}`}>{money(g.stats.net, undefined, { sign: true })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
