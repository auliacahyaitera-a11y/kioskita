import { useState } from 'react'
import { ApiError, updateShop, type Shop } from '../api'

interface Props {
  shop: Shop | null
  onDone: (shop: Shop) => void
}

/** Setup toko — dipakai kalau akun sudah login tapi toko belum lengkap. Retail only. */
export default function SetupShop({ shop, onDone }: Props) {
  const [name, setName] = useState(shop?.name ?? '')
  const [address, setAddress] = useState(shop?.address ?? '')
  const [phone, setPhone] = useState(shop?.phone ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Nama toko wajib diisi.')
      return
    }
    setBusy(true)
    try {
      const res = await updateShop({ name: name.trim(), mode: 'retail', address, phone })
      onDone(res.shop)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan toko.')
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
        <h1 className="auth-title">Siapkan Tokomu</h1>
        <p className="auth-sub">Satu langkah lagi sebelum bisa jualan</p>
        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <input
              id="setup-name"
              className="auth-input"
              required
              placeholder="Nama toko"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="auth-field">
            <input
              id="setup-address"
              className="auth-input"
              placeholder="Alamat (opsional)"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
          <div className="auth-field">
            <input
              id="setup-phone"
              className="auth-input"
              type="tel"
              placeholder="No. HP toko (opsional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          {error ? <div className="error-box">{error}</div> : null}
          <button type="submit" className="btn btn-gradient btn-block" disabled={busy}>
            {busy ? 'Menyimpan…' : 'Simpan & Mulai Jualan'}
          </button>
        </form>
      </div>
    </div>
  )
}
