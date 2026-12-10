import { useEffect, useState } from 'react'
import { ApiError, addEmployee, listEmployees, updateEmployee, type Employee, type Role } from '../api'
import { roleLabel } from '../components/Header'
import Modal from '../components/Modal'

const ROLES: Role[] = ['kepala_toko', 'kasir', 'purchasing', 'gudang', 'akuntan']

export default function Karyawan() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('kasir')
  const [busy, setBusy] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const res = await listEmployees()
      setEmployees(res.employees)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat karyawan.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Nama karyawan wajib diisi.')
      return
    }
    if (password && password.length < 8) {
      setError('Password karyawan minimal 8 karakter.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await addEmployee({
        name: name.trim(),
        email: email.trim().toLowerCase() || undefined,
        password: password || undefined,
        role,
      })
      setFormOpen(false)
      setName('')
      setEmail('')
      setPassword('')
      setSuccess('Karyawan ditambah. Maksimal 1 orang per peran; Pro dapat 1 karyawan gratis.')
      await load()
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Gagal menambah karyawan. Mungkin peran ini sudah terisi (maks 1 per peran).',
      )
    } finally {
      setBusy(false)
    }
  }

  async function toggleActive(emp: Employee) {
    try {
      await updateEmployee(emp.id, { is_active: !emp.is_active })
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal mengubah status karyawan.')
    }
  }

  return (
    <div className="container">
      <div className="row-between">
        <div>
          <h1 className="page-title">Karyawan</h1>
          <p className="page-sub">
            Maks 1 orang per peran. Pro: 1 karyawan gratis, tambah karyawan butuh slot berbayar.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setFormOpen(true)}>
          + Karyawan
        </button>
      </div>
      {error ? <div className="error-box">{error}</div> : null}
      {success ? <div className="success-box">{success}</div> : null}
      {loading ? (
        <p className="muted">Memuat karyawan…</p>
      ) : employees.length === 0 ? (
        <p className="empty">Belum ada karyawan. Owner bisa jualan sendiri.</p>
      ) : (
        <div className="card">
          {employees.map((emp) => (
            <div key={emp.id} className="row-between" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <div>
                <strong>{emp.name}</strong>
                <div className="small muted">
                  {roleLabel(emp.role)} · {emp.email ?? 'tanpa email'} ·{' '}
                  {emp.is_active ? 'Aktif' : 'Nonaktif'}
                </div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleActive(emp)}>
                {emp.is_active ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h3>Hak akses per peran (ditegakkan server)</h3>
        <ul className="small" style={{ margin: '6px 0', paddingLeft: 18, lineHeight: 1.7 }}>
          <li><strong>Owner:</strong> semua, termasuk pengaturan, keuangan, edit/hapus transaksi.</li>
          <li><strong>Kepala Toko:</strong> operasional harian, kasir, stok, laporan harian.</li>
          <li><strong>Kasir:</strong> kasir saja — tidak bisa ubah harga / edit transaksi / lihat keuangan penuh.</li>
          <li><strong>Purchasing:</strong> beli stok &amp; opname, tidak bisa jualan di kasir.</li>
          <li><strong>Gudang:</strong> gudang / transfer saja.</li>
          <li><strong>Akuntan:</strong> laporan / keuangan saja.</li>
        </ul>
      </div>

      <Modal open={formOpen} title="Tambah Karyawan" onClose={() => setFormOpen(false)}>
        <form onSubmit={handleSave}>
          <div className="field">
            <label htmlFor="emp-name">Nama karyawan</label>
            <input id="emp-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="emp-email">Email login (opsional, untuk login karyawan)</label>
            <input id="emp-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="emp-password">Password login karyawan (opsional, min. 8 karakter)</label>
            <input id="emp-password" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="emp-role">Peran (maks 1 orang per peran)</label>
            <select id="emp-role" className="select" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {roleLabel(r)}
                </option>
              ))}
            </select>
          </div>
          {error ? <div className="error-box">{error}</div> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>Batal</button>
            <button type="submit" className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
