import type { Product } from '../api'
import { formatNumber, formatRp } from '../lib/format'

interface Props {
  product: Product
  onAdd: (product: Product) => void
  disabled?: boolean
}

/** Kartu produk untuk kasir & daftar produk. Stok menipis ditandai merah. */
export default function ProductCard({ product, onAdd, disabled }: Props) {
  const low = product.stock_shop <= product.min_stock
  const out = product.stock_shop <= 0
  return (
    <button
      type="button"
      className="product-card"
      onClick={() => onAdd(product)}
      disabled={disabled || out}
    >
      <div className="product-name">{product.name}</div>
      {product.category ? <div className="small muted">{product.category}</div> : null}
      <div className="product-price">{formatRp(product.sell_price)}</div>
      <div className={`product-stock${low ? ' low' : ''}`}>
        Stok: {formatNumber(product.stock_shop)} {product.base_unit}
        {low ? (out ? ' · Habis' : ' · Menipis') : ''}
      </div>
    </button>
  )
}
