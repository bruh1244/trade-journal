import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Circle, Pencil, Trash2, X } from 'lucide-react'
import { baseNet, pipLabel, plannedRR, rMultiple } from '../lib/calc'
import { useData } from '../lib/data'
import { dt, duration, money, pnlColor } from '../lib/format'
import { supabase } from '../lib/supabase'
import { deleteTradeFiles, listScreenshots } from '../lib/screenshots'
import type { Screenshot } from '../lib/types'
import TradingViewChart from '../components/TradingViewChart'
import { Empty, Stars } from '../components/ui'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex justify-between gap-3 py-2 text-sm border-b border-ink-800/60 last:border-0"><span className="text-ink-400">{label}</span><span className="text-right">{children}</span></div>
}

function Chips({ items, tone }: { items: string[]; tone: string }) {
  if (!items.length) return <span className="text-ink-600 text-sm">—</span>
  return <div className="flex flex-wrap gap-1.5">{items.map((x) => <span key={x} className={`chip ${tone}`}>{x}</span>)}</div>
}

export default function TradeDetail() {
  const { id } = useParams()
  const { trades, filtered, accountMap, setups, openTradeForm, reload } = useData()
  const navigate = useNavigate()
  const t = trades.find((x) => x.id === id)
  const [shots, setShots] = useState<(Screenshot & { url: string })[]>([])
  const [zoom, setZoom] = useState<string | null>(null)
  const [tab, setTab] = useState<'chart' | 'shots'>('shots')

  const ordered = useMemo(() => [...filtered].sort((a, b) => b.open_time.localeCompare(a.open_time)), [filtered])
  const idx = ordered.findIndex((x) => x.id === id)

  useEffect(() => {
    if (!id) return
    listScreenshots(id).then((s) => { setShots(s); setTab(s.length ? 'shots' : 'chart') }).catch(() => setShots([]))
  }, [id, t?.created_at, trades])

  if (!t) return <Empty title="Trade not found"><Link className="text-brand underline" to="/trades">Back to trades</Link></Empty>

  const acc = t.account_id ? accountMap.get(t.account_id) : undefined
  const cur = acc?.currency ?? 'SGD'
  const setup = setups.find((s) => s.id === t.setup_id)
  const r = rMultiple(t), rr = plannedRR(t)
  const net = Number(t.net_pnl)

  async function toggleReviewed() {
    await supabase.from('trades').update({ reviewed: !t!.reviewed }).eq('id', t!.id)
    reload()
  }
  async function remove() {
    if (!confirm(`Delete this ${t!.symbol} trade and its screenshots? This cannot be undone.`)) return
    await deleteTradeFiles(t!.id)
    const { error } = await supabase.from('trades').delete().eq('id', t!.id)
    if (error) return alert(error.message)
    await reload()
    navigate('/trades')
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <button className="btn-ghost !p-1.5" onClick={() => navigate('/trades')} aria-label="Back"><ArrowLeft size={18} /></button>
          <button className="btn-ghost !p-1.5" disabled={idx <= 0} onClick={() => navigate(`/trades/${ordered[idx - 1].id}`)} aria-label="Newer trade"><ChevronLeft size={18} /></button>
          <button className="btn-ghost !p-1.5" disabled={idx < 0 || idx >= ordered.length - 1} onClick={() => navigate(`/trades/${ordered[idx + 1].id}`)} aria-label="Older trade"><ChevronRight size={18} /></button>
          <h1 className="text-xl sm:text-2xl font-semibold ml-1">{t.symbol}</h1>
          <span className="text-ink-400 text-sm">{new Date(t.open_time).toLocaleDateString('en-SG', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-outline" onClick={toggleReviewed}>
            {t.reviewed ? <CheckCircle2 size={16} className="text-brand" /> : <Circle size={16} />} {t.reviewed ? 'Reviewed' : 'Mark as reviewed'}
          </button>
          <button className="btn-primary" onClick={() => openTradeForm(t)}><Pencil size={16} /> Edit</button>
          <button className="btn-danger" onClick={remove} aria-label="Delete trade"><Trash2 size={16} /></button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[340px_1fr] gap-4">
        <aside className="card p-4 h-fit">
          <div className="border-l-4 pl-3 mb-3" style={{ borderColor: net >= 0 ? '#22c993' : '#f2555a' }}>
            <div className="text-xs text-ink-400">Net P&L</div>
            <div className={`text-3xl font-semibold ${pnlColor(net)}`}>{money(net, cur, { sign: true })}</div>
            {cur !== 'SGD' && <div className="text-xs text-ink-400">≈ {money(baseNet(t, accountMap), 'SGD', { sign: true })}</div>}
          </div>
          <Row label="Side"><span className={t.side === 'long' ? 'text-win font-semibold' : 'text-loss font-semibold'}>{t.side.toUpperCase()}</span></Row>
          <Row label="Account">{acc ? `${acc.name}${acc.broker ? ' · ' + acc.broker : ''}` : '—'}</Row>
          <Row label={t.asset_class === 'futures' ? 'Contracts' : 'Lots'}>{t.size ?? '—'}</Row>
          <Row label="Entry → Exit">{t.entry_price ?? '—'} → {t.exit_price ?? '—'}</Row>
          <Row label="Stop loss / Take profit">{t.stop_loss ?? '—'} / {t.take_profit ?? '—'}</Row>
          <Row label={pipLabel(t.asset_class, t.symbol) === 'pips' ? 'Pips' : 'Points'}><span className={pnlColor(Number(t.pips ?? 0))}>{t.pips ?? '—'}</span></Row>
          <Row label="R-multiple">{r != null ? `${r.toFixed(2)}R` : '—'}</Row>
          <Row label="Planned R:R">{rr != null ? `1 : ${rr.toFixed(2)}` : '—'}</Row>
          <Row label="Gross P&L">{money(Number(t.gross_pnl), cur)}</Row>
          <Row label="Commission / Swap">{money(-Number(t.commission), cur)} / {money(Number(t.swap), cur)}</Row>
          <Row label="Amount risked">{t.risk_amount != null ? money(Number(t.risk_amount), cur) : '—'}</Row>
          <Row label="Session">{t.session ?? '—'}</Row>
          <Row label="Timeframe">{t.timeframe ?? '—'}</Row>
          <Row label="Opened">{dt(t.open_time)}</Row>
          <Row label="Closed">{dt(t.close_time)}</Row>
          <Row label="Duration">{duration(t.open_time, t.close_time)}</Row>
          <Row label="Setup">{setup ? <span className="chip" style={{ background: setup.color + '33', color: setup.color }}>{setup.name}</span> : '—'}</Row>
          <Row label="Rating"><Stars value={t.rating ?? 0} size={15} /></Row>
          {setup && setup.rules.length > 0 && (
            <div className="pt-3">
              <div className="text-xs text-ink-400 mb-1.5">Rules followed ({t.rules_followed.length}/{setup.rules.length})</div>
              <ul className="space-y-1 text-sm">
                {setup.rules.map((rule) => (
                  <li key={rule} className="flex gap-2">{t.rules_followed.includes(rule) ? <CheckCircle2 size={16} className="text-win shrink-0 mt-0.5" /> : <X size={16} className="text-loss shrink-0 mt-0.5" />}{rule}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        <div className="space-y-4 min-w-0">
          <div className="card overflow-hidden">
            <div className="flex border-b border-ink-800">
              {(['shots', 'chart'] as const).map((k) => (
                <button key={k} onClick={() => setTab(k)} className={`px-4 py-2.5 text-sm font-medium cursor-pointer ${tab === k ? 'text-ink-100 border-b-2 border-brand' : 'text-ink-400'}`}>
                  {k === 'shots' ? `Screenshots (${shots.length})` : 'Live chart'}
                </button>
              ))}
            </div>
            {tab === 'chart' ? (
              <div className="h-[420px] sm:h-[520px]"><TradingViewChart symbol={t.symbol} asset={t.asset_class} /></div>
            ) : shots.length ? (
              <div className="p-3 grid sm:grid-cols-2 gap-3">
                {shots.map((s) => (
                  <button key={s.id} onClick={() => setZoom(s.url)} className="rounded-lg overflow-hidden bg-ink-850 cursor-zoom-in">
                    <img src={s.url} className="w-full h-auto" alt="Trade screenshot" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-ink-400">No screenshots yet. Click <b>Edit</b> to add some.</div>
            )}
          </div>

          <div className="card p-4 grid sm:grid-cols-2 gap-4">
            <div><div className="label">Feeling before</div><Chips items={t.emotions_before} tone="bg-brand-soft text-[#b9a8ff]" /></div>
            <div><div className="label">Feeling after</div><Chips items={t.emotions_after} tone="bg-brand-soft text-[#b9a8ff]" /></div>
            <div><div className="label">Mistakes</div><Chips items={t.mistakes} tone="bg-loss-soft text-loss" /></div>
            <div><div className="label">Tags</div><Chips items={t.tags} tone="bg-ink-800 text-ink-300" /></div>
          </div>

          <div className="card p-4">
            <div className="label">Trade notes</div>
            {t.notes ? <p className="whitespace-pre-wrap text-sm leading-relaxed">{t.notes}</p> : <p className="text-sm text-ink-600">No notes.</p>}
          </div>
        </div>
      </div>

      {zoom && (
        <div className="fixed inset-0 z-50 bg-black/90 grid place-items-center p-2 cursor-zoom-out" onClick={() => setZoom(null)}>
          <img src={zoom} className="max-h-full max-w-full object-contain" alt="Screenshot full size" />
        </div>
      )}
    </>
  )
}
