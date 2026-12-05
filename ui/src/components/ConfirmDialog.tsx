import { useEffect, useRef } from 'react'
import { useT } from '../app/ctx'

/** Cota confirm: accessible dialog, Esc and overlay close it, actions at least 44 px tall. */
export function ConfirmDialog({ title, message, confirmLabel, cancelLabel, onConfirm, onClose }: {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useT()
  const confirmRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    confirmRef.current?.focus()
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); prev?.focus?.() }
  }, [onClose])
  return (
    <div className="nl-confirm-wrap">
      <div className="nl-overlay" onClick={onClose} aria-hidden="true" />
      <section className="nl-confirm" role="alertdialog" aria-modal="true" aria-labelledby="nl-confirm-title" aria-describedby="nl-confirm-msg">
        <h2 id="nl-confirm-title">{title}</h2>
        <p id="nl-confirm-msg">{message}</p>
        <div className="nl-confirm-actions">
          <button type="button" className="nl-btn nl-btn-secondary" onClick={onClose}>{cancelLabel ?? t('common.action.cancel')}</button>
          <button type="button" className="nl-btn nl-btn-primary" ref={confirmRef} onClick={onConfirm}>{confirmLabel ?? t('common.action.confirm')}</button>
        </div>
      </section>
    </div>
  )
}
