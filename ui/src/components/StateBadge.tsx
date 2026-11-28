import { Check, CircleDashed, CircleHelp, Info, OctagonAlert, TriangleAlert } from 'lucide-react'
import type { VisualState } from '../model/format'
import { useT } from '../app/ctx'

/** Icon + short text + border: state is never conveyed by colour alone (design system §6.1). */
export function StateBadge({ state, text, info }: { state: VisualState; text?: string; info?: boolean }) {
  const { t } = useT()
  const Icon = state === 'normal' ? Check : state === 'unconfirmed' ? CircleHelp : state === 'severe' ? OctagonAlert
    : state === 'mild' ? (info ? Info : TriangleAlert) : state === 'neutral' ? Info : CircleDashed
  const label = text ?? (state === 'normal' ? t('finding.state.normal') : state === 'unconfirmed' ? t('finding.state.unconfirmed')
    : state === 'unexplored' ? t('finding.state.unexplored') : t('finding.state.abnormal'))
  return <span className={`nl-badge nl-st-${state}`}><Icon size={16} aria-hidden="true" /><span>{label}</span></span>
}
