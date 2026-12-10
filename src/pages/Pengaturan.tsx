import { useState } from 'react'
import { ApiError, updateShop, type Shop } from '../api'

interface Props {
  shop: Shop | null
  onShopChange: (shop: Shop) => void
}

/**
 * Pengaturan toko (Owner). Logo toko sendiri tampil di header;
 * branding aplikasi hanya di splash/login. QRIS & rekening untuk bayar.
 * Tema: mint/sage — warna sudah terkunci di styles.css.
 */
export default function Pengaturan({ shop, onShopChange }: Props) {
  const [name, setName] = useState(shop?.name ?? '')
  const [address, setAddress] = useState(shop?.address ?? '')
  const [phone, setPhone] = useState(shop?.phone ?? '')
  const [logoUrl, setLogoUrl] = useState(shop?.logo_url ?? '')
  const [qrisName, setQrisName] = useState(shop?.qris_account_name ?? '')
  const [qrisImage, setQrisImage] = useState(shop?.qris_image_url ?? '')
  const [bankName, setBankName] = useState(shop?.bank_name ?? '')
  const [bankNo, setBankNo] = useState(shop?.bank_account_no ?? '')
  const [bankHolder, setBankHolder] = useState(shop?.bank_account_name ?? '')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      const res = await updateShop({
        name: name.trim(),
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
        logo_url: logoUrl.trim() || undefined,
        qris_account_name: qrisName.trim() || undefined,
        qris_image_url: qrisImage.trim() || undefined,
        bank_name: bankName.trim() || undefined,
        bank_account_no: bankNo.trim() || undefined,
        bank_account_name: bankHolder.trim() || undefined,
      })
      onShopChange(res.shop)
      setSuccess('Pengaturan toko tersimpan.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan pengaturan.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container">
      <h1 className="page-title">Pengaturan</h1>
      <p className="page-sub">Nama &amp; logo toko, QRIS, rekening, dan info toko.</p>
      {error ? <div className="error-box">{error}</div> : null}
      {success ? <div className="success-box">{success}</div> : null}

      <form onSubmit={handleSave}>
        <div className="card">
          <h3>Toko</h3>
          <div className="field">
            <label htmlFor="set-name">Nama toko</label>
            <input id="set-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="set-logo">Logo toko (URL gambar)</label>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <div className="shop-logo" style={{ width: 56, height: 56, flexBasis: 56 }}>
                {logoUrl ? <img src={logoUrl} alt="Logo toko" /> : (name.trim().charAt(0).toUpperCase() || 'L')}
              </div>
              <input
                id="set-logo"
                className="input"
                placeholder="https://…/logo-toko.png"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
              />
            </div>
            <p className="hint">
              Upload file logo ke Supabase Storage, lalu tempel URL-nya di sini. Logo tampil
              di header aplikasi (bukan logo Kioskita).
            </p>
          </div>
          <div className="field">
            <label htmlFor="set-address">Alamat</label>
            <input id="set-address" className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="set-phone">No. HP toko</label>
            <input id="set-phone" className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>

        <div className="card">
          <h3>QRIS</h3>
          <div className="field">
            <label htmlFor="set-qris-name">Nama akun QRIS</label>
            <input id="set-qris-name" className="input" value={qrisName} onChange={(e) => setQrisName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="set-qris-img">Gambar QRIS (URL)</label>
            <input id="set-qris-img" className="input" placeholder="https://…/qris.png" value={qrisImage} onChange={(e) => setQrisImage(e.target.value)} />
            {qrisImage ? (
              <img src={qrisImage} alt="QRIS toko" style={{ maxWidth: 180, marginTop: 8, borderRadius: 12, border: '2px solid var(--border)' }} />
            ) : null}
          </div>
        </div>

        <div className="card">
          <h3>Rekening Bank (untuk transfer)</h3>
          <div className="field">
            <label htmlFor="set-bank">Nama bank</label>
            <input id="set-bank" className="input" placeholder="Contoh: BCA" value={bankName} onChange={(e) => setBankName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="set-bank-no">Nomor rekening</label>
            <input id="set-bank-no" className="input" inputMode="numeric" value={bankNo} onChange={(e) => setBankNo(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="set-bank-holder">Atas nama</label>
            <input id="set-bank-holder" className="input" value={bankHolder} onChange={(e) => setBankHolder(e.target.value)} />
          </div>
        </div>

        <div className="card">
          <h3>Tampilan</h3>
          <p className="small">
            Tema Kioskita: pastel cute 3D clay, light mode, background cream-peach,
            aksen mint / hijau sage, font Nunito. Tema ini terkunci supaya tampil
            konsisten di semua HP.
          </p>
          <p className="small muted mt">
            Jenis toko: <strong>Retail</strong> ·
            Status: <strong>{shop?.pro_status === 'pro' ? 'PRO' : shop?.pro_status === 'expired' ? 'Trial habis' : 'Trial'}</strong>
            {shop?.pro_until ? ` · Pro sampai ${shop.pro_until.slice(0, 10)}` : ''}
          </p>
        </div>

        <button type="submit" className="btn btn-block" disabled={busy}>
          {busy ? 'Menyimpan…' : 'Simpan Pengaturan'}
        </button>
      </form>
    </div>
  )
}
