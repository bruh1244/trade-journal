import { useEffect, useState, type ReactNode } from 'react'
import { Info, Star, X } from 'lucide-react'

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4" onMouseDown={onClose}>
      <div
        className={`card w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[94dvh] flex flex-col rounded-b-none sm:rounded-2xl shadow-2xl`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-ink-800">
          <h2 className="font-semibold">{title}</h2>
          <button className="btn-ghost !p-1.5" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

export function Stars({ value, onChange, size = 18 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i} type="button" disabled={!onChange}
          onClick={() => onChange?.(i === value ? 0 : i)}
          className={onChange ? 'cursor-pointer' : 'cursor-default'}
          aria-label={`${i} stars`}
        >
          <Star size={size} className={i <= value ? 'fill-amber-400 text-amber-400' : 'text-ink-600'} />
        </button>
      ))}
    </div>
  )
}

/** Pick from suggestions or type your own tag and press Enter. */
export function TagPicker({ value, onChange, suggestions, tone = 'brand', placeholder = 'Type and press Enter' }: {
  value: string[]; onChange: (v: string[]) => void; suggestions: string[]; tone?: 'brand' | 'win' | 'loss'; placeholder?: string
}) {
  const [text, setText] = useState('')
  const toneCls = tone === 'win' ? 'bg-win-soft text-win border-win/40' : tone === 'loss' ? 'bg-loss-soft text-loss border-loss/40' : 'bg-brand-soft text-[#b9a8ff] border-brand/40'
  const toggle = (s: string) => onChange(value.includes(s) ? value.filter((x) => x !== s) : [...value, s])
  const all = [...new Set([...suggestions, ...value])]
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {all.map((s) => (
          <button
            type="button" key={s} onClick={() => toggle(s)}
            className={`chip border cursor-pointer transition ${value.includes(s) ? toneCls : 'border-ink-700 text-ink-400 hover:text-ink-100 hover:border-ink-600'}`}
          >{s}</button>
        ))}
      </div>
      <input
        className="field mt-2 !py-1.5" value={text} placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            const v = text.trim()
            if (v && !value.includes(v)) onChange([...value, v])
            setText('')
          }
        }}
      />
    </div>
  )
}

export function Hint({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="relative inline-flex align-middle" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" className="text-ink-600 hover:text-ink-300 cursor-help" aria-label={text} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((o) => !o) }}><Info size={13} /></button>
      {open && <span className="absolute z-40 left-1/2 -translate-x-1/2 top-5 w-60 rounded-lg bg-ink-700 border border-ink-600 p-2.5 text-xs font-normal normal-case tracking-normal text-ink-100 shadow-xl leading-relaxed text-left">{text}</span>}
    </span>
  )
}

export function StatCard({ label, value, sub, valueClass = '', children, hint }: { label: string; value: ReactNode; sub?: ReactNode; valueClass?: string; children?: ReactNode; hint?: string }) {
  return (
    <div className="card p-4 flex items-center justify-between gap-3 min-w-0">
      <div className="min-w-0">
        <div className="text-xs text-ink-400 font-medium flex items-center gap-1">{label}{hint && <Hint text={hint} />}</div>
        <div className={`text-xl sm:text-2xl font-semibold mt-1 truncate ${valueClass}`}>{value}</div>
        {sub && <div className="text-xs text-ink-400 mt-1">{sub}</div>}
      </div>
      {children}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card p-10 text-center">
      <div className="font-medium">{title}</div>
      {children && <div className="text-sm text-ink-400 mt-2">{children}</div>}
    </div>
  )
}

export function Spinner() {
  return <div className="h-6 w-6 rounded-full border-2 border-ink-700 border-t-brand animate-spin" />
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="label">{label}</span>{children}</label>
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; activeClass?: string }[] }) {
  return (
    <div className="flex rounded-lg bg-ink-850 border border-ink-700 p-0.5">
      {options.map((o) => (
        <button
          key={o.value} type="button" onClick={() => onChange(o.value)}
          className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition cursor-pointer ${value === o.value ? (o.activeClass ?? 'bg-ink-700 text-ink-100') : 'text-ink-400 hover:text-ink-100'}`}
        >{o.label}</button>
      ))}
    </div>
  )
}
