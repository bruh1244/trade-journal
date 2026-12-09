import { HashRouter, Route, Routes } from 'react-router-dom'
import { DataProvider, useData } from './lib/data'
import Layout from './components/Layout'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Trades from './pages/Trades'
import TradeDetail from './pages/TradeDetail'
import Journal from './pages/Journal'
import Playbook from './pages/Playbook'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import SetupDetail from './pages/SetupDetail'
import Charts from './pages/Charts'
import News from './pages/News'

function Gate() {
  const { session, loading } = useData()
  if (loading) return <div className="h-full grid place-items-center"><Spinner /></div>
  if (!session) return <Login />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="trades" element={<Trades />} />
        <Route path="trades/:id" element={<TradeDetail />} />
        <Route path="journal" element={<Journal />} />
        <Route path="playbook" element={<Playbook />} />
        <Route path="playbook/:id" element={<SetupDetail />} />
        <Route path="charts" element={<Charts />} />
        <Route path="news" element={<News />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Dashboard />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <HashRouter>
      <DataProvider><Gate /></DataProvider>
    </HashRouter>
  )
}
