import { useState } from 'react'
import { ApiError, resetPassword } from '../api'
import { passwordBarColor, passwordLabel, passwordRules, passwordScore } from '../lib/password'
import type { Route } from '../App'

interface Props {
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

/**
 * Password Baru (v1.3) — dibuka dari link reset sekali pakai:
 * kioskita.my.id/reset?token=...
 * Token adalah JWT reset (berlaku 1 jam) yang dibuat admin lewat Panel Admin.
 */
export default function ResetPassword({ onNavigate }: Props) {
  const token = new URLSearchParams(window.location.search).get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  const rules = passwordRules(password)
  const score = passwordScore(password)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!token) {
      setError('Link reset tidak lengkap. Minta link reset baru ke admin.')
      return
    }
    if (password.length < 8) {
      setError('Password minimal 8 karakter ya.')
      return
    }
    if (password !== confirm) {
      setError('Konfirmasi password tidak sama dengan password baru.')
      return
    }
    setBusy(true)
    try {
      await resetPassword({ token, password })
      setDone(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengganti password. Link mungkin sudah kedaluwarsa — minta link baru ke admin.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card auth-glass">
        <div className="auth-logo">
          <div className="logo-circle"><img src="/logo-kios-kita.webp" alt="Logo Kios Kita" /></div>
          <div className="auth-brand">Kios Kita</div>
        </div>
        <h1 className="auth-title">Password Baru</h1>
        <p className="auth-sub">Buat password baru untuk akun kamu</p>
        {done ? (
          <>
            <div className="auth-note">
              <strong>Password berhasil diganti.</strong>
              <br />
              Link reset ini sudah tidak bisa dipakai lagi. Silakan login dengan password baru kamu.
            </div>
            <button type="button" className="btn btn-gradient btn-block" onClick={() => onNavigate('login')}>
              Kembali ke Login
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <span className="auth-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              <input
                id="reset-password"
                className="auth-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Password baru"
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
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              <input
                id="reset-confirm"
                className="auth-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Ulangi password baru"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            {password ? (
              <div className="pw-meter">
                <div className="pw-meter-bar">
                  <div className="pw-meter-fill" style={{ width: `${score * 25}%`, background: passwordBarColor(score) }} />
                </div>
                <div className="pw-meter-label">Kekuatan password: {passwordLabel(score)}</div>
                <ul className="pw-rules">
                  {rules.map((r) => (
                    <li key={r.label} className={r.ok ? 'ok' : ''}>
                      {r.ok ? '✓' : '○'} {r.label}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {error ? <div className="error-box">{error}</div> : null}
            <button type="submit" className="btn btn-gradient btn-block" disabled={busy}>
              {busy ? 'Menyimpan…' : 'Simpan Password Baru'}
            </button>
          </form>
        )}
        <p className="auth-foot">
          <button type="button" className="link-btn link-light" onClick={() => onNavigate('login')}>
            Kembali ke Login
          </button>
        </p>
        <p className="auth-version">Kios Kita v1.3</p>
      </div>
    </div>
  )
}
