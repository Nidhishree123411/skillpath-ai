import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

// One login page for students AND the admin.
export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [f, setF] = useState({ email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const unlock = (e) => e.target.removeAttribute('readonly')   // stops the browser from pre-filling saved accounts
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      const role = await login(f.email, f.password)
      nav(role === 'admin' ? '/admin' : loc.state?.from || '/dashboard', { replace: true })
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="auth-wrap"><div className="auth-card" style={{ maxWidth: 440 }}>
      <h2 className="fw-bold mb-4">Welcome back 👋</h2>
      {err && <div className="alert-sp err mb-3">{err}</div>}
      <form onSubmit={submit} autoComplete="off">
        <label className="form-label">Email</label>
        <input className="form-control mb-3" type="email" name="sp-login-email" required readOnly onFocus={unlock} autoComplete="off" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <label className="form-label">Password</label>
        <input className="form-control mb-4" type="password" name="sp-login-secret" required readOnly onFocus={unlock} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <button className="btn-sp w-100" disabled={busy}><LogIn size={18} /> {busy ? 'Logging in…' : 'Login'}</button>
      </form>
      <p className="text-center mt-4 mb-0">New here? <Link to="/register" className="fw-bold">Create an account</Link></p>
    </div></div>
  )
}
