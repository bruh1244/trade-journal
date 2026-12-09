import { useEffect, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { useData } from '../lib/data'
import { supabase, SCREENSHOT_BUCKET } from '../lib/supabase'
import { signUrls, uploadSetupImage } from '../lib/screenshots'
import { SESSIONS } from '../lib/calc'
import { SYMBOLS } from '../lib/symbols'
import type { Setup } from '../lib/types'
import { Field, TagPicker } from './ui'

export const SETUP_COLORS = ['#7c5cff', '#22c993', '#f59e0b', '#3b82f6', '#ec4899', '#14b8a6', '#f2555a', '#a3e635']
export const CATEGORIES = ['Breakout', 'Trend continuation', 'Reversal', 'Pullback', 'Range', 'Liquidity sweep', 'Supply & demand', 'News', 'Scalp']
const TFS = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1']

const lines = (s: string) => s.split('\n').map((r) => r.trim()).filter(Boolean)

export default function SetupForm({ setup, onClose }: { setup: Partial<Setup>; onClose: () => void }) {
  const { reload, session } = useData()
  const [f, setF] = useState({
    name: setup.name ?? '', description: setup.description ?? '', color: setup.color ?? SETUP_COLORS[0], category: setup.category ?? '',
    timeframes: setup.timeframes ?? [], sessions: setup.sessions ?? [], pairs: setup.pairs ?? [],
    entry: (setup.entry_rules?.length ? setup.entry_rules : setup.rules ?? []).join('\n'),
    exit: (setup.exit_rules ?? []).join('\n'), risk: (setup.risk_rules ?? []).join('\n'),
  })
  const [image, setImage] = useState<File | null>(null)
  const [imagePath, setImagePath] = useState(setup.image_path ?? null)
  const [imageUrl, setImageUrl] = useState<string>()
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))

  useEffect(() => {
    if (image) { const u = URL.createObjectURL(image); setImageUrl(u); return () => URL.revokeObjectURL(u) }
    if (imagePath) signUrls([imagePath]).then((m) => setImageUrl(m.get(imagePath)))
    else setImageUrl(undefined)
  }, [image, imagePath])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      let path = imagePath
      if (image) {
        path = await uploadSetupImage(session!.user.id, image)
        if (setup.image_path) await supabase.storage.from(SCREENSHOT_BUCKET).remove([setup.image_path])
      } else if (!imagePath && setup.image_path) {
        await supabase.storage.from(SCREENSHOT_BUCKET).remove([setup.image_path])
      }
      const row = {
        name: f.name, description: f.description || null, color: f.color, category: f.category || null,
        timeframes: f.timeframes, sessions: f.sessions, pairs: f.pairs,
        entry_rules: lines(f.entry), exit_rules: lines(f.exit), risk_rules: lines(f.risk), rules: [], image_path: path,
      }
      const { error } = setup.id ? await supabase.from('setups').update(row).eq('id', setup.id) : await supabase.from('setups').insert(row)
      if (error) throw error
      await reload(); onClose()
    } catch (err) { alert((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Setup name"><input className="field" required value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. London breakout" /></Field>
        <Field label="Type of setup">
          <input className="field" list="cats" value={f.category} onChange={(e) => set('category', e.target.value)} placeholder="e.g. Breakout" />
          <datalist id="cats">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
      </div>
      <Field label="Description — what does this setup look like?"><textarea className="field min-h-20" value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="Price sweeps the Asia high, breaks structure on M15, then I enter on the retest…" /></Field>

      <div>
        <span className="label">Example chart (cover picture)</span>
        {imageUrl ? (
          <div className="relative aspect-[21/9] rounded-xl overflow-hidden bg-ink-850">
            <img src={imageUrl} className="h-full w-full object-cover" alt="Setup example" />
            <button type="button" className="absolute top-2 right-2 rounded-md bg-black/70 p-1.5 text-loss" onClick={() => { setImage(null); setImagePath(null) }} aria-label="Remove image"><Trash2 size={15} /></button>
          </div>
        ) : (
          <label className="aspect-[21/9] rounded-xl border border-dashed border-ink-600 flex flex-col items-center justify-center gap-1 text-sm text-ink-400 cursor-pointer hover:border-brand hover:text-ink-100">
            <ImagePlus size={22} /> Add an A+ example of this setup
            <input type="file" accept="image/*" hidden onChange={(e) => { const x = e.target.files?.[0]; if (x) setImage(x); e.target.value = '' }} />
          </label>
        )}
      </div>

      <div><span className="label">Pairs I trade it on</span><TagPicker value={f.pairs} onChange={(v) => set('pairs', v.map((x) => x.toUpperCase()))} suggestions={SYMBOLS.slice(0, 10).map((s) => s.symbol).concat('XAUUSD').filter((v, i, a) => a.indexOf(v) === i)} placeholder="Other pair — press Enter" /></div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div><span className="label">Timeframes</span><TagPicker value={f.timeframes} onChange={(v) => set('timeframes', v)} suggestions={TFS} placeholder="" /></div>
        <div><span className="label">Sessions</span><TagPicker value={f.sessions} onChange={(v) => set('sessions', v)} suggestions={SESSIONS} placeholder="" /></div>
      </div>

      <div className="grid gap-3">
        <Field label="✅ Entry criteria (one per line)"><textarea className="field min-h-24" value={f.entry} onChange={(e) => set('entry', e.target.value)} placeholder={'H4 trend agrees with my direction\nLiquidity sweep before entry\nM5 break of structure'} /></Field>
        <Field label="🎯 SL / TP criteria (one per line)"><textarea className="field min-h-20" value={f.exit} onChange={(e) => set('exit', e.target.value)} placeholder={'TP at next H1 liquidity\nMove SL to breakeven at 1R'} /></Field>
        <Field label="🛡️ Trade management (one per line)"><textarea className="field min-h-20" value={f.risk} onChange={(e) => set('risk', e.target.value)} placeholder={'Risk max 1% per trade\nNo trades 30 min before red-folder news'} /></Field>
      </div>

      <div><span className="label">Colour</span><div className="flex gap-2">{SETUP_COLORS.map((c) => <button type="button" key={c} onClick={() => set('color', c)} aria-label={`Colour ${c}`} className={`h-7 w-7 rounded-full cursor-pointer ${f.color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-ink-900' : ''}`} style={{ background: c }} />)}</div></div>
      <div className="flex justify-end gap-2 sticky bottom-0 bg-ink-900 py-3 -mb-4 border-t border-ink-800"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save setup'}</button></div>
    </form>
  )
}
