import { useEffect, useState } from 'react'
import {
  ApiError,
  createReturn,
  deleteSale,
  getSale,
  listSales,
  updateSale,
  type Sale,
} from '../api'
import { formatRp, formatTanggal, todayISO } from '../lib/format'
import Modal from '../components/Modal'

export default function Transaksi() {
  const [date, setDate] = useState(todayISO())
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [detail, setDetail] = useState<Sale | null>(null)
  const [adminOpen, setAdminOpen] = useState(false)
  const [adminAction, setAdminAction] = useState<'edit' | 'delete' | null>(null)
  const [adminPassword, setAdminPassword] = useState('')
  const [adminBusy, setAdminBusy] = useState(false)
  const [returnOpen, setReturnOpen] = useState(false)
  const [returnReason, setReturnReason] = useState('')
  const [returnCondition, setReturnCondition] = useState<'sellable' | 'damaged'>('sellable')

  async function load(d: string) {
    setLoading(true)
    try {
      const res = await listSales(d)
      setSales(res.sales)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat transaksi.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(date)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  async function openDetail(sale: Sale) {
    try {
      const res = await getSale(sale.id)
      setDetail(res.sale)
    } catch {
      setDetail(sale)
    }
  }

  function askAdmin(action: 'edit' | 'delete') {
    if (!detail) return
    setAdminAction(action)
    setAdminPassword('')
    setError('')
    setAdminOpen(true)
  }

  async function handleAdminConfirm() {
    if (!detail || !adminAction) return
    if (!adminPassword) {
      setError('Password Admin wajib diisi.')
      return
    }
    setAdminBusy(true)
    setError('')
    try {
      if (adminAction === 'delete') {
        await deleteSale(detail.id, adminPassword)
        setSuccess(`Transaksi ${detail.sale_no} dihapus. Stok dikembalikan server.`)
      } else {
        // Edit: server menghitung ulang dari item + metode bayar.
        // Worker mewajibkan payment_method DAN items (tidak boleh kosong),
        // jadi kirim item lama apa adanya; diskon/uang diterima boleh diubah.
        const items = (detail.items ?? []).map((it) => ({
          product_id: it.product_id ?? '',
          unit_name: it.unit_name,
          qty: it.qty_base,
        }))
        if (items.length === 0 || items.some((it) => !it.product_id)) {
          setError('Detail item transaksi belum termuat. Tutup lalu buka lagi transaksinya.')
          setAdminBusy(false)
          return
        }
        await updateSale(detail.id, {
          payment_method: detail.payment_method,
          items,
          paid_amount: detail.paid_amount,
          discount_total: detail.discount_total,
          admin_password: adminPassword,
        })
        setSuccess(`Transaksi ${detail.sale_no} diperbarui (verifikasi server).`)
      }
      setAdminOpen(false)
      setDetail(null)
      await load(date)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Password Admin salah atau transaksi tidak bisa diubah.')
    } finally {
      setAdminBusy(false)
    }
  }

  async function handleReturn() {
    if (!detail) return
    setError('')
    try {
      await createReturn({
        sale_id: detail.id,
        reason: returnReason.trim() || undefined,
        refund_amount: detail.total,
        refund_method: detail.payment_method,
        condition: returnCondition,
        items: (detail.items ?? []).map((it) => ({
          sale_item_id: it.id ?? '',
          product_id: it.product_id ?? undefined,
          qty_base: it.qty_base,
          refund_per_item: it.line_total,
        })),
      })
      setReturnOpen(false)
      setDetail(null)
      setSuccess('Retur tercatat. Omzet, laba, dan kas berkurang otomatis di server.')
      await load(date)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mencatat retur.')
    }
  }

  return (
    <div className="container">
      <h1 className="page-title">Daftar Transaksi</h1>
      <p className="page-sub">
        Edit / hapus transaksi hanya setelah Password Admin. Retur mengurangi omzet otomatis.
      </p>
      {error ? <div className="error-box">{error}</div> : null}
      {success ? <div className="success-box">{success}</div> : null}

      <div className="field">
        <label htmlFor="trx-date">Tanggal</label>
        <input id="trx-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <p className="hint">Default: hari ini.</p>
      </div>

      {loading ? (
        <p className="muted">Memuat transaksi…</p>
      ) : sales.length === 0 ? (
        <p className="empty">Tidak ada transaksi pada {formatTanggal(date)}.</p>
      ) : (
        <div className="card">
          {sales.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => openDetail(s)}
              style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderBottom: '1px solid var(--border)', padding: '10px 0' }}
            >
              <div className="row-between">
                <strong>{s.sale_no}</strong>
                <strong>{formatRp(s.total)}</strong>
              </div>
              <div className="row-between small muted">
                <span>
                  {s.payment_method === 'cash' ? 'Tunai' : s.payment_method === 'qris' ? 'QRIS' : s.payment_method === 'transfer' ? 'Transfer' : 'Kasbon'}
                  {s.is_kasbon ? ' · Kasbon' : ''} · {s.status === 'returned' ? 'Diretur' : s.status === 'void' ? 'Dibatalkan' : 'Selesai'}
                </span>
                <span>{formatTanggal(s.sale_date)}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal open={detail !== null} title={detail ? `Transaksi ${detail.sale_no}` : 'Transaksi'} onClose={() => setDetail(null)}>
        {detail ? (
          <div>
            <p className="small muted">{formatTanggal(detail.sale_date)}</p>
            {(detail.items ?? []).map((it, i) => (
              <div key={it.id ?? i} className="row-between" style={{ padding: '5px 0' }}>
                <span>
                  {it.product_name_snapshot} · {it.qty_base} {it.unit_name}
                </span>
                <strong>{formatRp(it.line_total)}</strong>
              </div>
            ))}
            <div className="total-row mt">
              <span>Subtotal</span>
              <span>{formatRp(detail.subtotal)}</span>
            </div>
            <div className="total-row">
              <span>Diskon</span>
              <span>−{formatRp(detail.discount_total)}</span>
            </div>
            <div className="total-row grand">
              <span>Total</span>
              <span>{formatRp(detail.total)}</span>
            </div>
            <div className="total-row">
              <span>Dibayar</span>
              <span>{formatRp(detail.paid_amount)}</span>
            </div>
            <div className="total-row">
              <span>Kembalian</span>
              <span>{formatRp(detail.change_amount)}</span>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => askAdmin('edit')}>
                Edit
              </button>
              <button type="button" className="btn btn-danger" onClick={() => askAdmin('delete')}>
                Hapus
              </button>
              <button type="button" className="btn btn-peach" onClick={() => setReturnOpen(true)}>
                Retur
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal open={adminOpen} title={adminAction === 'delete' ? 'Hapus Transaksi — Password Admin' : 'Edit Transaksi — Password Admin'} onClose={() => setAdminOpen(false)}>
        <p className="small muted">
          Edit/hapus transaksi diverifikasi server dengan Password Admin. Stok, poin member,
          dan kasbon disesuaikan otomatis. Transaksi yang sudah diretur atau sebagian dibayar
          kasbon ditolak server.
        </p>
        <div className="field mt">
          <label htmlFor="admin-password">Password Admin</label>
          <input
            id="admin-password"
            className="input"
            type="password"
            autoComplete="current-password"
            placeholder="Password Admin"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
          />
        </div>
        {error ? <div className="error-box">{error}</div> : null}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setAdminOpen(false)}>
            Batal
          </button>
          <button type="button" className="btn btn-danger" disabled={adminBusy} onClick={handleAdminConfirm}>
            {adminBusy ? 'Memverifikasi…' : adminAction === 'delete' ? 'Hapus Transaksi' : 'Simpan Edit'}
          </button>
        </div>
      </Modal>

      <Modal open={returnOpen} title="Retur Transaksi" onClose={() => setReturnOpen(false)}>
        <p className="small muted">
          Refund mengikuti metode bayar asal ({detail?.payment_method ?? '-'}), sebesar{' '}
          <strong>{formatRp(detail?.total ?? 0)}</strong>. Kalau kondisi layak jual, stok kembali;
          kalau rusak, stok tidak kembali.
        </p>
        <div className="field mt">
          <label htmlFor="return-reason">Alasan retur</label>
          <input id="return-reason" className="input" value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder="Contoh: barang cacat" />
        </div>
        <div className="field">
          <label>Kondisi barang</label>
          <div className="chip-row">
            <button type="button" className={`chip${returnCondition === 'sellable' ? ' active' : ''}`} onClick={() => setReturnCondition('sellable')}>
              Layak jual (stok kembali)
            </button>
            <button type="button" className={`chip${returnCondition === 'damaged' ? ' active' : ''}`} onClick={() => setReturnCondition('damaged')}>
              Rusak (stok tidak kembali)
            </button>
          </div>
        </div>
        {error ? <div className="error-box">{error}</div> : null}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setReturnOpen(false)}>Batal</button>
          <button type="button" className="btn btn-peach" onClick={handleReturn}>Catat Retur</button>
        </div>
      </Modal>
    </div>
  )
}
