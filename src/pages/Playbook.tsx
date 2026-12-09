import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Plus, Trophy } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { baseNet, computeStats, type Stats } from '../lib/calc'
import { useData } from '../lib/data'
import { money, pct, pfText, pnlColor } from '../lib/format'
import { signUrls } from '../lib/screenshots'
import { setupRules, type Setup } from '../lib/types'
import { Filters, PageHeader } from '../components/Layout'
import { Modal } from '../components/ui'
import SetupForm from '../components/SetupForm'

function Spark({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return <div className="h-10 grid place-items-center text-[0.6875rem] text-ink-600">Needs 2+ trades for a curve</div>
  return (
    <div className="h-10">
      <ResponsiveContainer>
        <AreaChart data={data.map((v, i) => ({ i, v }))} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
          <defs><linearGradient id={`g${color.slice(1)}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.45} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
          <Area isAnimationActive={false} dataKey="v" type="monotone" stroke={color} strokeWidth={2} fill={`url(#g${color.slice(1)})`} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

function WinRing({ value, color }: { value: number; color: string }) {
  const r = 22, c = 2 * Math.PI * r
  return (
    <div className="relative h-14 w-14 shrink-0">
      <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#272d3f" strokeWidth="5" />
        <circle cx="28" cy="28" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${c * value} ${c}`} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-[0.6875rem] font-semibold">{Math.round(value * 100)}%</div>
    </div>
  )
}

function SetupCard({ s, st, curve, cover, rank }: { s: Setup; st: Stats; curve: number[]; cover?: string; rank?: number }) {
  const rules = setupRules(s)
  return (
    <Link to={`/playbook/${s.id}`} className="card overflow-hidden group flex flex-col hover:border-ink-600 transition">
      <div className="relative h-36 overflow-hidden" style={{ background: `linear-gradient(135deg, ${s.color}55, #11141d 70%)` }}>
        {cover && <img src={cover} className="absolute inset-0 h-full w-full object-cover opacity-70 transition duration-300 group-hover:scale-[1.04] group-hover:opacity-90" alt="" />}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/40 to-transparent" />
        <div className="absolute top-3 left-3 flex gap-1.5">
          {s.category && <span className="chip bg-black/50 backdrop-blur text-ink-100">{s.category}</span>}
          {rank === 0 && st.count > 0 && st.net > 0 && <span className="chip bg-amber-400/90 text-ink-950"><Trophy size={11} /> Best setup</span>}
        </div>
        <div className="absolute bottom-3 left-4 right-4">
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} /><h3 className="text-lg font-semibold leading-tight">{s.name}</h3></div>
          {s.description && <p className="text-xs text-ink-300 line-clamp-1 mt-0.5">{s.description}</p>}
        </div>
      </div>
      <div className="p-4 flex-1 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <WinRing value={st.winRate} color={s.color} />
          <div className="grid grid-cols-3 gap-2 flex-1 text-center">
            <div><div className="text-[0.625rem] uppercase tracking-wide text-ink-400">Net P&L</div><div className={`text-sm font-semibold ${pnlColor(st.net)}`}>{money(st.net, undefined, { compact: true })}</div></div>
            <div><div className="text-[0.625rem] uppercase tracking-wide text-ink-400">Profit f.</div><div className="text-sm font-semibold">{pfText(st)}</div></div>
            <div><div className="text-[0.625rem] uppercase tracking-wide text-ink-400">Trades</div><div className="text-sm font-semibold">{st.count}</div></div>
          </div>
        </div>
        <Spark data={curve} color={s.color} />
        <div className="flex flex-wrap gap-1 mt-auto">
          {s.timeframes.map((t) => <span key={t} className="chip bg-ink-800 text-ink-300">{t}</span>)}
          {s.sessions.map((t) => <span key={t} className="chip bg-ink-800 text-ink-300">{t}</span>)}
          {s.pairs.slice(0, 3).map((t) => <span key={t} className="chip bg-ink-800 text-ink-300">{t}</span>)}
          <span className="chip bg-ink-850 text-ink-400 ml-auto">{rules.length} rules</span>
        </div>
      </div>
    </Link>
  )
}

export default function Playbook() {
  const { setups, filtered, accountMap } = useData()
  const [editing, setEditing] = useState<Partial<Setup> | null>(null)
  const [covers, setCovers] = useState<Map<string, string>>(new Map())

  const data = useMemo(() => setups.map((s) => {
    const ts = filtered.filter((t) => t.setup_id === s.id).sort((a, b) => a.open_time.localeCompare(b.open_time))
    let run = 0
    return { s, st: computeStats(ts, accountMap), curve: ts.map((t) => (run += baseNet(t, accountMap))) }
  }).sort((a, b) => b.st.net - a.st.net), [setups, filtered, accountMap])

  useEffect(() => {
    const paths = setups.map((s) => s.image_path).filter(Boolean) as string[]
    if (paths.length) signUrls(paths).then(setCovers).catch(() => {})
  }, [setups])

  const tagged = filtered.filter((t) => t.setup_id).length
  const best = data.find((d) => d.st.count > 0)

  return (
    <>
      <PageHeader title="Playbook" subtitle="Your edge, written down — and measured.">
        <div className="flex flex-wrap gap-2"><Filters /><button className="btn-primary" onClick={() => setEditing({})}><Plus size={16} /> New setup</button></div>
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="card p-4"><div className="text-xs text-ink-400">Setups</div><div className="text-2xl font-semibold mt-1">{setups.length}</div></div>
        <div className="card p-4"><div className="text-xs text-ink-400">Trades following a setup</div><div className="text-2xl font-semibold mt-1">{pct(filtered.length ? tagged / filtered.length : 0, 0)}</div><div className="text-xs text-ink-400">{tagged} of {filtered.length}</div></div>
        <div className="card p-4"><div className="text-xs text-ink-400">Best setup</div><div className="text-lg font-semibold mt-1 truncate">{best ? best.s.name : '—'}</div>{best && <div className={`text-xs ${pnlColor(best.st.net)}`}>{money(best.st.net, undefined, { sign: true })}</div>}</div>
        <div className="card p-4"><div className="text-xs text-ink-400">Trades with no setup</div><div className="text-2xl font-semibold mt-1">{filtered.length - tagged}</div><div className="text-xs text-ink-400">{money(computeStats(filtered.filter((t) => !t.setup_id), accountMap).net, undefined, { sign: true })}</div></div>
      </div>

      {!setups.length ? (
        <div className="card p-10 text-center bg-gradient-to-br from-brand-soft/60 to-ink-900">
          <BookOpen size={32} className="mx-auto text-brand" />
          <h2 className="text-lg font-semibold mt-3">Build your playbook</h2>
          <p className="text-sm text-ink-400 mt-1 max-w-md mx-auto">Write down each setup you trade with its entry criteria, SL / TP criteria and trade management. Tag your trades with a setup to find out which ones really make you money — and whether following your rules pays off.</p>
          <button className="btn-primary mt-4" onClick={() => setEditing({})}><Plus size={16} /> Create your first setup</button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.map((d, i) => <SetupCard key={d.s.id} s={d.s} st={d.st} curve={d.curve} cover={d.s.image_path ? covers.get(d.s.image_path) : undefined} rank={i} />)}
          <button onClick={() => setEditing({})} className="rounded-2xl border border-dashed border-ink-700 min-h-64 flex flex-col items-center justify-center gap-2 text-ink-400 hover:text-ink-100 hover:border-brand transition cursor-pointer">
            <Plus size={24} /> New setup
          </button>
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit setup' : 'New setup'} wide>
        {editing && <SetupForm setup={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </>
  )
}
