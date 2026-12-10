import { useEffect, useState } from 'react'
import {
  ApiError,
  getStock,
  listStockMoves,
  stockOpname,
  stockPurchase,
  stockTransfer,
  type Product,
  type StockMove,
} from '../api'
import { formatNumber, formatRp, formatRupiahInput, formatTanggal, parseRupiah } from '../lib/format'
import Modal from '../components/Modal'

type Action = 'purchase' | 'transfer' | 'opname' | null

const OPNAME_REASONS = ['rusak', 'hilang', 'kadaluarsa', 'salah hitung', 'lainnya']

export default function Stok() {
  const [products, setProducts] = useState<Product[]>([])
  const [moves, setMoves] = useState<StockMove[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [action, setAction] = useState<Action>(null)
  const [selected, setSelected] = useState<Product | null>(null)
  const [qty, setQty] = useState('')
  const [buyPrice, setBuyPrice] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const [stock, mv] = await Promise.all([getStock(), listStockMoves().catch(() => ({ moves: [] as StockMove[] }))])
      setProducts(stock.products)
      setMoves(mv.moves)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat stok.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function openAction(a: Exclude<Action, null>, p: Product) {
    setAction(a)
    setSelected(p)
    setQty('')
    setBuyPrice('')
    setReason('')
    setNote('')
    setError('')
    setSuccess('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selected) return
    const qtyNum = Number(qty.replace(',', '.'))
    if (!qtyNum || qtyNum <= 0) {
      setError('Jumlah harus lebih dari 0.')
      return
    }
    if (action === 'opname' && !reason) {
      setError('Alasan opname wajib diisi (rusak / hilang / kadaluarsa / salah hitung / lainnya).')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (action === 'purchase') {
        await stockPurchase({ product_id: selected.id, qty_base: qtyNum, buy_price: parseRupiah(buyPrice) || undefined })
        setSuccess(`Pembelian ${formatNumber(qtyNum)} ${selected.base_unit} ${selected.name} masuk gudang.`)
      } else if (action === 'transfer') {
        await stockTransfer({ product_id: selected.id, qty_base: qtyNum })
        setSuccess(`Transfer ${formatNumber(qtyNum)} ${selected.base_unit} ${selected.name} gudang → toko.`)
      } else if (action === 'opname') {
        await stockOpname({
          product_id: selected.id,
          qty_base: qtyNum,
          reason,
          note: note.trim() || undefined,
        })
        setSuccess(`Opname ${selected.name} tercatat dengan alasan ${reason}.`)
      }
      setAction(null)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan mutasi stok.')
    } finally {
      setBusy(false)
    }
  }

  const actionTitle =
    action === 'purchase' ? 'Beli Masuk Gudang' : action === 'transfer' ? 'Transfer Gudang → Toko' : 'Stok Opname'

  return (
    <div className="container">
      <h1 className="page-title">Stok</h1>
      <p className="page-sub">
        Dua lokasi: gudang &amp; toko. Beli masuk gudang, transfer ke toko, opname wajib alasan.
      </p>
      {error ? <div className="error-box">{error}</div> : null}
      {success ? <div className="success-box">{success}</div> : null}

      {loading ? (
        <p className="muted">Memuat stok…</p>
      ) : products.length === 0 ? (
        <p className="empty">Belum ada produk. Tambah produk dulu.</p>
      ) : (
        <div className="table-wrap card">
          <table className="tbl">
            <thead>
              <tr>
                <th>Produk</th>
                <th className="num">Gudang</th>
                <th className="num">Toko</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <div className="small muted">
                      {p.base_unit} · min {formatNumber(p.min_stock)}
                    </div>
                  </td>
                  <td className="num">{formatNumber(p.stock_warehouse)}</td>
                  <td className="num" style={{ color: p.stock_shop <= p.min_stock ? '#d96a5f' : undefined }}>
                    {formatNumber(p.stock_shop)}
                  </td>
                  <td className="num">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAction('purchase', p)}>
                      Beli
                    </button>{' '}
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAction('transfer', p)}>
                      Transfer
                    </button>{' '}
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAction('opname', p)}>
                      Opname
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h3>Riwayat Mutasi Stok</h3>
        {moves.length === 0 ? (
          <p className="empty">Belum ada mutasi stok.</p>
        ) : (
          moves.slice(0, 20).map((m) => (
            <div key={m.id} className="row-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
              <span>
                <strong>{m.type}</strong>
                {m.reason ? ` · ${m.reason}` : ''}
                <span className="small muted"> · {formatTanggal(m.created_at)}</span>
              </span>
              <strong>{formatNumber(m.qty_base)}</strong>
            </div>
          ))
        )}
      </div>

      <Modal open={action !== null} title={`${actionTitle}${selected ? ` — ${selected.name}` : ''}`} onClose={() => setAction(null)}>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="stok-qty">
              {action === 'opname' ? 'Stok hasil hitung fisik' : 'Jumlah'} ({selected?.base_unit ?? ''})
            </label>
            <input
              id="stok-qty"
              className="input"
              inputMode="decimal"
              required
              placeholder="Contoh: 10"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
            {action === 'opname' ? (
              <p className="hint">Isi jumlah stok yang benar-benar ada di rak/gudang. Selisih dicatat otomatis.</p>
            ) : null}
          </div>
          {action === 'purchase' ? (
            <div className="field">
              <label htmlFor="stok-buy">Harga beli per {selected?.base_unit} (Rp, opsional)</label>
              <input
                id="stok-buy"
                className="input input-money"
                inputMode="numeric"
                value={buyPrice}
                onChange={(e) => setBuyPrice(formatRupiahInput(e.target.value))}
              />
              <p className="hint">Contoh: {formatRp(2500)} per pcs.</p>
            </div>
          ) : null}
          {action === 'opname' ? (
            <>
              <div className="field">
                <label>Alasan (wajib)</label>
                <div className="chip-row">
                  {OPNAME_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`chip${reason === r ? ' active' : ''}`}
                      onClick={() => setReason(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label htmlFor="stok-note">Catatan (opsional)</label>
                <input id="stok-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
            </>
          ) : null}
          {error ? <div className="error-box">{error}</div> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setAction(null)}>
              Batal
            </button>
            <button type="submit" className="btn" disabled={busy}>
              {busy ? 'Menyimpan…' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
