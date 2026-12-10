import { useEffect, useState } from 'react'
import { ApiError, closeShift, currentShift, getDailyReport, openShift, type ReportData, type Shift } from '../api'
import { formatRp, todayISO } from '../lib/format'
import ShiftCard from '../components/ShiftCard'
import { roleLabel } from '../components/Header'

interface Props {
  userRole: string
}

/** Halaman Shift — kartu shift + ringkasan laporan shift hari ini. */
export default function Shift({ userRole }: Props) {
  const [shift, setShift] = useState<Shift | null>(null)
  const [loading, setLoading] = useState(true)
  const [report, setReport] = useState<ReportData | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([currentShift(), getDailyReport(todayISO()).catch(() => null)])
      .then(([sh, rep]) => {
        setShift(sh.shift)
        if (rep) setReport(rep.report)
        setLoading(false)
      })
      .catch((e) => {
        setError(e instanceof ApiError ? e.message : 'Gagal memuat shift.')
        setLoading(false)
      })
  }, [])

  return (
    <div className="container">
      <h1 className="page-title">Shift</h1>
      <p className="page-sub">Buka shift sebelum jualan, tutup shift di akhir — kas dihitung server.</p>
      {error ? <div className="error-box">{error}</div> : null}
      <ShiftCard
        title={`Shift ${roleLabel(userRole)}`}
        shift={shift}
        loading={loading}
        onOpen={async (openingCash) => {
          const res = await openShift({ opening_cash: openingCash })
          setShift(res.shift)
        }}
        onClose={async (actualCash, deposit) => {
          const res = await closeShift({ actual_cash: actualCash, deposit_to_owner: deposit })
          setShift(res.shift)
        }}
      />
      <div className="card">
        <h3>Laporan Shift Hari Ini</h3>
        <div className="total-row">
          <span>Transaksi</span>
          <span>{report?.total_transactions ?? 0}</span>
        </div>
        <div className="total-row">
          <span>Omzet bersih</span>
          <span>{formatRp(report?.net_omzet ?? report?.omzet ?? 0)}</span>
        </div>
        <div className="total-row">
          <span>Tunai</span>
          <span>{formatRp(report?.cash_total ?? 0)}</span>
        </div>
        <div className="total-row">
          <span>QRIS</span>
          <span>{formatRp(report?.qris_total ?? 0)}</span>
        </div>
        <div className="total-row">
          <span>Transfer</span>
          <span>{formatRp(report?.transfer_total ?? 0)}</span>
        </div>
        <div className="total-row">
          <span>Laba</span>
          <span>{formatRp(report?.net_profit ?? report?.gross_profit ?? 0)}</span>
        </div>
        <p className="small muted mt">
          Laporan shift bisa diunduh sebagai gambar (PNG) dari tombol di bawah — file
          dibuat dari angka server di atas.
        </p>
        <button
          type="button"
          className="btn btn-secondary mt"
          onClick={() => window.print()}
        >
          Download / Cetak Laporan Shift
        </button>
      </div>
    </div>
  )
}
