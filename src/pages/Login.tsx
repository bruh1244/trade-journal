import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Logo } from '../components/Layout'

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    if (mode === 'in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setMsg({ ok: false, text: error.message })
    } else {
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
      })
      if (error) setMsg({ ok: false, text: error.message })
      else if (!data.session) setMsg({ ok: true, text: 'Account created. Check your email and click the confirmation link, then sign in here.' })
    }
    setBusy(false)
  }

  async function reset() {
    if (!email) return setMsg({ ok: false, text: 'Type your email first, then click "Forgot password".' })
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + import.meta.env.BASE_URL })
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Password reset email sent.' })
  }

  return (
    <div className="min-h-full grid place-items-center p-4 bg-[radial-gradient(ellipse_at_top,_#231c4d_0%,_#0b0d14_60%)]">
      <form onSubmit={submit} className="card w-full max-w-sm p-6 space-y-4 shadow-2xl">
        <Logo />
        <div>
          <h1 className="text-xl font-semibold">{mode === 'in' ? 'Welcome back' : 'Create your journal'}</h1>
          <p className="text-sm text-ink-400 mt-1">Your private trading journal.</p>
        </div>
        <label className="block"><span className="label">Email</span>
          <input className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block"><span className="label">Password</span>
          <input className="field" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {msg && <p className={`text-sm ${msg.ok ? 'text-win' : 'text-loss'}`}>{msg.text}</p>}
        <button className="btn-primary w-full !py-2.5" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
        <div className="flex justify-between text-sm">
          <button type="button" className="text-ink-400 hover:text-ink-100" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null) }}>
            {mode === 'in' ? 'Create an account' : 'I already have an account'}
          </button>
          {mode === 'in' && <button type="button" className="text-ink-400 hover:text-ink-100" onClick={reset}>Forgot password</button>}
        </div>
      </form>
    </div>
  )
}
