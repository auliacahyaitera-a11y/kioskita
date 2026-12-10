import { useState } from 'react'
import { ApiError, employeeLogin, login } from '../api'
import type { Route } from '../App'

interface Props {
  onLoggedIn: () => void
  onNavigate: (route: Route) => void
}

function EyeIcon({ off }: { off?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
      {off ? <line x1="2" y1="2" x2="22" y2="22" /> : null}
    </svg>
  )
}

export default function Login({ onLoggedIn, onNavigate }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      try {
        await login({ email: email.trim().toLowerCase(), password })
      } catch (ownerErr) {
        // Satu form untuk owner & karyawan: kalau bukan owner, coba login karyawan.
        try {
          await employeeLogin({ email: email.trim().toLowerCase(), password })
        } catch {
          throw ownerErr
        }
      }
      try {
        localStorage.setItem('kioskita_remember', remember ? '1' : '0')
      } catch {
        /* abaikan */
      }
      onLoggedIn()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Email atau password salah.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-wrap auth-hills">
      <div className="auth-card auth-glass">
        <div className="auth-logo">
          <div className="logo-circle"><img src="/logo-kios-kita.webp" alt="Logo Kios Kita" /></div>
          <div className="auth-brand">Kios Kita</div>
        </div>
        <h1 className="auth-title">LOGIN</h1>
        <p className="auth-sub">Welcome back, please login to your account</p>
        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <span className="auth-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </span>
            <input
              id="login-email"
              className="auth-input"
              type="email"
              autoComplete="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="auth-field">
            <span className="auth-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <input
              id="login-password"
              className="auth-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="auth-eye"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
            >
              <EyeIcon off={showPassword} />
            </button>
          </div>
          <label className="auth-remember">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            <span>Remember me</span>
          </label>
          {error ? <div className="error-box">{error}</div> : null}
          <button type="submit" className="btn btn-gradient btn-block" disabled={busy}>
            {busy ? 'Masuk…' : 'Login'}
          </button>
        </form>
        <p className="auth-foot">
          <button type="button" className="link-btn link-light" onClick={() => onNavigate('forgot')}>
            Lupa password?
          </button>
          {' '}atau{' '}
          Don&apos;t have an account?{' '}
          <button type="button" className="link-btn link-light" onClick={() => onNavigate('register')}>
            Signup
          </button>
        </p>
        <p className="auth-version">Kios Kita v1.4</p>
      </div>
    </div>
  )
}
