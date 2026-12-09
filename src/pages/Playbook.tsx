import { useMemo, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { computeStats } from '../lib/calc'
import { useData } from '../lib/data'
import { money, pct, pnlColor, ratio } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { Setup } from '../lib/types'
import { PageHeader } from '../components/Layout'
import { Empty, Field, Modal } from '../components/ui'

const COLORS = ['#7c5cff', '#22c993', '#f59e0b', '#3b82f6', '#ec4899', '#14b8a6', '#f2555a', '#a3e635']

function SetupForm({ setup, onClose }: { setup: Partial<Setup> | null; onClose: () => void }) {
  const { reload } = useData()
  const [name, setName] = useState(setup?.name ?? '')
  const [description, setDescription] = useState(setup?.description ?? '')
  const [rules, setRules] = useState((setup?.rules ?? []).join('\n'))
  const [color, setColor] = useState(setup?.color ?? COLORS[0])
  const [busy, setBusy] = useState(false)
  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const row = { name, description: description || null, rules: rules.split('\n').map((r) => r.trim()).filter(Boolean), color }
    const { error } = setup?.id ? await supabase.from('setups').update(row).eq('id', setup.id) : await supabase.from('setups').insert(row)
    setBusy(false)
    if (error) return alert(error.message)
    await reload(); onClose()
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <Field label="Setup name"><input className="field" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. London breakout" /></Field>
      <Field label="Description"><textarea className="field min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="When does this setup appear? What does it look like?" /></Field>
      <Field label="Rules (one per line) — you'll tick these off on each trade"><textarea className="field min-h-32" value={rules} onChange={(e) => setRules(e.target.value)} placeholder={'Trend on H4 agrees\nEntry after liquidity sweep\nRisk max 1%\nNo red-folder news within 30 min'} /></Field>
      <div><span className="label">Colour</span><div className="flex gap-2">{COLORS.map((c) => <button type="button" key={c} onClick={() => setColor(c)} className={`h-7 w-7 rounded-full cursor-pointer ${color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-ink-900' : ''}`} style={{ background: c }} />)}</div></div>
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>Save setup</button></div>
    </form>
  )
}

export default function Playbook() {
  const { setups, filtered, accountMap, reload } = useData()
  const [editing, setEditing] = useState<Partial<Setup> | null>(null)
  const stats = useMemo(() => new Map(setups.map((s) => [s.id, computeStats(filtered.filter((t) => t.setup_id === s.id), accountMap)])), [setups, filtered, accountMap])

  async function remove(s: Setup) {
    if (!confirm(`Delete the "${s.name}" setup? Trades keep their data but lose the link to it.`)) return
    const { error } = await supabase.from('setups').delete().eq('id', s.id)
    if (error) alert(error.message); else reload()
  }

  return (
    <>
      <PageHeader title="Playbook" subtitle="Your setups, their rules, and how each one performs.">
        <button className="btn-primary" onClick={() => setEditing({})}><Plus size={16} /> New setup</button>
      </PageHeader>
      {!setups.length ? (
        <Empty title="No setups yet">Write down the setups you trade, with their rules. Then tag each trade with its setup to see which ones actually make money.</Empty>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {setups.map((s) => {
            const st = stats.get(s.id)!
            return (
              <div key={s.id} className="card p-4 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: s.color }} /><h3 className="font-semibold">{s.name}</h3></div>
                  <div className="flex">
                    <button className="btn-ghost !p-1.5" onClick={() => setEditing(s)} aria-label="Edit"><Pencil size={15} /></button>
                    <button className="btn-ghost !p-1.5 hover:!text-loss" onClick={() => remove(s)} aria-label="Delete"><Trash2 size={15} /></button>
                  </div>
                </div>
                {s.description && <p className="text-sm text-ink-400 mt-1">{s.description}</p>}
                <div className="grid grid-cols-2 gap-2 my-3 text-sm">
                  <div className="rounded-lg bg-ink-850 p-2"><div className="text-xs text-ink-400">Net P&L</div><div className={`font-semibold ${pnlColor(st.net)}`}>{money(st.net)}</div></div>
                  <div className="rounded-lg bg-ink-850 p-2"><div className="text-xs text-ink-400">Win rate</div><div className="font-semibold">{pct(st.winRate)}</div></div>
                  <div className="rounded-lg bg-ink-850 p-2"><div className="text-xs text-ink-400">Profit factor</div><div className="font-semibold">{ratio(st.profitFactor)}</div></div>
                  <div className="rounded-lg bg-ink-850 p-2"><div className="text-xs text-ink-400">Trades</div><div className="font-semibold">{st.count}</div></div>
                </div>
                {s.rules.length > 0 && (
                  <ul className="text-sm text-ink-300 space-y-1 list-disc list-inside mt-auto">{s.rules.map((r) => <li key={r}>{r}</li>)}</ul>
                )}
              </div>
            )
          })}
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit setup' : 'New setup'}>
        {editing && <SetupForm setup={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </>
  )
}
