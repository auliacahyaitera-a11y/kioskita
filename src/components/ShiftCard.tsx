import { useEffect, useState } from 'react'
import type { Shift } from '../api'
import { formatJam, formatRp, formatTanggal, parseRupiah, formatRupiahInput } from '../lib/format'
import { roleLabel } from './Header'
import Modal from './Modal'

interface Props {
  /** Judul mengikuti peran yang login, misal "Shift Kasir" / "Shift Kepala Toko". */
  title: string
  shift: Shift | null
  loading?: boolean
  onOpen: (openingCash: number) => Promise<void>
  onClose: (actualCash: number, deposit: number) => Promise<void>
}

/**
 * Kartu Shift: jam + tanggal live tampil di samping judul.
 * Buka shift = modal kas awal; tutup shift = hitung kas aktual + setoran.
 * Angka expected_cash / difference dihitung server saat tutup shift.
 */
export default function ShiftCard({ title, shift, loading, onOpen, onClose }: Props) {
  const [now, setNow] = useState(() => new Date())
  const [openModal, setOpenModal] = useState(false)
  const [closeModal, setCloseModal] = useState(false)
  const [openingCash, setOpeningCash] = useState('')
  const [actualCash, setActualCash] = useState('')
  const [deposit, setDeposit] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Jam live di samping judul.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  async function handleOpen() {
    setError('')
    const cash = parseRupiah(openingCash)
    if (cash < 0) {
      setError('Modal kas awal tidak boleh negatif.')
      return
    }
    setBusy(true)
    try {
      await onOpen(cash)
      setOpenModal(false)
      setOpeningCash('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal membuka shift.')
    } finally {
      setBusy(false)
    }
  }

  async function handleClose() {
    setError('')
    setBusy(true)
    try {
      await onClose(parseRupiah(actualCash), parseRupiah(deposit))
      setCloseModal(false)
      setActualCash('')
      setDeposit('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menutup shift.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <div className="row-between">
        <h3>{title}</h3>
        <div style={{ textAlign: 'right', lineHeight: 1.25 }}>
          <div style={{ fontWeight: 900 }}>{formatJam(now)}</div>
          <div className="small muted">{formatTanggal(now)}</div>
        </div>
      </div>

      {loading ? (
        <p className="muted">Memuat shift…</p>
      ) : shift && shift.status === 'open' ? (
        <div>
          <p>
            Shift dibuka <strong>{formatJam(shift.opened_at)}</strong> ·{' '}
            {formatTanggal(shift.opened_at)}
          </p>
          <p className="mt">
            Modal kas awal: <strong>{formatRp(shift.opening_cash)}</strong>
          </p>
          <button type="button" className="btn btn-peach mt" onClick={() => setCloseModal(true)}>
            Tutup Shift
          </button>
        </div>
      ) : (
        <div>
          <p className="muted">
            Belum ada shift yang buka. Buka shift dulu sebelum jualan, supaya kas
            tercatat rapi.
          </p>
          <button type="button" className="btn mt" onClick={() => setOpenModal(true)}>
            Buka Shift
          </button>
        </div>
      )}

      {shift && shift.status === 'closed' && shift.closed_at ? (
        <div className="mt">
          <p className="small muted">
            Shift terakhir ditutup {formatTanggal(shift.closed_at)} {formatJam(shift.closed_at)} ·{' '}
            Kas diharapkan {formatRp(shift.expected_cash ?? 0)} · Selisih{' '}
            {formatRp(shift.difference ?? 0)}
          </p>
        </div>
      ) : null}

      <Modal open={openModal} title="Buka Shift" onClose={() => setOpenModal(false)}>
        <div className="field">
          <label htmlFor="opening-cash">Modal kas awal di laci (Rp)</label>
          <input
            id="opening-cash"
            className="input input-money"
            inputMode="numeric"
            placeholder="200.000"
            value={openingCash}
            onChange={(e) => setOpeningCash(formatRupiahInput(e.target.value))}
          />
          <p className="hint">Contoh: ketik 200000, tampil otomatis 200.000.</p>
        </div>
        {error ? <div className="error-box">{error}</div> : null}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setOpenModal(false)}>
            Batal
          </button>
          <button type="button" className="btn" disabled={busy} onClick={handleOpen}>
            {busy ? 'Membuka…' : 'Buka Shift'}
          </button>
        </div>
      </Modal>

      <Modal open={closeModal} title="Tutup Shift" onClose={() => setCloseModal(false)}>
        <div className="field">
          <label htmlFor="actual-cash">Kas aktual di laci saat tutup (Rp)</label>
          <input
            id="actual-cash"
            className="input input-money"
            inputMode="numeric"
            placeholder="0"
            value={actualCash}
            onChange={(e) => setActualCash(formatRupiahInput(e.target.value))}
          />
          <p className="hint">
            Kas yang diharapkan dan selisih dihitung server dari transaksi shift ini.
          </p>
        </div>
        <div className="field">
          <label htmlFor="deposit">Setoran ke owner (Rp)</label>
          <input
            id="deposit"
            className="input input-money"
            inputMode="numeric"
            placeholder="0"
            value={deposit}
            onChange={(e) => setDeposit(formatRupiahInput(e.target.value))}
          />
        </div>
        {error ? <div className="error-box">{error}</div> : null}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setCloseModal(false)}>
            Batal
          </button>
          <button type="button" className="btn btn-peach" disabled={busy} onClick={handleClose}>
            {busy ? 'Menutup…' : 'Tutup Shift'}
          </button>
        </div>
      </Modal>
    </div>
  )
}

export { roleLabel }
