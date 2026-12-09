export type Side = 'long' | 'short'
export type AssetClass = 'forex' | 'commodity' | 'index' | 'futures' | 'crypto' | 'stock'

export interface Account {
  id: string
  name: string
  broker: string | null
  platform: string | null
  kind: 'live' | 'prop' | 'demo'
  currency: string
  rate_to_base: number
  starting_balance: number
  archived: boolean
  created_at: string
}

export interface Setup {
  id: string
  name: string
  description: string | null
  rules: string[] // legacy; new setups use entry/exit/risk rules
  color: string
  category: string | null
  timeframes: string[]
  sessions: string[]
  pairs: string[]
  entry_rules: string[]
  exit_rules: string[]
  risk_rules: string[]
  image_path: string | null
  created_at: string
}

export function setupRules(s: Setup | undefined): string[] {
  if (!s) return []
  return [...new Set([...(s.entry_rules ?? []), ...(s.exit_rules ?? []), ...(s.risk_rules ?? []), ...(s.rules ?? [])])]
}

export type ShotKind = "h4" | "h1" | "m15" | "m5" | "result" | "htf" | "mtf" | "ltf" | "other"

export interface Trade {
  id: string
  account_id: string | null
  setup_id: string | null
  symbol: string
  asset_class: AssetClass
  side: Side
  open_time: string
  close_time: string | null
  entry_price: number | null
  exit_price: number | null
  size: number | null
  stop_loss: number | null
  take_profit: number | null
  gross_pnl: number
  commission: number
  swap: number
  net_pnl: number
  risk_amount: number | null
  pips: number | null
  session: string | null
  timeframe: string | null
  rating: number | null
  emotions_before: string[]
  emotions_after: string[]
  mistakes: string[]
  tags: string[]
  rules_followed: string[]
  notes: string | null
  reviewed: boolean
  created_at: string
}

export interface Screenshot {
  id: string
  trade_id: string
  kind: ShotKind
  timeframe: string | null
  path: string
  caption: string | null
  created_at: string
}

export interface DailyJournal {
  id: string
  day: string
  mood: number | null
  plan: string | null
  review: string | null
  lessons: string | null
}
