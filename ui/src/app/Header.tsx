// App header: brand or «Editar» (back from the result / the course), the tutorial button, desktop shortcuts and the ⋯ menu.
import { BookOpen, ChartNoAxesGantt, ChevronLeft, Ellipsis, Mic } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Locale } from '../catalog/types'
import { tr } from '../i18n/strings'
import { evo } from '../i18n/evo'
import { ux } from '../i18n/ux'
import { tut } from '../i18n/tutorial'
import { Logo } from '../components/Logo'

const toggleTheme = () => {
  const r = document.documentElement; const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  r.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem('nl-theme', r.dataset.theme) } catch { /* ignore */ }
}

export interface HeaderProps {
  l: Locale; desktop: boolean; inResult: boolean; inEvo: boolean
  /** the tutorial button, when it is offered */ tutorialButton: ReactNode
  menu: boolean; setMenu: (f: (m: boolean) => boolean) => void
  onBackFromResult: () => void; onBackFromEvo: () => void
  onExamples: () => void; onEvo: () => void; onVoice: () => void
  onTutorial: () => void; onSave: () => void; onOpenFile: () => void; onNew: () => void
}

export function Header(p: HeaderProps) {
  const { l, menu } = p
  const t = (k: Parameters<typeof tr>[0]) => tr(k, l)
  const close = () => p.setMenu(() => false)
  return (
    <header className="nl-header">
      {p.inResult
        ? <button type="button" className="nl-btn nl-btn-tertiary" onClick={p.onBackFromResult}><ChevronLeft size={20} aria-hidden="true" />{t('common.action.edit')}</button>
        : p.inEvo ? <button type="button" className="nl-btn nl-btn-tertiary" data-evo="to-form" onClick={p.onBackFromEvo}><ChevronLeft size={20} aria-hidden="true" />{t('common.action.edit')}</button>
        : <div className="nl-brand"><Logo /><span className="nl-brand-sub">{t('app.subtitle')}</span></div>}
      <div className="nl-header-actions">
        {p.tutorialButton}
        {p.desktop && !p.inEvo && <>
          <button type="button" className="nl-btn nl-btn-secondary" onClick={p.onExamples}><BookOpen size={18} aria-hidden="true" />{ux('examples.button', l)}</button>
          <button type="button" className="nl-btn nl-btn-secondary" data-evo="open" onClick={p.onEvo}><ChartNoAxesGantt size={18} aria-hidden="true" />{evo('open', l)}</button>
          <button type="button" className="nl-btn nl-btn-secondary" data-tut="voice" onClick={p.onVoice}><Mic size={18} aria-hidden="true" />{t('input.voice')}</button>
        </>}
        <span className="nl-menu">
          <button type="button" className="nl-icon-btn" aria-label={t('app.menu')} aria-expanded={menu} onClick={() => p.setMenu((m) => !m)}><Ellipsis size={22} /></button>
          {menu && (
            <span className="nl-menu-pop nl-menu-right" role="menu">
              <button type="button" role="menuitem" data-tut="menu" onClick={p.onTutorial}>{tut('open', l)}</button>
              <button type="button" role="menuitem" onClick={() => { toggleTheme(); close() }}>{l === 'es' ? 'Tema claro / oscuro' : 'Light / dark theme'}</button>
              <a role="menuitem" className="nl-menu-link" href="./revision.html">{ux('review.link', l)}</a>
              <button type="button" role="menuitem" data-file="save" onClick={() => { close(); p.onSave() }}>{ux('file.save', l)}</button>
              <button type="button" role="menuitem" data-file="open" onClick={() => { close(); p.onOpenFile() }}>{ux('file.open', l)}</button>
              <button type="button" role="menuitem" onClick={() => { close(); p.onNew() }}>{t('app.newExam')}</button>
            </span>
          )}
        </span>
      </div>
    </header>
  )
}
