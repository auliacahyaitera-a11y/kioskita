import { useEffect, useState } from 'react'
import {
  ApiError,
  addFinance,
  createClosing,
  getDailyReport,
  getRangeReport,
  listAuditLogs,
  listClosings,
  listDebts,
  listFinance,
  payDebt,
  type AuditLog,
  type DailyClosing,
  type Debt,
  type FinanceRecord,
  type ReportData,
} from '../api'
import { formatNumber, formatRp, formatRupiahInput, formatTanggal, parseRupiah, todayISO } from '../lib/format'
import Modal from '../components/Modal'

type Tab = 'laporan' | 'hutang' | 'tutup'

export default function Keuangan() {
  const [tab, setTab] = useState<Tab>('laporan')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Laporan
  const [report, setReport] = useState<ReportData | null>(null)
  const [records, setRecords] = useState<FinanceRecord[]>([])
  const [from, setFrom] = useState(todayISO())
  const [to, setTo] = useState(todayISO())
  const [finOpen, setFinOpen] = useState(false)
  const [finType, setFinType] = useState<'income' | 'expense'>('expense')
  const [finCategory, setFinCategory] = useState('')
  const [finAmount, setFinAmount] = useState('')
  const [finNote, setFinNote] = useState('')
  const [finBusy, setFinBusy] = useState(false)

  // Hutang
  const [debts, setDebts] = useState<Debt[]>([])
  const [debtFilter, setDebtFilter] = useState<'receivable' | 'payable' | ''>('')
  const [payOpen, setPayOpen] = useState(false)
  const [payDebtRow, setPayDebtRow] = useState<Debt | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payBusy, setPayBusy] = useState(false)

  // Tutup buku + log
  const [closings, setClosings] = useState<DailyClosing[]>([])
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [closeBusy, setCloseBusy] = useState(false)

  async function loadLaporan() {
    try {
      const [rep, fin] = await Promise.all([
        getRangeReport(from, to).catch(() => getDailyReport(from)),
        listFinance(from, to),
      ])
      setReport(rep.report)
      setRecords(fin.records)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat laporan.')
    }
  }

  async function loadHutang() {
    try {
      const res = await listDebts(debtFilter || undefined)
      setDebts(res.debts)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat hutang.')
    }
  }

  async function loadTutup() {
    try {
      const [cl, lg] = await Promise.all([
        listClosings(),
        listAuditLogs().catch(() => ({ logs: [] as AuditLog[] })),
      ])
      setClosings(cl.closings)
      setLogs(lg.logs)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat tutup buku.')
    }
  }

  useEffect(() => {
    setError('')
    if (tab === 'laporan') loadLaporan()
    if (tab === 'hutang') loadHutang()
    if (tab === 'tutup') loadTutup()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, debtFilter])

  async function handleAddFinance(e: React.FormEvent) {
    e.preventDefault()
    const amount = parseRupiah(finAmount)
    if (amount <= 0) {
      setError('Jumlah harus lebih dari 0.')
      return
    }
    setFinBusy(true)
    setError('')
    try {
      await addFinance({
        record_date: todayISO(),
        type: finType,
        category: finCategory.trim() || undefined,
        amount,
        note: finNote.trim() || undefined,
      })
      setFinOpen(false)
      setFinAmount('')
      setFinCategory('')
      setFinNote('')
      setSuccess('Catatan keuangan tersimpan.')
      await loadLaporan()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan catatan keuangan.')
    } finally {
      setFinBusy(false)
    }
  }

  async function handlePayDebt(e: React.FormEvent) {
    e.preventDefault()
    if (!payDebtRow) return
    const amount = parseRupiah(payAmount)
    const remaining = (payDebtRow.total_amount ?? 0) - (payDebtRow.paid_amount ?? 0)
    if (amount <= 0 || amount > remaining) {
      setError(`Jumlah cicilan harus 1 – ${formatRp(remaining)}.`)
      return
    }
    setPayBusy(true)
    setError('')
    try {
      await payDebt(payDebtRow.id, { amount, payment_method: 'cash' })
      setPayOpen(false)
      setPayAmount('')
      setSuccess('Cicilan tercatat. Sisa hutang berkurang.')
      await loadHutang()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mencatat cicilan.')
    } finally {
      setPayBusy(false)
    }
  }

  async function handleClosing() {
    setCloseBusy(true)
    setError('')
    setSuccess('')
    try {
      await createClosing({ close_date: todayISO() })
      setSuccess('Tutup buku hari ini berhasil. Angka dihitung server.')
      await loadTutup()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal tutup buku. Mungkin hari ini sudah ditutup (1x/hari).')
    } finally {
      setCloseBusy(false)
    }
  }

  function exportCsv() {
    const rows = [
      ['Tanggal', 'Tipe', 'Kategori', 'Jumlah (Rp)', 'Catatan'],
      ...records.map((r) => [r.record_date, r.type, r.category ?? '', String(r.amount), r.note ?? '']),
    ]
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `keuangan-${from}-sd-${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="container">
      <h1 className="page-title">Keuangan</h1>
      <p className="page-sub">Laporan, hutang &amp; piutang, dan tutup buku harian — dalam satu tray.</p>
      {error ? <div className="error-box">{error}</div> : null}
      {success ? <div className="success-box">{success}</div> : null}

      <div className="tray" role="tablist" aria-label="Menu keuangan">
        <button type="button" role="tab" aria-selected={tab === 'laporan'} className={tab === 'laporan' ? 'active' : ''} onClick={() => setTab('laporan')}>
          Laporan
        </button>
        <button type="button" role="tab" aria-selected={tab === 'hutang'} className={tab === 'hutang' ? 'active' : ''} onClick={() => setTab('hutang')}>
          Hutang
        </button>
        <button type="button" role="tab" aria-selected={tab === 'tutup'} className={tab === 'tutup' ? 'active' : ''} onClick={() => setTab('tutup')}>
          Tutup Buku
        </button>
      </div>

      {tab === 'laporan' ? (
        <div>
          <div className="card">
            <div className="grid grid-2">
              <div className="field">
                <label htmlFor="lap-from">Dari</label>
                <input id="lap-from" className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="lap-to">Sampai</label>
                <input id="lap-to" className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            </div>
            <div className="row-between">
              <button type="button" className="btn" onClick={loadLaporan}>Tampilkan</button>
              <button type="button" className="btn btn-secondary" onClick={exportCsv}>Export CSV</button>
            </div>
          </div>

          <div className="grid grid-3">
            <div className="kpi">
              <div className="kpi-label">Omzet Bersih</div>
              <div className="kpi-value">{formatRp(report?.net_omzet ?? report?.omzet ?? 0)}</div>
              <div className="kpi-sub">{formatNumber(report?.total_transactions ?? 0)} transaksi</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Laba Bersih</div>
              <div className="kpi-value">{formatRp(report?.net_profit ?? report?.gross_profit ?? 0)}</div>
              <div className="kpi-sub">Setelah retur &amp; pengeluaran</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Tunai / QRIS / Transfer</div>
              <div className="kpi-value" style={{ fontSize: 16 }}>
                {formatRp(report?.cash_total ?? 0)} / {formatRp(report?.qris_total ?? 0)} / {formatRp(report?.transfer_total ?? 0)}
              </div>
            </div>
          </div>

          {report?.daily && report.daily.length > 0 ? (
            <div className="card">
              <h3>Omzet Harian</h3>
              {report.daily.map((d) => (
                <div key={d.date} className="row-between" style={{ padding: '5px 0' }}>
                  <span>{d.date}</span>
                  <span>
                    {formatRp(d.omzet)} · {formatNumber(d.transactions)} trx
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          <div className="card">
            <div className="row-between">
              <h3>Keuangan Manual</h3>
              <button type="button" className="btn btn-sm" onClick={() => setFinOpen(true)}>
                + Catatan
              </button>
            </div>
            {records.length === 0 ? (
              <p className="empty">Belum ada catatan keuangan di rentang ini.</p>
            ) : (
              records.map((r) => (
                <div key={r.id} className="row-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <span>
                    <strong>{r.type === 'income' ? 'Masuk' : 'Keluar'}</strong> · {r.category ?? '-'}
                    <span className="small muted"> · {r.record_date}{r.note ? ` · ${r.note}` : ''}</span>
                  </span>
                  <strong style={{ color: r.type === 'income' ? '#4f7d5d' : '#d96a5f' }}>
                    {r.type === 'income' ? '+' : '−'}{formatRp(r.amount)}
                  </strong>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === 'hutang' ? (
        <div>
          <div className="chip-row mb">
            <button type="button" className={`chip${debtFilter === '' ? ' active' : ''}`} onClick={() => setDebtFilter('')}>
              Semua
            </button>
            <button type="button" className={`chip${debtFilter === 'receivable' ? ' active' : ''}`} onClick={() => setDebtFilter('receivable')}>
              Piutang (pelanggan)
            </button>
            <button type="button" className={`chip${debtFilter === 'payable' ? ' active' : ''}`} onClick={() => setDebtFilter('payable')}>
              Hutang (supplier)
            </button>
          </div>
          <div className="card">
            {debts.length === 0 ? (
              <p className="empty">Tidak ada hutang/piutang.</p>
            ) : (
              debts.map((d) => {
                const remaining = (d.total_amount ?? 0) - (d.paid_amount ?? 0)
                return (
                  <div key={d.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                    <div className="row-between">
                      <strong>{d.direction === 'receivable' ? d.customer_name : d.supplier_name}</strong>
                      <span className="badge">{d.status === 'paid' ? 'Lunas' : d.status === 'partial' ? 'Sebagian' : 'Belum dibayar'}</span>
                    </div>
                    <div className="row-between mt">
                      <span className="small muted">
                        Total {formatRp(d.total_amount)} · Sudah {formatRp(d.paid_amount)}
                        {d.due_date ? ` · Jatuh tempo ${d.due_date}` : ''}
                      </span>
                      <strong>Sisa {formatRp(remaining)}</strong>
                    </div>
                    {d.status !== 'paid' ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm mt"
                        onClick={() => {
                          setPayDebtRow(d)
                          setPayAmount('')
                          setError('')
                          setPayOpen(true)
                        }}
                      >
                        Catat Cicilan
                      </button>
                    ) : null}
                  </div>
                )
              })
            )}
          </div>
        </div>
      ) : null}

      {tab === 'tutup' ? (
        <div>
          <div className="card">
            <h3>Tutup Buku Harian</h3>
            <p className="muted small">
              Satu toko hanya bisa tutup buku 1x per hari. Total transaksi, omzet bersih,
              per metode bayar, laba, dan setoran dihitung server.
            </p>
            <button type="button" className="btn mt" disabled={closeBusy} onClick={handleClosing}>
              {closeBusy ? 'Menutup…' : `Tutup Buku ${formatTanggal(todayISO())}`}
            </button>
          </div>
          <div className="card">
            <h3>Riwayat Tutup Buku</h3>
            {closings.length === 0 ? (
              <p className="empty">Belum ada tutup buku.</p>
            ) : (
              closings.slice(0, 10).map((c) => (
                <div key={c.id} className="row-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <span>{c.close_date} · {formatNumber(c.total_transactions)} trx</span>
                  <strong>{formatRp(c.net_omzet)}</strong>
                </div>
              ))
            )}
          </div>
          <div className="card">
            <h3>History Log (tidak bisa dihapus)</h3>
            {logs.length === 0 ? (
              <p className="empty">Belum ada log.</p>
            ) : (
              logs.slice(0, 20).map((l) => (
                <div key={l.id} className="row-between" style={{ padding: '5px 0', borderBottom: '1px solid var(--border)' }}>
                  <span>
                    <strong>{l.action}</strong>
                    <span className="small muted"> · {l.actor_role ?? '-'}</span>
                  </span>
                  <span className="small muted">{formatTanggal(l.created_at)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      <Modal open={finOpen} title="Catatan Keuangan Manual" onClose={() => setFinOpen(false)}>
        <form onSubmit={handleAddFinance}>
          <div className="field">
            <label>Tipe</label>
            <div className="chip-row">
              <button type="button" className={`chip${finType === 'income' ? ' active' : ''}`} onClick={() => setFinType('income')}>
                Pemasukan
              </button>
              <button type="button" className={`chip${finType === 'expense' ? ' active' : ''}`} onClick={() => setFinType('expense')}>
                Pengeluaran
              </button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="fin-cat">Kategori</label>
            <input id="fin-cat" className="input" placeholder="Contoh: listrik, modal awal, belanja stok" value={finCategory} onChange={(e) => setFinCategory(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="fin-amount">Jumlah (Rp)</label>
            <input id="fin-amount" className="input input-money" inputMode="numeric" required value={finAmount} onChange={(e) => setFinAmount(formatRupiahInput(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="fin-note">Catatan</label>
            <input id="fin-note" className="input" value={finNote} onChange={(e) => setFinNote(e.target.value)} />
          </div>
          {error ? <div className="error-box">{error}</div> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setFinOpen(false)}>Batal</button>
            <button type="submit" className="btn" disabled={finBusy}>{finBusy ? 'Menyimpan…' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={payOpen} title="Catat Cicilan Hutang" onClose={() => setPayOpen(false)}>
        <form onSubmit={handlePayDebt}>
          <p>
            {payDebtRow?.direction === 'receivable' ? payDebtRow?.customer_name : payDebtRow?.supplier_name} · Sisa{' '}
            <strong>{formatRp((payDebtRow?.total_amount ?? 0) - (payDebtRow?.paid_amount ?? 0))}</strong>
          </p>
          <div className="field mt">
            <label htmlFor="pay-amount">Jumlah cicilan (Rp)</label>
            <input id="pay-amount" className="input input-money" inputMode="numeric" required value={payAmount} onChange={(e) => setPayAmount(formatRupiahInput(e.target.value))} />
          </div>
          {error ? <div className="error-box">{error}</div> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setPayOpen(false)}>Batal</button>
            <button type="submit" className="btn" disabled={payBusy}>{payBusy ? 'Menyimpan…' : 'Simpan Cicilan'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
