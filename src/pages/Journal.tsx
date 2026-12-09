import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { addDays, format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { baseNet, computeStats, dayKey } from '../lib/calc'
import { useData } from '../lib/data'
import { money, pct, pnlColor } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { DailyJournal } from '../lib/types'
import { PageHeader } from '../components/Layout'
import { StatCard } from '../components/ui'

const MOODS = ['😫', '😕', '😐', '🙂', '😄']

export default function Journal() {
  const [params, setParams] = useSearchParams()
  const day = params.get('day') ?? dayKey(new Date().toISOString())
  const { accountFiltered, accountMap } = useData()
  const [entry, setEntry] = useState<Partial<DailyJournal>>({})
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [recent, setRecent] = useState<DailyJournal[]>([])

  const dayTrades = useMemo(() => accountFiltered.filter((t) => dayKey(t.close_time ?? t.open_time) === day).sort((a, b) => a.open_time.localeCompare(b.open_time)), [accountFiltered, day])
  const s = computeStats(dayTrades, accountMap)

  useEffect(() => {
    setSaved('idle')
    supabase.from('daily_journals').select('*').eq('day', day).maybeSingle().then(({ data }) => setEntry(data ?? {}))
  }, [day])
  useEffect(() => {
    supabase.from('daily_journals').select('*').order('day', { ascending: false }).limit(14).then(({ data }) => setRecent(data ?? []))
  }, [saved])

  const go = (d: string) => setParams({ day: d })
  async function save() {
    setSaved('saving')
    const { error } = await supabase.from('daily_journals').upsert({ day, mood: entry.mood ?? null, plan: entry.plan ?? null, review: entry.review ?? null, lessons: entry.lessons ?? null }, { onConflict: 'user_id,day' })
    if (error) { alert(error.message); setSaved('idle') } else setSaved('saved')
  }
  const edit = (k: keyof DailyJournal, v: string | number) => { setEntry((e) => ({ ...e, [k]: v })); setSaved('idle') }

  return (
    <>
      <PageHeader title="Daily Journal" subtitle="Plan before the session, review after it.">
        <div className="flex items-center gap-1">
          <button className="btn-ghost !p-1.5" onClick={() => go(format(addDays(parseISO(day), -1), 'yyyy-MM-dd'))} aria-label="Previous day"><ChevronLeft size={18} /></button>
          <input type="date" className="field !w-auto !py-1.5" value={day} onChange={(e) => e.target.value && go(e.target.value)} />
          <button className="btn-ghost !p-1.5" onClick={() => go(format(addDays(parseISO(day), 1), 'yyyy-MM-dd'))} aria-label="Next day"><ChevronRight size={18} /></button>
        </div>
      </PageHeader>

      <div className="grid lg:grid-cols-[1fr_280px] gap-4">
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Net P&L" value={money(s.net)} valueClass={pnlColor(s.net)} />
            <StatCard label="Trades" value={s.count} sub={`${s.wins}W · ${s.losses}L`} />
            <StatCard label="Win rate" value={pct(s.winRate)} />
            <StatCard label="Profit factor" value={isFinite(s.profitFactor) ? s.profitFactor.toFixed(2) : '∞'} />
          </div>

          <div className="card p-4">
            <h3 className="font-semibold text-sm mb-2">{format(parseISO(day), 'EEEE, d MMMM yyyy')} — trades</h3>
            {dayTrades.length ? (
              <ul className="divide-y divide-ink-800">
                {dayTrades.map((t) => (
                  <li key={t.id}>
                    <Link to={`/trades/${t.id}`} className="flex justify-between py-2 text-sm hover:text-white">
                      <span><b>{t.symbol}</b> <span className={t.side === 'long' ? 'text-win' : 'text-loss'}>{t.side}</span> <span className="text-ink-400">{new Date(t.open_time).toLocaleTimeString('en-SG', { hour: '2-digit', minute: '2-digit' })} · {t.session}</span></span>
                      <span className={pnlColor(baseNet(t, accountMap))}>{money(baseNet(t, accountMap), undefined, { sign: true })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-400">No trades on this day.</p>}
          </div>

          <div className="card p-4 space-y-4">
            <div>
              <span className="label">Mood today</span>
              <div className="flex gap-2">
                {MOODS.map((m, i) => (
                  <button key={m} onClick={() => edit('mood', i + 1)} className={`text-2xl rounded-lg px-2 py-1 transition cursor-pointer ${entry.mood === i + 1 ? 'bg-brand-soft ring-1 ring-brand' : 'opacity-50 hover:opacity-100'}`}>{m}</button>
                ))}
              </div>
            </div>
            <label className="block"><span className="label">Pre-market plan — bias, key levels, news, pairs to watch</span>
              <textarea className="field min-h-28" value={entry.plan ?? ''} onChange={(e) => edit('plan', e.target.value)} /></label>
            <label className="block"><span className="label">End-of-day review — what happened, did I follow my plan?</span>
              <textarea className="field min-h-28" value={entry.review ?? ''} onChange={(e) => edit('review', e.target.value)} /></label>
            <label className="block"><span className="label">Lessons for tomorrow</span>
              <textarea className="field min-h-20" value={entry.lessons ?? ''} onChange={(e) => edit('lessons', e.target.value)} /></label>
            <div className="flex justify-end items-center gap-3">
              {saved === 'saved' && <span className="text-sm text-win">Saved ✓</span>}
              <button className="btn-primary" onClick={save} disabled={saved === 'saving'}>{saved === 'saving' ? 'Saving…' : 'Save journal'}</button>
            </div>
          </div>
        </div>

        <aside className="card p-4 h-fit">
          <h3 className="font-semibold text-sm mb-2">Recent entries</h3>
          {recent.length ? (
            <ul className="space-y-1">
              {recent.map((r) => (
                <li key={r.id}>
                  <button onClick={() => go(r.day)} className={`w-full text-left rounded-lg px-2 py-1.5 text-sm hover:bg-ink-850 cursor-pointer ${r.day === day ? 'bg-ink-850' : ''}`}>
                    {r.mood ? MOODS[r.mood - 1] : '📝'} {format(parseISO(r.day), 'EEE d MMM')}
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-400">No journal entries yet.</p>}
        </aside>
      </div>
    </>
  )
}
