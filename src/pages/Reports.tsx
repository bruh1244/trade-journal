import { useMemo, useState } from 'react'
import { ChevronDown, Lightbulb } from 'lucide-react'
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { groupBy, SESSIONS, type Group, type Stats } from '../lib/calc'
import { useData } from '../lib/data'
import { HINTS } from '../lib/glossary'
import { money, pct, pfText, pnlColor , px } from '../lib/format'
import type { Trade } from '../lib/types'
import { Filters, PageHeader } from '../components/Layout'
import { Empty, Hint } from '../components/ui'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOLD = ['Under 15 min', '15 min – 1 h', '1 – 4 h', '4 h – 1 day', 'Over 1 day']
const SMALL = 5

type Dim = { key: string; label: string; noun: string; fn: (t: Trade) => string | string[] | null; order?: string[]; empty: string }

function holdBucket(t: Trade): string | null {
  if (!t.close_time) return null
  const m = (new Date(t.close_time).getTime() - new Date(t.open_time).getTime()) / 60000
  return m < 15 ? HOLD[0] : m < 60 ? HOLD[1] : m < 240 ? HOLD[2] : m < 1440 ? HOLD[3] : HOLD[4]
}

function SampleBadge({ n }: { n: number }) {
  return n < SMALL ? <span className="chip bg-amber-400/10 text-amber-300 ml-1.5" title="Too few trades to be sure — keep logging">only {n}</span> : null
}

export default function Reports() {
  const { filtered, accountMap, setups } = useData()
  const setupName = useMemo(() => new Map(setups.map((s) => [s.id, s.name])), [setups])
  const dims: Dim[] = [
    { key: 'symbol', label: 'Pair', noun: 'pair', fn: (t) => t.symbol, empty: '' },
    { key: 'session', label: 'Session', noun: 'session', fn: (t) => t.session, order: SESSIONS, empty: '' },
    { key: 'weekday', label: 'Day of week', noun: 'day', fn: (t) => WEEKDAYS[(new Date(t.open_time).getDay() + 6) % 7], order: WEEKDAYS, empty: '' },
    { key: 'hour', label: 'Time of day', noun: 'hour', fn: (t) => { const h = new Date(t.open_time).getHours(); return `${String(h).padStart(2, '0')}:00–${String((h + 1) % 24).padStart(2, '0')}:00` }, empty: '' },
    { key: 'hold', label: 'Holding time', noun: 'holding time', fn: holdBucket, order: HOLD, empty: 'Add close times to your trades to see this.' },
    { key: 'setup', label: 'Setup', noun: 'setup', fn: (t) => (t.setup_id ? setupName.get(t.setup_id) ?? 'Deleted setup' : 'No setup'), empty: '' },
    { key: 'side', label: 'Long vs short', noun: 'direction', fn: (t) => (t.side === 'long' ? 'Long' : 'Short'), empty: '' },
    { key: 'emotion', label: 'Feeling before', noun: 'feeling', fn: (t) => (t.emotions_before.length ? t.emotions_before : null), empty: 'Pick how you felt before each trade in the Add trade form.' },
    { key: 'emotionAfter', label: 'Feeling after', noun: 'feeling', fn: (t) => (t.emotions_after.length ? t.emotions_after : null), empty: 'Pick how you felt after each trade in the Add trade form.' },
    { key: 'mistake', label: 'Mistakes', noun: 'mistake', fn: (t) => (t.mistakes.length ? t.mistakes : null), empty: 'Tick your mistakes (or "No mistakes") in the Add trade form.' },
    { key: 'rating', label: 'Trade rating', noun: 'rating', fn: (t) => (t.rating ? '★'.repeat(t.rating) : null), empty: 'Give your trades a star rating to see this.' },
    { key: 'account', label: 'Account', noun: 'account', fn: (t) => (t.account_id ? accountMap.get(t.account_id)?.name ?? 'Deleted account' : 'No account'), empty: '' },
    { key: 'tag', label: 'Tags', noun: 'tag', fn: (t) => (t.tags.length ? t.tags : null), empty: 'Add tags to your trades to see this.' },
  ]
  const [dimKey, setDimKey] = useState('symbol')
  const [help, setHelp] = useState(false)
  const dim = dims.find((d) => d.key === dimKey)!

  const groups: Group[] = useMemo(() => {
    const g = groupBy(filtered, accountMap, dim.fn)
    if (dim.order) return g.sort((a, b) => dim.order!.indexOf(a.key) - dim.order!.indexOf(b.key))
    if (dim.key === 'hour' || dim.key === 'rating') return g.sort((a, b) => a.key.localeCompare(b.key))
    return g.sort((a, b) => b.stats.net - a.stats.net)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, accountMap, dimKey, setupName])

  const chart = groups.slice(0, 24).map((g) => ({ name: g.key, net: Math.round(g.stats.net * 100) / 100 }))
  // Best / worst only among groups with enough trades (fall back to all if none qualify).
  const reliable = groups.filter((g) => g.stats.count >= 3)
  const pool = reliable.length >= 2 ? reliable : groups
  const best = [...pool].sort((a, b) => b.stats.net - a.stats.net)[0]
  const worst = [...pool].sort((a, b) => a.stats.net - b.stats.net)[0]

  const cols: { label: string; hint: string; cell: (s: Stats) => React.ReactNode; cls?: (s: Stats) => string }[] = [
    { label: 'Trades', hint: HINTS.trades, cell: (s) => s.count },
    { label: 'Win %', hint: HINTS.winRate, cell: (s) => (s.wins + s.losses ? pct(s.winRate, 0) : '—') },
    { label: 'Profit factor', hint: HINTS.profitFactor, cell: pfText },
    { label: 'Avg win', hint: HINTS.avgWin, cell: (s) => (s.wins ? money(s.avgWin) : '—'), cls: (s) => (s.wins ? 'text-win' : 'text-ink-600') },
    { label: 'Avg loss', hint: HINTS.avgLoss, cell: (s) => (s.losses ? money(s.avgLoss) : '—'), cls: (s) => (s.losses ? 'text-loss' : 'text-ink-600') },
    { label: 'Expectancy', hint: HINTS.expectancy, cell: (s) => money(s.expectancy), cls: (s) => pnlColor(s.expectancy) },
  ]

  return (
    <>
      <PageHeader title="Reports" subtitle="Find out what makes — and loses — you money."><Filters /></PageHeader>

      <div className="card mb-4">
        <button className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium cursor-pointer" onClick={() => setHelp((h) => !h)}>
          <span>📖 What do these numbers mean?</span><ChevronDown size={16} className={`transition ${help ? 'rotate-180' : ''}`} />
        </button>
        {help && (
          <dl className="px-4 pb-4 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {[HINTS.net, HINTS.winRate, HINTS.profitFactor, HINTS.avgWin, HINTS.avgLoss, HINTS.expectancy, HINTS.r, `"only N" badge: fewer than ${SMALL} trades in that group — too few to trust yet, keep logging.`].map((h) => {
              const [term, ...rest] = h.split(': ')
              return <div key={h}><dt className="font-semibold inline">{term}: </dt><dd className="inline text-ink-300">{rest.join(': ')}</dd></div>
            })}
          </dl>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-4 -mx-1 px-1">
        {dims.map((d) => (
          <button key={d.key} onClick={() => setDimKey(d.key)} className={`chip !px-3 !py-1.5 !text-sm whitespace-nowrap cursor-pointer border ${d.key === dimKey ? 'bg-brand-soft text-[#c9bcff] border-brand/50' : 'border-ink-700 text-ink-400 hover:text-ink-100'}`}>{d.label}</button>
        ))}
      </div>

      {!filtered.length ? <Empty title="No trades in this date range yet" /> : !groups.length ? <Empty title={`Nothing to show for ${dim.label.toLowerCase()} yet`}>{dim.empty}</Empty> : (
        <>
          {groups.length > 1 && best && worst && best.key !== worst.key && (
            <div className="card p-4 mb-4 flex gap-3 items-start bg-gradient-to-r from-brand-soft/50 to-ink-900">
              <Lightbulb size={20} className="text-amber-300 shrink-0 mt-0.5" />
              <div className="text-sm leading-relaxed">
                Your most profitable {dim.noun} is <b>{best.key}</b> ({money(best.stats.net, undefined, { sign: true })}, {pct(best.stats.winRate, 0)} win rate over {best.stats.count} trade{best.stats.count > 1 ? 's' : ''}).{' '}
                {worst.stats.net < 0 ? <>Your weakest is <b>{worst.key}</b> ({money(worst.stats.net, undefined, { sign: true })} over {worst.stats.count} trade{worst.stats.count > 1 ? 's' : ''}) — worth a closer look.</> : <>Every {dim.noun} is profitable so far.</>}
                {pool !== reliable && <span className="text-ink-400"> Based on very few trades, so treat this as a first hint.</span>}
              </div>
            </div>
          )}

          <div className="card p-4 mb-4">
            <h3 className="font-semibold text-sm mb-3">Net P&L by {dim.label.toLowerCase()} {dim.key === 'hour' && <span className="text-ink-400 font-normal">(your local time)</span>}</h3>
            <div style={{ height: `${Math.max(9, chart.length * 2.4 + 2)}rem` }}>
              <ResponsiveContainer>
                <BarChart data={chart} layout="vertical" margin={{ left: 4, right: 16 }}>
                  <XAxis type="number" tick={{ fill: '#7d869e', fontSize: '0.7rem' }} stroke="#272d3f" tickFormatter={(v) => money(Number(v), undefined, { compact: true })} />
                  <YAxis type="category" dataKey="name" width={px(112)} tick={{ fill: '#a3abc0', fontSize: '0.75rem' }} stroke="#272d3f" />
                  <ReferenceLine x={0} stroke="#3a4259" />
                  <Tooltip contentStyle={{ background: '#161a25', border: '1px solid #272d3f', borderRadius: 10, fontSize: '0.75rem' }} formatter={(v) => [money(Number(v)), 'Net P&L']} cursor={{ fill: '#1c2130' }} />
                  <Bar isAnimationActive={false} dataKey="net" maxBarSize={26} radius={[0, 4, 4, 0]}>{chart.map((d) => <Cell key={d.name} fill={d.net >= 0 ? '#22c993' : '#f2555a'} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Phone: cards */}
          <div className="md:hidden space-y-2">
            {groups.map((g) => (
              <div key={g.key} className="card p-3">
                <div className="flex justify-between items-center mb-2">
                  <div className="font-semibold">{g.key}<SampleBadge n={g.stats.count} /></div>
                  <div className={`font-semibold ${pnlColor(g.stats.net)}`}>{money(g.stats.net, undefined, { sign: true })}</div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {cols.map((c) => (
                    <div key={c.label} className="rounded-md bg-ink-850 py-1.5">
                      <div className="text-[0.625rem] text-ink-400">{c.label}</div>
                      <div className={`text-xs font-semibold ${c.cls?.(g.stats) ?? ''}`}>{c.cell(g.stats)}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {/* Desktop: table */}
          <div className="hidden md:block card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-ink-400 border-b border-ink-800">
                <tr className="[&>th]:px-3 [&>th]:py-3 [&>th]:text-left [&>th]:font-medium">
                  <th>{dim.label}</th>
                  {cols.map((c) => <th key={c.label}><span className="inline-flex items-center gap-1">{c.label}<Hint text={c.hint} /></span></th>)}
                  <th className="!text-right"><span className="inline-flex items-center gap-1">Net P&L<Hint text={HINTS.net} /></span></th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.key} className="border-b border-ink-800/60 last:border-0 [&>td]:px-3 [&>td]:py-2.5">
                    <td className="font-medium whitespace-nowrap">{g.key}<SampleBadge n={g.stats.count} /></td>
                    {cols.map((c) => <td key={c.label} className={c.cls?.(g.stats) ?? ''}>{c.cell(g.stats)}</td>)}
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
