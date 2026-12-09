import { useEffect, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { SHOT_SLOTS } from '../lib/screenshots'
import type { Screenshot, ShotKind } from '../lib/types'

export type SlotKind = 'htf' | 'mtf' | 'ltf' | 'result'
export interface SlotState { file?: File; existing?: Screenshot & { url: string }; timeframe: string; removed?: Screenshot }
export type Slots = Record<SlotKind, SlotState>
export interface ShotsValue { slots: Slots; extra: File[]; extraExisting: (Screenshot & { url: string })[]; extraRemoved: Screenshot[] }

export function emptyShots(defaults: Partial<Record<SlotKind, string>> = {}): ShotsValue {
  return {
    slots: { htf: { timeframe: defaults.htf ?? 'H4' }, mtf: { timeframe: defaults.mtf ?? 'H1' }, ltf: { timeframe: defaults.ltf ?? 'M5' }, result: { timeframe: '' } },
    extra: [], extraExisting: [], extraRemoved: [],
  }
}

export function shotsFromExisting(list: (Screenshot & { url: string })[]): ShotsValue {
  const v = emptyShots()
  for (const s of list) {
    const k = s.kind as ShotKind
    if (k !== 'other' && !v.slots[k].existing) v.slots[k] = { existing: s, timeframe: s.timeframe ?? v.slots[k].timeframe }
    else v.extraExisting.push(s)
  }
  return v
}

function usePreview(file?: File) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!file) { setUrl(undefined); return }
    const u = URL.createObjectURL(file); setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  return url
}

function Slot({ kind, state, active, onActivate, onFile, onRemove, onTf }: {
  kind: SlotKind; state: SlotState; active: boolean; onActivate: () => void
  onFile: (f: File) => void; onRemove: () => void; onTf: (tf: string) => void
}) {
  const meta = SHOT_SLOTS.find((s) => s.kind === kind)!
  const preview = usePreview(state.file)
  const src = preview ?? state.existing?.url
  const [drag, setDrag] = useState(false)
  return (
    <div onClick={onActivate} className={`rounded-xl border p-2 transition ${active ? 'border-brand bg-brand-soft/30' : 'border-ink-700 bg-ink-850'}`}>
      <div className="flex items-center justify-between mb-1.5 gap-2">
        <div className="min-w-0">
          <span className="text-xs font-bold tracking-wide">{meta.label}</span>
          <span className="text-[0.6875rem] text-ink-400 ml-1.5 hidden sm:inline">{meta.hint.split(' — ')[1]}</span>
        </div>
        {meta.tfs.length > 0 && (
          <select className="bg-ink-800 border border-ink-700 rounded-md text-xs px-1.5 py-0.5" value={state.timeframe} onChange={(e) => onTf(e.target.value)} onClick={(e) => e.stopPropagation()}>
            {[...new Set([...meta.tfs, state.timeframe].filter(Boolean))].map((t) => <option key={t}>{t}</option>)}
          </select>
        )}
      </div>
      {src ? (
        <div className="relative aspect-video rounded-lg overflow-hidden bg-ink-900">
          <img src={src} className="w-full h-full object-cover" alt={`${meta.label} screenshot`} />
          <button type="button" className="absolute top-1 right-1 rounded-md bg-black/70 p-1 text-loss" aria-label={`Remove ${meta.label}`} onClick={(e) => { e.stopPropagation(); onRemove() }}><Trash2 size={14} /></button>
        </div>
      ) : (
        <label
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f?.type.startsWith('image/')) onFile(f) }}
          className={`aspect-video rounded-lg border border-dashed flex flex-col items-center justify-center gap-1 text-[0.6875rem] text-center px-2 cursor-pointer transition ${drag ? 'border-brand text-ink-100' : 'border-ink-600 text-ink-400 hover:border-brand hover:text-ink-100'}`}>
          <ImagePlus size={18} />
          <span>{active ? 'Paste (Ctrl+V), drop or tap' : 'Tap to add'}</span>
          <input type="file" accept="image/*" hidden aria-label={`${meta.label} screenshot`} onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} />
        </label>
      )}
    </div>
  )
}

export default function ScreenshotSlots({ value, onChange, enabled }: { value: ShotsValue; onChange: (v: ShotsValue) => void; enabled: boolean }) {
  const [active, setActive] = useState<SlotKind | 'extra'>('htf')
  const setSlot = (k: SlotKind, patch: Partial<SlotState>) => onChange({ ...value, slots: { ...value.slots, [k]: { ...value.slots[k], ...patch } } })
  const putFile = (k: SlotKind, f: File) => {
    const cur = value.slots[k]
    setSlot(k, { file: f, existing: undefined, removed: cur.existing ?? cur.removed })
  }

  // Paste goes into the highlighted slot, or the first empty one.
  useEffect(() => {
    if (!enabled) return
    const onPaste = (e: ClipboardEvent) => {
      const img = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
      if (!img) return
      e.preventDefault()
      const order: SlotKind[] = ['htf', 'mtf', 'ltf', 'result']
      const isEmpty = (k: SlotKind) => !value.slots[k].file && !value.slots[k].existing
      const target = active !== 'extra' && isEmpty(active) ? active : order.find(isEmpty) ?? (active !== 'extra' ? active : undefined)
      if (target) { putFile(target, img); const next = order[order.indexOf(target) + 1]; if (next) setActive(next) }
      else onChange({ ...value, extra: [...value.extra, img] })
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })

  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {(['htf', 'mtf', 'ltf', 'result'] as SlotKind[]).map((k) => (
          <Slot key={k} kind={k} state={value.slots[k]} active={active === k} onActivate={() => setActive(k)}
            onFile={(f) => putFile(k, f)}
            onRemove={() => { const cur = value.slots[k]; setSlot(k, { file: undefined, existing: undefined, removed: cur.existing ?? cur.removed }) }}
            onTf={(tf) => setSlot(k, { timeframe: tf })} />
        ))}
      </div>
      <ExtraShots value={value} onChange={onChange} />
    </div>
  )
}

function ExtraShots({ value, onChange }: { value: ShotsValue; onChange: (v: ShotsValue) => void }) {
  const previews = value.extra.map((f) => ({ f, url: URL.createObjectURL(f) }))
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)))
  return (
    <div className="mt-2 flex flex-wrap gap-2 items-center">
      {value.extraExisting.map((s) => (
        <div key={s.id} className="relative h-14 aspect-video rounded-md overflow-hidden">
          <img src={s.url} className="h-full w-full object-cover" />
          <button type="button" className="absolute top-0.5 right-0.5 rounded bg-black/70 p-0.5 text-loss" onClick={() => onChange({ ...value, extraExisting: value.extraExisting.filter((x) => x.id !== s.id), extraRemoved: [...value.extraRemoved, s] })}><Trash2 size={12} /></button>
        </div>
      ))}
      {previews.map((p, i) => (
        <div key={p.url} className="relative h-14 aspect-video rounded-md overflow-hidden ring-1 ring-brand/50">
          <img src={p.url} className="h-full w-full object-cover" />
          <button type="button" className="absolute top-0.5 right-0.5 rounded bg-black/70 p-0.5 text-loss" onClick={() => onChange({ ...value, extra: value.extra.filter((_, j) => j !== i) })}><Trash2 size={12} /></button>
        </div>
      ))}
      <label className="text-xs text-ink-400 hover:text-ink-100 cursor-pointer underline underline-offset-2">
        + add extra images
        <input type="file" accept="image/*" multiple hidden onChange={(e) => { const picked = [...(e.target.files ?? [])]; onChange({ ...value, extra: [...value.extra, ...picked] }); e.target.value = '' }} />
      </label>
    </div>
  )
}
