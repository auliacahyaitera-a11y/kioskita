import type { ReactNode } from 'react'

interface Props {
  open: boolean
  title: string
  children: ReactNode
  onClose: () => void
}

/** Modal clay — dipakai untuk form, konfirmasi, dan Password Admin. */
export default function Modal({ open, title, children, onClose }: Props) {
  if (!open) return null
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="mt">{children}</div>
      </div>
    </div>
  )
}
