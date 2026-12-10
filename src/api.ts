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
  total_transactions?: number
  omzet?: number
  net_omzet?: number
  gross_profit?: number
  net_profit?: number
  cash_total?: number
  qris_total?: number
  transfer_total?: number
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
  }
  saveAuth(res.token, user)
  return { token: res.token, user, shop }
}

// ---------- Toko & produk ----------

export const getShop = () =>
  get<{ shop: Shop; pro_status?: ProStatus; trial_remaining?: number }>('/api/shop/me')

export const updateShop = (body: Partial<Shop>) =>
  patch<{ shop: Shop }>('/api/shop/me', body)

export const listProducts = (params?: { active?: boolean; q?: string }) => {
  const qs = new URLSearchParams()
  if (params?.active !== undefined) qs.set('active', String(params.active))
  if (params?.q) qs.set('q', params.q)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return get<{ products: Product[] }>(`/api/products${suffix}`)
}

export const saveProduct = (body: Partial<Product> & { id?: string }) =>
  body.id
    ? patch<{ product: Product }>(`/api/products/${body.id}`, body)
    : post<{ product: Product }>('/api/products', body)

export const deleteProduct = (id: string) =>
  del<{ ok: boolean }>(`/api/products/${id}`)

export const listProductUnits = (productId: string) =>
  get<{ units: ProductUnit[] }>(`/api/products/${productId}/units`)

export const addProductUnit = (productId: string, body: ProductUnit) =>
  post<{ unit: ProductUnit }>(`/api/products/${productId}/units`, body)

// ---------- Kasir / penjualan ----------

export const createSale = (body: {
  idempotency_key: string
  payment_method: PaymentMethod
  member_id?: string | null
  items: SaleItemInput[]
  paid_amount: number
  discount_total?: number
  customer_name?: string
}) => post<{ sale: Sale }>('/api/sales', body)

export const listSales = (date?: string) =>
  get<{ sales: Sale[] }>(`/api/sales${date ? `?date=${date}` : ''}`)

export const getSale = (id: string) =>
  get<{ sale: Sale }>(`/api/sales/${id}`)

export const updateSale = (
  id: string,
  body: { items?: SaleItemInput[]; paid_amount?: number; discount_total?: number; admin_password: string },
) => post<{ sale: Sale }>(`/api/sales/${id}/edit`, body)

export const deleteSale = (id: string, adminPassword: string) =>
  post<{ ok: boolean }>(`/api/sales/${id}/delete`, { admin_password: adminPassword })

export const createReturn = (body: {
  sale_id: string
  reason?: string
  refund_amount: number
  refund_method?: string
  condition: 'sellable' | 'damaged'
  items: Array<{ sale_item_id: string; product_id?: string; qty_base: number; refund_per_item: number }>
}) => post<{ ok: boolean }>('/api/returns', body)

// ---------- Stok ----------

export const getStock = () =>
  get<{ products: Product[]; moves?: StockMove[] }>('/api/stock')

export const stockPurchase = (body: {
  product_id: string
  qty_base: number
  buy_price?: number
}) => post<{ ok: boolean }>('/api/stock/purchase', body)

export const stockTransfer = (body: { product_id: string; qty_base: number }) =>
  post<{ ok: boolean }>('/api/stock/transfer', body)

export const stockOpname = (body: {
  product_id: string
  qty_base: number
  reason: string
  note?: string
}) => post<{ ok: boolean }>('/api/stock/opname', body)

export const listStockMoves = () =>
  get<{ moves: StockMove[] }>('/api/stock/moves')

// ---------- Keuangan, hutang, member ----------

export const listFinance = (from?: string, to?: string) => {
  const qs = new URLSearchParams()
  if (from) qs.set('from', from)
  if (to) qs.set('to', to)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return get<{ records: FinanceRecord[]; summary?: Record<string, number> }>(
    `/api/finance${suffix}`,
  )
}

export const addFinance = (body: {
  record_date: string
  type: 'income' | 'expense'
  category?: string
  amount: number
  payment_method?: string
  note?: string
}) => post<{ record: FinanceRecord }>('/api/finance', body)

export const listDebts = (direction?: 'receivable' | 'payable') =>
  get<{ debts: Debt[] }>(
    `/api/debts${direction ? `?direction=${direction}` : ''}`,
  )

export const payDebt = (
  id: string,
  body: { amount: number; payment_method?: string; note?: string },
) => post<{ debt: Debt }>(`/api/debts/${id}/pay`, body)

export const listMembers = () =>
  get<{ members: Member[] }>('/api/members')

export const addMember = (body: { name: string; phone?: string }) =>
  post<{ member: Member }>('/api/members', body)

// ---------- Shift, tutup buku, laporan, log ----------

export const openShift = (body: { opening_cash: number }) =>
  post<{ shift: Shift }>('/api/shifts/open', body)

export const closeShift = (body: { actual_cash: number; deposit_to_owner?: number }) =>
  post<{ shift: Shift }>('/api/shifts/close', body)

export const currentShift = () =>
  get<{ shift: Shift | null }>('/api/shifts/current')

export const createClosing = (body: { close_date: string; deposit_to_owner?: number }) =>
  post<{ closing: DailyClosing }>('/api/closings/day', body)

export const listClosings = (date?: string) =>
  get<{ closings: DailyClosing[] }>(`/api/closings${date ? `?date=${date}` : ''}`)

export const getDailyReport = (date?: string) =>
  get<{ report: ReportData }>(`/api/reports/daily${date ? `?date=${date}` : ''}`)

export const getRangeReport = (from: string, to: string) =>
  get<{ report: ReportData }>(`/api/reports/range?from=${from}&to=${to}`)

export const listAuditLogs = () =>
  get<{ logs: AuditLog[] }>('/api/audit-logs')

// ---------- Karyawan ----------

export const listEmployees = () =>
  get<{ employees: Employee[] }>('/api/employees')

export const addEmployee = (body: {
  name: string
  email?: string
  password?: string
  role: Role
}) => post<{ employee: Employee }>('/api/employees', body)

export const updateEmployee = (id: string, body: Partial<Employee> & { password?: string }) =>
  patch<{ employee: Employee }>(`/api/employees/${id}`, body)

// ---------- Panel Admin (route /admin terpisah) ----------

export async function adminLogin(password: string): Promise<{ token: string }> {
  const res = await post<{ ok: boolean; token: string }>(
    '/api/admin/login',
    { password },
  )
  saveAdminToken(res.token)
  return res
}

export const adminUsers = () =>
  get<{ users: AdminUserRow[] }>('/api/admin/users', true)

export const adminStats = () =>
  get<{ stats: AdminStats }>('/api/admin/stats', true)

export const activatePro = (
  id: string,
  body: { days: number; amount: number; note?: string },
) => post<{ ok: boolean }>(`/api/admin/users/${id}/activate-pro`, body, true)

export const revokePro = (id: string) =>
  post<{ ok: boolean }>(`/api/admin/users/${id}/revoke-pro`, {}, true)

export const deactivateAccount = (id: string) =>
  post<{ ok: boolean }>(`/api/admin/users/${id}/deactivate`, {}, true)

export const reactivateAccount = (id: string) =>
  post<{ ok: boolean }>(`/api/admin/users/${id}/reactivate`, {}, true)

// Reset password owner toko (v1.3) — hanya dari Panel Admin.
export const adminResetPassword = (id: string, password: string) =>
  post<{ ok: boolean }>(`/api/admin/users/${id}/reset-password`, { password }, true)

export const adminCreateResetLink = (id: string) =>
  post<{ reset_link: string; expires_in_minutes: number }>(
    `/api/admin/users/${id}/reset-link`,
    {},
    true,
  )
