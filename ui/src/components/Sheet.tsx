import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useT } from '../app/ctx'

/** Bottom sheet on mobile, side panel / dialog on desktop (CSS decides by breakpoint). */
export function Sheet({ title, subtitle, onClose, children, footer, tall, variant = 'sheet' }: {
  title: string; subtitle?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; tall?: boolean; variant?: 'sheet' | 'dialog'
}) {
  const { t } = useT()
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className={`nl-sheet-wrap nl-variant-${variant}`}>
      <div className="nl-overlay" onClick={onClose} aria-hidden="true" />
      <section className={`nl-sheet${tall ? ' is-tall' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="nl-sheet-grip" aria-hidden="true" />
        <header className="nl-sheet-head">
          <div><h2>{title}</h2>{subtitle && <p className="nl-muted">{subtitle}</p>}</div>
          <button type="button" className="nl-icon-btn" onClick={onClose} aria-label={t('common.action.close')}><X size={22} /></button>
        </header>
        <div className="nl-sheet-body">{children}</div>
        {footer && <footer className="nl-sheet-foot">{footer}</footer>}
      </section>
    </div>
  )
}
