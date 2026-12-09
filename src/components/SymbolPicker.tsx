import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { SYMBOLS, SYMBOL_MAP } from '../lib/symbols'

interface Props { value: string; onChange: (v: string) => void; recent?: string[]; autoFocus?: boolean; compact?: boolean }

/** Searchable pair picker: recent pairs first, then grouped lists. Any symbol can be typed. */
export default function SymbolPicker({ value, onChange, recent = [], autoFocus, compact }: Props) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  useEffect(() => { if (open) { setQ(''); setActive(0); setTimeout(() => input.current?.focus(), 0) } }, [open])
  useEffect(() => { if (autoFocus) setOpen(true) }, [autoFocus])

  const items = useMemo(() => {
    const term = q.trim().toUpperCase()
    const recentInfo = recent.slice(0, 8).map((s) => SYMBOL_MAP.get(s) ?? { symbol: s, name: 'Recently traded', group: 'Recent' })
    const all = [...recentInfo.map((r) => ({ ...r, group: 'Recently traded' })), ...SYMBOLS.filter((s) => !recent.slice(0, 8).includes(s.symbol))]
    const list = term
      ? all.filter((s) => s.symbol.includes(term.replace('/', '')) || s.name.toUpperCase().includes(term))
      : all
    const out = [...list]
    if (term && !list.some((s) => s.symbol === term.replace(/[^A-Z0-9]/g, ''))) out.push({ symbol: term.replace(/[^A-Z0-9.!]/g, ''), name: 'Use this symbol', group: 'Custom' })
    return out
  }, [q, recent])

  const pick = (s: string) => { onChange(s); setOpen(false) }
  const info = SYMBOL_MAP.get(value)

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)}
        className={`field flex items-center justify-between text-left ${compact ? '!py-1.5' : ''}`}>
        <span className="truncate">
          {value ? <><b className="font-semibold">{value}</b>{info && !compact && <span className="text-ink-400 ml-2 text-xs">{info.name}</span>}</> : <span className="text-ink-600">Choose pair…</span>}
        </span>
        <ChevronDown size={16} className="text-ink-400 shrink-0" />
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full min-w-72 card shadow-2xl shadow-black/60 overflow-hidden">
          <div className="flex items-center gap-2 px-3 border-b border-ink-800">
            <Search size={15} className="text-ink-400" />
            <input
              ref={input} className="w-full bg-transparent py-2.5 text-sm outline-none uppercase placeholder:normal-case placeholder:text-ink-600"
              placeholder="Search e.g. gold, eur, nas…" value={q}
              onChange={(e) => { setQ(e.target.value); setActive(0) }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)) }
                if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
                if (e.key === 'Enter') { e.preventDefault(); if (items[active]) pick(items[active].symbol) }
                if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) }
              }}
            />
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {items.map((s, i) => (
              <li key={s.group + s.symbol}>
                {(i === 0 || items[i - 1].group !== s.group) && <div className="px-3 pt-2 pb-1 text-[0.625rem] uppercase tracking-wider text-ink-600 font-semibold">{s.group}</div>}
                <button type="button" onMouseEnter={() => setActive(i)} onClick={() => pick(s.symbol)}
                  className={`w-full flex items-center justify-between px-3 py-1.5 text-sm cursor-pointer ${i === active ? 'bg-ink-800' : ''} ${s.symbol === value ? 'text-brand' : ''}`}>
                  <span className="font-semibold">{s.symbol}</span>
                  <span className="text-xs text-ink-400 truncate ml-3">{s.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
