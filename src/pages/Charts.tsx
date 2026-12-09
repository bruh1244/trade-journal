import { useMemo, useState } from 'react'
import { Columns3, ExternalLink, Square } from 'lucide-react'
import { tvSymbol } from '../lib/symbols'
import { useData } from '../lib/data'
import TradingViewChart, { TF_TO_TV } from '../components/TradingViewChart'
import SymbolPicker from '../components/SymbolPicker'

const TFS = Object.keys(TF_TO_TV)
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T } catch { return d } }

export default function Charts() {
  const { trades } = useData()
  const recent = useMemo(() => {
    const c = new Map<string, number>()
    for (const t of trades.slice(0, 300)) c.set(t.symbol, (c.get(t.symbol) ?? 0) + 1)
    return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)
  }, [trades])
  const [symbol, setSymbolState] = useState<string>(() => load('flow.chart.symbol', recent[0] ?? 'EURUSD'))
  const [layout, setLayoutState] = useState<'single' | 'mtf'>(() => load('flow.chart.layout', 'single'))
  const [tf, setTfState] = useState<string>(() => load('flow.chart.tf', 'M15'))
  const [mtf, setMtfState] = useState<string[]>(() => load('flow.chart.mtf', ['H4', 'H1', 'M5']))
  const save = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v))
  const setSymbol = (v: string) => { setSymbolState(v); save('flow.chart.symbol', v) }
  const setLayout = (v: 'single' | 'mtf') => { setLayoutState(v); save('flow.chart.layout', v) }
  const setTf = (v: string) => { setTfState(v); save('flow.chart.tf', v) }
  const setMtf = (i: number, v: string) => { const n = [...mtf]; n[i] = v; setMtfState(n); save('flow.chart.mtf', n) }
  const watchlist = [...new Set([...recent.slice(0, 10), 'EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'NAS100'])]

  return (
    <div className="flex flex-col h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-3.5rem)] -mb-20">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mr-2">Charts</h1>
        <div className="w-44 sm:w-64"><SymbolPicker value={symbol} onChange={setSymbol} recent={recent} compact /></div>
        <div className="flex rounded-lg border border-ink-700 p-0.5">
          <button onClick={() => setLayout('single')} className={`rounded-md px-2.5 py-1.5 text-sm flex items-center gap-1.5 cursor-pointer ${layout === 'single' ? 'bg-ink-700' : 'text-ink-400'}`}><Square size={14} /> Single</button>
          <button onClick={() => setLayout('mtf')} className={`rounded-md px-2.5 py-1.5 text-sm flex items-center gap-1.5 cursor-pointer ${layout === 'mtf' ? 'bg-ink-700' : 'text-ink-400'}`}><Columns3 size={14} /> HTF · MTF · LTF</button>
        </div>
        <a className="btn-outline !py-1.5 ml-auto" target="_blank" rel="noreferrer" href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvSymbol(symbol))}&interval=${TF_TO_TV[layout === 'single' ? tf : mtf[2]]}`}
          title="Opens your own TradingView account, where your favourite tools, candle colours and drawings are saved"><ExternalLink size={15} /> Open in my TradingView</a>
        {layout === 'single' && (
          <select className="field !w-auto !py-1.5" value={tf} onChange={(e) => setTf(e.target.value)} aria-label="Timeframe">{TFS.map((t) => <option key={t}>{t}</option>)}</select>
        )}
      </div>
      {layout === 'single' ? (
        <div className="card overflow-hidden flex-1 min-h-[26.25rem]">
          <TradingViewChart key={symbol + tf} symbol={symbol} interval={TF_TO_TV[tf]} watchlist={watchlist} />
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-3 flex-1 min-h-0">
          {['HTF', 'MTF', 'LTF'].map((label, i) => (
            <div key={label} className="card overflow-hidden flex flex-col min-h-[23.75rem]">
              <div className="flex items-center justify-between px-3 py-2 border-b border-ink-800">
                <span className="text-xs font-bold tracking-wide">{label}</span>
                <select className="bg-ink-800 border border-ink-700 rounded-md text-xs px-1.5 py-0.5" value={mtf[i]} onChange={(e) => setMtf(i, e.target.value)}>{TFS.map((t) => <option key={t}>{t}</option>)}</select>
              </div>
              <div className="flex-1 min-h-0"><TradingViewChart key={symbol + mtf[i]} symbol={symbol} interval={TF_TO_TV[mtf[i]]} minimal /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
