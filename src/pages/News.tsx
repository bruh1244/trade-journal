import { useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useData } from '../lib/data'
import { TVWidget } from '../components/TradingViewChart'
import { PageHeader } from '../components/Layout'

const CURRENCIES: [string, string, string][] = [
  ['USD', 'us', '🇺🇸'], ['EUR', 'eu', '🇪🇺'], ['GBP', 'gb', '🇬🇧'], ['JPY', 'jp', '🇯🇵'], ['AUD', 'au', '🇦🇺'],
  ['CAD', 'ca', '🇨🇦'], ['CHF', 'ch', '🇨🇭'], ['NZD', 'nz', '🇳🇿'], ['CNY', 'cn', '🇨🇳'], ['SGD', 'sg', '🇸🇬'],
]
const IMPACT = [
  { key: '1', label: 'High impact only' },
  { key: '0,1', label: 'Medium + high' },
  { key: '-1,0,1', label: 'All events' },
]

export default function News() {
  const { trades } = useData()
  // Default to the currencies in the pairs you actually trade.
  const traded = useMemo(() => {
    const set = new Set<string>()
    for (const t of trades.slice(0, 200)) for (const [c] of CURRENCIES) if (t.symbol.includes(c) || (c === 'USD' && /^(XAU|XAG|US30|NAS|SPX|US500|USOIL)/.test(t.symbol))) set.add(c)
    return set.size ? [...set] : ['USD', 'EUR', 'GBP', 'JPY']
  }, [trades])
  const [ccys, setCcys] = useState<string[]>(() => JSON.parse(localStorage.getItem('flow.news.ccy') ?? 'null') ?? traded)
  const [impact, setImpact] = useState(() => localStorage.getItem('flow.news.impact') ?? '0,1')
  const toggle = (c: string) => {
    const n = ccys.includes(c) ? ccys.filter((x) => x !== c) : [...ccys, c]
    setCcys(n); localStorage.setItem('flow.news.ccy', JSON.stringify(n))
  }
  const countries = CURRENCIES.filter(([c]) => ccys.includes(c)).map(([, k]) => k).join(',')

  return (
    <>
      <PageHeader title="News calendar" subtitle="Economic events that move the market. Times are in your local time." />
      <div className="card p-3 mb-3 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CURRENCIES.map(([c, , flag]) => (
            <button key={c} onClick={() => toggle(c)} className={`chip !px-2.5 !py-1 !text-sm border cursor-pointer ${ccys.includes(c) ? 'bg-brand-soft text-[#c9bcff] border-brand/50' : 'border-ink-700 text-ink-400'}`}>{flag} {c}</button>
          ))}
        </div>
        <select className="field !w-auto !py-1.5" value={impact} onChange={(e) => { setImpact(e.target.value); localStorage.setItem('flow.news.impact', e.target.value) }} aria-label="Impact">
          {IMPACT.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}
        </select>
      </div>
      <div className="grid lg:grid-cols-[1fr_18.75rem] gap-4">
        <div className="card overflow-hidden h-[75dvh] min-h-[32.5rem]">
          {countries ? (
            <TVWidget script="embed-widget-events.js" config={{ colorTheme: 'dark', isTransparent: true, width: '100%', height: '100%', locale: 'en', importanceFilter: impact, countryFilter: countries }} />
          ) : <div className="h-full grid place-items-center text-sm text-ink-400">Pick at least one currency above.</div>}
        </div>
        <aside className="space-y-3">
          <div className="card p-4">
            <h3 className="font-semibold text-sm flex items-center gap-2"><AlertTriangle size={16} className="text-amber-300" /> Events that move forex most</h3>
            <ul className="text-sm text-ink-300 mt-2 space-y-1.5">
              <li><b>NFP</b> (US jobs) — first Friday of the month</li>
              <li><b>CPI</b> — inflation, for every major currency</li>
              <li><b>FOMC / Fed rate decision</b> and the press conference</li>
              <li><b>ECB, BoE, BoJ, RBA, BoC</b> rate decisions</li>
              <li><b>GDP</b>, <b>retail sales</b>, <b>PMI</b> releases</li>
            </ul>
          </div>
          <div className="card p-4 text-sm text-ink-300">
            <h3 className="font-semibold text-sm text-ink-100 mb-1">Tip</h3>
            Spreads widen and price can jump around high-impact news. Many traders avoid opening trades 15–30 minutes before and after. You can write this as a risk rule in your <a className="text-brand underline" href="#/playbook">Playbook</a>.
          </div>
          <a className="btn-outline w-full" href="https://www.forexfactory.com/calendar" target="_blank" rel="noreferrer">Open Forex Factory calendar ↗</a>
        </aside>
      </div>
    </>
  )
}
