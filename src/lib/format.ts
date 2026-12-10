// Format angka Indonesia: pemisah ribuan TITIK, desimal KOMA.
// Contoh: 2175000 -> "2.175.000" (bukan "2175000").
// Semua angka uang di Kioskita tampil dengan format ini, baik saat
// tampil maupun saat mengetik di input uang.

/** Format angka bulat menjadi "2.175.000". Menerima number atau string angka. */
export function formatRupiah(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === '') return '0'
  const num = typeof n === 'string' ? parseRupiah(n) : n
  if (!Number.isFinite(num)) return '0'
  const neg = num < 0 ? '-' : ''
  const abs = Math.abs(Math.trunc(num))
  return neg + String(abs).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** Format dengan awalan "Rp", misal "Rp2.175.000". */
export function formatRp(n: number | string | null | undefined): string {
  return 'Rp' + formatRupiah(n)
}

/** Format angka dengan desimal (stok, misal kg): 1.5 -> "1,5". */
export function formatNumber(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === '') return '0'
  const num = typeof n === 'string' ? Number(n.replace(/\./g, '').replace(',', '.')) : n
  if (!Number.isFinite(num)) return '0'
  const [intPart, decPart] = String(num).split('.')
  const intFmt = formatRupiah(intPart)
  return decPart ? `${intFmt},${decPart}` : intFmt
}

/**
 * Parse teks input uang kembali ke number.
 * Menerima "2.175.000", "2175000", "1.500,50", "Rp2.175.000" -> 2175000 / 1500.5
 */
export function parseRupiah(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  let s = value.replace(/[^0-9.,-]/g, '').trim()
  if (!s) return 0
  // Titik = pemisah ribuan, koma = desimal (format Indonesia).
  if (s.includes(',')) {
    const [intPart, decPart] = s.split(',')
    const intClean = intPart.replace(/\./g, '')
    return Number(`${intClean}.${decPart || '0'}`) || 0
  }
  return Number(s.replace(/\./g, '')) || 0
}

/**
 * Format nilai saat mengetik di input uang: "2175000" -> "2.175.000".
 * Dipakai di onChange input uang (Kasir, Keuangan, Stok, Hutang).
 * Mengembalikan string berformat titik; simpan nilai aslinya dengan parseRupiah.
 */
export function formatRupiahInput(value: string): string {
  const digits = value.replace(/[^0-9]/g, '')
  if (!digits) return ''
  const num = Number(digits)
  if (!Number.isFinite(num)) return ''
  return formatRupiah(num)
}

/** Format tanggal Indonesia, misal "Kamis, 10 Desember 2026". */
export function formatTanggal(date: Date | string | null | undefined): string {
  if (!date) return '-'
  const d = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** Format jam, misal "11.01" (24 jam). */
export function formatJam(date: Date | string | null | undefined): string {
  if (!date) return '-'
  const d = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.')
}

/** Tanggal hari ini dalam format YYYY-MM-DD (untuk filter default). */
export function todayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
