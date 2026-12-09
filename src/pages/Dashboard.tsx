import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, Cell, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from 'recharts'
import { baseNet, computeStats, dailyTotals, flowScore } from '../lib/calc'
import { useData } from '../lib/data'
import { money, pct, pfText, plural, pnlColor, ratio , px } from '../lib/format'
import PnlCalendar from '../components/PnlCalendar'
import { Filters, PageHeader } from '../components/Layout'
import { Hint, StatCard } from '../components/ui'
import { HINTS } from '../lib/glossary'

const tip = { contentStyle: { background: '#161a25', border: '1px solid #272d3f', borderRadius: 10, fontSize: '0.75rem' }, labelStyle: { color: '#a3abc0' } }

function Donut({ value }: { value: number }) {
  // value 0..1 share of wins (by money)
  const r = 18, c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 48 48" className="hidden sm:block h-12 w-12 -rotate-90 shrink-0">
      <circle cx="24" cy="24" r={r} fill="none" stroke="#f2555a" strokeWidth="6" />
      <circle cx="24" cy="24" r={r} fill="none" stroke="#22c993" strokeWidth="6" strokeDasharray={`${c * value} ${c}`} />
    </svg>
  )
}

function Gauge({ wins, losses, be }: { wins: number; losses: number; be: number }) {
  const total = Math.max(1, wins + losses + be)
  const r = 20, c = Math.PI * r
  const w = (wins / total) * c, b = (be / total) * c
  return (
    <div className="hidden sm:block shrink-0 text-center">
      <svg viewBox="0 0 48 26" className="h-8 w-16">
        <path d="M4 24 A20 20 0 0 1 44 24" fill="none" stroke="#f2555a" strokeWidth="5" />
        <path d="M4 24 A20 20 0 0 1 44 24" fill="none" stroke="#7d869e" strokeWidth="5" strokeDasharray={`${w + b} ${c}`} />
        <path d="M4 24 A20 20 0 0 1 44 24" fill="none" stroke="#22c993" strokeWidth="5" strokeDasharray={`${w} ${c}`} />
      </svg>
      <div className="flex gap-1 text-[0.625rem] justify-center">
        <span className="text-win">{wins}</span><span className="text-ink-400">{be}</span><span className="text-loss">{losses}</span>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { filtered, accountMap, accounts, accountId, openTradeForm, trades } = useData()
  const s = useMemo(() => computeStats(filtered, accountMap), [filtered, accountMap])
  const score = flowScore(s)
  const equity = useMemo(() => {
    let run = 0
    return [...filtered].sort((a, b) => a.open_time.localeCompare(b.open_time)).map((t, i) => {
      run += baseNet(t, accountMap)
      return { i: i + 1, equity: Math.round(run * 100) / 100, date: new Date(t.open_time).toLocaleDateString('en-SG') }
    })
  }, [filtered, accountMap])
  const daily = useMemo(() => [...dailyTotals(filtered, accountMap).values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-30)
    .map((d) => ({ day: d.day.slice(5), net: Math.round(d.net * 100) / 100 })), [filtered, accountMap])
  const recent = useMemo(() => [...filtered].sort((a, b) => b.open_time.localeCompare(a.open_time)).slice(0, 8), [filtered])

  const startBal = accountId === 'all'
    ? accounts.reduce((sum, a) => sum + Number(a.starting_balance) * (Number(a.rate_to_base) || 1), 0)
    : Number(accountMap.get(accountId)?.starting_balance ?? 0) * (Number(accountMap.get(accountId)?.rate_to_base) || 1)
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const winShare = s.grossWin + Math.abs(s.grossLoss) ? s.grossWin / (s.grossWin + Math.abs(s.grossLoss)) : 0
  const avgTotal = s.avgWin + Math.abs(s.avgLoss)

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`${greet}! Here's how your trading is going.`}><Filters /></PageHeader>

      {!trades.length && (
        <div className="card p-6 mb-5 bg-gradient-to-br from-brand-soft to-ink-900 border-brand/30">
          <h2 className="text-lg font-semibold">Welcome to Flow 👋</h2>
          <ol className="text-sm text-ink-300 mt-2 space-y-1 list-decimal list-inside">
            <li>Go to <Link className="text-brand underline" to="/settings">Settings</Link> and add your broker accounts (IC Markets, Fusion Markets…).</li>
            <li>Add your setups in the <Link className="text-brand underline" to="/playbook">Playbook</Link>.</li>
            <li>Log your first trade with the <b>Add trade</b> button.</li>
          </ol>
          <button className="btn-primary mt-4" onClick={() => openTradeForm()}>Add your first trade</button>
        </div>
      )}

      <div className="grid grid-cols-2 xl:grid-cols-5 gap-3 mb-4">
        <StatCard label="Net P&L" hint={HINTS.net} value={money(s.net)} valueClass={pnlColor(s.net)} sub={plural(s.count, 'trade')} />
        <StatCard label="Trade win %" hint={HINTS.winRate} value={pct(s.winRate)}><Gauge wins={s.wins} losses={s.losses} be={s.breakeven} /></StatCard>
        <StatCard label="Profit factor" hint={HINTS.profitFactor} value={pfText(s)}><Donut value={winShare} /></StatCard>
        <StatCard label="Day win %" hint={HINTS.dayWin} value={pct(s.dayWinRate)} sub={plural(s.tradingDays, 'trading day')} />
        <div className="card p-4 col-span-2 xl:col-span-1">
          <div className="text-xs text-ink-400 font-medium flex items-center gap-1">Avg win / avg loss <Hint text={HINTS.winLoss} /></div>
          <div className="text-xl sm:text-2xl font-semibold mt-1">{s.wins && s.losses ? ratio(s.winLossRatio) : "—"}</div>
          <div className="flex h-1.5 rounded-full overflow-hidden mt-2 bg-ink-800">
            <div className="bg-win" style={{ width: `${avgTotal ? (s.avgWin / avgTotal) * 100 : 0}%` }} />
            <div className="bg-loss flex-1" style={{ opacity: avgTotal ? 1 : 0 }} />
          </div>
          <div className="flex justify-between text-xs mt-1"><span className="text-win">{money(s.avgWin)}</span><span className="text-loss">{money(s.avgLoss)}</span></div>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
        <StatCard label="Account balance" hint={HINTS.balance} value={money(startBal + s.net)} sub={startBal ? `Started at ${money(startBal)}` : 'Set starting balances in Settings'} />
        <StatCard label="Expectancy / trade" hint={HINTS.expectancy} value={money(s.expectancy)} valueClass={pnlColor(s.expectancy)} sub={s.avgR != null ? `Avg ${s.avgR.toFixed(2)}R` : undefined} />
        <StatCard label="Max drawdown" hint={HINTS.drawdown} value={money(s.maxDrawdown)} valueClass={s.maxDrawdown < 0 ? 'text-loss' : ''} sub={`Largest loss ${money(s.largestLoss)}`} />
        <div className="card p-4">
          <div className="text-xs text-ink-400 font-medium flex items-center gap-1">Current streak <Hint text={HINTS.streak} /></div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 mt-2">
            {[['Days', s.currentDayStreak], ['Trades', s.currentTradeStreak]].map(([l, v]) => (
              <div key={l} className="flex items-center gap-2">
                <div className={`h-10 w-10 rounded-full border-2 grid place-items-center font-semibold ${Number(v) > 0 ? 'border-win text-win' : Number(v) < 0 ? 'border-loss text-loss' : 'border-ink-600 text-ink-400'}`}>{Math.abs(Number(v))}</div>
                <div className="text-xs text-ink-400">{l}<br />{Number(v) > 0 ? 'winning' : Number(v) < 0 ? 'losing' : '—'}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid xl:grid-cols-[1fr_21.25rem] gap-4 mb-4">
        <PnlCalendar />
        <div className="grid gap-4">
          <div className="card p-4">
            <div className="flex justify-between items-center"><h3 className="font-semibold text-sm flex items-center gap-1">Flow score <Hint text={HINTS.score} /></h3><span className="text-xs text-ink-400">0–100</span></div>
            <div className="h-48">
              <ResponsiveContainer>
                <RadarChart data={Object.entries(score.parts).map(([k, v]) => ({ k, v: Math.round(v) }))} outerRadius="70%">
                  <PolarGrid stroke="#272d3f" />
                  <PolarAngleAxis dataKey="k" tick={{ fill: '#a3abc0', fontSize: '0.7rem' }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar isAnimationActive={false} dataKey="v" stroke="#7c5cff" fill="#7c5cff" fillOpacity={0.35} />
                  <Tooltip {...tip} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="text-center text-sm text-ink-400">Your Flow score: <b className="text-lg text-ink-100">{score.score.toFixed(1)}</b></div>
          </div>
          <div className="card p-4">
            <h3 className="font-semibold text-sm mb-2">Recent trades</h3>
            {recent.length ? (
              <ul className="divide-y divide-ink-800">
                {recent.map((t) => (
                  <li key={t.id}>
                    <Link to={`/trades/${t.id}`} className="flex items-center justify-between py-2 text-sm hover:text-white">
                      <span><b>{t.symbol}</b> <span className={t.side === 'long' ? 'text-win' : 'text-loss'}>{t.side}</span>
                        <span className="text-ink-400 text-xs ml-2">{new Date(t.open_time).toLocaleDateString('en-SG')}</span></span>
                      <span className={pnlColor(baseNet(t, accountMap))}>{money(baseNet(t, accountMap))}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-400">No trades yet.</p>}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card p-4">
          <h3 className="font-semibold text-sm mb-3">Cumulative P&L</h3>
          <div className="h-60">
            <ResponsiveContainer>
              <AreaChart data={equity} margin={{ left: 0, right: 8, top: 4 }}>
                <defs>
                  <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7c5cff" stopOpacity={0.5} /><stop offset="100%" stopColor="#7c5cff" stopOpacity={0} /></linearGradient>
                </defs>
                <XAxis dataKey="i" tick={{ fill: '#7d869e', fontSize: '0.7rem' }} stroke="#272d3f" />
                <YAxis tick={{ fill: '#7d869e', fontSize: '0.7rem' }} stroke="#272d3f" width={px(60)} />
                <ReferenceLine y={0} stroke="#3a4259" />
                <Tooltip {...tip} formatter={(v) => money(Number(v))} labelFormatter={(i) => `Trade #${i}`} />
                <Area isAnimationActive={false} type="monotone" dataKey="equity" stroke="#7c5cff" strokeWidth={2} fill="url(#eq)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-4">
          <h3 className="font-semibold text-sm mb-3">Daily net P&L <span className="text-ink-400 font-normal">(last 30 trading days)</span></h3>
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={daily} margin={{ left: 0, right: 8, top: 4 }}>
                <XAxis dataKey="day" tick={{ fill: '#7d869e', fontSize: '0.7rem' }} stroke="#272d3f" />
                <YAxis tick={{ fill: '#7d869e', fontSize: '0.7rem' }} stroke="#272d3f" width={px(60)} />
                <ReferenceLine y={0} stroke="#3a4259" />
                <Tooltip {...tip} formatter={(v) => money(Number(v))} cursor={{ fill: '#1c2130' }} />
                <Bar isAnimationActive={false} dataKey="net" radius={[4, 4, 0, 0]}>
                  {daily.map((d) => <Cell key={d.day} fill={d.net >= 0 ? '#22c993' : '#f2555a'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </>
  )
}
