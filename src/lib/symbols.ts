export interface SymbolInfo { symbol: string; name: string; group: string }

const fx = (pairs: [string, string][], group: string) => pairs.map(([symbol, name]) => ({ symbol, name, group }))

export const SYMBOLS: SymbolInfo[] = [
  ...fx([
    ['EURUSD', 'Euro / US Dollar'], ['GBPUSD', 'British Pound / US Dollar'], ['USDJPY', 'US Dollar / Japanese Yen'],
    ['AUDUSD', 'Australian Dollar / US Dollar'], ['NZDUSD', 'New Zealand Dollar / US Dollar'], ['USDCAD', 'US Dollar / Canadian Dollar'],
    ['USDCHF', 'US Dollar / Swiss Franc'],
  ], 'Forex majors'),
  ...fx([
    ['EURJPY', 'Euro / Japanese Yen'], ['GBPJPY', 'British Pound / Japanese Yen'], ['EURGBP', 'Euro / British Pound'],
    ['AUDJPY', 'Australian Dollar / Japanese Yen'], ['CADJPY', 'Canadian Dollar / Japanese Yen'], ['CHFJPY', 'Swiss Franc / Japanese Yen'],
    ['NZDJPY', 'New Zealand Dollar / Japanese Yen'], ['EURAUD', 'Euro / Australian Dollar'], ['EURCAD', 'Euro / Canadian Dollar'],
    ['EURCHF', 'Euro / Swiss Franc'], ['EURNZD', 'Euro / New Zealand Dollar'], ['GBPAUD', 'British Pound / Australian Dollar'],
    ['GBPCAD', 'British Pound / Canadian Dollar'], ['GBPCHF', 'British Pound / Swiss Franc'], ['GBPNZD', 'British Pound / New Zealand Dollar'],
    ['AUDCAD', 'Australian Dollar / Canadian Dollar'], ['AUDCHF', 'Australian Dollar / Swiss Franc'], ['AUDNZD', 'Australian Dollar / New Zealand Dollar'],
    ['NZDCAD', 'New Zealand Dollar / Canadian Dollar'], ['CADCHF', 'Canadian Dollar / Swiss Franc'], ['USDSGD', 'US Dollar / Singapore Dollar'],
  ], 'Forex crosses'),
  ...fx([['XAUUSD', 'Gold / US Dollar'], ['XAGUSD', 'Silver / US Dollar']], 'Metals'),
  ...fx([
    ['US30', 'Dow Jones 30'], ['NAS100', 'Nasdaq 100'], ['SPX500', 'S&P 500'], ['GER40', 'Germany 40 (DAX)'],
    ['UK100', 'UK 100 (FTSE)'], ['JP225', 'Japan 225 (Nikkei)'], ['AUS200', 'Australia 200'], ['HK50', 'Hong Kong 50'],
  ], 'Indices'),
  ...fx([['USOIL', 'WTI Crude Oil'], ['UKOIL', 'Brent Crude Oil'], ['NGAS', 'Natural Gas']], 'Energy'),
  ...fx([['BTCUSD', 'Bitcoin / US Dollar'], ['ETHUSD', 'Ethereum / US Dollar'], ['SOLUSD', 'Solana / US Dollar']], 'Crypto'),
  ...fx([
    ['ES', 'E-mini S&P 500'], ['MES', 'Micro E-mini S&P 500'], ['NQ', 'E-mini Nasdaq 100'], ['MNQ', 'Micro E-mini Nasdaq 100'],
    ['YM', 'E-mini Dow'], ['GC', 'Gold futures'], ['MGC', 'Micro Gold futures'], ['CL', 'Crude Oil futures'], ['MCL', 'Micro Crude Oil futures'],
  ], 'Futures'),
]

export const SYMBOL_MAP = new Map(SYMBOLS.map((s) => [s.symbol, s]))

/** TradingView symbol for a broker symbol. */
export function tvSymbol(symbol: string): string {
  const s = symbol.toUpperCase().replace(/[^A-Z0-9!]/g, '')
  const map: Record<string, string> = {
    US30: 'OANDA:US30USD', NAS100: 'OANDA:NAS100USD', USTEC: 'OANDA:NAS100USD', SPX500: 'OANDA:SPX500USD', US500: 'OANDA:SPX500USD',
    GER40: 'OANDA:DE30EUR', DE40: 'OANDA:DE30EUR', UK100: 'OANDA:UK100GBP', JP225: 'OANDA:JP225USD', AUS200: 'OANDA:AU200AUD', HK50: 'OANDA:HK33HKD',
    USOIL: 'TVC:USOIL', UKOIL: 'TVC:UKOIL', NGAS: 'OANDA:NATGASUSD', ES: 'CME_MINI:ES1!', MES: 'CME_MINI:MES1!', NQ: 'CME_MINI:NQ1!', MNQ: 'CME_MINI:MNQ1!',
    YM: 'CBOT_MINI:YM1!', GC: 'COMEX:GC1!', MGC: 'COMEX:MGC1!', CL: 'NYMEX:CL1!', MCL: 'NYMEX:MCL1!',
    BTCUSD: 'BITSTAMP:BTCUSD', ETHUSD: 'BITSTAMP:ETHUSD', SOLUSD: 'COINBASE:SOLUSD',
  }
  if (map[s]) return map[s]
  if (/^(XAU|XAG)/.test(s)) return `OANDA:${s.slice(0, 6)}`
  if (/^[A-Z]{6}$/.test(s)) return `FX:${s}`
  return s
}
