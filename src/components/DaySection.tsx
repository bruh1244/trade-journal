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
      <div className="grid lg:grid-cols-3 gap-3">
      <label className="block"><span className="label">Pre-market plan — bias, key levels, news, pairs to watch</span>
        <textarea className="field min-h-28" value={e.plan ?? ''} onChange={(x) => setE((p) => ({ ...p, plan: x.target.value }))} /></label>
      <label className="block"><span className="label">End-of-day review — did I follow my plan? {numbered && <span className="text-ink-600">Refer to trades as #1, #2…</span>}</span>
        <textarea className="field min-h-28" value={e.review ?? ''} onChange={(x) => setE((p) => ({ ...p, review: x.target.value }))} /></label>
      <label className="block"><span className="label">Lessons for tomorrow</span>
        <textarea className="field min-h-28" value={e.lessons ?? ''} onChange={(x) => setE((p) => ({ ...p, lessons: x.target.value }))} /></label>
      </div>
      <div className="flex justify-end gap-2">
        {onDelete && <button type="button" className="btn-danger mr-auto" onClick={onDelete}><Trash2 size={15} /> Delete journal</button>}
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save journal'}</button>
      </div>
    </div>
  )
}

/** One day: summary header, its numbered trades, then the day's plan / review / lessons in one even row. */
export default function DaySection({ day, trades, entry, covers, onSaved, onDeleted, highlight }: {
  day: string; trades: Trade[]; entry?: DailyJournal; covers: Map<string, Cover>; onSaved: (j: DailyJournal) => void; onDeleted: (day: string) => void; highlight?: boolean
}) {
  const { accountMap } = useData()
  const [editing, setEditing] = useState(false)
  const s = computeStats(trades, accountMap)
  const hasJournal = !!(entry?.plan || entry?.review || entry?.lessons || entry?.mood)
  const isToday = day === format(new Date(), 'yyyy-MM-dd')

  async function remove() {
    if (!entry || !confirm(`Delete the journal (mood, plan, review and lessons) for ${format(parseISO(day), 'd MMMM yyyy')}? Your trades are not affected.`)) return
    const { error } = await supabase.from('daily_journals').delete().eq('id', entry.id)
    if (error) return alert(error.message)
    setEditing(false)
    onDeleted(day)
  }

  const showBody = trades.length > 0 || hasJournal || editing
  return (
    <section id={`day-${day}`} className={`card overflow-hidden scroll-mt-20 ${highlight ? 'ring-2 ring-brand' : ''}`}>
      <header className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 bg-ink-850/60 ${showBody ? 'border-b border-ink-800' : ''}`}>
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-semibold">{format(parseISO(day), 'EEEE, d MMMM yyyy')}</h2>
          {isToday && <span className="chip bg-brand-soft text-[#c9bcff]">Today</span>}
          {entry?.mood ? <span className="text-lg leading-none" title="Mood">{MOODS[entry.mood - 1]}</span> : null}
        </div>
        <div className="flex items-center gap-3 text-sm">
          {trades.length > 0 ? (
            <>
              <span className="text-ink-400">{plural(trades.length, 'trade')}</span>
              <span className="text-ink-400 hidden sm:inline">{s.wins}W · {s.losses}L · {pct(s.winRate, 0)}</span>
              <span className={`font-semibold text-base tabular-nums ${pnlColor(s.net)}`}>{money(s.net, undefined, { sign: true })}</span>
            </>
          ) : <span className="text-ink-400">No trades</span>}
          {!hasJournal && !editing && (
            <button className="btn-outline !py-1 !px-2.5 !text-xs" onClick={() => setEditing(true)}>
              <NotebookPen size={14} /> {isToday && !trades.length ? "Write today's plan" : 'Add journal'}
            </button>
          )}
        </div>
      </header>

      {showBody && (
        <div className="p-3 sm:p-4 space-y-3">
          {trades.length > 0 && (
            <div className="space-y-2">
              {trades.map((t, i) => <JournalTradeRow key={t.id} t={t} n={i + 1} cover={covers.get(t.id)} />)}
            </div>
          )}

          {editing ? (
            <Editor day={day} entry={entry} numbered={trades.length > 1} onDelete={entry ? remove : undefined} onCancel={() => setEditing(false)} onSaved={(j) => { onSaved(j); setEditing(false) }} />
          ) : hasJournal && (
            <div className="rounded-xl border border-ink-800 bg-ink-850/70">
              <div className="flex items-center justify-between px-3 py-2 border-b border-ink-800">
                <span className="text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-400 flex items-center gap-1.5"><NotebookPen size={13} /> Day journal</span>
                <div className="flex">
                  <button className="btn-ghost !p-1.5" onClick={() => setEditing(true)} aria-label="Edit journal" title="Edit"><Pencil size={14} /></button>
                  <button className="btn-ghost !p-1.5 hover:!text-loss" onClick={remove} aria-label="Delete journal" title="Delete"><Trash2 size={14} /></button>
                </div>
              </div>
              <div className="grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-ink-800">
                {([['Plan', entry?.plan], ['Review', entry?.review], ['Lessons', entry?.lessons]] as const).map(([k, v]) => (
                  <div key={k} className="px-3 py-2.5 text-sm min-w-0">
                    <div className="text-[0.6875rem] font-medium text-ink-400 mb-1">{k}</div>
                    {v ? <p className="whitespace-pre-wrap leading-relaxed break-words">{v}</p> : <p className="text-ink-600">—</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
