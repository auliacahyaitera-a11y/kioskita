import { useState } from 'react'
import type { Route } from '../App'

interface Props {
  onNavigate: (route: Route) => void
}

/**
 * Lupa Password (v1.3) — Kios Kita tidak punya layanan email (tanpa SMTP),
 * jadi tidak ada link reset yang dikirim otomatis ke email.
 * Halaman ini jujur soal itu: link reset hanya bisa dibuat pemilik
 * aplikasi lewat Panel Admin. Pengunjung tidak pernah melihat link reset.
 */
export default function ForgotPassword({ onNavigate }: Props) {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setSubmitted(true)
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card auth-glass">
        <div className="auth-logo">
          <div className="logo-circle"><img src="/logo-kios-kita.webp" alt="Logo Kios Kita" /></div>
          <div className="auth-brand">Kios Kita</div>
        </div>
        <h1 className="auth-title">Lupa Password</h1>
        <p className="auth-sub">Masukkan email yang terdaftar di Kios Kita</p>
        {submitted ? (
          <>
            <div className="auth-note">
              <strong>Link reset tidak dikirim lewat email.</strong>
              <br />
              Kios Kita belum mengirim email otomatis, jadi link reset hanya bisa
              dibuatkan oleh pemilik aplikasi lewat Panel Admin.
            </div>
            <p className="auth-sub" style={{ marginBottom: 8 }}>
              Minta bantuan admin untuk akun <strong>{email.trim()}</strong>:
              admin bisa membuat link reset sekali pakai, atau langsung mengganti
              password kamu dari Panel Admin.
            </p>
            <p className="auth-sub">
              Kalau kamu pemilik aplikasinya, buka{' '}
              <strong>kioskita.my.id/admin</strong> → cari akun ini →{' '}
              <strong>Buat Link Reset</strong> atau <strong>Reset Password</strong>.
            </p>
            <button type="button" className="btn btn-gradient btn-block" onClick={() => onNavigate('login')}>
              Kembali ke Login
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <span className="auth-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-10 6L2 7" />
                </svg>
              </span>
              <input
                id="forgot-email"
                className="auth-input"
                type="email"
                autoComplete="email"
                required
                placeholder="Email akun kamu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-gradient btn-block">
              Lanjutkan
            </button>
          </form>
        )}
        <p className="auth-foot">
          Ingat passwordnya?{' '}
          <button type="button" className="link-btn link-light" onClick={() => onNavigate('login')}>
            Masuk
          </button>
        </p>
        <p className="auth-version">Kios Kita v1.3</p>
      </div>
    </div>
  )
}
