import { X } from 'lucide-react'
import type { Locale } from '../catalog/types'
import { tut } from '../i18n/tutorial'

/** Header invitation: one tap opens the tutorial, one tap on × sends it to the ··· menu for good. */
export function TutorialButton({ l, resume, onOpen, onHide }: { l: Locale; resume: boolean; onOpen: () => void; onHide: () => void }) {
  return (
    <span className="nl-tutbtn" data-tut="invite">
      <button type="button" className="nl-tutbtn-open" onClick={onOpen}>{tut(resume ? 'resume' : 'open', l)}</button>
      <button type="button" className="nl-tutbtn-x" onClick={onHide} aria-label={tut('dismiss', l)} title={tut('dismiss', l)}><X size={18} aria-hidden="true" /></button>
    </span>
  )
}
