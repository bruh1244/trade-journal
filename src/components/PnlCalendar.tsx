import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { addMonths, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek, addDays } from 'date-fns'
import { dailyTotals, dayKey } from '../lib/calc'
import { useData } from '../lib/data'
import { money } from '../lib/format'

export default function PnlCalendar() {
  const { accountFiltered, accountMap } = useData()
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const navigate = useNavigate()
  const days = useMemo(() => dailyTotals(accountFiltered, accountMap), [accountFiltered, accountMap])

  const weeks = useMemo(() => {
    const out: Date[][] = []
    let d = startOfWeek(startOfMonth(month))
    const end = endOfWeek(endOfMonth(month))
    while (d <= end) {
      const w: Date[] = []
      for (let i = 0; i < 7; i++) { w.push(d); d = addDays(d, 1) }
      out.push(w)
    }
    return out
  }, [month])

  const monthTotal = weeks.flat().filter((d) => isSameMonth(d, month)).reduce((s, d) => s + (days.get(dayKey(d.toISOString()))?.net ?? 0), 0)
  const monthDays = weeks.flat().filter((d) => isSameMonth(d, month) && days.has(dayKey(d.toISOString()))).length

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-1">
          <button className="btn-ghost !p-1.5" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Previous month"><ChevronLeft size={18} /></button>
          <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setMonth(startOfMonth(new Date()))}>Today</button>
          <button className="btn-ghost !p-1.5" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Next month"><ChevronRight size={18} /></button>
          <h3 className="font-semibold ml-2">{format(month, 'MMMM yyyy')}</h3>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-ink-400">Monthly</span>
          <span className={`chip ${monthTotal >= 0 ? 'bg-win-soft text-win' : 'bg-loss-soft text-loss'}`}>{money(monthTotal, undefined, { compact: true })}</span>
          <span className="chip bg-ink-800 text-ink-300">{monthDays} days</span>
        </div>
      </div>
      <div className="grid grid-cols-7 md:grid-cols-8 gap-1 sm:gap-1.5">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="text-center text-[0.6875rem] sm:text-xs font-medium text-ink-400 py-1">{d}</div>
        ))}
        <div className="hidden md:block text-center text-xs font-medium text-ink-400 py-1">Week</div>
        {weeks.map((w, wi) => {
          const wt = w.reduce((acc, d) => {
            const t = days.get(dayKey(d.toISOString()))
            if (t && isSameMonth(d, month)) { acc.net += t.net; acc.days++ }
            return acc
          }, { net: 0, days: 0 })
          return [
            ...w.map((d) => {
              const k = dayKey(d.toISOString())
              const t = days.get(k)
              const inMonth = isSameMonth(d, month)
              const tone = !t || !inMonth ? 'bg-ink-850 border-ink-800' : t.net > 0.004 ? 'bg-win-soft border-win/40' : t.net < -0.004 ? 'bg-loss-soft border-loss/40' : 'bg-ink-800 border-ink-700'
              return (
                <button
                  key={k}
                  onClick={() => navigate(`/journal?day=${k}`)}
                  className={`relative min-h-14 sm:min-h-20 rounded-lg border p-1 sm:p-2 text-left transition hover:ring-1 hover:ring-brand/60 ${tone} ${inMonth ? '' : 'opacity-35'}`}
                >
                  <div className="text-[0.625rem] sm:text-xs text-ink-400 text-right">{format(d, 'd')}</div>
                  {t && inMonth && (
                    <div className="text-center mt-0.5 sm:mt-1">
                      <div className={`text-[0.625rem] sm:text-sm font-semibold leading-tight ${t.net > 0 ? 'text-win' : t.net < 0 ? 'text-loss' : ''}`}>{money(t.net, undefined, { compact: true }).replace('S$', '$')}</div>
                      <div className="hidden sm:block text-[0.6875rem] text-ink-300">{t.count} trade{t.count > 1 ? 's' : ''}</div>
                      <div className="hidden sm:block text-[0.625rem] text-ink-400">{t.r.toFixed(2)}R · {Math.round((t.wins / Math.max(1, t.wins + t.losses)) * 100)}%</div>
                    </div>
                  )}
                </button>
              )
            }),
            <div key={'w' + wi} className="hidden md:flex flex-col justify-center rounded-lg border border-ink-800 bg-ink-850 px-2 py-1">
              <div className="text-[0.6875rem] text-ink-400">Week {wi + 1}</div>
              <div className={`text-sm font-semibold ${wt.net > 0 ? 'text-win' : wt.net < 0 ? 'text-loss' : 'text-ink-300'}`}>{money(wt.net, undefined, { compact: true })}</div>
              <div className="text-[0.6875rem] text-ink-400">{wt.days} day{wt.days === 1 ? '' : 's'}</div>
            </div>,
          ]
        })}
      </div>
    </div>
  )
}
