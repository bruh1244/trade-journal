import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../lib/data'
import { supabase } from '../lib/supabase'
import { calcPips, detectAssetClass, detectSession, num, pipLabel, plannedRR } from '../lib/calc'
import { fromLocalInput, money, pnlColor, toLocalInput } from '../lib/format'
import { deleteScreenshot, listScreenshots, uploadScreenshot } from '../lib/screenshots'
import { setupRules, type AssetClass, type Side, type Trade } from '../lib/types'
import { supabase as sb } from '../lib/supabase'
import SymbolPicker from './SymbolPicker'
import { TVWidget } from './TradingViewChart'
import { tvSymbol } from '../lib/symbols'
import { estimatePnl } from '../lib/fx'
import ScreenshotSlots, { emptyShots, shotsFromExisting, type ShotsValue, type SlotKind } from './ScreenshotSlots'
import { Field, Modal, Segmented, Stars, TagPicker } from './ui'

export const EMOTIONS = ['Calm', 'Confident', 'Focused', 'Patient', 'Neutral', 'Anxious', 'Fearful', 'Greedy', 'FOMO', 'Impatient', 'Frustrated', 'Revenge', 'Overconfident', 'Bored', 'Tired']
export const MISTAKES = ['No mistakes', 'Entered early', 'Entered late', 'Chased entry', 'Moved stop loss', 'No stop loss', 'Oversized', 'Closed too early', 'Held too long', 'Against my plan', 'Revenge trade', 'Overtrading', 'Ignored news']

type Form = {
  account_id: string; setup_id: string; symbol: string; asset_class: AssetClass; side: Side
  open_time: string; close_time: string; entry_price: string; exit_price: string; size: string
  stop_loss: string; take_profit: string; gross_pnl: string; commission: string; swap: string
  session: string; timeframe: string; rating: number; emotions_before: string[]; emotions_after: string[]
  mistakes: string[]; tags: string[]; rules_followed: string[]; notes: string
}

function toForm(t: Trade | undefined, defaultAccount: string): Form {
  const s = (v: number | null | undefined) => (v == null ? '' : String(v))
  return {
    account_id: t?.account_id ?? defaultAccount, setup_id: t?.setup_id ?? '', symbol: t?.symbol ?? '',
    asset_class: t?.asset_class ?? 'forex', side: t?.side ?? 'long',
    open_time: toLocalInput(t?.open_time ?? new Date().toISOString()), close_time: toLocalInput(t?.close_time ?? new Date().toISOString()),
    entry_price: s(t?.entry_price), exit_price: s(t?.exit_price), size: s(t?.size),
    stop_loss: s(t?.stop_loss), take_profit: s(t?.take_profit), gross_pnl: s(t?.gross_pnl),
    commission: t ? s(t.commission) : '', swap: t ? s(t.swap) : '',
    session: t?.session ?? '', timeframe: t?.timeframe ?? '', rating: t?.rating ?? 0,
    emotions_before: t?.emotions_before ?? [], emotions_after: t?.emotions_after ?? [], mistakes: t?.mistakes ?? [],
    tags: t?.tags ?? [], rules_followed: t?.rules_followed ?? [], notes: t?.notes ?? '',
  }
}

const n = (v: string) => (v.trim() === '' ? null : Number(v))

export default function TradeForm() {
  const { tradeFormOpen, closeTradeForm, accounts, setups, accountId, trades, reload, session } = useData()
  const editing = tradeFormOpen.trade
  const defaultAccount = accountId !== 'all' ? accountId : accounts.find((a) => !a.archived)?.id ?? ''
  const [f, setF] = useState<Form>(() => toForm(editing, defaultAccount))
  const [shots, setShots] = useState<ShotsValue>(() => emptyShots())
  // P&L is filled in automatically from prices + lot size until you type your own number.
  const [pnlTouched, setPnlTouched] = useState(false)
  const [est, setEst] = useState<{ value?: number; note?: string; error?: string; loading?: boolean }>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    if (!tradeFormOpen.open) return
    setF(toForm(editing, defaultAccount)); setError(''); setShots(emptyShots()); setPnlTouched(!!editing); setEst({})
    if (editing) listScreenshots(editing.id).then((l) => setShots(shotsFromExisting(l))).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tradeFormOpen])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }))

  const account = accounts.find((a) => a.id === f.account_id)
  const setup = setups.find((s) => s.id === f.setup_id)
  const pips = calcPips(f.symbol, f.asset_class, f.side, n(f.entry_price), n(f.exit_price))
  const net = num(f.gross_pnl) - num(f.commission) + num(f.swap)
  const rr = plannedRR({ entry_price: n(f.entry_price), stop_loss: n(f.stop_loss), take_profit: n(f.take_profit) })
  const rResult = (() => {
    const e = n(f.entry_price), x = n(f.exit_price), sl = n(f.stop_loss)
    if (e == null || x == null || sl == null || e === sl) return null
    return (f.side === 'long' ? x - e : e - x) / Math.abs(e - sl)
  })()
  const rules = setupRules(setup)
  const accCurrency = account?.currency ?? 'SGD'

  useEffect(() => {
    if (!tradeFormOpen.open) return
    let cancelled = false
    const date = (f.close_time || f.open_time || new Date().toISOString()).slice(0, 10)
    const timer = setTimeout(async () => {
      setEst((e) => ({ ...e, loading: true }))
      const r = await estimatePnl({ symbol: f.symbol, asset: f.asset_class, side: f.side, entry: n(f.entry_price), exit: n(f.exit_price), lots: n(f.size), accountCurrency: accCurrency, date })
      if (cancelled) return
      if ('value' in r) {
        setEst({ value: r.value, note: r.note })
        if (!pnlTouched) setF((p) => ({ ...p, gross_pnl: String(r.value) }))
      } else setEst({ error: r.error })
    }, 350)
    return () => { cancelled = true; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tradeFormOpen.open, f.symbol, f.asset_class, f.side, f.entry_price, f.exit_price, f.size, f.close_time, accCurrency, pnlTouched])
  const recentSymbols = useMemo(() => {
    const count = new Map<string, number>()
    for (const t of trades.slice(0, 300)) count.set(t.symbol, (count.get(t.symbol) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)
  }, [trades])
  const allTags = useMemo(() => [...new Set(trades.flatMap((t) => t.tags))].slice(0, 20), [trades])
  const customEmotions = useMemo(() => [...new Set(trades.flatMap((t) => [...t.emotions_before, ...t.emotions_after]))], [trades])
  const customMistakes = useMemo(() => [...new Set(trades.flatMap((t) => t.mistakes))], [trades])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!f.symbol.trim()) return setError('Enter the pair or symbol.')
    if (f.gross_pnl.trim() === '') return setError('Enter the P&L from your broker (use a minus sign for a loss).')
    setSaving(true); setError('')
    const open = fromLocalInput(f.open_time) ?? new Date().toISOString()
    const row = {
      account_id: f.account_id || null, setup_id: f.setup_id || null,
      symbol: f.symbol.trim().toUpperCase(), asset_class: f.asset_class, side: f.side,
      open_time: open, close_time: fromLocalInput(f.close_time),
      entry_price: n(f.entry_price), exit_price: n(f.exit_price), size: n(f.size),
      stop_loss: n(f.stop_loss), take_profit: n(f.take_profit),
      gross_pnl: num(f.gross_pnl), commission: num(f.commission), swap: num(f.swap),
      pips, session: f.session || detectSession(open), timeframe: f.timeframe || null, rating: f.rating || null,
      emotions_before: f.emotions_before, emotions_after: f.emotions_after, mistakes: f.mistakes,
      tags: f.tags, rules_followed: f.rules_followed, notes: f.notes || null,
    }
    try {
      let id = editing?.id
      if (editing) {
        const { error } = await supabase.from('trades').update(row).eq('id', editing.id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('trades').insert(row).select('id').single()
        if (error) throw error
        id = data.id
      }
      const uid = session!.user.id
      for (const k of ['htf', 'mtf', 'ltf', 'result'] as SlotKind[]) {
        const slot = shots.slots[k]
        if (slot.removed) await deleteScreenshot(slot.removed)
        if (slot.file) await uploadScreenshot(uid, id!, slot.file, k, slot.timeframe || null)
        else if (slot.existing && (slot.existing.timeframe ?? '') !== slot.timeframe) await sb.from('trade_screenshots').update({ timeframe: slot.timeframe || null }).eq('id', slot.existing.id)
      }
      for (const r of shots.extraRemoved) await deleteScreenshot(r)
      for (const file of shots.extra) await uploadScreenshot(uid, id!, file, 'other')
      await reload()
      closeTradeForm()
      navigate(`/trades/${id}`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={tradeFormOpen.open} onClose={closeTradeForm} title={editing ? `Edit ${editing.symbol} trade` : 'Add trade'} wide>
      <form onSubmit={save} className="space-y-6">
        {!accounts.length && (
          <div className="rounded-lg bg-brand-soft/60 border border-brand/30 p-3 text-sm">
            Tip: add your broker accounts in <b>Settings</b> so you can filter by account. You can still save this trade now.
          </div>
        )}

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="col-span-2"><span className="label">Pair / symbol</span>
            <SymbolPicker value={f.symbol} recent={recentSymbols} onChange={(v) => setF((p) => ({ ...p, symbol: v, asset_class: detectAssetClass(v) }))} />
          </div>
          {f.symbol && (
            <div className="col-span-2 sm:col-span-4 rounded-lg bg-ink-850 border border-ink-800 h-[5.75rem] overflow-hidden" aria-label="Current price">
              <TVWidget key={f.symbol} script="embed-widget-single-quote.js" config={{ symbol: tvSymbol(f.symbol), width: '100%', isTransparent: true, colorTheme: 'dark', locale: 'en' }} />
            </div>
          )}
          <div className="col-span-2">
            <span className="label">Direction</span>
            <Segmented value={f.side} onChange={(v) => set('side', v)} options={[
              { value: 'long', label: 'Long / Buy', activeClass: 'bg-win-soft text-win' },
              { value: 'short', label: 'Short / Sell', activeClass: 'bg-loss-soft text-loss' },
            ]} />
          </div>
          <Field label="Account" className="col-span-2">
            <select className="field" value={f.account_id} onChange={(e) => set('account_id', e.target.value)}>
              <option value="">No account</option>
              {accounts.filter((a) => !a.archived || a.id === f.account_id).map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
            </select>
          </Field>
          <Field label="Instrument type">
            <select className="field" value={f.asset_class} onChange={(e) => set('asset_class', e.target.value as AssetClass)}>
              {['forex', 'commodity', 'index', 'futures', 'crypto', 'stock'].map((a) => <option key={a} value={a}>{a[0].toUpperCase() + a.slice(1)}</option>)}
            </select>
          </Field>
          <Field label={f.asset_class === 'futures' ? 'Contracts' : 'Lot size'}>
            <input className="field" type="number" step="any" inputMode="decimal" value={f.size} onChange={(e) => set('size', e.target.value)} placeholder="1.00" />
          </Field>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Field label="Open time"><input className="field" type="datetime-local" value={f.open_time} onChange={(e) => set('open_time', e.target.value)} /></Field>
          <Field label="Close time"><input className="field" type="datetime-local" value={f.close_time} onChange={(e) => set('close_time', e.target.value)} /></Field>
          <Field label="Entry price"><input className="field" type="number" step="any" inputMode="decimal" value={f.entry_price} onChange={(e) => set('entry_price', e.target.value)} /></Field>
          <Field label="Exit price"><input className="field" type="number" step="any" inputMode="decimal" value={f.exit_price} onChange={(e) => set('exit_price', e.target.value)} /></Field>
          <Field label="Stop loss"><input className="field" type="number" step="any" inputMode="decimal" value={f.stop_loss} onChange={(e) => set('stop_loss', e.target.value)} /></Field>
          <Field label="Take profit"><input className="field" type="number" step="any" inputMode="decimal" value={f.take_profit} onChange={(e) => set('take_profit', e.target.value)} /></Field>
          <Field label="Session">
            <select className="field" value={f.session} onChange={(e) => set('session', e.target.value)}>
              <option value="">Auto</option>
              {['Asia', 'London', 'London/NY', 'New York'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </section>

        <section className="grid grid-cols-3 gap-3">
          <Field label={`P&L (${accCurrency})${pnlTouched ? '' : ' — auto'}`}>
            <input className={`field ${!pnlTouched && est.value != null ? '!border-brand/60' : ''}`} type="number" step="any" inputMode="decimal" value={f.gross_pnl}
              onChange={(e) => { setPnlTouched(true); set('gross_pnl', e.target.value) }} placeholder="auto" />
          </Field>
          <Field label="Commission"><input className="field" type="number" step="any" inputMode="decimal" value={f.commission} onChange={(e) => set('commission', e.target.value)} placeholder="0" /></Field>
          <Field label="Swap"><input className="field" type="number" step="any" inputMode="decimal" value={f.swap} onChange={(e) => set('swap', e.target.value)} placeholder="0" /></Field>
          <div className="col-span-3 flex flex-wrap gap-x-6 gap-y-1 text-sm rounded-lg bg-ink-850 px-3 py-2">
            <span className="text-ink-400">Net P&L <b className={net > 0 ? 'text-win' : net < 0 ? 'text-loss' : ''}>{money(net, account?.currency ?? 'SGD', { sign: true })}</b></span>
            <span className="text-ink-400">{pipLabel(f.asset_class, f.symbol) === 'pips' ? 'Pips' : 'Points'} <b className="text-ink-100">{pips ?? '—'}</b></span>
            <span className="text-ink-400">Planned R:R <b className="text-ink-100">{rr != null ? `1 : ${rr.toFixed(2)}` : '—'}</b></span>
            <span className="text-ink-400">Result <b className="text-ink-100">{rResult != null ? `${rResult.toFixed(2)}R` : '—'}</b></span>
            <span className="w-full text-xs text-ink-400">
              {est.value != null ? (
                <>
                  Calculated from lots × price move: <b className={pnlColor(est.value)}>{money(est.value, accCurrency, { sign: true })}</b>
                  {est.note && <span className="text-ink-600"> ({est.note}, daily rate)</span>}
                  {pnlTouched && Number(f.gross_pnl) !== est.value && <button type="button" className="ml-2 text-brand underline cursor-pointer" onClick={() => { setPnlTouched(false); set('gross_pnl', String(est.value)) }}>use this</button>}
                  {!pnlTouched && <span className="text-ink-600"> — type over it if your broker shows a different number.</span>}
                </>
              ) : est.error ? est.error : f.symbol ? 'Fill in lot size, entry and exit to calculate the P&L automatically.' : ''}
            </span>
            <span className="w-full text-xs text-ink-600">R = how many times your stop-loss distance you made or lost. Fill in entry, exit and stop loss to see it.</span>
          </div>
        </section>

        <section className="grid sm:grid-cols-2 gap-4">
          <Field label="Setup (playbook)">
            <select className="field" value={f.setup_id} onChange={(e) => { set('setup_id', e.target.value); set('rules_followed', []) }}>
              <option value="">No setup</option>{setups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <div>
            <span className="label">Trade rating</span>
            <div className="h-[2.375rem] flex items-center"><Stars value={f.rating} onChange={(v) => set('rating', v)} size={22} /></div>
          </div>
          {setup && rules.length > 0 && (
            <div className="sm:col-span-2 space-y-3">
              {([['Entry criteria', setup.entry_rules], ['SL / TP criteria', setup.exit_rules], ['Trade management', setup.risk_rules], ['Rules', (setup.rules ?? []).filter((r) => !setup.entry_rules?.includes(r) && !setup.exit_rules?.includes(r) && !setup.risk_rules?.includes(r))]] as [string, string[]][])
                .filter(([, list]) => list?.length).map(([title, list]) => (
                <div key={title}>
                  <span className="label">{title} — tick the ones you followed</span>
                  <div className="grid sm:grid-cols-2 gap-1.5">
                    {list.map((r) => (
                      <label key={r} className="flex items-center gap-2 text-sm rounded-lg bg-ink-850 px-3 py-2 cursor-pointer">
                        <input type="checkbox" className="accent-[#7c5cff]" checked={f.rules_followed.includes(r)}
                          onChange={(e) => set('rules_followed', e.target.checked ? [...f.rules_followed, r] : f.rules_followed.filter((x) => x !== r))} />
                        {r}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div><span className="label">How I felt before the trade</span><TagPicker value={f.emotions_before} onChange={(v) => set('emotions_before', v)} suggestions={[...new Set([...EMOTIONS, ...customEmotions])]} /></div>
          <div><span className="label">How I felt after the trade</span><TagPicker value={f.emotions_after} onChange={(v) => set('emotions_after', v)} suggestions={[...new Set([...EMOTIONS, ...customEmotions])]} /></div>
          <div><span className="label">Mistakes</span><TagPicker tone="loss" value={f.mistakes} onChange={(v) => set('mistakes', v)} suggestions={[...new Set([...MISTAKES, ...customMistakes])]} /></div>
          <div><span className="label">Tags</span><TagPicker value={f.tags} onChange={(v) => set('tags', v)} suggestions={allTags} placeholder="e.g. news, A+ setup — press Enter" /></div>
        </section>

        <Field label="Notes">
          <textarea className="field min-h-28" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Why did you take it? What did you see? What would you do differently?" />
        </Field>

        <section>
          <span className="label">Chart screenshots <span className="text-ink-600">— click a box, then paste (Ctrl+V), drop or pick an image</span></span>
          <ScreenshotSlots value={shots} onChange={setShots} enabled={tradeFormOpen.open} />
        </section>

        {error && <div className="text-sm text-loss">{error}</div>}
        <div className="flex justify-end gap-2 sticky bottom-0 bg-ink-900 py-3 -mb-4 border-t border-ink-800">
          <button type="button" className="btn-ghost" onClick={closeTradeForm}>Cancel</button>
          <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Save trade'}</button>
        </div>
      </form>
    </Modal>
  )
}
