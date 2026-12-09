import { Link } from 'react-router-dom'
import { CheckCircle2, Images, LineChart } from 'lucide-react'
import { baseNet, rMultiple, tradeNumber } from '../lib/calc'
import { useData } from '../lib/data'
import { money, pnlColor } from '../lib/format'
import type { ShotKind, Trade } from '../lib/types'
import { Stars } from './ui'

export interface Cover { url: string; kind: ShotKind; timeframe: string | null; count: number }

export default function TradeCard({ t, cover }: { t: Trade; cover?: Cover }) {
  const { accountMap, setups, trades } = useData()
  const n = baseNet(t, accountMap)
  const r = rMultiple(t)
  const setup = setups.find((s) => s.id === t.setup_id)
  const win = n > 0.004, loss = n < -0.004
  return (
    <Link to={`/trades/${t.id}`} className="card overflow-hidden group flex flex-col hover:border-ink-600 transition">
      <div className="relative aspect-[16/10] bg-ink-850 overflow-hidden">
        {cover ? (
          <img src={cover.url} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" alt={`${t.symbol} chart`} />
        ) : (
          <div className="h-full w-full grid place-items-center bg-[radial-gradient(ellipse_at_bottom,_#1c2130,_#11141d)]">
            <div className="text-center text-ink-600">
              <LineChart size={28} className="mx-auto" />
              <div className="text-[0.6875rem] mt-1">No screenshot</div>
            </div>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 p-2 flex justify-between items-start">
          <span className={`chip font-bold backdrop-blur ${t.side === 'long' ? 'bg-win/25 text-win' : 'bg-loss/25 text-loss'}`}>{t.side === 'long' ? 'LONG' : 'SHORT'}</span>
          <span className={`rounded-lg px-2 py-1 text-sm font-bold backdrop-blur shadow-lg ${win ? 'bg-win text-ink-950' : loss ? 'bg-loss text-white' : 'bg-ink-700 text-ink-100'}`}>{money(n, undefined, { sign: true })}</span>
        </div>
        {cover && (
          <div className="absolute bottom-2 left-2 flex gap-1">
            <span className="chip bg-black/60 text-ink-100 backdrop-blur">{cover.kind === 'other' ? 'Chart' : cover.kind.toUpperCase()}{cover.timeframe ? ` · ${cover.timeframe}` : ''}</span>
            {cover.count > 1 && <span className="chip bg-black/60 text-ink-100 backdrop-blur"><Images size={11} /> {cover.count}</span>}
          </div>
        )}
      </div>
      <div className="p-3 flex-1 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="font-semibold">{t.symbol} {t.reviewed && <CheckCircle2 size={14} className="inline text-brand -mt-0.5" aria-label="Reviewed" />}</div>
          <div className="text-right leading-tight">
            <div className="text-xs font-medium text-ink-300">{new Date(t.open_time).toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} <span className="text-ink-400">· #{tradeNumber(t, trades)}</span></div>
            <div className="text-[0.6875rem] text-ink-400">{new Date(t.open_time).toLocaleTimeString('en-SG', { hour: '2-digit', minute: '2-digit', hour12: false })} · {t.session}</div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1 text-center">
          <div className="rounded-md bg-ink-850 py-1"><div className="text-[0.625rem] text-ink-400">R</div><div className={`text-xs font-semibold ${pnlColor(r ?? 0)}`}>{r != null ? r.toFixed(2) : '—'}</div></div>
          <div className="rounded-md bg-ink-850 py-1"><div className="text-[0.625rem] text-ink-400">{t.asset_class === 'forex' || /^XA/.test(t.symbol) ? 'Pips' : 'Pts'}</div><div className={`text-xs font-semibold ${pnlColor(Number(t.pips ?? 0))}`}>{t.pips ?? '—'}</div></div>
          <div className="rounded-md bg-ink-850 py-1"><div className="text-[0.625rem] text-ink-400">Lots</div><div className="text-xs font-semibold">{t.size ?? '—'}</div></div>
        </div>
        <div className="flex flex-wrap gap-1 min-h-5">
          {setup && <span className="chip" style={{ background: setup.color + '33', color: setup.color }}>{setup.name}</span>}
          {t.emotions_before.slice(0, 2).map((e) => <span key={e} className="chip bg-brand-soft text-[#c9bcff]">{e}</span>)}
          {t.mistakes.filter((m) => m !== 'No mistakes').slice(0, 1).map((m) => <span key={m} className="chip bg-loss-soft text-loss">{m}</span>)}
        </div>
        <div className="mt-auto"><Stars value={t.rating ?? 0} size={12} /></div>
      </div>
    </Link>
  )
}
