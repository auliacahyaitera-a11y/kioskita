import { useEffect, useState } from 'react'
import {
  ApiError,
  closeShift,
  currentShift,
  getDailyReport,
  getShop,
  listProducts,
  openShift,
  type Product,
  type ReportData,
  type Shift,
  type Shop,
} from '../api'
import { formatNumber, formatRp, todayISO } from '../lib/format'
import { roleLabel } from '../components/Header'
import ShiftCard from '../components/ShiftCard'
import type { Route } from '../App'

interface Props {
  shop: Shop | null
  userName: string
  userRole: string
  onNavigate: (route: Route) => void
  onShopChange: (shop: Shop) => void
}

export default function Dashboard({ shop, userName, userRole, onNavigate, onShopChange }: Props) {
  const [report, setReport] = useState<ReportData | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [shift, setShift] = useState<Shift | null>(null)
  const [shiftLoading, setShiftLoading] = useState(true)
  const [error, setError] = useState('')
  const today = todayISO()

  useEffect(() => {
    let alive = true
    Promise.all([
      getDailyReport(today).catch(() => null),
      listProducts({ active: true }).catch(() => null),
      currentShift().catch(() => null),
      getShop().catch(() => null),
    ])
      .then(([rep, prod, sh, shopRes]) => {
        if (!alive) return
        if (rep) setReport(rep.report)
        if (prod) setProducts(prod.products)
        if (sh) setShift(sh.shift)
        if (shopRes?.shop) onShopChange(shopRes.shop)
        setShiftLoading(false)
      })
      .catch((e) => {
        if (!alive) return
        setError(e instanceof ApiError ? e.message : 'Gagal memuat beranda.')
        setShiftLoading(false)
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const lowStock = products.filter((p) => p.is_active && p.stock_shop <= p.min_stock)
  const top = report?.top_products ?? []
  const omzet = report?.net_omzet ?? report?.omzet ?? 0
  const txCount = report?.total_transactions ?? 0
  const laba = report?.net_profit ?? report?.gross_profit ?? 0
  const trialLeft =
    shop?.pro_status === 'trial' && shop.trial_tx_used !== undefined
      ? Math.max(0, (shop.trial_tx_limit ?? 100) - shop.trial_tx_used)
      : null

  return (
    <div className="container">
      <h1 className="page-title">Halo, {userName}</h1>
      <p className="page-sub">
        {shop?.name ?? 'Tokomu'} · {roleLabel(userRole)} · Hari ini, {today}
      </p>
      {error ? <div className="error-box">{error}</div> : null}

      {trialLeft !== null ? (
        <div className="card card-flat">
          <div className="row-between">
            <strong>Trial tersisa: {trialLeft} transaksi</strong>
            <span className="small muted">dari 100 transaksi / 14 hari</span>
          </div>
          <div className="progress mt">
            <div style={{ width: `${Math.min(100, ((100 - trialLeft) / 100) * 100)}%` }} />
          </div>
        </div>
      ) : null}

      <div className="grid grid-3">
        <div className="kpi">
          <div className="kpi-label">Omzet Hari Ini</div>
          <div className="kpi-value">{formatRp(omzet)}</div>
          <div className="kpi-sub">{formatNumber(txCount)} transaksi</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Laba Hari Ini</div>
          <div className="kpi-value">{formatRp(laba)}</div>
          <div className="kpi-sub">Angka dari server (setelah retur)</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Tunai / QRIS / Transfer</div>
          <div className="kpi-value" style={{ fontSize: 16 }}>
            {formatRp(report?.cash_total ?? 0)} / {formatRp(report?.qris_total ?? 0)} /{' '}
            {formatRp(report?.transfer_total ?? 0)}
          </div>
          <div className="kpi-sub">Per metode bayar hari ini</div>
        </div>
      </div>

      <div className="mt">
        <ShiftCard
          title={`Shift ${roleLabel(userRole)}`}
          shift={shift}
          loading={shiftLoading}
          onOpen={async (openingCash) => {
            const res = await openShift({ opening_cash: openingCash })
            setShift(res.shift)
          }}
          onClose={async (actualCash, deposit) => {
            const res = await closeShift({ actual_cash: actualCash, deposit_to_owner: deposit })
            setShift(res.shift)
          }}
        />
      </div>

      <div className="card">
        <h3>Terlaris Hari Ini</h3>
        {top.length === 0 ? (
          <p className="empty">Belum ada penjualan hari ini. Yuk jualan di Kasir.</p>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th className="num">Qty</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {top.slice(0, 5).map((t) => (
                  <tr key={t.name}>
                    <td>{t.name}</td>
                    <td className="num">{formatNumber(t.qty)}</td>
                    <td className="num">{formatRp(t.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Stok Menipis</h3>
        {lowStock.length === 0 ? (
          <p className="empty">Semua stok aman.</p>
        ) : (
          lowStock.slice(0, 8).map((p) => (
            <div key={p.id} className="row-between" style={{ padding: '6px 0' }}>
              <span>
                {p.name} <span className="small muted">· {p.base_unit}</span>
              </span>
              <strong style={{ color: '#d96a5f' }}>
                {formatNumber(p.stock_shop)} / min {formatNumber(p.min_stock)}
              </strong>
            </div>
          ))
        )}
        <button type="button" className="btn btn-secondary mt" onClick={() => onNavigate('stok')}>
          Buka Stok
        </button>
      </div>

      <button type="button" className="btn btn-block" onClick={() => onNavigate('kasir')}>
        Buka Kasir
      </button>
    </div>
  )
}
