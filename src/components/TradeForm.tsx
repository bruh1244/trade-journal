import { useEffect, useMemo, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../lib/data'
import { supabase } from '../lib/supabase'
import { calcPips, COMMON_SYMBOLS, detectAssetClass, detectSession, num, pipLabel, plannedRR } from '../lib/calc'
import { fromLocalInput, money, toLocalInput } from '../lib/format'
import { deleteScreenshot, listScreenshots, uploadScreenshot } from '../lib/screenshots'
import type { AssetClass, Screenshot, Side, Trade } from '../lib/types'
import { Field, Modal, Segmented, Stars, TagPicker } from './ui'

export const EMOTIONS = ['Calm', 'Confident', 'Focused', 'Patient', 'Neutral', 'Anxious', 'Fearful', 'Greedy', 'FOMO', 'Impatient', 'Frustrated', 'Revenge', 'Overconfident', 'Bored', 'Tired']
export const MISTAKES = ['No mistakes', 'Entered early', 'Entered late', 'Chased entry', 'Moved stop loss', 'No stop loss', 'Oversized', 'Closed too early', 'Held too long', 'Against my plan', 'Revenge trade', 'Overtrading', 'Ignored news']
const TIMEFRAMES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1']

type Form = {
  account_id: string; setup_id: string; symbol: string; asset_class: AssetClass; side: Side
  open_time: string; close_time: string; entry_price: string; exit_price: string; size: string
  stop_loss: string; take_profit: string; gross_pnl: string; commission: string; swap: string; risk_amount: string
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
    commission: t ? s(t.commission) : '', swap: t ? s(t.swap) : '', risk_amount: s(t?.risk_amount),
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
  const [files, setFiles] = useState<File[]>([])
  const [existing, setExisting] = useState<(Screenshot & { url: string })[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    if (!tradeFormOpen.open) return
    setF(toForm(editing, defaultAccount)); setFiles([]); setError(''); setExisting([])
    if (editing) listScreenshots(editing.id).then(setExisting).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tradeFormOpen])

  // Paste screenshots straight from the clipboard.
  useEffect(() => {
    if (!tradeFormOpen.open) return
    const onPaste = (e: ClipboardEvent) => {
      const imgs = [...(e.clipboardData?.files ?? [])].filter((x) => x.type.startsWith('image/'))
      if (imgs.length) { e.preventDefault(); setFiles((prev) => [...prev, ...imgs]) }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [tradeFormOpen.open])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }))
  const previews = useMemo(() => files.map((x) => URL.createObjectURL(x)), [files])
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])

  const account = accounts.find((a) => a.id === f.account_id)
  const setup = setups.find((s) => s.id === f.setup_id)
  const pips = calcPips(f.symbol, f.asset_class, f.side, n(f.entry_price), n(f.exit_price))
  const net = num(f.gross_pnl) - num(f.commission) + num(f.swap)
  const rr = plannedRR({ entry_price: n(f.entry_price), stop_loss: n(f.stop_loss), take_profit: n(f.take_profit) })
  const recentSymbols = useMemo(() => [...new Set([...trades.map((t) => t.symbol), ...COMMON_SYMBOLS])], [trades])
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
      gross_pnl: num(f.gross_pnl), commission: num(f.commission), swap: num(f.swap), risk_amount: n(f.risk_amount),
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
      for (const file of files) await uploadScreenshot(session!.user.id, id!, file)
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
          <Field label="Pair / symbol" className="col-span-2">
            <input
              className="field uppercase" list="symbols" value={f.symbol} placeholder="EURUSD" autoFocus={!editing}
              onChange={(e) => { const v = e.target.value; setF((p) => ({ ...p, symbol: v, asset_class: detectAssetClass(v) })) }}
            />
            <datalist id="symbols">{recentSymbols.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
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
          <Field label="Timeframe">
            <select className="field" value={f.timeframe} onChange={(e) => set('timeframe', e.target.value)}>
              <option value="">—</option>{TIMEFRAMES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Field label={`P&L (${account?.currency ?? 'SGD'})`}>
            <input className="field" type="number" step="any" inputMode="decimal" value={f.gross_pnl} onChange={(e) => set('gross_pnl', e.target.value)} placeholder="-45.20" />
          </Field>
          <Field label="Commission"><input className="field" type="number" step="any" inputMode="decimal" value={f.commission} onChange={(e) => set('commission', e.target.value)} placeholder="0" /></Field>
          <Field label="Swap"><input className="field" type="number" step="any" inputMode="decimal" value={f.swap} onChange={(e) => set('swap', e.target.value)} placeholder="0" /></Field>
          <Field label="Amount risked"><input className="field" type="number" step="any" inputMode="decimal" value={f.risk_amount} onChange={(e) => set('risk_amount', e.target.value)} placeholder="for R-multiple" /></Field>
          <div className="col-span-2 sm:col-span-4 flex flex-wrap gap-x-6 gap-y-1 text-sm rounded-lg bg-ink-850 px-3 py-2">
            <span className="text-ink-400">Net P&L <b className={net > 0 ? 'text-win' : net < 0 ? 'text-loss' : ''}>{money(net, account?.currency ?? 'SGD', { sign: true })}</b></span>
            <span className="text-ink-400">{pipLabel(f.asset_class, f.symbol) === 'pips' ? 'Pips' : 'Points'} <b className="text-ink-100">{pips ?? '—'}</b></span>
            <span className="text-ink-400">Planned R:R <b className="text-ink-100">{rr != null ? `1 : ${rr.toFixed(2)}` : '—'}</b></span>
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
            <div className="h-[38px] flex items-center"><Stars value={f.rating} onChange={(v) => set('rating', v)} size={22} /></div>
          </div>
          {setup && setup.rules.length > 0 && (
            <div className="sm:col-span-2">
              <span className="label">Rules I followed</span>
              <div className="grid sm:grid-cols-2 gap-1.5">
                {setup.rules.map((r) => (
                  <label key={r} className="flex items-center gap-2 text-sm rounded-lg bg-ink-850 px-3 py-2 cursor-pointer">
                    <input type="checkbox" className="accent-[#7c5cff]" checked={f.rules_followed.includes(r)}
                      onChange={(e) => set('rules_followed', e.target.checked ? [...f.rules_followed, r] : f.rules_followed.filter((x) => x !== r))} />
                    {r}
                  </label>
                ))}
              </div>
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
          <span className="label">Screenshots <span className="text-ink-600">(you can also paste with Ctrl+V)</span></span>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {existing.map((s) => (
              <div key={s.id} className="relative group aspect-video rounded-lg overflow-hidden bg-ink-850">
                <img src={s.url} className="w-full h-full object-cover" />
                <button type="button" className="absolute top-1 right-1 rounded-md bg-black/70 p-1 text-loss"
                  onClick={async () => { if (confirm('Delete this screenshot?')) { await deleteScreenshot(s); setExisting((x) => x.filter((y) => y.id !== s.id)) } }}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {previews.map((u, i) => (
              <div key={u} className="relative aspect-video rounded-lg overflow-hidden bg-ink-850 ring-1 ring-brand/50">
                <img src={u} className="w-full h-full object-cover" />
                <button type="button" className="absolute top-1 right-1 rounded-md bg-black/70 p-1 text-loss" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </div>
            ))}
            <label className="aspect-video rounded-lg border border-dashed border-ink-600 flex flex-col items-center justify-center gap-1 text-xs text-ink-400 cursor-pointer hover:border-brand hover:text-ink-100">
              <ImagePlus size={20} /> Add image
              <input type="file" accept="image/*" multiple hidden onChange={(e) => { const picked = [...(e.target.files ?? [])]; setFiles((x) => [...x, ...picked]); e.target.value = '' }} />
            </label>
          </div>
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
