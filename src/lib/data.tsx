import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Account, Setup, Trade } from './types'

export type RangeKey = 'all' | 'today' | 'week' | 'month' | '30d' | '90d' | 'year'
export const RANGES: { key: RangeKey; label: string }[] = [
  { key: 'all', label: 'All time' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: '30d', label: 'Last 30 days' },
  { key: '90d', label: 'Last 90 days' },
  { key: 'year', label: 'This year' },
]

function rangeStart(key: RangeKey): Date | null {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  switch (key) {
    case 'today': return d
    case 'week': { const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); return d }
    case 'month': return new Date(now.getFullYear(), now.getMonth(), 1)
    case '30d': d.setDate(d.getDate() - 30); return d
    case '90d': d.setDate(d.getDate() - 90); return d
    case 'year': return new Date(now.getFullYear(), 0, 1)
    default: return null
  }
}

interface DataCtx {
  session: Session | null
  loading: boolean
  trades: Trade[]
  filtered: Trade[]          // trades after the account + date filters
  accountFiltered: Trade[]   // trades after the account filter only (for calendars)
  accounts: Account[]
  accountMap: Map<string, Account>
  setups: Setup[]
  accountId: string
  setAccountId: (id: string) => void
  range: RangeKey
  setRange: (r: RangeKey) => void
  reload: () => Promise<void>
  tradeFormOpen: { open: boolean; trade?: Trade }
  openTradeForm: (trade?: Trade) => void
  closeTradeForm: () => void
}

const Ctx = createContext<DataCtx | null>(null)

async function fetchAll<T>(table: string, order: string): Promise<T[]> {
  const out: T[] = []
  const page = 1000
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase.from(table).select('*').order(order, { ascending: false }).range(from, from + page - 1)
    if (error) throw error
    out.push(...(data as T[]))
    if (!data || data.length < page) break
  }
  return out
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [trades, setTrades] = useState<Trade[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [setups, setSetups] = useState<Setup[]>([])
  const [accountId, setAccountIdState] = useState(() => localStorage.getItem('flow.account') ?? 'all')
  const [range, setRangeState] = useState<RangeKey>(() => (localStorage.getItem('flow.range') as RangeKey) ?? 'all')
  const [tradeFormOpen, setTradeFormOpen] = useState<{ open: boolean; trade?: Trade }>({ open: false })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const reload = useCallback(async () => {
    const [t, a, s] = await Promise.all([
      fetchAll<Trade>('trades', 'open_time'),
      fetchAll<Account>('accounts', 'created_at'),
      fetchAll<Setup>('setups', 'created_at'),
    ])
    setTrades(t)
    setAccounts(a.reverse())
    setSetups(s.reverse())
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!authReady) return
    if (!userId) { setLoading(false); setTrades([]); setAccounts([]); setSetups([]); return }
    setLoading(true)
    reload().catch((e) => alert('Could not load your data: ' + e.message)).finally(() => setLoading(false))
  }, [userId, authReady, reload])

  const setAccountId = (id: string) => { localStorage.setItem('flow.account', id); setAccountIdState(id) }
  const setRange = (r: RangeKey) => { localStorage.setItem('flow.range', r); setRangeState(r) }

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const accountFiltered = useMemo(
    () => (accountId === 'all' ? trades : trades.filter((t) => t.account_id === accountId)),
    [trades, accountId],
  )
  const filtered = useMemo(() => {
    const start = rangeStart(range)
    return start ? accountFiltered.filter((t) => new Date(t.open_time) >= start) : accountFiltered
  }, [accountFiltered, range])

  const value: DataCtx = {
    session, loading: loading || !authReady, trades, filtered, accountFiltered, accounts, accountMap, setups,
    accountId, setAccountId, range, setRange, reload,
    tradeFormOpen,
    openTradeForm: (trade) => setTradeFormOpen({ open: true, trade }),
    closeTradeForm: () => setTradeFormOpen({ open: false }),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useData(): DataCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useData outside provider')
  return c
}
