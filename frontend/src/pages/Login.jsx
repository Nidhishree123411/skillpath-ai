
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LogIn,
  Mail,
  LockKeyhole,
  ArrowLeft,
  Copy,
  CheckCircle
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()

  const [mode, setMode] = useState('login')

  const [f, setF] = useState({
    email: '',
    password: ''
  })

  const [resetPassword, setResetPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [token, setToken] = useState('')
  const [resetLink, setResetLink] = useState('')

  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState('')

  // LOGIN
  const submitLogin = async (e) => {
    e.preventDefault()
    setErr('')
    setBusy(true)

    try {
      const role = await login(f.email, f.password)

      nav(
        role === 'admin' ? '/admin' : loc.state?.from || '/dashboard',
        { replace: true }
      )
    } catch (x) {
      setErr(x.message)
    } finally {
      setBusy(false)
    }
  }

  // GENERATE RESET LINK
  const submitForgot = async (e) => {
    e.preventDefault()
    setErr('')
    setSuccess('')
    setResetLink('')
    setBusy(true)

    try {
      const data = await api('/auth/forgot-password', {
        method: 'POST',
        body: { email: f.email }
      })

      setResetLink(data.reset_link)
      setSuccess('Your password reset link is ready!')
    } catch (x) {
      setErr(x.message)
    } finally {
      setBusy(false)
    }
  }

  // RESET PASSWORD
  const submitReset = async (e) => {
    e.preventDefault()
    setErr('')
    setSuccess('')

    if (resetPassword !== confirmPassword) {
      setErr('Passwords do not match.')
      return
    }

    setBusy(true)

    try {
      const data = await api('/auth/reset-password', {
        method: 'POST',
        body: {
          token,
          password: resetPassword
        }
      })

      setSuccess(data.message)
      setMode('done')
    } catch (x) {
      setErr(x.message)
    } finally {
      setBusy(false)
    }
  }

  // COPY RESET LINK
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(resetLink)
      setSuccess('Reset link copied successfully!')
    } catch {
      setErr('Unable to copy the link. Please copy it manually.')
    }
  }

  // OPEN RESET SCREEN
  const openReset = () => {
    try {
      const url = new URL(resetLink)
      const resetToken = url.searchParams.get('token')

      if (!resetToken) {
        setErr('Invalid reset link.')
        return
      }

      setToken(resetToken)
      setErr('')
      setSuccess('')
      setMode('reset')
    } catch {
      setErr('Invalid reset link.')
    }
  }

  // BACK TO LOGIN
  const goLogin = () => {
    setMode('login')
    setErr('')
    setSuccess('')
    setResetLink('')
    setResetPassword('')
    setConfirmPassword('')
    setToken('')
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card" style={{ maxWidth: 440 }}>

        {/* LOGIN */}
        {mode === 'login' && (
          <>
            <h2 className="fw-bold mb-4">
              Welcome back 👋
            </h2>

            {err && (
              <div className="alert-sp err mb-3">
                {err}
              </div>
            )}

            <form onSubmit={submitLogin} autoComplete="on">

              <label className="form-label">
                Email
              </label>

              <input
                className="form-control mb-3"
                type="email"
                name="email"
                required
                autoComplete="username"
                value={f.email}
                onChange={(e) =>
                  setF({ ...f, email: e.target.value })
                }
              />

              <label className="form-label">
                Password
              </label>

              <input
                className="form-control"
                type="password"
                name="password"
                required
                autoComplete="current-password"
                value={f.password}
                onChange={(e) =>
                  setF({ ...f, password: e.target.value })
                }
              />

              <div className="text-end mt-2 mb-4">
                <button
                  type="button"
                  className="btn btn-link p-0 fw-semibold text-decoration-none"
                  onClick={() => {
                    setMode('forgot')
                    setErr('')
                    setSuccess('')
                  }}
                >
                  Forgot Password?
                </button>
              </div>

              <button
                className="btn-sp w-100"
                disabled={busy}
              >
                <LogIn size={18} />
                {busy ? 'Logging in…' : 'Login'}
              </button>
            </form>

            <p className="text-center mt-4 mb-0">
              New here?{' '}
              <Link to="/register" className="fw-bold">
                Create an account
              </Link>
            </p>
          </>
        )}

        {/* FORGOT PASSWORD */}
        {mode === 'forgot' && (
          <>
            <div className="text-center mb-4">
              <Mail size={42} className="mb-3" />

              <h2 className="fw-bold">
                Forgot Password?
              </h2>

              <p className="text-muted">
                Enter your registered email to generate a reset link.
              </p>
            </div>

            {err && (
              <div className="alert-sp err mb-3">
                {err}
              </div>
            )}

            {success && (
              <div className="alert alert-success">
                {success}
              </div>
            )}

            <form onSubmit={submitForgot}>
              <label className="form-label">
                Registered Email
              </label>

              <input
                type="email"
                className="form-control mb-4"
                placeholder="Enter your email"
                autoComplete="email"
                value={f.email}
                onChange={(e) =>
                  setF({ ...f, email: e.target.value })
                }
                required
              />

              <button
                className="btn-sp w-100"
                disabled={busy}
              >
                {busy ? 'Generating link…' : 'Generate Reset Link'}
              </button>
            </form>

            {resetLink && (
              <div className="border rounded p-3 mt-4">
                <p className="text-success fw-bold">
                  <CheckCircle size={18} /> Reset link generated!
                </p>

                <p className="small text-muted">
                  Demo link (valid for 30 minutes):
                </p>

                <div className="small text-break mb-3">
                  {resetLink}
                </div>

                <button
                  type="button"
                  className="btn-sp w-100 mb-2"
                  onClick={copyLink}
                >
                  <Copy size={17} /> Copy Reset Link
                </button>

                <button
                  type="button"
                  className="btn btn-outline-primary w-100"
                  onClick={openReset}
                >
                  Continue to Reset Password
                </button>
              </div>
            )}

            <div className="text-center mt-4">
              <button
                className="btn btn-link text-decoration-none"
                onClick={goLogin}
              >
                <ArrowLeft size={16} /> Back to Login
              </button>
            </div>
          </>
        )}

        {/* RESET PASSWORD */}
        {mode === 'reset' && (
          <>
            <div className="text-center mb-4">
              <LockKeyhole size={42} className="mb-3" />

              <h2 className="fw-bold">
                Reset Password
              </h2>

              <p className="text-muted">
                Create a new password for your account.
              </p>
            </div>

            {err && (
              <div className="alert-sp err mb-3">
                {err}
              </div>
            )}

            <form onSubmit={submitReset}>
              <label className="form-label">
                New Password
              </label>

              <input
                type="password"
                className="form-control mb-3"
                placeholder="Enter new password"
                autoComplete="new-password"
                value={resetPassword}
                onChange={(e) =>
                  setResetPassword(e.target.value)
                }
                required
              />

              <label className="form-label">
                Confirm New Password
              </label>

              <input
                type="password"
                className="form-control mb-4"
                placeholder="Confirm new password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                required
              />

              <button
                className="btn-sp w-100"
                disabled={busy}
              >
                {busy ? 'Updating Password…' : 'Reset Password'}
              </button>
            </form>

            <div className="text-center mt-4">
              <button
                className="btn btn-link text-decoration-none"
                onClick={goLogin}
              >
                Back to Login
              </button>
            </div>
          </>
        )}

        {/* SUCCESS */}
        {mode === 'done' && (
          <div className="text-center">
            <CheckCircle
              size={48}
              className="text-success mb-3"
            />

            <h2 className="fw-bold">
              Password Changed!
            </h2>

            <p className="text-muted">
              Your password has been updated successfully.
            </p>

            <button
              className="btn-sp w-100"
              onClick={goLogin}
            >
              Go to Login
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
