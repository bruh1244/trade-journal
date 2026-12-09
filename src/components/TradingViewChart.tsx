import { useEffect, useRef } from 'react'
import type { AssetClass } from '../lib/types'

function tvSymbol(symbol: string, asset: AssetClass): string {
  const s = symbol.toUpperCase().replace(/[^A-Z0-9!]/g, '')
  const map: Record<string, string> = {
    US30: 'OANDA:US30USD', NAS100: 'OANDA:NAS100USD', USTEC: 'OANDA:NAS100USD', SPX500: 'OANDA:SPX500USD', US500: 'OANDA:SPX500USD',
    GER40: 'OANDA:DE30EUR', DE40: 'OANDA:DE30EUR', UK100: 'OANDA:UK100GBP', JP225: 'OANDA:JP225USD', AUS200: 'OANDA:AU200AUD',
    USOIL: 'TVC:USOIL', UKOIL: 'TVC:UKOIL', ES: 'CME_MINI:ES1!', MES: 'CME_MINI:MES1!', NQ: 'CME_MINI:NQ1!', MNQ: 'CME_MINI:MNQ1!',
    YM: 'CBOT_MINI:YM1!', GC: 'COMEX:GC1!', MGC: 'COMEX:MGC1!', CL: 'NYMEX:CL1!', MCL: 'NYMEX:MCL1!',
  }
  if (map[s]) return map[s]
  if (asset === 'forex') return `FX:${s.slice(0, 6)}`
  if (/^(XAU|XAG)/.test(s)) return `OANDA:${s.slice(0, 6)}`
  if (asset === 'crypto') return `BINANCE:${s.replace(/USD$/, 'USDT')}`
  return s
}

/** Live TradingView chart for the instrument (it does not show your exact entry/exit). */
export default function TradingViewChart({ symbol, asset, interval = '15' }: { symbol: string; asset: AssetClass; interval?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.innerHTML = '<div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div>'
    const script = document.createElement('script')
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'
    script.async = true
    script.innerHTML = JSON.stringify({
      autosize: true, symbol: tvSymbol(symbol, asset), interval, timezone: 'Asia/Singapore', theme: 'dark', style: '1',
      locale: 'en', backgroundColor: '#11141d', gridColor: 'rgba(39,45,63,0.6)', hide_side_toolbar: false,
      allow_symbol_change: true, save_image: true, support_host: 'https://www.tradingview.com',
    })
    el.appendChild(script)
    return () => { el.innerHTML = '' }
  }, [symbol, asset, interval])
  return <div ref={ref} className="tradingview-widget-container h-full w-full" />
}
