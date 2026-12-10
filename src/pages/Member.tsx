import { useEffect, useState } from 'react'
import { ApiError, addMember, listMembers, type Member } from '../api'
import { formatRp } from '../lib/format'
import Modal from '../components/Modal'

export default function Member() {
  const [members, setMembers] = useState<Member[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const res = await listMembers()
      setMembers(res.members)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat member.')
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
      setError('Nama member wajib diisi.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await addMember({ name: name.trim(), phone: phone.trim() || undefined })
      setFormOpen(false)
      setName('')
      setPhone('')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menambah member.')
    } finally {
      setBusy(false)
    }
  }

  const filtered = members.filter(
    (m) =>
      m.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      (m.phone ?? '').includes(search.trim()),
  )

  return (
    <div className="container">
      <div className="row-between">
        <div>
          <h1 className="page-title">Member</h1>
          <p className="page-sub">1 poin per Rp10.000 belanja. Poin dihitung server saat transaksi.</p>
        </div>
        <button type="button" className="btn" onClick={() => setFormOpen(true)}>
          + Member
        </button>
      </div>
      {error ? <div className="error-box">{error}</div> : null}
      <div className="field">
        <input className="input" placeholder="Cari nama / no. HP…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {loading ? (
        <p className="muted">Memuat member…</p>
      ) : filtered.length === 0 ? (
        <p className="empty">Belum ada member.</p>
      ) : (
        <div className="card">
          {filtered.map((m) => (
            <div key={m.id} className="row-between" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <div>
                <strong>{m.name}</strong>
                <div className="small muted">
                  {m.phone ?? '-'} · Total belanja {formatRp(m.total_spent)}
                </div>
              </div>
              <span className="badge">{m.points} poin</span>
            </div>
          ))}
        </div>
      )}

      <Modal open={formOpen} title="Tambah Member" onClose={() => setFormOpen(false)}>
        <form onSubmit={handleSave}>
          <div className="field">
            <label htmlFor="member-name">Nama member</label>
            <input id="member-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="member-phone">No. HP (opsional)</label>
            <input id="member-phone" className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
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
