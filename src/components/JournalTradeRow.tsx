import { Link } from 'react-router-dom'
import { ImageOff } from 'lucide-react'
import { baseNet, pipLabel, rMultiple } from '../lib/calc'
import { useData } from '../lib/data'
import { duration, money, pnlColor } from '../lib/format'
import type { Trade } from '../lib/types'
import type { Cover } from './TradeCard'

const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-SG', { hour: '2-digit', minute: '2-digit', hour12: false }) : '—')

/** One trade in the daily journal, numbered so the review text can refer to "#1", "#2"… */
export default function JournalTradeRow({ t, n, cover }: { t: Trade; n: number; cover?: Cover }) {
  const { accountMap, setups } = useData()
  const net = baseNet(t, accountMap)
  const r = rMultiple(t)
  const setup = setups.find((s) => s.id === t.setup_id)
  const acc = t.account_id ? accountMap.get(t.account_id) : undefined
  const win = net > 0.004, loss = net < -0.004
  return (
    <Link to={`/trades/${t.id}`} className={`group grid grid-cols-[2.5rem_1fr_auto] sm:grid-cols-[2.5rem_9rem_1fr_auto] items-center gap-x-3 gap-y-2 overflow-hidden rounded-xl border bg-ink-850 p-2.5 pr-4 hover:border-ink-600 transition border-l-4 ${win ? 'border-l-win' : loss ? 'border-l-loss' : 'border-l-ink-600'} border-ink-800`}>
      <div className="flex flex-col items-center justify-center">
        <span className="text-[0.625rem] uppercase tracking-wider text-ink-400">Trade</span>
        <span className="text-xl font-bold leading-none">#{n}</span>
      </div>
      <div className="col-span-3 sm:col-span-1 order-last sm:order-none aspect-video rounded-lg overflow-hidden bg-ink-900 grid place-items-center">
        {cover ? <img src={cover.url} className="h-full w-full object-cover" alt={`Trade #${n} chart`} loading="lazy" /> : <ImageOff size={18} className="text-ink-600" />}
      </div>
      <div className="min-w-0 flex flex-col justify-center gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <b>{t.symbol}</b>
          <span className={`chip font-bold ${t.side === 'long' ? 'bg-win-soft text-win' : 'bg-loss-soft text-loss'}`}>{t.side === 'long' ? 'LONG' : 'SHORT'}</span>
          {setup && <span className="chip hidden sm:inline-flex" style={{ background: setup.color + '33', color: setup.color }}>{setup.name}</span>}
          {acc && <span className="text-xs text-ink-400 hidden md:inline">{acc.name}</span>}
        </div>
        <div className="text-xs text-ink-300">
          {time(t.open_time)} → {time(t.close_time)} <span className="text-ink-600">({duration(t.open_time, t.close_time)})</span>
          {t.session && <span className="text-ink-400"> · {t.session}</span>}
        </div>
        <div className="text-xs text-ink-400 hidden sm:block">
          {t.entry_price ?? '—'} → {t.exit_price ?? '—'}{t.size != null && <> · {t.size} lots</>}
          {t.pips != null && <> · <span className={pnlColor(Number(t.pips))}>{t.pips} {pipLabel(t.asset_class, t.symbol)}</span></>}
        </div>
        {(t.emotions_before.length > 0 || t.mistakes.some((m) => m !== 'No mistakes')) && (
          <div className="flex flex-wrap gap-1">
            {t.emotions_before.slice(0, 2).map((e) => <span key={e} className="chip bg-brand-soft text-[#c9bcff]">{e}</span>)}
            {t.mistakes.filter((m) => m !== 'No mistakes').slice(0, 2).map((m) => <span key={m} className="chip bg-loss-soft text-loss">{m}</span>)}
          </div>
        )}
        {t.notes && <p className="text-xs text-ink-400 italic line-clamp-1">“{t.notes}”</p>}
      </div>
      <div className="flex flex-col items-end justify-center text-right min-w-20">
        <span className={`font-semibold text-base tabular-nums ${pnlColor(net)}`}>{money(net, undefined, { sign: true })}</span>
        <span className={`text-xs ${pnlColor(r ?? 0)}`}>{r != null ? `${r.toFixed(2)}R` : ''}</span>
      </div>
    </Link>
  )
}
