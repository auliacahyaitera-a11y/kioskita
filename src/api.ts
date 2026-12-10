// Kios Kita — lapisan API.
// Semua data lewat Cloudflare Workers (VITE_API_URL). Frontend hanya
// memakai 3 env publik: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY,
// VITE_API_URL. Token login disimpan di localStorage dan dikirim
// sebagai header Authorization Bearer di setiap request (kecuali
// register/login). Total, HPP, laba, kembalian, dan poin SELALU
// dihitung di server — frontend hanya menampilkan angka dari API
// (angka lokal di kasir hanya perkiraan sebelum dikirim).

export const API_URL =
  import.meta.env.VITE_API_URL ?? 'https://larismanis-api.auliacahya-itera.workers.dev'
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

const TOKEN_KEY = 'kioskita_token'
const ADMIN_TOKEN_KEY = 'kioskita_admin_token'
const USER_KEY = 'kioskita_user'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}
export function getAdminToken(): string | null {
  return localStorage.getItem(ADMIN_TOKEN_KEY)
}
export function saveAuth(token: string, user: unknown): void {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}
export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}
export function saveAdminToken(token: string): void {
  localStorage.setItem(ADMIN_TOKEN_KEY, token)
}
export function clearAdminToken(): void {
  localStorage.removeItem(ADMIN_TOKEN_KEY)
}
export function getSavedUser<T = AuthUser>(): T | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function translateError(message: string, status: number): string {
  if (message && message.trim()) return message
  if (status === 401) return 'Login dulu ya, sesi kamu sudah habis.'
  if (status === 403) return 'Kamu tidak punya akses untuk ini. Peran kamu tidak diizinkan.'
  if (status === 404) return 'Data tidak ditemukan.'
  if (status === 409) return 'Data sudah ada / bentrok. Coba lagi.'
  if (status >= 500) return 'Server sedang bermasalah. Coba lagi sebentar lagi.'
  return 'Terjadi kesalahan. Coba lagi ya.'
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; admin?: boolean } = {},
): Promise<T> {
  if (!API_URL) {
    throw new ApiError(
      'Alamat API (VITE_API_URL) belum diisi. Isi di Environment Variables Cloudflare Pages.',
    )
  }
  const token = options.admin ? getAdminToken() : getToken()
  let res: Response
  try {
    res = await fetch(`${API_URL.replace(/\/$/, '')}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError('Tidak ada internet / API tidak bisa dihubungi. Periksa koneksi kamu.')
  }
  let data: Record<string, unknown> = {}
  try {
    data = (await res.json()) as Record<string, unknown>
  } catch {
    data = {}
  }
  if (!res.ok || data.ok === false) {
    throw new ApiError(
      translateError(String(data.error ?? ''), res.status),
      res.status,
    )
  }
  // Worker selalu membungkus isi di { ok: true, data: {...} } — buka bungkusnya
  // supaya semua pemanggil (login, produk, penjualan, ...) menerima isinya langsung.
  const payload =
    (data as Record<string, unknown>).data !== undefined
      ? (data as Record<string, unknown>).data
      : data
  return payload as T
}

export const get = <T>(path: string, admin = false) =>
  request<T>(path, { admin })
export const post = <T>(path: string, body?: unknown, admin = false) =>
  request<T>(path, { method: 'POST', body, admin })
export const patch = <T>(path: string, body?: unknown, admin = false) =>
  request<T>(path, { method: 'PATCH', body, admin })
export const del = <T>(path: string, admin = false) =>
  request<T>(path, { method: 'DELETE', admin })

// ---------- Normalisasi kontrak Worker (v1.6) ----------
// Worker membungkus isi di { ok, data } (sudah dibuka di request()),
// TAPI bentuk `data`-nya tidak seragam: ada yang array langsung,
// objek langsung, atau objek bernama; ada yang key-nya Indonesia
// (snake_case) dan ada yang Inggris. Semua fungsi di bawah ini
// memetakan bentuk Worker ke bentuk yang dipakai halaman-halaman,
// supaya halaman tidak pernah menerima undefined / bentuk yang salah.
function asArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : []
}
function asObj<T>(v: unknown): T {
  return (v ?? {}) as T
}
/** Baris hasil insert/update Worker — tidak boleh null. */
function mustRow<T>(v: unknown, msg: string): T {
  if (v === null || v === undefined) throw new ApiError(msg)
  return v as T
}

export interface WorkerReport {
  from?: string
  to?: string
  total_transaksi?: number
  omzet_kotor?: number
  retur_total?: number
  omzet_bersih?: number
  hpp_total?: number
  laba_kotor?: number
  pengeluaran_operasional?: number
  pemasukan_lain?: number
  laba_bersih?: number
  per_metode_bayar?: Record<string, number>
  terlaris?: Array<{ product_name: string; qty: number; omzet: number; laba: number }>
}

/** Laporan Worker (key Indonesia) -> ReportData yang dipakai halaman. */
function mapReport(r: WorkerReport): ReportData {
  const byMethod = r.per_metode_bayar ?? {}
  return {
    date: r.from,
    from: r.from,
    to: r.to,
    total_transactions: r.total_transaksi ?? 0,
    omzet: r.omzet_kotor ?? 0,
    net_omzet: r.omzet_bersih ?? 0,
    gross_profit: r.laba_kotor ?? 0,
    net_profit: r.laba_bersih ?? 0,
    cash_total: byMethod.cash ?? 0,
    qris_total: byMethod.qris ?? 0,
    transfer_total: byMethod.transfer ?? 0,
    kasbon_total: byMethod.kasbon ?? 0,
    by_payment: byMethod,
    top_products: (r.terlaris ?? []).map((t) => ({
      name: t.product_name,
      qty: t.qty ?? 0,
      total: t.omzet ?? 0,
    })),
  }
}

export interface WorkerAdminStats {
  total_akun?: number
  akun_trial?: number
  akun_pro?: number
  akun_expired?: number
  akun_nonaktif?: number
  total_pendapatan_platform?: number
  pendapatan_pro?: number
  pendapatan_slot_karyawan?: number
  jumlah_pembayaran?: number
}

/** Statistik admin Worker (key Indonesia) -> AdminStats. */
function mapAdminStats(s: WorkerAdminStats): AdminStats {
  return {
    total_users: s.total_akun ?? 0,
    pro_count: s.akun_pro ?? 0,
    trial_count: s.akun_trial ?? 0,
    expired_count: s.akun_expired ?? 0,
    inactive_count: s.akun_nonaktif ?? 0,
    total_revenue: s.total_pendapatan_platform ?? 0,
  }
}

// ---------- Tipe data (sesuai supabase-schema.sql) ----------

export type Role =
  | 'owner'
  | 'kepala_toko'
  | 'kasir'
  | 'purchasing'
  | 'gudang'
  | 'akuntan'

export type ProStatus = 'trial' | 'pro' | 'expired'
export type ShopMode = 'retail' | 'fnb'
export type PaymentMethod = 'cash' | 'qris' | 'transfer' | 'kasbon'

export interface AuthUser {
  id?: string
  account_id?: string
  shop_id?: string
  employee_id?: string | null
  email?: string
  owner_name?: string
  name?: string
  role: Role
}

export interface Shop {
  id: string
  account_id: string
  name: string
  mode: ShopMode
  logo_url?: string | null
  address?: string | null
  phone?: string | null
  qris_image_url?: string | null
  qris_account_name?: string | null
  bank_name?: string | null
  bank_account_no?: string | null
  bank_account_name?: string | null
  pro_status?: ProStatus
  pro_until?: string | null
  trial_ends_at?: string | null
  trial_tx_used?: number
  trial_tx_limit?: number
}

export interface Product {
  id: string
  name: string
  sku?: string | null
  barcode?: string | null
  category?: string | null
  type?: 'retail' | 'fnb_menu'
  base_unit: string
  buy_price: number
  sell_price: number
  stock_shop: number
  stock_warehouse: number
  min_stock: number
  is_active: boolean
  units?: ProductUnit[]
}

export interface ProductUnit {
  id?: string
  unit_name: string
  conversion_to_base: number
  sell_price?: number | null
  wholesale_min_qty?: number | null
  wholesale_price?: number | null
  is_default?: boolean
}

export interface SaleItemInput {
  product_id: string
  unit_name: string
  qty: number
}

export interface Sale {
  id: string
  sale_no: string
  sale_date: string
  payment_method: PaymentMethod
  subtotal: number
  discount_total: number
  total: number
  paid_amount: number
  change_amount: number
  status: 'completed' | 'returned' | 'void'
  is_kasbon: boolean
  points_earned: number
  member_id?: string | null
  items?: SaleItem[]
}

export interface SaleItem {
  id?: string
  product_id?: string | null
  product_name_snapshot: string
  unit_name: string
  qty_base: number
  price_per_base: number
  line_total: number
}

export interface StockMove {
  id: string
  product_id?: string | null
  type: 'purchase' | 'transfer' | 'sale' | 'return_in' | 'opname' | 'adjustment'
  location_from?: string | null
  location_to?: string | null
  qty_base: number
  reason?: string | null
  created_at: string
}

export interface FinanceRecord {
  id: string
  record_date: string
  type: 'income' | 'expense'
  category?: string | null
  amount: number
  payment_method?: string | null
  note?: string | null
}

export interface Debt {
  id: string
  direction: 'receivable' | 'payable'
  customer_name?: string | null
  supplier_name?: string | null
  sale_id?: string | null
  total_amount: number
  paid_amount: number
  remaining_amount?: number
  due_date?: string | null
  status: 'open' | 'partial' | 'paid'
  note?: string | null
}

export interface Member {
  id: string
  name: string
  phone?: string | null
  points: number
  total_spent: number
}

export interface Employee {
  id: string
  name: string
  email?: string | null
  role: Role
  is_active: boolean
}

export interface Shift {
  id: string
  employee_id?: string | null
  opened_at: string
  closed_at?: string | null
  opening_cash: number
  expected_cash?: number | null
  actual_cash?: number | null
  difference?: number | null
  deposit_to_owner?: number | null
  status: 'open' | 'closed'
}

export interface DailyClosing {
  id: string
  close_date: string
  total_transactions: number
  net_omzet: number
  cash_total: number
  qris_total: number
  transfer_total: number
  gross_profit: number
  net_profit: number
  deposit_to_owner: number
}

export interface AuditLog {
  id: string
  actor_role?: string | null
  action: string
  detail?: Record<string, unknown> | null
  created_at: string
}

export interface ReportData {
  date?: string
  from?: string
  to?: string
  total_transactions?: number
  omzet?: number
  net_omzet?: number
  gross_profit?: number
  net_profit?: number
  cash_total?: number
  qris_total?: number
  transfer_total?: number
  kasbon_total?: number
  by_payment?: Record<string, number>
  daily?: Array<{ date: string; omzet: number; transactions: number }>
  top_products?: Array<{ name: string; qty: number; total: number }>
}

export interface AdminUserRow {
  id: string
  email: string
  owner_name?: string | null
  shop_name?: string | null
  pro_status: ProStatus
  pro_until?: string | null
  trial_ends_at?: string | null
  trial_tx_used?: number
  total_transactions?: number
  is_active: boolean
  created_at?: string
}

export interface AdminStats {
  total_users: number
  pro_count: number
  trial_count: number
  expired_count: number
  inactive_count: number
  total_revenue: number
}

// ---------- Auth ----------

export async function register(body: {
  email: string
  password: string
  owner_name: string
  shop_name: string
  mode: ShopMode
  device_marker?: string
}): Promise<{ token: string; user: AuthUser; shop: Shop }> {
  const res = await post<{
    token: string
    account_id: string
    shop_id: string
    role: Role
    pro_status?: ProStatus
    pro_until?: string | null
    trial_ends_at?: string | null
    trial_tx_used?: number
  }>('/api/auth/register', body)
  const user: AuthUser = {
    account_id: res.account_id,
    shop_id: res.shop_id,
    email: body.email,
    owner_name: body.owner_name,
    name: body.shop_name,
    role: 'owner',
  }
  const shop: Shop = {
    id: res.shop_id,
    account_id: res.account_id,
    name: body.shop_name,
    mode: body.mode,
    pro_status: res.pro_status,
    pro_until: res.pro_until ?? null,
    trial_ends_at: res.trial_ends_at ?? null,
    trial_tx_used: res.trial_tx_used,
  }
  saveAuth(res.token, user)
  return { token: res.token, user, shop }
}

export async function login(body: {
  email: string
  password: string
}): Promise<{ token: string; user: AuthUser; shop: Shop }> {
  const res = await post<{
    token: string
    account_id: string
    shop_id: string
    role: Role
    shop_name: string
    mode: ShopMode
    pro_status?: ProStatus
    pro_until?: string | null
    trial_ends_at?: string | null
    trial_tx_used?: number
  }>('/api/auth/login', body)
  const user: AuthUser = {
    account_id: res.account_id,
    shop_id: res.shop_id,
    email: body.email,
    role: res.role,
    name: res.shop_name,
  }
  const shop: Shop = {
    id: res.shop_id,
    account_id: res.account_id,
    name: res.shop_name,
    mode: res.mode,
    pro_status: res.pro_status,
    pro_until: res.pro_until ?? null,
    trial_ends_at: res.trial_ends_at ?? null,
    trial_tx_used: res.trial_tx_used,
  }
  saveAuth(res.token, user)
  return { token: res.token, user, shop }
}

// ---------- Reset password (v1.3, tanpa layanan email) ----------
// Link reset sekali pakai dibuat admin lewat Panel Admin. Token JWT reset
// berlaku 1 jam; setelah password diganti, token tidak bisa dipakai lagi
// (tidak ada tabel baru — token tidak disimpan di database).

export async function resetPassword(body: {
  token: string
  password: string
}): Promise<{ ok: boolean }> {
  return post<{ ok: boolean }>('/api/auth/reset-password', body)
}

export async function employeeLogin(body: {
  email: string
  password: string
}): Promise<{ token: string; user: AuthUser; shop: Shop }> {
  const res = await post<{
    token: string
    account_id: string
    shop_id: string
    role: Role
    employee_id: string
    employee_name: string
    pro_status?: ProStatus
    pro_until?: string | null
    trial_ends_at?: string | null
    trial_tx_used?: number
  }>('/api/auth/employee-login', body)
  const user: AuthUser = {
    account_id: res.account_id,
    shop_id: res.shop_id,
    employee_id: res.employee_id,
    email: body.email,
    name: res.employee_name,
    role: res.role,
  }
  const shop: Shop = {
    id: res.shop_id,
    account_id: res.account_id,
    name: res.employee_name,
    mode: 'retail',
    pro_status: res.pro_status,
    pro_until: res.pro_until ?? null,
    trial_ends_at: res.trial_ends_at ?? null,
    trial_tx_used: res.trial_tx_used,
  }
  saveAuth(res.token, user)
  return { token: res.token, user, shop }
}

// ---------- Toko & produk ----------

// Worker: ok({ shop, account: { email, owner_name, ...plan } }).
// Plan (pro_status, trial_ends_at, trial_tx_used) ditempel ke shop
// supaya banner trial di Beranda langsung tampil.
export async function getShop(): Promise<{
  shop: Shop
  account?: { email?: string; owner_name?: string | null } & Record<string, unknown>
}> {
  const res = await get<{
    shop: Shop
    account?: {
      email?: string
      owner_name?: string | null
      pro_status?: ProStatus
      pro_until?: string | null
      trial_ends_at?: string | null
      trial_tx_used?: number
    }
  }>('/api/shop/me')
  const shop: Shop = {
    ...res.shop,
    pro_status: res.account?.pro_status ?? res.shop.pro_status,
    pro_until: res.account?.pro_until ?? res.shop.pro_until ?? null,
    trial_ends_at: res.account?.trial_ends_at ?? res.shop.trial_ends_at ?? null,
    trial_tx_used: res.account?.trial_tx_used ?? res.shop.trial_tx_used,
  }
  return { shop, account: res.account }
}

// Worker: ok(barisan toko langsung). Bukan { shop }.
export async function updateShop(body: Partial<Shop>): Promise<{ shop: Shop }> {
  const row = await patch<Shop | null>('/api/shop/me', body)
  return { shop: mustRow<Shop>(row, 'Gagal menyimpan toko.') }
}

// Worker: ok(array produk langsung). Bukan { products }.
// Perhatian: Worker menyaring hanya bila query-nya `is_active`,
// bukan `active` — kirim nama param yang benar.
export async function listProducts(params?: {
  active?: boolean
  q?: string
}): Promise<{ products: Product[] }> {
  const qs = new URLSearchParams()
  if (params?.active !== undefined) qs.set('is_active', String(params.active))
  if (params?.q) qs.set('q', params.q)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const rows = await get<unknown>(`/api/products${suffix}`)
  return { products: asArray<Product>(rows) }
}

// Worker: ok(baris produk langsung) untuk create maupun update.
// Bukan { product }.
export async function saveProduct(
  body: Partial<Product> & { id?: string },
): Promise<{ product: Product }> {
  const row = body.id
    ? await patch<Product | null>(`/api/products/${body.id}`, body)
    : await post<Product | null>('/api/products', body)
  return { product: mustRow<Product>(row, 'Gagal menyimpan produk.') }
}

// Worker TIDAK punya DELETE /api/products/:id. Hapus di UI ini
// memang berarti "nonaktifkan" (teks konfirmasi di Produk.tsx):
// PATCH is_active=false, produk hilang dari Kasir & Beranda.
export async function deleteProduct(id: string): Promise<{ ok: boolean }> {
  await patch(`/api/products/${id}`, { is_active: false })
  return { ok: true }
}

// Worker TIDAK punya GET /api/products/:id/units; satuan ikut di
// GET /api/products/:id ({ ...produk, units, recipe_lines }).
export async function getProduct(id: string): Promise<{
  product: Product
  units: ProductUnit[]
  recipe_lines?: unknown[]
}> {
  const row = await get<Record<string, unknown>>(`/api/products/${id}`)
  const product = asObj<Product>(row)
  return {
    product,
    units: asArray<ProductUnit>(row.units),
    recipe_lines: asArray(row.recipe_lines),
  }
}

export async function listProductUnits(
  productId: string,
): Promise<{ units: ProductUnit[] }> {
  const { units } = await getProduct(productId)
  return { units }
}

// Worker: ok(baris satuan langsung). Bukan { unit }.
export async function addProductUnit(
  productId: string,
  body: ProductUnit,
): Promise<{ unit: ProductUnit }> {
  const row = await post<ProductUnit>(`/api/products/${productId}/units`, body)
  return { unit: row }
}

// ---------- Kasir / penjualan ----------

// Worker: ok(objek penjualan langsung { ...sale, items }).
// Bukan { sale }.
export async function createSale(body: {
  idempotency_key: string
  payment_method: PaymentMethod
  member_id?: string | null
  items: SaleItemInput[]
  paid_amount: number
  discount_total?: number
  customer_name?: string
}): Promise<{ sale: Sale }> {
  const row = await post<Sale>('/api/sales', body)
  return { sale: row }
}

// Worker: ok(array penjualan langsung). Bukan { sales }.
export async function listSales(date?: string): Promise<{ sales: Sale[] }> {
  const rows = await get<unknown>(`/api/sales${date ? `?date=${date}` : ''}`)
  return { sales: asArray<Sale>(rows) }
}

// Worker: ok(objek penjualan langsung { ...sale, items, returns }).
// Bukan { sale }.
export async function getSale(id: string): Promise<{ sale: Sale }> {
  const row = await get<Sale>(`/api/sales/${id}`)
  return { sale: row }
}

// Worker: ok({ sale_id, sale_no, total }) — tanpa objek sale.
export async function updateSale(
  id: string,
  body: {
    payment_method?: PaymentMethod
    items?: SaleItemInput[]
    paid_amount?: number
    discount_total?: number
    admin_password: string
  },
): Promise<{ sale_id: string; sale_no: string; total: number }> {
  return post<{ sale_id: string; sale_no: string; total: number }>(
    `/api/sales/${id}/edit`,
    body,
  )
}

// Worker: ok({ sale_id, sale_no, status }) — tanpa field ok.
export async function deleteSale(
  id: string,
  adminPassword: string,
): Promise<{ ok: boolean; sale_id: string; sale_no: string; status: string }> {
  const row = await post<{ sale_id: string; sale_no: string; status: string }>(
    `/api/sales/${id}/delete`,
    { admin_password: adminPassword },
  )
  return { ok: true, ...row }
}

// Worker: ok(objek retur langsung { ...ret, items }) — refund
// dihitung server secara prorata, bukan dari angka frontend.
export async function createReturn(body: {
  sale_id: string
  reason?: string
  refund_amount: number
  refund_method?: string
  condition: 'sellable' | 'damaged'
  items: Array<{ sale_item_id: string; product_id?: string; qty_base: number; refund_per_item: number }>
}): Promise<{ ok: boolean }> {
  await post('/api/returns', body)
  return { ok: true }
}

// ---------- Stok ----------

// Worker: ok({ products, ingredients }). Bukan { products, moves }.
export async function getStock(): Promise<{
  products: Product[]
  ingredients?: unknown[]
}> {
  const res = await get<{ products: Product[]; ingredients?: unknown[] }>('/api/stock')
  return { products: asArray<Product>(res.products), ingredients: res.ingredients ?? [] }
}

// Worker: ok(baris stock_moves langsung). Bukan { ok }.
export async function stockPurchase(body: {
  product_id: string
  qty_base: number
  buy_price?: number
}): Promise<{ ok: boolean }> {
  await post('/api/stock/purchase', body)
  return { ok: true }
}

export async function stockTransfer(body: {
  product_id: string
  qty_base: number
}): Promise<{ ok: boolean }> {
  await post('/api/stock/transfer', body)
  return { ok: true }
}

// Worker minta `qty_actual` (stok hasil hitung fisik) + `reason` wajib.
// Frontend memanggilnya `qty_base` — dipetakan di sini.
export async function stockOpname(body: {
  product_id: string
  qty_base: number
  reason: string
  note?: string
  location?: 'shop' | 'warehouse'
}): Promise<{ ok: boolean }> {
  const { qty_base, ...rest } = body
  await post('/api/stock/opname', { ...rest, qty_actual: qty_base })
  return { ok: true }
}

// Worker: ok(array mutasi langsung). Bukan { moves }.
export async function listStockMoves(): Promise<{ moves: StockMove[] }> {
  const rows = await get<unknown>('/api/stock/moves')
  return { moves: asArray<StockMove>(rows) }
}

// ---------- Keuangan, hutang, member ----------

// Worker: ok(array catatan langsung). Bukan { records }.
// Perhatian: Worker TIDAK membaca query `from`/`to` (hanya `date`),
// jadi rentang tanggal disaring di sini, di sisi frontend.
export async function listFinance(
  from?: string,
  to?: string,
): Promise<{ records: FinanceRecord[] }> {
  const rows = await get<unknown>('/api/finance')
  let records = asArray<FinanceRecord>(rows)
  if (from) records = records.filter((r) => r.record_date >= from)
  if (to) records = records.filter((r) => r.record_date <= to)
  return { records }
}

// Worker: ok(baris catatan langsung). Bukan { record }.
export async function addFinance(body: {
  record_date: string
  type: 'income' | 'expense'
  category?: string
  amount: number
  payment_method?: string
  note?: string
}): Promise<{ record: FinanceRecord }> {
  const row = await post<FinanceRecord>('/api/finance', body)
  return { record: row }
}

// Worker: ok(array hutang langsung). Bukan { debts }.
export async function listDebts(
  direction?: 'receivable' | 'payable',
): Promise<{ debts: Debt[] }> {
  const rows = await get<unknown>(
    `/api/debts${direction ? `?direction=${direction}` : ''}`,
  )
  return { debts: asArray<Debt>(rows) }
}

// Worker: ok(baris hutang hasil update langsung). Bukan { debt }.
export async function payDebt(
  id: string,
  body: { amount: number; payment_method?: string; note?: string },
): Promise<{ debt: Debt }> {
  const row = await post<Debt>(`/api/debts/${id}/pay`, body)
  return { debt: row }
}

// Worker: ok(array member langsung). Bukan { members }.
export async function listMembers(): Promise<{ members: Member[] }> {
  const rows = await get<unknown>('/api/members')
  return { members: asArray<Member>(rows) }
}

// Worker: ok(baris member langsung). Bukan { member }.
export async function addMember(body: {
  name: string
  phone?: string
}): Promise<{ member: Member }> {
  const row = await post<Member>('/api/members', body)
  return { member: row }
}

// ---------- Shift, tutup buku, laporan, log ----------

// Worker: ok(baris shift langsung). Bukan { shift }.
export async function openShift(body: {
  opening_cash: number
}): Promise<{ shift: Shift }> {
  const row = await post<Shift>('/api/shifts/open', body)
  return { shift: row }
}

export async function closeShift(body: {
  actual_cash: number
  deposit_to_owner?: number
}): Promise<{ shift: Shift }> {
  const row = await post<Shift>('/api/shifts/close', body)
  return { shift: row }
}

// Worker: ok(objek shift langsung ATAU null bila tidak ada shift
// terbuka). Bukan { shift }.
export async function currentShift(): Promise<{ shift: Shift | null }> {
  const row = await get<Shift | null>('/api/shifts/current')
  return { shift: row ?? null }
}

// Worker: ok(baris tutup buku langsung). Bukan { closing }.
export async function createClosing(body: {
  close_date: string
  deposit_to_owner?: number
}): Promise<{ closing: DailyClosing }> {
  const row = await post<DailyClosing>('/api/closings/day', body)
  return { closing: row }
}

// Worker: ok(array tutup buku langsung). Bukan { closings }.
// Perhatian: Worker membaca `from`/`to`, bukan `date`.
export async function listClosings(
  date?: string,
): Promise<{ closings: DailyClosing[] }> {
  const suffix = date ? `?from=${date}&to=${date}` : ''
  const rows = await get<unknown>(`/api/closings${suffix}`)
  return { closings: asArray<DailyClosing>(rows) }
}

// Worker: ok(objek laporan LANGSUNG, key Indonesia snake_case).
// Bukan { report } dan bukan field Inggris — dipetakan di mapReport().
export async function getDailyReport(
  date?: string,
): Promise<{ report: ReportData }> {
  const row = await get<WorkerReport>(
    `/api/reports/daily${date ? `?date=${date}` : ''}`,
  )
  return { report: mapReport(asObj<WorkerReport>(row)) }
}

export async function getRangeReport(
  from: string,
  to: string,
): Promise<{ report: ReportData }> {
  const row = await get<WorkerReport>(`/api/reports/range?from=${from}&to=${to}`)
  return { report: mapReport(asObj<WorkerReport>(row)) }
}

// Worker: ok(array log langsung). Bukan { logs }.
export async function listAuditLogs(): Promise<{ logs: AuditLog[] }> {
  const rows = await get<unknown>('/api/audit-logs')
  return { logs: asArray<AuditLog>(rows) }
}

// ---------- Karyawan ----------

// Worker: ok(array karyawan langsung). Bukan { employees }.
export async function listEmployees(): Promise<{ employees: Employee[] }> {
  const rows = await get<unknown>('/api/employees')
  return { employees: asArray<Employee>(rows) }
}

// Worker: ok(baris karyawan langsung, tanpa password_hash).
// Bukan { employee }.
export async function addEmployee(body: {
  name: string
  email?: string
  password?: string
  role: Role
}): Promise<{ employee: Employee }> {
  const row = await post<Employee>('/api/employees', body)
  return { employee: row }
}

// Worker BELUM punya PATCH /api/employees/:id — ubah status
// karyawan (nonaktifkan/aktifkan) belum bisa dari frontend.
// Dicoba dulu (siapa tahu Worker sudah ditambah), kalau 404,
// lempar pesan yang jelas, bukan "Data tidak ditemukan."
export async function updateEmployee(
  id: string,
  body: Partial<Employee> & { password?: string },
): Promise<{ employee: Employee }> {
  try {
    const row = await patch<Employee>(`/api/employees/${id}`, body)
    return { employee: row }
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      throw new ApiError(
        'Ubah karyawan belum didukung server (endpoint belum ada). Minta admin memperbarui Worker.',
        404,
      )
    }
    throw e
  }
}

// ---------- Panel Admin (route /admin terpisah) ----------

// Worker: ok({ token, role: "admin" }).
export async function adminLogin(password: string): Promise<{ token: string }> {
  const res = await post<{ token: string; role?: string }>('/api/admin/login', {
    password,
  })
  saveAdminToken(res.token)
  return { token: res.token }
}

// Worker: ok(array akun langsung). Bukan { users }.
export async function adminUsers(): Promise<{ users: AdminUserRow[] }> {
  const rows = await get<unknown>('/api/admin/users', true)
  return { users: asArray<AdminUserRow>(rows) }
}

// Worker: ok(objek statistik LANGSUNG, key Indonesia).
// Bukan { stats } dan bukan field Inggris — dipetakan di mapAdminStats().
export async function adminStats(): Promise<{ stats: AdminStats }> {
  const row = await get<WorkerAdminStats>('/api/admin/stats', true)
  return { stats: mapAdminStats(asObj<WorkerAdminStats>(row)) }
}

// Worker: ok({ account_id, ... }) — tanpa field ok. Dipetakan ke { ok: true }.
export async function activatePro(
  id: string,
  body: { days: number; amount: number; note?: string },
): Promise<{ ok: boolean }> {
  await post(`/api/admin/users/${id}/activate-pro`, body, true)
  return { ok: true }
}

export async function revokePro(id: string): Promise<{ ok: boolean }> {
  await post(`/api/admin/users/${id}/revoke-pro`, {}, true)
  return { ok: true }
}

export async function deactivateAccount(id: string): Promise<{ ok: boolean }> {
  await post(`/api/admin/users/${id}/deactivate`, {}, true)
  return { ok: true }
}

export async function reactivateAccount(id: string): Promise<{ ok: boolean }> {
  await post(`/api/admin/users/${id}/reactivate`, {}, true)
  return { ok: true }
}

// Reset password owner toko (v1.3) — hanya dari Panel Admin.
export const adminResetPassword = (id: string, password: string) =>
  post<{ ok: boolean }>(`/api/admin/users/${id}/reset-password`, { password }, true)

export const adminCreateResetLink = (id: string) =>
  post<{ reset_link: string; expires_in_minutes: number }>(
    `/api/admin/users/${id}/reset-link`,
    {},
    true,
  )
