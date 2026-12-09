import { useState } from 'react'
import { NotebookPen, Pencil, Trash2 } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { computeStats } from '../lib/calc'
import { useData } from '../lib/data'
import { money, pct, pnlColor, plural } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { DailyJournal, Trade } from '../lib/types'
import type { Cover } from './TradeCard'
import JournalTradeRow from './JournalTradeRow'

export const MOODS = ['😫', '😕', '😐', '🙂', '😄']

function Editor({ day, entry, onSaved, onCancel, onDelete, numbered }: { day: string; entry?: DailyJournal; onSaved: (j: DailyJournal) => void; onCancel: () => void; onDelete?: () => void; numbered: boolean }) {
  const [e, setE] = useState<Partial<DailyJournal>>(entry ?? {})
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    const { data, error } = await supabase.from('daily_journals')
      .upsert({ day, mood: e.mood ?? null, plan: e.plan || null, review: e.review || null, lessons: e.lessons || null }, { onConflict: 'user_id,day' })
      .select().single()
    setBusy(false)
    if (error) return alert(error.message)
    onSaved(data as DailyJournal)
  }
  return (
    <div className="rounded-xl bg-ink-850 border border-ink-700 p-3 space-y-3">
      <div>
        <span className="label">Mood</span>
        <div className="flex gap-1.5">
          {MOODS.map((m, i) => (
            <button key={m} type="button" onClick={() => setE((x) => ({ ...x, mood: i + 1 }))} className={`text-xl rounded-lg px-1.5 py-0.5 cursor-pointer ${e.mood === i + 1 ? 'bg-brand-soft ring-1 ring-brand' : 'opacity-50 hover:opacity-100'}`}>{m}</button>
          ))}
        </div>
      </div>
      <label className="block"><span className="label">Pre-market plan — bias, key levels, news, pairs to watch</span>
        <textarea className="field min-h-20" value={e.plan ?? ''} onChange={(x) => setE((p) => ({ ...p, plan: x.target.value }))} /></label>
      <label className="block"><span className="label">End-of-day review — did I follow my plan? {numbered && <span className="text-ink-600">Refer to trades by number, e.g. "#2 — entered before the 5m shift"</span>}</span>
        <textarea className="field min-h-20" value={e.review ?? ''} onChange={(x) => setE((p) => ({ ...p, review: x.target.value }))} /></label>
      <label className="block"><span className="label">Lessons for tomorrow</span>
        <textarea className="field min-h-16" value={e.lessons ?? ''} onChange={(x) => setE((p) => ({ ...p, lessons: x.target.value }))} /></label>
      <div className="flex justify-end gap-2">
        {onDelete && <button type="button" className="btn-danger mr-auto" onClick={onDelete}><Trash2 size={15} /> Delete journal</button>}
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save journal'}</button>
      </div>
    </div>
  )
}

/** One day: summary header, the day's journal (plan / review / lessons) and its numbered trades. */
export default function DaySection({ day, trades, entry, covers, onSaved, onDeleted, highlight }: {
  day: string; trades: Trade[]; entry?: DailyJournal; covers: Map<string, Cover>; onSaved: (j: DailyJournal) => void; onDeleted: (day: string) => void; highlight?: boolean
}) {
  const { accountMap } = useData()
  const [editing, setEditing] = useState(false)
  const s = computeStats(trades, accountMap)
  const hasText = !!(entry?.plan || entry?.review || entry?.lessons || entry?.mood)
  const isToday = day === format(new Date(), 'yyyy-MM-dd')

  async function remove() {
    if (!entry || !confirm(`Delete the journal (mood, plan, review and lessons) for ${format(parseISO(day), 'd MMMM yyyy')}? Your trades are not affected.`)) return
    const { error } = await supabase.from('daily_journals').delete().eq('id', entry.id)
    if (error) return alert(error.message)
    setEditing(false)
    onDeleted(day)
  }

  return (
    <section id={`day-${day}`} className={`card overflow-hidden scroll-mt-20 ${highlight ? 'ring-2 ring-brand' : ''}`}>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 border-b border-ink-800 bg-ink-850/60">
        <div className="flex items-center gap-2">
          {entry?.mood ? <span className="text-xl" title="Mood">{MOODS[entry.mood - 1]}</span> : null}
          <h2 className="font-semibold">{format(parseISO(day), 'EEEE, d MMMM yyyy')}</h2>
          {isToday && <span className="chip bg-brand-soft text-[#c9bcff]">Today</span>}
        </div>
        {trades.length > 0 ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-ink-400">{plural(trades.length, 'trade')}</span>
            <span className="text-ink-400">{s.wins}W · {s.losses}L · {pct(s.winRate, 0)}</span>
            <span className={`font-semibold text-base ${pnlColor(s.net)}`}>{money(s.net, undefined, { sign: true })}</span>
          </div>
        ) : <span className="text-sm text-ink-400">No trades</span>}
      </header>

      <div className={`grid gap-4 p-4 ${trades.length ? 'xl:grid-cols-[1fr_22rem]' : ''}`}>
        {trades.length > 0 && (
          <div className="space-y-2 min-w-0">
            {trades.map((t, i) => <JournalTradeRow key={t.id} t={t} n={i + 1} cover={covers.get(t.id)} />)}
          </div>
        )}
        <div className="min-w-0">
          {editing ? (
            <Editor day={day} entry={entry} numbered={trades.length > 1} onDelete={entry ? remove : undefined} onCancel={() => setEditing(false)} onSaved={(j) => { onSaved(j); setEditing(false) }} />
          ) : hasText ? (
            <div className="rounded-xl bg-ink-850 border border-ink-800 p-3 text-sm space-y-2.5 h-full">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-400 flex items-center gap-1.5"><NotebookPen size={14} /> Day journal</span>
                <div className="flex">
                  <button className="btn-ghost !p-1.5" onClick={() => setEditing(true)} aria-label="Edit journal" title="Edit"><Pencil size={14} /></button>
                  <button className="btn-ghost !p-1.5 hover:!text-loss" onClick={remove} aria-label="Delete journal" title="Delete"><Trash2 size={14} /></button>
                </div>
              </div>
              {([['Plan', entry?.plan], ['Review', entry?.review], ['Lessons', entry?.lessons]] as const).filter(([, v]) => v).map(([k, v]) => (
                <div key={k}><div className="text-[0.6875rem] text-ink-400 font-medium">{k}</div><p className="whitespace-pre-wrap leading-relaxed">{v}</p></div>
              ))}
            </div>
          ) : (
            <button onClick={() => setEditing(true)} className="w-full h-full min-h-20 rounded-xl border border-dashed border-ink-700 text-sm text-ink-400 hover:text-ink-100 hover:border-brand flex items-center justify-center gap-2 cursor-pointer p-3">
              <NotebookPen size={16} /> {isToday && !trades.length ? "Write today's plan" : 'Write the journal for this day'}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
