import { useEffect, useState } from 'react'
import {
  ApiError,
  deleteProduct,
  listProducts,
  saveProduct,
  type Product,
} from '../api'
import { formatNumber, formatRp, formatRupiahInput, parseRupiah } from '../lib/format'
import Modal from '../components/Modal'

interface Props {
  canEditPrice: boolean
}

export default function Produk({ canEditPrice }: Props) {
  const [products, setProducts] = useState<Product[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [barcode, setBarcode] = useState('')
  const [baseUnit, setBaseUnit] = useState('pcs')
  const [buyPrice, setBuyPrice] = useState('')
  const [sellPrice, setSellPrice] = useState('')
  const [stockShop, setStockShop] = useState('')
  const [minStock, setMinStock] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const res = await listProducts()
      setProducts(res.products)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat produk.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function openForm(p?: Product) {
    setEditing(p ?? null)
    setName(p?.name ?? '')
    setCategory(p?.category ?? '')
    setBarcode(p?.barcode ?? '')
    setBaseUnit(p?.base_unit ?? 'pcs')
    setBuyPrice(p ? formatRp(p.buy_price) : '')
    setSellPrice(p ? formatRp(p.sell_price) : '')
    setStockShop(p ? String(p.stock_shop) : '')
    setMinStock(p ? String(p.min_stock) : '')
    setError('')
    setFormOpen(true)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Nama produk wajib diisi.')
      return
    }
    const sell = parseRupiah(sellPrice)
    const buy = parseRupiah(buyPrice)
    setBusy(true)
    try {
      await saveProduct({
        id: editing?.id,
        name: name.trim(),
        category: category.trim() || undefined,
        barcode: barcode.trim() || undefined,
        base_unit: baseUnit,
        buy_price: buy,
        sell_price: sell,
        stock_shop: Number(stockShop) || 0,
        min_stock: Number(minStock) || 0,
      })
      setFormOpen(false)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan produk.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(p: Product) {
    if (!window.confirm(`Nonaktifkan produk "${p.name}"? Produk tidak muncul lagi di kasir.`)) return
    try {
      await deleteProduct(p.id)
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal menonaktifkan produk.')
    }
  }

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase()),
  )

  return (
    <div className="container">
      <div className="row-between">
        <div>
          <h1 className="page-title">Produk</h1>
          <p className="page-sub">Harga jual &amp; harga beli. Stok dihitung dari mutasi, bukan edit bebas.</p>
        </div>
        <button type="button" className="btn" onClick={() => openForm()}>
          + Produk
        </button>
      </div>
      {error ? <div className="error-box">{error}</div> : null}
      <div className="field">
        <input
          className="input"
          placeholder="Cari produk…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {loading ? (
        <p className="muted">Memuat produk…</p>
      ) : filtered.length === 0 ? (
        <p className="empty">Belum ada produk. Tambah produk pertama kamu.</p>
      ) : (
        <div className="table-wrap card">
          <table className="tbl">
            <thead>
              <tr>
                <th>Produk</th>
                <th className="num">Harga Jual</th>
                <th className="num">Stok Toko</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <div className="small muted">
                      {p.category ?? '-'} · {p.base_unit}
                      {p.barcode ? ` · ${p.barcode}` : ''}
                      {!p.is_active ? ' · Nonaktif' : ''}
                    </div>
                    <div className="small muted">Beli {formatRp(p.buy_price)}</div>
                  </td>
                  <td className="num">{formatRp(p.sell_price)}</td>
                  <td className="num" style={{ color: p.stock_shop <= p.min_stock ? '#d96a5f' : undefined }}>
                    {formatNumber(p.stock_shop)}
                  </td>
                  <td className="num">
                    {canEditPrice ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openForm(p)}>
                        Edit
                      </button>
                    ) : (
                      <span className="small muted">Lihat saja</span>
                    )}{' '}
                    {canEditPrice ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDelete(p)}>
                        Nonaktifkan
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={formOpen} title={editing ? 'Edit Produk' : 'Tambah Produk'} onClose={() => setFormOpen(false)}>
        <form onSubmit={handleSave}>
          <div className="field">
            <label htmlFor="prod-name">Nama produk</label>
            <input id="prod-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="prod-cat">Kategori</label>
              <input id="prod-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="prod-barcode">Barcode / SKU</label>
              <input id="prod-barcode" className="input" value={barcode} onChange={(e) => setBarcode(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="prod-unit">Satuan dasar</label>
            <select id="prod-unit" className="select" value={baseUnit} onChange={(e) => setBaseUnit(e.target.value)}>
              <option value="pcs">pcs</option>
              <option value="kg">kg</option>
              <option value="liter">liter</option>
              <option value="pack">pack</option>
              <option value="dus">dus</option>
            </select>
            <p className="hint">Stok selalu disimpan dalam satuan dasar. 1 karung 50 kg = 50 kg.</p>
          </div>
          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="prod-buy">Harga beli (Rp)</label>
              <input id="prod-buy" className="input input-money" inputMode="numeric" value={buyPrice} onChange={(e) => setBuyPrice(formatRupiahInput(e.target.value))} />
            </div>
            <div className="field">
              <label htmlFor="prod-sell">Harga jual (Rp)</label>
              <input id="prod-sell" className="input input-money" inputMode="numeric" required value={sellPrice} onChange={(e) => setSellPrice(formatRupiahInput(e.target.value))} />
            </div>
          </div>
          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="prod-stock">Stok awal di toko</label>
              <input id="prod-stock" className="input" inputMode="decimal" value={stockShop} onChange={(e) => setStockShop(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="prod-min">Batas stok menipis</label>
              <input id="prod-min" className="input" inputMode="decimal" value={minStock} onChange={(e) => setMinStock(e.target.value)} />
            </div>
          </div>
          {error ? <div className="error-box">{error}</div> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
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
