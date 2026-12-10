import { useEffect, useState } from 'react'
import {
  ApiError,
  activatePro,
  adminLogin,
  adminStats,
  adminUsers,
  clearAdminToken,
  deactivateAccount,
  getAdminToken,
  reactivateAccount,
  revokePro,
  type AdminStats,
  type AdminUserRow,
} from '../api'
import { formatNumber, formatRp, formatRupiahInput, formatTanggal, parseRupiah } from '../lib/format'
import Modal from '../components/Modal'

/**
 * Panel Admin — route /admin TERPISAH dari aplikasi toko.
 * Bukan tombol di dalam aplikasi toko. Login dengan password admin
 * (dibuat sekali saat setup pertama). Session admin terpisah dari
 * session toko. Semua endpoint /api/admin/* dicek server.
 */
export default function Admin() {
  const [loggedIn, setLoggedIn] = useState(() => Boolean(getAdminToken()))
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [users, setUsers] = useState<AdminUserRow[]>([])
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [proOpen, setProOpen] = useState(false)
  const [selected, setSelected] = useState<AdminUserRow | null>(null)
  const [proDays, setProDays] = useState('30')
  const [proAmount, setProAmount] = useState('49.000')
  const [proNote, setProNote] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const [u, s] = await Promise.all([adminUsers(), adminStats()])
      setUsers(u.users)
      setStats(s.stats)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat data admin. Login ulang ya.')
      if (e instanceof ApiError && e.status === 401) {
        clearAdminToken()
        setLoggedIn(false)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (loggedIn) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await adminLogin(password)
      setLoggedIn(true)
      setPassword('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Password admin salah.')
    } finally {
      setBusy(false)
    }
  }

  function logout() {
    clearAdminToken()
    setLoggedIn(false)
    setUsers([])
    setStats(null)
  }

  async function run(action: () => Promise<unknown>, okMsg: string) {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await action()
      setSuccess(okMsg)
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Aksi gagal.')
    } finally {
      setBusy(false)
    }
  }

  async function handleActivatePro(e: React.FormEvent) {
    e.preventDefault()
    if (!selected) return
    const days = Number(proDays) || 30
    const amount = parseRupiah(proAmount)
    await run(
      () => activatePro(selected.id, { days, amount, note: proNote.trim() || undefined }),
      `Pro diaktifkan untuk ${selected.email} selama ${days} hari.`,
    )
    setProOpen(false)
  }

  if (!loggedIn) {
    return (
      <div className="auth-wrap auth-hills">
        <div className="auth-card auth-glass">
          <div className="auth-logo">
            <div className="logo-circle">K</div>
            <div className="auth-brand">Kioskita</div>
          </div>
          <h1 className="auth-title">Panel Admin</h1>
          <p className="auth-sub">Login pemilik aplikasi</p>
          <form onSubmit={handleLogin}>
            <div className="auth-field">
              <span className="auth-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              <input
                id="admin-pass"
                className="auth-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="Password Admin"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="auth-eye"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              >
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                  {showPassword ? <line x1="2" y1="2" x2="22" y2="22" /> : null}
                </svg>
              </button>
            </div>
            {error ? <div className="error-box">{error}</div> : null}
            <button type="submit" className="btn btn-gradient btn-block" disabled={busy}>
              {busy ? 'Masuk…' : 'Masuk Panel Admin'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  const filtered = users.filter(
    (u) =>
      u.email.toLowerCase().includes(search.trim().toLowerCase()) ||
      (u.owner_name ?? '').toLowerCase().includes(search.trim().toLowerCase()) ||
      (u.shop_name ?? '').toLowerCase().includes(search.trim().toLowerCase()),
  )

  return (
    <div className="app-admin">
      <header className="header">
        <div className="header-inner">
          <div className="shop-logo">K</div>
          <div className="header-shop">
            <div className="header-shop-name">Panel Admin Kioskita</div>
            <div className="header-user">Pemilik aplikasi · session terpisah dari toko</div>
          </div>
          <button type="button" className="icon-btn" aria-label="Keluar dari Panel Admin" title="Keluar" onClick={logout}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>
      <div className="container">
        {error ? <div className="error-box">{error}</div> : null}
        {success ? <div className="success-box">{success}</div> : null}

        {stats ? (
          <div className="grid grid-3">
            <div className="kpi">
              <div className="kpi-label">Total User</div>
              <div className="kpi-value">{formatNumber(stats.total_users)}</div>
              <div className="kpi-sub">
                Pro {formatNumber(stats.pro_count)} · Trial {formatNumber(stats.trial_count)} · Nonaktif{' '}
                {formatNumber(stats.inactive_count)}
              </div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Pendapatan Pro + Slot</div>
              <div className="kpi-value">{formatRp(stats.total_revenue)}</div>
              <div className="kpi-sub">Tercatat otomatis saat ACC Pro</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Trial Habis</div>
              <div className="kpi-value">{formatNumber(stats.expired_count)}</div>
              <div className="kpi-sub">Perlu dihubungi untuk upgrade Pro</div>
            </div>
          </div>
        ) : null}

        <div className="field mt">
          <input
            className="input"
            placeholder="Cari email / nama / toko…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="muted">Memuat daftar akun…</p>
        ) : filtered.length === 0 ? (
          <p className="empty">Belum ada akun.</p>
        ) : (
          <div className="card">
            {filtered.map((u) => (
              <div key={u.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                <div className="row-between">
                  <div>
                    <strong>{u.shop_name ?? u.owner_name ?? u.email}</strong>
                    <div className="small muted">
                      {u.email}
                      {u.created_at ? ` · Daftar ${formatTanggal(u.created_at)}` : ''}
                    </div>
                    <div className="small muted">
                      Status: {u.pro_status === 'pro' ? 'PRO' : u.pro_status === 'expired' ? 'Trial habis' : 'Trial'}
                      {u.pro_until ? ` sampai ${u.pro_until.slice(0, 10)}` : ''}
                      {u.trial_tx_used !== undefined ? ` · Trial dipakai ${u.trial_tx_used} trx` : ''}
                      {u.total_transactions !== undefined ? ` · Total ${u.total_transactions} trx` : ''}
                    </div>
                  </div>
                  <span className={`badge${u.pro_status === 'pro' ? ' badge-gold' : ''}${!u.is_active ? ' badge-danger' : ''}`}>
                    {!u.is_active ? 'Nonaktif' : u.pro_status === 'pro' ? 'PRO' : u.pro_status === 'expired' ? 'Expired' : 'Trial'}
                  </span>
                </div>
                <div className="chip-row mt">
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy}
                    onClick={() => {
                      setSelected(u)
                      setProDays('30')
                      setProAmount('49.000')
                      setProNote('')
                      setError('')
                      setProOpen(true)
                    }}
                  >
                    Aktifkan Pro
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run(() => revokePro(u.id), `Pro dicabut untuk ${u.email}.`)}>
                    Cabut Pro
                  </button>
                  {u.is_active ? (
                    <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => run(() => deactivateAccount(u.id), `Akun ${u.email} dinonaktifkan. Login toko ditolak.`)}>
                      Nonaktifkan
                    </button>
                  ) : (
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run(() => reactivateAccount(u.id), `Akun ${u.email} diaktifkan lagi.`)}>
                      Aktifkan Akun
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="small muted">
          Alur ACC Pro manual: user bayar via QRIS/transfer → owner verifikasi bukti → klik
          Aktifkan Pro di sini → server update status Pro, catat pendapatan, dan tulis log.
          Harga Pro saat ini label sementara Rp49.000/bulan (belum final).
        </p>
      </div>

      <Modal open={proOpen} title={`Aktifkan Pro — ${selected?.email ?? ''}`} onClose={() => setProOpen(false)}>
        <form onSubmit={handleActivatePro}>
          <div className="field">
            <label htmlFor="pro-days">Berapa hari Pro aktif?</label>
            <input id="pro-days" className="input" inputMode="numeric" value={proDays} onChange={(e) => setProDays(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pro-amount">Jumlah bayar (Rp)</label>
            <input id="pro-amount" className="input input-money" inputMode="numeric" value={proAmount} onChange={(e) => setProAmount(formatRupiahInput(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="pro-note">Catatan (opsional)</label>
            <input id="pro-note" className="input" value={proNote} onChange={(e) => setProNote(e.target.value)} placeholder="Contoh: bayar QRIS, bukti WA" />
          </div>
          {error ? <div className="error-box">{error}</div> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setProOpen(false)}>Batal</button>
            <button type="submit" className="btn" disabled={busy}>{busy ? 'Mengaktifkan…' : 'Aktifkan Pro'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
