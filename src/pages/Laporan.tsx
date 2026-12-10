import { useEffect, useState } from 'react'
import { ApiError, getDailyReport, getRangeReport, type ReportData } from '../api'
import { formatNumber, formatRp, todayISO } from '../lib/format'

function weekAgoISO(): string {
  const d = new Date()
  d.setDate(d.getDate() - 6)
  return d.toISOString().slice(0, 10)
}

function monthStartISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

/** Halaman Laporan — harian / 7 hari / bulan ini, angka dari server. */
export default function Laporan() {
  const [range, setRange] = useState<'daily' | 'week' | 'month'>('week')
  const [report, setReport] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const today = todayISO()

  useEffect(() => {
    setLoading(true)
    const p =
      range === 'daily'
        ? getDailyReport(today)
        : range === 'week'
          ? getRangeReport(weekAgoISO(), today)
          : getRangeReport(monthStartISO(), today)
    p.then((res) => {
      setReport(res.report)
      setLoading(false)
    }).catch((e) => {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat laporan.')
      setLoading(false)
    })
  }, [range, today])

  return (
    <div className="container">
      <h1 className="page-title">Laporan</h1>
      <p className="page-sub">Omzet, laba, dan per metode bayar — cocokkan dengan transaksi di Daftar Transaksi.</p>
      {error ? <div className="error-box">{error}</div> : null}
      <div className="chip-row mb">
        <button type="button" className={`chip${range === 'daily' ? ' active' : ''}`} onClick={() => setRange('daily')}>
          Hari Ini
        </button>
        <button type="button" className={`chip${range === 'week' ? ' active' : ''}`} onClick={() => setRange('week')}>
          7 Hari
        </button>
        <button type="button" className={`chip${range === 'month' ? ' active' : ''}`} onClick={() => setRange('month')}>
          Bulan Ini
        </button>
      </div>
      {loading ? (
        <p className="muted">Memuat laporan…</p>
      ) : (
        <>
          <div className="grid grid-3">
            <div className="kpi">
              <div className="kpi-label">Omzet Bersih</div>
              <div className="kpi-value">{formatRp(report?.net_omzet ?? report?.omzet ?? 0)}</div>
              <div className="kpi-sub">{formatNumber(report?.total_transactions ?? 0)} transaksi</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Laba Bersih</div>
              <div className="kpi-value">{formatRp(report?.net_profit ?? report?.gross_profit ?? 0)}</div>
              <div className="kpi-sub">Setelah retur</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Per Metode Bayar</div>
              <div className="kpi-value" style={{ fontSize: 15 }}>
                {formatRp(report?.cash_total ?? 0)} / {formatRp(report?.qris_total ?? 0)} /{' '}
                {formatRp(report?.transfer_total ?? 0)}
              </div>
              <div className="kpi-sub">Tunai / QRIS / Transfer</div>
            </div>
          </div>
          <div className="card mt">
            <h3>Omzet Harian</h3>
            {report?.daily && report.daily.length > 0 ? (
              report.daily.map((d) => (
                <div key={d.date}>
                  <div className="row-between small" style={{ padding: '3px 0' }}>
                    <span>{d.date}</span>
                    <span>
                      {formatRp(d.omzet)} · {formatNumber(d.transactions)} trx
                    </span>
                  </div>
                  <div className="progress" style={{ marginBottom: 8 }}>
                    <div
                      style={{
                        width: `${Math.min(
                          100,
                          (d.omzet / Math.max(1, ...(report.daily ?? []).map((x) => x.omzet))) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="empty">Belum ada data di rentang ini.</p>
            )}
          </div>
          <div className="card">
            <h3>Produk Terlaris</h3>
            {report?.top_products && report.top_products.length > 0 ? (
              report.top_products.slice(0, 8).map((t) => (
                <div key={t.name} className="row-between" style={{ padding: '5px 0' }}>
                  <span>
                    {t.name} <span className="small muted">· {formatNumber(t.qty)} terjual</span>
                  </span>
                  <strong>{formatRp(t.total)}</strong>
                </div>
              ))
            ) : (
              <p className="empty">Belum ada produk terlaris di rentang ini.</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
