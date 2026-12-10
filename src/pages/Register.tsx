import { useState } from 'react'
import { ApiError, register } from '../api'
import { getDeviceMarker } from '../lib/offline'
import type { Route } from '../App'

interface Props {
  onRegistered: () => void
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

// Retail only — toko selalu Retail, tidak ada pilihan mode.
export default function Register({ onRegistered, onNavigate }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [ownerName, setOwnerName] = useState('')
  const [shopName, setShopName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Password minimal 8 karakter ya.')
      return
    }
    setBusy(true)
    try {
      await register({
        email: email.trim().toLowerCase(),
        password,
        owner_name: ownerName.trim(),
        shop_name: shopName.trim(),
        mode: 'retail',
        device_marker: getDeviceMarker(),
      })
      onRegistered()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mendaftar. Coba lagi ya.')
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
        <h1 className="auth-title">Daftar</h1>
        <p className="auth-sub">Buat akun &amp; toko retail kamu</p>
        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <span className="auth-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </span>
            <input
              id="reg-name"
              className="auth-input"
              required
              placeholder="Nama pemilik"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
            />
          </div>
          <div className="auth-field">
            <span className="auth-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-10 6L2 7" />
              </svg>
            </span>
            <input
              id="reg-email"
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
              id="reg-password"
              className="auth-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              placeholder="Password (minimal 8 karakter)"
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
          <div className="auth-field">
            <span className="auth-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l1.5-5h15L21 9" />
                <path d="M4 9v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9" />
                <path d="M9 22V12h6v10" />
              </svg>
            </span>
            <input
              id="reg-shop"
              className="auth-input"
              required
              placeholder="Nama toko"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
            />
          </div>
          {error ? <div className="error-box">{error}</div> : null}
          <button type="submit" className="btn btn-gradient btn-block" disabled={busy}>
            {busy ? 'Mendaftar…' : 'Daftar & Buat Toko'}
          </button>
        </form>
        <p className="auth-foot">
          Sudah punya akun?{' '}
          <button type="button" className="link-btn link-light" onClick={() => onNavigate('login')}>
            Masuk
          </button>
        </p>
      </div>
    </div>
  )
}
