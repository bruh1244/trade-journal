import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, BookOpen, CalendarDays, CandlestickChart, LayoutDashboard, LayoutGrid, Menu, Newspaper, Plus, Settings, Target, X } from 'lucide-react'
import { RANGES, useData, type RangeKey } from '../lib/data'
import TradeForm from './TradeForm'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/journal', label: 'Daily Journal', icon: CalendarDays },
  { to: '/trades', label: 'Trades', icon: LayoutGrid },
  { to: '/charts', label: 'Charts', icon: CandlestickChart },
  { to: '/news', label: 'News calendar', icon: Newspaper },
  { to: '/playbook', label: 'Playbook', icon: BookOpen },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-8 w-8 rounded-lg bg-brand grid place-items-center shadow-lg shadow-brand/30">
        <svg viewBox="0 0 32 32" className="h-5 w-5"><path d="M5 21c4 0 5-10 11-10s6 6 11 6" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" /></svg>
      </div>
      <span className="text-lg font-semibold tracking-tight">Flow</span>
    </div>
  )
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { openTradeForm, session } = useData()
  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <Logo />
      <button className="btn-primary w-full !py-2.5" onClick={() => { openTradeForm(); onNavigate?.() }}><Plus size={18} /> Add trade</button>
      <nav className="flex flex-col gap-1">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate}
            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-ink-800 text-ink-100' : 'text-ink-400 hover:bg-ink-850 hover:text-ink-100'}`}>
            <Icon size={18} /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto rounded-xl bg-ink-850 px-3 py-2.5 text-xs text-ink-400 truncate">
        <Target size={14} className="inline mr-1.5 -mt-0.5 text-brand" />{session?.user.email}
      </div>
    </div>
  )
}

export function Filters() {
  const { accounts, accountId, setAccountId, range, setRange } = useData()
  return (
    <div className="flex gap-2">
      <select className="field !w-auto !py-1.5 max-w-[46vw]" value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label="Account">
        <option value="all">All accounts</option>
        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <select className="field !w-auto !py-1.5" value={range} onChange={(e) => setRange(e.target.value as RangeKey)} aria-label="Date range">
        {RANGES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
      </select>
    </div>
  )
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  const { openTradeForm } = useData()
  // The Charts page uses the whole screen; every other page keeps a comfortable reading width.
  const wide = useLocation().pathname.startsWith('/charts')
  return (
    <div className="min-h-full lg:pl-60">
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-60 border-r border-ink-800 bg-ink-900">
        <Sidebar />
      </aside>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/60" onClick={() => setOpen(false)}>
          <aside className="h-full w-64 bg-ink-900 border-r border-ink-800" onClick={(e) => e.stopPropagation()}>
            <button className="btn-ghost absolute top-3 left-52 !p-1.5" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-ink-800 bg-ink-950/90 backdrop-blur px-4 py-3">
        <button className="btn-ghost !p-1.5" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
        <Logo />
        <span className="w-8" />
      </header>
      <main className={wide ? "px-3 sm:px-4 py-3 sm:py-4 pb-24" : "mx-auto max-w-[1400px] px-4 sm:px-6 py-5 sm:py-7 pb-24"}>
        <Outlet />
      </main>
      <button
        className="lg:hidden fixed bottom-5 right-5 z-30 h-14 w-14 rounded-full bg-brand text-white grid place-items-center shadow-xl shadow-brand/40"
        onClick={() => openTradeForm()} aria-label="Add trade"><Plus size={26} /></button>
      <TradeForm />
    </div>
  )
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-ink-400 mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}
