import { X } from 'lucide-react'
import { Children, isValidElement, useEffect, type ReactNode } from 'react'
import { useT } from '../app/ctx'

function splitFoot(children: ReactNode, footer?: ReactNode): { body: ReactNode; foot: ReactNode } {
  const body: ReactNode[] = []
  const lifted: ReactNode[] = []
  for (const c of Children.toArray(children)) {
    if (isValidElement<{ className?: string; children?: ReactNode }>(c) && String(c.props.className ?? '').split(/\s+/).includes('nl-sheet-foot')) {
      lifted.push(c.props.children)
    } else body.push(c)
  }
  if (footer) lifted.unshift(footer)
  return { body, foot: lifted.length ? lifted : null }
}

/** Bottom sheet on mobile, side panel / dialog on desktop (CSS decides by breakpoint). */
export function Sheet({ title, subtitle, onClose, children, footer, tall, variant = 'sheet' }: {
  title: string; subtitle?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; tall?: boolean; variant?: 'sheet' | 'dialog'
}) {
  const { t } = useT()
  const { body, foot } = splitFoot(children, footer)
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
        <div className="nl-sheet-body">{body}</div>
        {foot && <footer className="nl-sheet-foot">{foot}</footer>}
      </section>
    </div>
  )
}
