import { useEffect, useMemo, useState } from 'react'
import {
  ApiError,
  createSale,
  listMembers,
  listProducts,
  type Member,
  type PaymentMethod,
  type Product,
  type Sale,
} from '../api'
import { formatRp, formatRupiahInput, parseRupiah } from '../lib/format'
import {
  enqueueSale,
  isOnline,
  newIdempotencyKey,
  queueCount,
  syncOfflineQueue,
  watchOnlineStatus,
} from '../lib/offline'
import ProductCard from '../components/ProductCard'
import Modal from '../components/Modal'

interface CartLine {
  product: Product
  qty: number
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Tunai',
  qris: 'QRIS',
  transfer: 'Transfer',
  kasbon: 'Kasbon (Hutang)',
}

export default function Kasir() {
  const [products, setProducts] = useState<Product[]>([])
  const [cart, setCart] = useState<CartLine[]>([])
  const [search, setSearch] = useState('')
  const [barcode, setBarcode] = useState('')
  const [payment, setPayment] = useState<PaymentMethod>('cash')
  const [paid, setPaid] = useState('')
  const [discount, setDiscount] = useState('')
  const [members, setMembers] = useState<Member[]>([])
  const [memberId, setMemberId] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState<Sale | null>(null)
  const [busy, setBusy] = useState(false)
  const [online, setOnline] = useState(isOnline())
  const [pending, setPending] = useState(queueCount())
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try {
      const [prod, mem] = await Promise.all([
        listProducts({ active: true }),
        listMembers().catch(() => ({ members: [] as Member[] })),
      ])
      setProducts(prod.products)
      setMembers(mem.members)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat produk.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    const unwatch = watchOnlineStatus((isOn) => {
      setOnline(isOn)
      if (isOn) {
        syncOfflineQueue(async (payload) => {
          await createSale(payload as Parameters<typeof createSale>[0])
        }).then(({ sent, failed }) => {
          setPending(queueCount())
          if (sent > 0) {
            setSuccess(null)
            setError(
              failed.length > 0
                ? `${sent} transaksi offline tersinkron. ${failed.length} gagal — periksa Daftar Transaksi.`
                : `${sent} transaksi offline tersinkron.`,
            )
          }
        })
      }
    })
    return unwatch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.barcode ?? '').toLowerCase().includes(q) ||
        (p.category ?? '').toLowerCase().includes(q),
    )
  }, [products, search])

  // Perkiraan lokal (tampilan saja). Total/kembalian final dihitung server.
  const subtotal = cart.reduce((s, l) => s + l.product.sell_price * l.qty, 0)
  const discountNum = parseRupiah(discount)
  const total = Math.max(0, subtotal - discountNum)
  const paidNum = parseRupiah(paid)
  const change = payment === 'cash' ? Math.max(0, paidNum - total) : 0

  function addToCart(product: Product) {
    setCart((prev) => {
      const found = prev.find((l) => l.product.id === product.id)
      if (found) {
        if (found.qty + 1 > product.stock_shop) {
          setError(`Stok ${product.name} tidak cukup.`)
          return prev
        }
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, qty: l.qty + 1 } : l,
        )
      }
      if (product.stock_shop < 1) {
        setError(`Stok ${product.name} habis.`)
        return prev
      }
      return [...prev, { product, qty: 1 }]
    })
    setError('')
  }

  function scanBarcode() {
    const code = barcode.trim()
    if (!code) return
    const found = products.find(
      (p) => (p.barcode ?? '').trim() === code || (p.sku ?? '').trim() === code,
    )
    if (found) {
      addToCart(found)
      setBarcode('')
    } else {
      setError(`Barcode / kode "${code}" tidak ditemukan.`)
    }
  }

  async function checkout() {
    setError('')
    setSuccess(null)
    if (cart.length === 0) {
      setError('Keranjang masih kosong. Pilih produk dulu.')
      return
    }
    if (payment === 'cash' && paidNum < total) {
      setError(
        `Uang diterima ${formatRp(paidNum)} kurang dari total belanja ${formatRp(total)}. Naikkan uang diterima atau kurangi itemnya ya.`,
      )
      return
    }
    if (payment === 'kasbon' && !customerName.trim()) {
      setError('Kasbon wajib isi nama pelanggan (hutang dicatat atas nama ini).')
      return
    }
    const payload = {
      idempotency_key: newIdempotencyKey(),
      payment_method: payment,
      member_id: memberId || null,
      items: cart.map((l) => ({
        product_id: l.product.id,
        unit_name: l.product.base_unit,
        qty: l.qty,
      })),
      paid_amount: payment === 'kasbon' ? 0 : payment === 'cash' ? paidNum : total,
      discount_total: discountNum,
      customer_name: customerName.trim() || undefined,
    }
    setBusy(true)
    try {
      if (!isOnline()) {
        enqueueSale(payload)
        setPending(queueCount())
        setCart([])
        setPaid('')
        setDiscount('')
        setCustomerName('')
        setError(
          'Offline — transaksi disimpan di antrean dan akan tersinkron otomatis saat online.',
        )
        return
      }
      const res = await createSale(payload)
      setSuccess(res.sale)
      setCart([])
      setPaid('')
      setDiscount('')
      setCustomerName('')
      await load()
    } catch (e) {
      // Kalau gagal karena jaringan, simpan ke antrean offline.
      if (!isOnline()) {
        enqueueSale(payload)
        setPending(queueCount())
        setError('Koneksi putus — transaksi disimpan di antrean offline.')
      } else {
        setError(e instanceof ApiError ? e.message : 'Gagal membuat transaksi.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container">
      <h1 className="page-title">Kasir</h1>
      <p className="page-sub">
        Total &amp; kembalian final dihitung server. Angka di layar ini perkiraan sebelum dikirim.
      </p>

      {!online ? (
        <div className="netbar offline">
          Kamu sedang OFFLINE — transaksi tetap bisa dibuat, tersimpan di antrean ({pending} menunggu).
        </div>
      ) : pending > 0 ? (
        <div className="netbar queue">{pending} transaksi offline menunggu sinkron.</div>
      ) : null}

      <div className="field">
        <label htmlFor="kasir-search">Cari produk</label>
        <input
          id="kasir-search"
          className="input"
          placeholder="Nama produk / kategori…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="kasir-barcode">Scan barcode / QR (ketik atau tempel kode, lalu Enter)</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            id="kasir-barcode"
            className="input"
            placeholder="Barcode / SKU produk"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                scanBarcode()
              }
            }}
          />
          <button type="button" className="btn btn-secondary" onClick={scanBarcode}>
            Scan
          </button>
        </div>
      </div>

      {loading ? (
        <p className="muted">Memuat produk…</p>
      ) : filtered.length === 0 ? (
        <p className="empty">Produk tidak ditemukan. Tambah dulu di menu Produk.</p>
      ) : (
        <div className="product-grid">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} onAdd={addToCart} />
          ))}
        </div>
      )}

      <div className="card mt">
        <h3>Keranjang</h3>
        {cart.length === 0 ? (
          <p className="empty">Keranjang kosong.</p>
        ) : (
          cart.map((line) => (
            <div key={line.product.id} className="cart-row">
              <div style={{ flex: 1 }}>
                <strong>{line.product.name}</strong>
                <div className="small muted">
                  {formatRp(line.product.sell_price)} / {line.product.base_unit}
                </div>
              </div>
              <button
                type="button"
                className="qty-btn"
                aria-label="Kurangi"
                onClick={() =>
                  setCart((prev) =>
                    prev
                      .map((l) =>
                        l.product.id === line.product.id ? { ...l, qty: l.qty - 1 } : l,
                      )
                      .filter((l) => l.qty > 0),
                  )
                }
              >
                −
              </button>
              <strong>{line.qty}</strong>
              <button
                type="button"
                className="qty-btn"
                aria-label="Tambah"
                onClick={() => addToCart(line.product)}
              >
                +
              </button>
              <strong style={{ minWidth: 86, textAlign: 'right' }}>
                {formatRp(line.product.sell_price * line.qty)}
              </strong>
            </div>
          ))
        )}

        <div className="mt">
          <div className="total-row">
            <span>Subtotal</span>
            <span>{formatRp(subtotal)}</span>
          </div>
          <div className="field mt">
            <label htmlFor="kasir-diskon">Diskon / promo (Rp)</label>
            <input
              id="kasir-diskon"
              className="input input-money"
              inputMode="numeric"
              placeholder="0"
              value={discount}
              onChange={(e) => setDiscount(formatRupiahInput(e.target.value))}
            />
          </div>
          <div className="total-row grand">
            <span>Total</span>
            <span>{formatRp(total)}</span>
          </div>
        </div>

        <div className="field mt">
          <label>Metode bayar</label>
          <div className="chip-row">
            {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
              <button
                key={m}
                type="button"
                className={`chip${payment === m ? ' active' : ''}`}
                onClick={() => setPayment(m)}
              >
                {PAYMENT_LABELS[m]}
              </button>
            ))}
          </div>
        </div>

        {payment === 'cash' ? (
          <div className="field">
            <label htmlFor="kasir-paid">Uang diterima (Rp)</label>
            <input
              id="kasir-paid"
              className="input input-money"
              inputMode="numeric"
              placeholder="0"
              value={paid}
              onChange={(e) => setPaid(formatRupiahInput(e.target.value))}
            />
            <div className="total-row mt">
              <span>Kembalian (perkiraan)</span>
              <span>{formatRp(change)}</span>
            </div>
            <div className="chip-row mt">
              {[total, 50000, 100000].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map((v) => (
                <button
                  key={v}
                  type="button"
                  className="chip"
                  onClick={() => setPaid(formatRp(v))}
                >
                  {formatRp(v)}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {payment === 'kasbon' ? (
          <div className="field">
            <label htmlFor="kasir-customer">Nama pelanggan (untuk hutang)</label>
            <input
              id="kasir-customer"
              className="input"
              placeholder="Nama pelanggan"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="kasir-member">Member (opsional — 1 poin per Rp10.000)</label>
          <select
            id="kasir-member"
            className="select"
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
          >
            <option value="">Tanpa member</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.points} poin)
              </option>
            ))}
          </select>
        </div>

        {error ? <div className="error-box">{error}</div> : null}
        <button type="button" className="btn btn-block" disabled={busy || cart.length === 0} onClick={checkout}>
          {busy ? 'Memproses…' : `Bayar · ${formatRp(total)}`}
        </button>
      </div>

      <Modal
        open={success !== null}
        title="Transaksi Berhasil"
        onClose={() => setSuccess(null)}
      >
        {success ? (
          <div>
            <p>
              No. transaksi: <strong>{success.sale_no}</strong>
            </p>
            <p className="mt">
              Total: <strong>{formatRp(success.total)}</strong>
            </p>
            <p>
              Dibayar: {formatRp(success.paid_amount)} · Kembalian:{' '}
              <strong>{formatRp(success.change_amount)}</strong>
            </p>
            {success.points_earned > 0 ? (
              <p>Poin member: +{success.points_earned}</p>
            ) : null}
            <p className="small muted mt">
              Angka di atas dari server, bukan hitungan layar.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setSuccess(null)}>
                Transaksi Baru
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
