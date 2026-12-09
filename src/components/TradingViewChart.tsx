import { useEffect, useRef } from 'react'
import { tvSymbol } from '../lib/symbols'

/** Generic TradingView embed: loads one of their free widget scripts with a config. */
export function TVWidget({ script, config, className = 'h-full w-full' }: { script: string; config: Record<string, unknown>; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const key = JSON.stringify(config)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.innerHTML = '<div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div>'
    const s = document.createElement('script')
    s.src = `https://s3.tradingview.com/external-embedding/${script}`
    s.async = true
    s.innerHTML = key
    el.appendChild(s)
    return () => { el.innerHTML = '' }
  }, [script, key])
  // Zoom the embedded chart by the same factor as the rest of the site so it isn't tiny on big screens.
  return <div ref={ref} className={`tradingview-widget-container ${className}`} style={{ zoom: 'var(--ui-scale, 1)' } as React.CSSProperties} />
}

export const TF_TO_TV: Record<string, string> = { M1: '1', M3: '3', M5: '5', M15: '15', M30: '30', H1: '60', H4: '240', D1: 'D', W1: 'W', MN: 'M' }

/** Live TradingView chart for an instrument. */
export default function TradingViewChart({ symbol, interval = '15', minimal = false, watchlist }: { symbol: string; interval?: string; minimal?: boolean; watchlist?: string[] }) {
  return (
    <TVWidget script="embed-widget-advanced-chart.js" config={{
      autosize: true, symbol: tvSymbol(symbol), interval, timezone: 'Asia/Singapore', theme: 'dark', style: '1',
      locale: 'en', backgroundColor: '#11141d', gridColor: 'rgba(39,45,63,0.6)',
      hide_side_toolbar: minimal, hide_top_toolbar: false, hide_legend: minimal, allow_symbol_change: !minimal,
      save_image: true, calendar: false, details: false, withdateranges: !minimal,
      ...(watchlist?.length ? { watchlist: watchlist.map(tvSymbol) } : {}),
      support_host: 'https://www.tradingview.com',
    }} />
  )
}
