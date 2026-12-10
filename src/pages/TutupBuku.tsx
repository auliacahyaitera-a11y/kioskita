import { useEffect, useState } from 'react'
import { ApiError, createClosing, listClosings, type DailyClosing } from '../api'
import { formatNumber, formatRp, formatTanggal, todayISO } from '../lib/format'

/** Halaman Tutup Buku — ringkas, dipakai dari BottomNav & Keuangan. */
export default function TutupBuku() {
  const [closings, setClosings] = useState<DailyClosing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const today = todayISO()

  async function load() {
    setLoading(true)
    try {
      const res = await listClosings()
      setClosings(res.closings)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat tutup buku.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleClosing() {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await createClosing({ close_date: today })
      setSuccess('Tutup buku hari ini berhasil.')
      await load()
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Gagal tutup buku. Mungkin hari ini sudah ditutup (1x/hari/toko).',
      )
    } finally {
      setBusy(false)
    }
  }

  const doneToday = closings.some((c) => c.close_date === today)

  return (
    <div className="container">
      <h1 className="page-title">Tutup Buku Harian</h1>
      <p className="page-sub">
        1x per hari per toko. Omzet bersih, per metode bayar, laba, dan setoran dihitung server.
      </p>
      {error ? <div className="error-box">{error}</div> : null}
      {success ? <div className="success-box">{success}</div> : null}
      <div className="card">
        <h3>{formatTanggal(today)}</h3>
        <p className="muted small">
          {doneToday
            ? 'Hari ini sudah tutup buku. Lihat ringkasannya di bawah.'
            : 'Belum tutup buku hari ini.'}
        </p>
        <button type="button" className="btn mt" disabled={busy || doneToday} onClick={handleClosing}>
          {busy ? 'Menutup…' : doneToday ? 'Sudah Ditutup Hari Ini' : 'Tutup Buku Hari Ini'}
        </button>
      </div>
      <div className="card">
        <h3>Riwayat</h3>
        {loading ? (
          <p className="muted">Memuat…</p>
        ) : closings.length === 0 ? (
          <p className="empty">Belum ada tutup buku.</p>
        ) : (
          closings.slice(0, 14).map((c) => (
            <div key={c.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <div className="row-between">
                <strong>{c.close_date}</strong>
                <strong>{formatRp(c.net_omzet)}</strong>
              </div>
              <div className="small muted">
                {formatNumber(c.total_transactions)} transaksi · Tunai {formatRp(c.cash_total)} ·
                QRIS {formatRp(c.qris_total)} · Transfer {formatRp(c.transfer_total)} · Laba{' '}
                {formatRp(c.net_profit)} · Setoran {formatRp(c.deposit_to_owner)}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
