import { useEffect, useState } from 'react'
import type { AuthUser, Shop } from '../api'
import { formatJam, formatTanggal } from '../lib/format'

interface Props {
  shop: Shop | null
  user: AuthUser | null
  onSettings: () => void
  onLogout: () => void
}

function useClock(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

export function roleLabel(role: string): string {
  switch (role) {
    case 'owner':
      return 'Owner'
    case 'kepala_toko':
      return 'Kepala Toko'
    case 'kasir':
      return 'Kasir'
    case 'purchasing':
      return 'Purchasing'
    case 'gudang':
      return 'Gudang'
    case 'akuntan':
      return 'Akuntan'
    default:
      return role
  }
}

export default function Header({ shop, user, onSettings, onLogout }: Props) {
  const now = useClock()
  const displayName = user?.name ?? user?.owner_name ?? user?.email ?? '-'
  const proStatus = shop?.pro_status ?? 'trial'
  const badge =
    proStatus === 'pro'
      ? { text: 'PRO', cls: 'badge badge-gold' }
      : proStatus === 'expired'
        ? { text: 'Trial Habis', cls: 'badge badge-danger' }
        : { text: 'Trial', cls: 'badge' }
  const logoLetter = (shop?.name ?? 'L').trim().charAt(0).toUpperCase()

  return (
    <header className="header">
      <div className="header-inner">
        <div className="shop-logo" aria-label="Logo toko">
          {shop?.logo_url ? (
            <img src={shop.logo_url} alt={`Logo ${shop.name}`} />
          ) : (
            logoLetter
          )}
        </div>
        <div className="header-shop">
          <div className="header-shop-name">
            <span>{shop?.name ?? 'Kioskita'}</span>
            <span className={badge.cls}>{badge.text}</span>
          </div>
          <div className="header-user">
            {displayName} · {roleLabel(user?.role ?? 'owner')}
          </div>
        </div>
        <div className="header-clock">
          <div className="clock-time">{formatJam(now)}</div>
          <div className="clock-date">{formatTanggal(now)}</div>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Pengaturan"
          title="Pengaturan"
          onClick={onSettings}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Keluar"
          title="Keluar"
          onClick={onLogout}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </button>
      </div>
    </header>
  )
}
