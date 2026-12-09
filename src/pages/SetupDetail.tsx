import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Pencil, Trash2 } from 'lucide-react'
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { baseNet, computeStats, groupBy } from '../lib/calc'
import { useData } from '../lib/data'
import { money, pct, pfText, plural, pnlColor , px } from '../lib/format'
import { supabase, SCREENSHOT_BUCKET } from '../lib/supabase'
import { signUrls } from '../lib/screenshots'
import { useCovers } from '../lib/useCovers'
import { setupRules } from '../lib/types'
import TradeCard from '../components/TradeCard'
import SetupForm from '../components/SetupForm'
import { Empty, Modal, StatCard } from '../components/ui'
import { Filters } from '../components/Layout'
import { HINTS } from '../lib/glossary'

export default function SetupDetail() {
  const { id } = useParams()
  const { setups, filtered, accountMap, trades, reload } = useData()
  const navigate = useNavigate()
  const s = setups.find((x) => x.id === id)
  const [edit, setEdit] = useState(false)
  const [cover, setCover] = useState<string>()
  const ts = useMemo(() => filtered.filter((t) => t.setup_id === id).sort((a, b) => b.open_time.localeCompare(a.open_time)), [filtered, id])
  const st = computeStats(ts, accountMap)
  const { covers } = useCovers(ts.slice(0, 12), 'ltf', trades)

  useEffect(() => { if (s?.image_path) signUrls([s.image_path]).then((m) => setCover(m.get(s.image_path!))); else setCover(undefined) }, [s?.image_path])

  const curve = useMemo(() => {
    let run = 0
    return [...ts].reverse().map((t, i) => ({ i: i + 1, v: Math.round((run += baseNet(t, accountMap)) * 100) / 100 }))
  }, [ts, accountMap])

  const rules = setupRules(s)
  const adherence = rules.map((r) => {
    const yes = ts.filter((t) => t.rules_followed.includes(r)), no = ts.filter((t) => !t.rules_followed.includes(r))
    return { rule: r, rate: ts.length ? yes.length / ts.length : 0, yes: computeStats(yes, accountMap), no: computeStats(no, accountMap) }
  })
  const allFollowed = ts.filter((t) => rules.length && rules.every((r) => t.rules_followed.includes(r)))
  const notAll = ts.filter((t) => !allFollowed.includes(t))
  const pairs = groupBy(ts, accountMap, (t) => t.symbol).sort((a, b) => b.stats.net - a.stats.net).slice(0, 5)
  const sessions = groupBy(ts, accountMap, (t) => t.session).sort((a, b) => b.stats.net - a.stats.net)

  if (!s) return <Empty title="Setup not found"><Link className="text-brand underline" to="/playbook">Back to playbook</Link></Empty>

  async function remove() {
    if (!confirm(`Delete the "${s!.name}" setup? Trades keep their data but lose the link to it.`)) return
    if (s!.image_path) await supabase.storage.from(SCREENSHOT_BUCKET).remove([s!.image_path])
    const { error } = await supabase.from('setups').delete().eq('id', s!.id)
    if (error) return alert(error.message)
    await reload(); navigate('/playbook')
  }

  const ruleGroups: [string, string[]][] = [['✅ Entry criteria', s.entry_rules], ['🎯 SL / TP criteria', s.exit_rules], ['🛡️ Trade management', s.risk_rules], ['Rules', s.rules]]

  return (
    <>
      <div className="relative rounded-2xl overflow-hidden mb-5 border border-ink-800" style={{ background: `linear-gradient(120deg, ${s.color}66, #11141d 65%)` }}>
        {cover && <img src={cover} className="absolute inset-0 h-full w-full object-cover opacity-40" alt="" />}
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950/95 via-ink-950/70 to-ink-950/20" />
        <div className="relative p-5 sm:p-7 min-h-44 flex flex-col justify-between gap-4">
          <div className="flex justify-between gap-2">
            <button className="btn-ghost !p-1.5 bg-black/30" onClick={() => navigate('/playbook')} aria-label="Back"><ArrowLeft size={18} /></button>
            <div className="flex gap-2">
              <button className="btn-outline bg-black/30" onClick={() => setEdit(true)}><Pencil size={15} /> Edit</button>
              <button className="btn-danger bg-black/30" onClick={remove} aria-label="Delete setup"><Trash2 size={15} /></button>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              {s.category && <span className="chip bg-black/40 text-ink-100">{s.category}</span>}
              {[...s.timeframes, ...s.sessions].map((x) => <span key={x} className="chip bg-black/40 text-ink-300">{x}</span>)}
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{s.name}</h1>
            {s.description && <p className="text-sm text-ink-300 mt-1 max-w-2xl">{s.description}</p>}
          </div>
        </div>
      </div>

      <div className="flex justify-end mb-3"><Filters /></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard label="Net P&L" value={money(st.net)} valueClass={pnlColor(st.net)} sub={plural(st.count, 'trade')} hint={HINTS.net} />
        <StatCard label="Win rate" value={pct(st.winRate)} sub={`${st.wins} wins · ${st.losses} losses`} hint={HINTS.winRate} />
        <StatCard label="Profit factor" value={pfText(st)} hint={HINTS.profitFactor} />
        <StatCard label="Expectancy" value={money(st.expectancy)} valueClass={pnlColor(st.expectancy)} sub={st.avgR != null ? `avg ${st.avgR.toFixed(2)}R per trade` : undefined} hint={HINTS.expectancy} />
      </div>

      <div className="grid lg:grid-cols-[1fr_23.75rem] gap-4 mb-4">
        <div className="card p-4">
          <h3 className="font-semibold text-sm mb-3">Equity curve for this setup</h3>
          <div className="h-56">
            {curve.length > 1 ? (
              <ResponsiveContainer>
                <AreaChart data={curve} margin={{ left: 0, right: 8, top: 4 }}>
                  <defs><linearGradient id="sd" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={s.color} stopOpacity={0.45} /><stop offset="100%" stopColor={s.color} stopOpacity={0} /></linearGradient></defs>
                  <XAxis dataKey="i" tick={{ fill: '#7d869e', fontSize: '0.7rem' }} stroke="#272d3f" />
                  <YAxis tick={{ fill: '#7d869e', fontSize: '0.7rem' }} stroke="#272d3f" width={px(60)} />
                  <ReferenceLine y={0} stroke="#3a4259" />
                  <Tooltip contentStyle={{ background: '#161a25', border: '1px solid #272d3f', borderRadius: 10, fontSize: '0.75rem' }} formatter={(v) => money(Number(v))} labelFormatter={(i) => `Trade #${i}`} />
                  <Area isAnimationActive={false} type="monotone" dataKey="v" stroke={s.color} strokeWidth={2} fill="url(#sd)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : <div className="h-full grid place-items-center text-sm text-ink-400">Log at least 2 trades with this setup to see the curve.</div>}
          </div>
        </div>
        <div className="card p-4 space-y-4">
          {ruleGroups.filter(([, l]) => l?.length).map(([title, list]) => (
            <div key={title}>
              <h3 className="font-semibold text-sm mb-1.5">{title}</h3>
              <ul className="space-y-1">{list.map((r) => <li key={r} className="flex gap-2 text-sm text-ink-300"><CheckCircle2 size={15} className="shrink-0 mt-0.5" style={{ color: s.color }} />{r}</li>)}</ul>
            </div>
          ))}
          {!rules.length && <p className="text-sm text-ink-400">No rules yet. Click <b>Edit</b> to add your entry criteria, SL / TP criteria and trade management.</p>}
        </div>
      </div>

      {rules.length > 0 && ts.length > 0 && (
        <div className="card p-4 mb-4">
          <h3 className="font-semibold text-sm">Does following your rules pay?</h3>
          <p className="text-xs text-ink-400 mb-3">Compares trades where you ticked a rule with trades where you didn't.</p>
          <div className="grid sm:grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl bg-win-soft/50 border border-win/30 p-3"><div className="text-xs text-ink-300">All rules followed · {plural(allFollowed.length, 'trade')}</div><div className={`text-xl font-semibold ${pnlColor(computeStats(allFollowed, accountMap).net)}`}>{money(computeStats(allFollowed, accountMap).net, undefined, { sign: true })}</div><div className="text-xs text-ink-400">{pct(computeStats(allFollowed, accountMap).winRate)} win rate</div></div>
            <div className="rounded-xl bg-loss-soft/50 border border-loss/30 p-3"><div className="text-xs text-ink-300">Broke at least one rule · {plural(notAll.length, 'trade')}</div><div className={`text-xl font-semibold ${pnlColor(computeStats(notAll, accountMap).net)}`}>{money(computeStats(notAll, accountMap).net, undefined, { sign: true })}</div><div className="text-xs text-ink-400">{pct(computeStats(notAll, accountMap).winRate)} win rate</div></div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-ink-400"><tr className="[&>th]:py-2 [&>th]:pr-3 [&>th]:text-left [&>th]:font-medium"><th>Rule</th><th>Followed</th><th>Win % when followed</th><th>Win % when broken</th><th className="!text-right">P&L when followed</th></tr></thead>
              <tbody>
                {adherence.map((a) => (
                  <tr key={a.rule} className="border-t border-ink-800 [&>td]:py-2 [&>td]:pr-3">
                    <td>{a.rule}</td>
                    <td className="min-w-28"><div className="flex items-center gap-2"><div className="h-1.5 w-16 rounded-full bg-ink-800 overflow-hidden"><div className="h-full" style={{ width: `${a.rate * 100}%`, background: s.color }} /></div>{pct(a.rate, 0)}</div></td>
                    <td>{a.yes.count ? pct(a.yes.winRate, 0) : '—'}</td>
                    <td>{a.no.count ? pct(a.no.winRate, 0) : '—'}</td>
                    <td className={`text-right ${pnlColor(a.yes.net)}`}>{a.yes.count ? money(a.yes.net, undefined, { sign: true }) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {ts.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-4 mb-4">
          {([['Best pairs', pairs], ['By session', sessions]] as const).map(([title, list]) => (
            <div key={title} className="card p-4">
              <h3 className="font-semibold text-sm mb-2">{title}</h3>
              <ul className="divide-y divide-ink-800">{list.map((g) => (
                <li key={g.key} className="flex justify-between py-1.5 text-sm"><span>{g.key} <span className="text-ink-400 text-xs">· {plural(g.stats.count, 'trade')} · {pct(g.stats.winRate, 0)}</span></span><span className={pnlColor(g.stats.net)}>{money(g.stats.net, undefined, { sign: true })}</span></li>
              ))}</ul>
            </div>
          ))}
        </div>
      )}

      <h3 className="font-semibold mb-3">Trades with this setup</h3>
      {ts.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3">
          {ts.slice(0, 12).map((t) => <TradeCard key={t.id} t={t} cover={covers.get(t.id)} />)}
        </div>
      ) : <Empty title="No trades tagged with this setup yet">Pick this setup in the Add trade form.</Empty>}

      <Modal open={edit} onClose={() => setEdit(false)} title="Edit setup" wide>
        {edit && <SetupForm setup={s} onClose={() => setEdit(false)} />}
      </Modal>
    </>
  )
}
