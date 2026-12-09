import { useState } from 'react'
import { Download, LogOut, Pencil, Plus } from 'lucide-react'
import { useData } from '../lib/data'
import { money } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { Account } from '../lib/types'
import { PageHeader } from '../components/Layout'
import { Field, Modal } from '../components/ui'

const BROKERS = ['IC Markets', 'Fusion Markets', 'NinjaTrader', 'AvaFutures', 'Pepperstone', 'FTMO', 'FundedNext', 'The5ers']
const PLATFORMS = ['MT5', 'MT4', 'cTrader', 'NinjaTrader', 'TradingView', 'Other']

function AccountForm({ acc, onClose }: { acc: Partial<Account>; onClose: () => void }) {
  const { reload } = useData()
  const [f, setF] = useState({
    name: acc.name ?? '', broker: acc.broker ?? '', platform: acc.platform ?? 'MT5', kind: acc.kind ?? 'live',
    currency: acc.currency ?? 'SGD', rate_to_base: String(acc.rate_to_base ?? 1), starting_balance: String(acc.starting_balance ?? ''), archived: acc.archived ?? false,
  })
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }))
  async function save(e: React.FormEvent) {
    e.preventDefault()
    const row = { ...f, rate_to_base: Number(f.rate_to_base) || 1, starting_balance: Number(f.starting_balance) || 0, currency: f.currency.toUpperCase() }
    const { error } = acc.id ? await supabase.from('accounts').update(row).eq('id', acc.id) : await supabase.from('accounts').insert(row)
    if (error) return alert(error.message)
    await reload(); onClose()
  }
  async function remove() {
    if (!confirm('Delete this account? Its trades are kept but will show "No account". To just hide it, tick "Archived" instead.')) return
    const { error } = await supabase.from('accounts').delete().eq('id', acc.id!)
    if (error) return alert(error.message)
    await reload(); onClose()
  }
  return (
    <form onSubmit={save} className="grid grid-cols-2 gap-3">
      <Field label="Account name" className="col-span-2"><input className="field" required value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. ICM Raw – personal" /></Field>
      <Field label="Broker / firm">
        <input className="field" list="brokers" value={f.broker} onChange={(e) => set('broker', e.target.value)} />
        <datalist id="brokers">{BROKERS.map((b) => <option key={b} value={b} />)}</datalist>
      </Field>
      <Field label="Platform"><select className="field" value={f.platform} onChange={(e) => set('platform', e.target.value)}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></Field>
      <Field label="Type"><select className="field" value={f.kind} onChange={(e) => set('kind', e.target.value)}><option value="live">Live</option><option value="prop">Prop firm</option><option value="demo">Demo</option></select></Field>
      <Field label="Account currency"><input className="field uppercase" maxLength={3} value={f.currency} onChange={(e) => set('currency', e.target.value)} /></Field>
      <Field label="Starting balance"><input className="field" type="number" step="any" value={f.starting_balance} onChange={(e) => set('starting_balance', e.target.value)} /></Field>
      <Field label={`1 ${f.currency.toUpperCase() || '—'} = ? SGD`}>
        <input className="field" type="number" step="any" disabled={f.currency.toUpperCase() === 'SGD'} value={f.currency.toUpperCase() === 'SGD' ? '1' : f.rate_to_base} onChange={(e) => set('rate_to_base', e.target.value)} />
      </Field>
      <p className="col-span-2 text-xs text-ink-400">The rate converts this account's P&L into SGD on the dashboard when you view all accounts together. For a USD account use about 1.35 (check today's rate).</p>
      <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#7c5cff]" checked={f.archived} onChange={(e) => set('archived', e.target.checked)} /> Archived (hide from the add-trade list)</label>
      <div className="col-span-2 flex justify-between gap-2 pt-2">
        {acc.id ? <button type="button" className="btn-danger" onClick={remove}>Delete</button> : <span />}
        <div className="flex gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary">Save account</button></div>
      </div>
    </form>
  )
}

function csvCell(v: unknown): string {
  const s = Array.isArray(v) ? v.join('; ') : v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export default function Settings() {
  const { accounts, trades, session } = useData()
  const [editing, setEditing] = useState<Partial<Account> | null>(null)
  const [pw, setPw] = useState('')

  function exportCsv() {
    if (!trades.length) return alert('No trades to export yet.')
    const cols = Object.keys(trades[0])
    const csv = [cols.join(','), ...trades.map((t) => cols.map((c) => csvCell((t as unknown as Record<string, unknown>)[c])).join(','))].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `flow-trades-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }
  async function changePw(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password: pw })
    alert(error ? error.message : 'Password updated.')
    setPw('')
  }

  return (
    <>
      <PageHeader title="Settings" />
      <section className="card p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <div><h2 className="font-semibold">Trading accounts</h2><p className="text-sm text-ink-400">One per broker account or prop challenge.</p></div>
          <button className="btn-primary" onClick={() => setEditing({})}><Plus size={16} /> Add account</button>
        </div>
        {accounts.length ? (
          <ul className="divide-y divide-ink-800">
            {accounts.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium">{a.name} {a.archived && <span className="chip bg-ink-800 text-ink-400 ml-1">archived</span>}</div>
                  <div className="text-xs text-ink-400">{[a.broker, a.platform, a.kind === 'prop' ? 'Prop firm' : a.kind === 'demo' ? 'Demo' : 'Live', a.currency].filter(Boolean).join(' · ')} · start {money(Number(a.starting_balance), a.currency)}</div>
                </div>
                <button className="btn-ghost !p-2" onClick={() => setEditing(a)} aria-label="Edit account"><Pencil size={16} /></button>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-400">No accounts yet. Add IC Markets, Fusion Markets, etc.</p>}
      </section>

      <section className="card p-4 mb-4">
        <h2 className="font-semibold">Backup</h2>
        <p className="text-sm text-ink-400 mb-3">Download every trade as a spreadsheet (CSV).</p>
        <button className="btn-outline" onClick={exportCsv}><Download size={16} /> Export trades</button>
      </section>

      <section className="card p-4">
        <h2 className="font-semibold">Login</h2>
        <p className="text-sm text-ink-400 mb-3">Signed in as {session?.user.email}</p>
        <form onSubmit={changePw} className="flex flex-wrap gap-2 mb-4">
          <input className="field !w-64" type="password" minLength={6} placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} required />
          <button className="btn-outline">Change password</button>
        </form>
        <button className="btn-danger" onClick={() => supabase.auth.signOut()}><LogOut size={16} /> Sign out</button>
      </section>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit account' : 'Add account'}>
        {editing && <AccountForm acc={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </>
  )
}
