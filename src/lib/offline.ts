// Antrean offline kasir.
// Saat HP offline, transaksi kasir disimpan di localStorage dengan
// idempotency_key unik. Saat online kembali, antrean dikirim sekali
// ke Workers; server menolak duplikat berdasarkan idempotency_key,
// jadi transaksi tidak pernah ganda.

export interface QueuedSale {
  idempotency_key: string
  payload: Record<string, unknown>
  created_at: string
  attempts: number
}

const QUEUE_KEY = 'kioskita_offline_queue'
const DEVICE_KEY = 'kioskita_device_marker'

export function getDeviceMarker(): string {
  let marker = localStorage.getItem(DEVICE_KEY)
  if (!marker) {
    marker =
      'dev-' +
      Date.now().toString(36) +
      '-' +
      Math.random().toString(36).slice(2, 10)
    localStorage.setItem(DEVICE_KEY, marker)
  }
  return marker
}

/** Buat idempotency_key unik per transaksi. */
export function newIdempotencyKey(): string {
  return (
    'trx-' +
    new Date().toISOString().slice(0, 10).replace(/-/g, '') +
    '-' +
    Date.now().toString(36) +
    '-' +
    Math.random().toString(36).slice(2, 8)
  )
}

export function getQueue(): QueuedSale[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as QueuedSale[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function setQueue(items: QueuedSale[]): void {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items))
}

export function enqueueSale(payload: Record<string, unknown>): QueuedSale {
  const item: QueuedSale = {
    idempotency_key:
      (payload.idempotency_key as string) || newIdempotencyKey(),
    payload: {
      ...payload,
      idempotency_key:
        (payload.idempotency_key as string) || newIdempotencyKey(),
    },
    created_at: new Date().toISOString(),
    attempts: 0,
  }
  // Pastikan key di payload sama dengan key antrean.
  item.payload.idempotency_key = item.idempotency_key
  const queue = getQueue()
  // Jangan antre dua kali untuk key yang sama.
  if (!queue.some((q) => q.idempotency_key === item.idempotency_key)) {
    queue.push(item)
    setQueue(queue)
  }
  return item
}

export function removeFromQueue(idempotencyKey: string): void {
  setQueue(getQueue().filter((q) => q.idempotency_key !== idempotencyKey))
}

export function queueCount(): number {
  return getQueue().length
}

export function isOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true
}

/**
 * Kirim antrean offline satu per satu. Dipanggil otomatis saat event
 * 'online' dan saat aplikasi dibuka dalam keadaan online.
 * `sendSale` adalah fungsi pengirim dari api.ts. Item yang berhasil
 * dihapus dari antrean; item yang gagal (misal uang kurang / stok
 * habis) tetap di antrean dan dilaporkan supaya owner bisa periksa.
 * Mengembalikan { sent, failed }.
 */
export async function syncOfflineQueue(
  sendSale: (payload: Record<string, unknown>) => Promise<unknown>,
): Promise<{ sent: number; failed: QueuedSale[] }> {
  const queue = getQueue()
  let sent = 0
  const failed: QueuedSale[] = []
  for (const item of queue) {
    try {
      await sendSale(item.payload)
      removeFromQueue(item.idempotency_key)
      sent += 1
    } catch {
      item.attempts += 1
      failed.push(item)
    }
  }
  // Simpan ulang attempts untuk item gagal.
  if (failed.length > 0) {
    const remaining = getQueue()
    for (const f of failed) {
      const idx = remaining.findIndex((r) => r.idempotency_key === f.idempotency_key)
      if (idx >= 0) remaining[idx] = f
    }
    setQueue(remaining)
  }
  return { sent, failed }
}

/** Daftarkan listener online/offline; kembalikan fungsi unsubscribe. */
export function watchOnlineStatus(
  onChange: (online: boolean) => void,
): () => void {
  const onOnline = () => onChange(true)
  const onOffline = () => onChange(false)
  window.addEventListener('online', onOnline)
  window.addEventListener('offline', onOffline)
  return () => {
    window.removeEventListener('online', onOnline)
    window.removeEventListener('offline', onOffline)
  }
}
