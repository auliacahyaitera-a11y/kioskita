import { useCallback, useEffect, useState } from 'react'
import {
  clearAuth,
  createSale,
  getSavedUser,
  getShop,
  getToken,
  type AuthUser,
  type Role,
  type Shop,
} from './api'
import { isOnline, queueCount, syncOfflineQueue, watchOnlineStatus } from './lib/offline'
import Header from './components/Header'
import BottomNav, { NAV_ICONS, type NavItem } from './components/BottomNav'
import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Register from './pages/Register'
import SetupShop from './pages/SetupShop'
import Dashboard from './pages/Dashboard'
import Kasir from './pages/Kasir'
import Produk from './pages/Produk'
import Stok from './pages/Stok'
import Keuangan from './pages/Keuangan'
import Transaksi from './pages/Transaksi'
import Member from './pages/Member'
import Karyawan from './pages/Karyawan'
import Pengaturan from './pages/Pengaturan'
import Admin from './pages/Admin'
import Shift from './pages/Shift'
import TutupBuku from './pages/TutupBuku'
import Laporan from './pages/Laporan'

export type Route =
  | 'login'
  | 'register'
  | 'forgot'
  | 'reset'
  | 'setup'
  | 'dashboard'
  | 'kasir'
  | 'produk'
  | 'stok'
  | 'keuangan'
  | 'transaksi'
  | 'member'
  | 'shift'
  | 'tutup'
  | 'laporan'
  | 'karyawan'
  | 'pengaturan'
  | 'admin'

const ALL_NAV: NavItem[] = [
  { route: 'dashboard', label: 'Beranda', icon: NAV_ICONS.home },
  { route: 'kasir', label: 'Kasir', icon: NAV_ICONS.kasir },
  { route: 'produk', label: 'Produk', icon: NAV_ICONS.produk },
  { route: 'stok', label: 'Stok', icon: NAV_ICONS.stok },
  { route: 'keuangan', label: 'Keuangan', icon: NAV_ICONS.keuangan },
]

/** Menu bawah per peran — tampilan saja; penegakan akses tetap di server (Workers). */
function navForRole(role: Role): NavItem[] {
  switch (role) {
    case 'kasir':
      return [
        { route: 'dashboard', label: 'Beranda', icon: NAV_ICONS.home },
        { route: 'kasir', label: 'Kasir', icon: NAV_ICONS.kasir },
        { route: 'shift', label: 'Shift', icon: NAV_ICONS.shift },
        { route: 'transaksi', label: 'Transaksi', icon: NAV_ICONS.transaksi },
      ]
    case 'purchasing':
      return [
        { route: 'dashboard', label: 'Beranda', icon: NAV_ICONS.home },
        { route: 'stok', label: 'Stok', icon: NAV_ICONS.stok },
        { route: 'produk', label: 'Produk', icon: NAV_ICONS.produk },
      ]
    case 'gudang':
      return [
        { route: 'dashboard', label: 'Beranda', icon: NAV_ICONS.home },
        { route: 'stok', label: 'Stok', icon: NAV_ICONS.stok },
        { route: 'shift', label: 'Shift', icon: NAV_ICONS.shift },
      ]
    case 'akuntan':
      return [
        { route: 'dashboard', label: 'Beranda', icon: NAV_ICONS.home },
        { route: 'keuangan', label: 'Keuangan', icon: NAV_ICONS.keuangan },
        { route: 'laporan', label: 'Laporan', icon: NAV_ICONS.laporan },
        { route: 'tutup', label: 'Tutup Buku', icon: NAV_ICONS.tutup },
      ]
    case 'kepala_toko':
      return [
        ...ALL_NAV,
        { route: 'laporan', label: 'Laporan', icon: NAV_ICONS.laporan },
      ]
    default:
      return ALL_NAV
  }
}

/** Route yang boleh dibuka tiap peran (tampilan). Server tetap menolak yang dilarang. */
function routeAllowed(route: Route, role: Role): boolean {
  if (role === 'owner') return true
  const nav = navForRole(role).map((n) => n.route)
  const extra: Route[] =
    role === 'kepala_toko'
      ? ['transaksi', 'member', 'shift', 'tutup', 'karyawan']
      : role === 'kasir'
        ? ['member']
        : role === 'akuntan'
          ? ['transaksi']
          : []
  return nav.includes(route) || extra.includes(route)
}

function initialRoute(): Route {
  // Dukung /admin dan /reset langsung: Pages SPA fallback mengarah ke
  // index.html, lalu route dibaca dari pathname.
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return 'admin'
  }
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/reset')) {
    return 'reset'
  }
  return getToken() ? 'dashboard' : 'login'
}

export default function App() {
  const [route, setRoute] = useState<Route>(initialRoute)
  const [user, setUser] = useState<AuthUser | null>(() => getSavedUser())
  const [shop, setShop] = useState<Shop | null>(null)
  const [online, setOnline] = useState(isOnline())
  const [pending, setPending] = useState(queueCount())
  const [shopLoading, setShopLoading] = useState(false)

  const loggedIn = Boolean(getToken() && user)

  const refreshShop = useCallback(async () => {
    setShopLoading(true)
    try {
      const res = await getShop()
      setShop(res.shop)
    } catch {
      // Biarkan shop null — halaman menampilkan pesan error masing-masing.
    } finally {
      setShopLoading(false)
    }
  }, [])

  useEffect(() => {
    if (loggedIn) refreshShop()
  }, [loggedIn, refreshShop])

  // Indikator online/offline + auto-sync antrean saat online kembali.
  useEffect(() => {
    const unwatch = watchOnlineStatus((isOn) => {
      setOnline(isOn)
      if (isOn && loggedIn) {
        syncOfflineQueue(async (payload) => {
          await createSale(payload as Parameters<typeof createSale>[0])
        }).then(() => setPending(queueCount()))
      }
    })
    return unwatch
  }, [loggedIn])

  function handleLoggedIn() {
    const saved = getSavedUser()
    setUser(saved)
    if (saved) {
      setRoute('dashboard')
      refreshShop()
    }
  }

  function handleLogout() {
    clearAuth()
    setUser(null)
    setShop(null)
    setRoute('login')
  }

  function navigate(next: Route) {
    if (next === 'admin') {
      setRoute('admin')
      return
    }
    if (loggedIn && user && !routeAllowed(next, user.role)) {
      // Peran tidak diizinkan membuka route ini — kembali ke beranda.
      setRoute('dashboard')
      return
    }
    setRoute(next)
  }

  // Panel Admin terpisah total — tanpa Header toko / BottomNav toko.
  if (route === 'admin') {
    return <Admin />
  }

  if (!loggedIn || !user) {
    if (route === 'register') {
      return <Register onRegistered={handleLoggedIn} onNavigate={navigate} />
    }
    if (route === 'forgot') {
      return <ForgotPassword onNavigate={navigate} />
    }
    if (route === 'reset') {
      return <ResetPassword onNavigate={navigate} />
    }
    return <Login onLoggedIn={handleLoggedIn} onNavigate={navigate} />
  }

  if (route === 'setup' || (shop && !shop.name)) {
    return (
      <SetupShop
        shop={shop}
        onDone={(s) => {
          setShop(s)
          setRoute('dashboard')
        }}
      />
    )
  }

  const role = user.role
  const navItems = navForRole(role)
  const userName = user.name ?? user.owner_name ?? user.email ?? '-'
  const canEditPrice = role === 'owner' || role === 'kepala_toko'

  return (
    <div className="app">
      <Header shop={shop} user={user} onSettings={() => navigate('pengaturan')} onLogout={handleLogout} />
      {!online ? (
        <div className="netbar offline">
          Kamu sedang OFFLINE{pending > 0 ? ` — ${pending} transaksi menunggu sinkron` : ' — kasir tetap bisa jualan, tersimpan di antrean'}.
        </div>
      ) : pending > 0 ? (
        <div className="netbar queue">{pending} transaksi offline menunggu sinkron.</div>
      ) : null}

      {shopLoading && !shop ? <p className="container muted">Memuat data toko…</p> : null}

      {route === 'dashboard' ? (
        <Dashboard shop={shop} userName={userName} userRole={role} onNavigate={navigate} onShopChange={setShop} />
      ) : null}
      {route === 'kasir' ? <Kasir /> : null}
      {route === 'produk' ? <Produk canEditPrice={canEditPrice} /> : null}
      {route === 'stok' ? <Stok /> : null}
      {route === 'keuangan' ? <Keuangan /> : null}
      {route === 'transaksi' ? <Transaksi /> : null}
      {route === 'member' ? <Member /> : null}
      {route === 'shift' ? <Shift userRole={role} /> : null}
      {route === 'tutup' ? <TutupBuku /> : null}
      {route === 'laporan' ? <Laporan /> : null}
      {route === 'karyawan' ? <Karyawan /> : null}
      {route === 'pengaturan' ? <Pengaturan shop={shop} onShopChange={setShop} /> : null}

      <BottomNav items={navItems} current={route} onNavigate={navigate} />
    </div>
  )
}
