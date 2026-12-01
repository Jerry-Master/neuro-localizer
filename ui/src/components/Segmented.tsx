import type { VisualState } from '../model/format'

export interface SegOption { value: string; label: string; state: Exclude<VisualState, 'unconfirmed'>; help?: string }
/** Single choice among few options. Tapping the selected one again returns it to "No explorado" — unless it is only pre-filled: then it confirms it. */
export function Segmented({ options, value, onChange, label, unconfirmed, dense, wrap, prefilled }: {
  options: SegOption[]; value: string | undefined; onChange: (v: string | undefined) => void; label: string; unconfirmed?: boolean; dense?: boolean; wrap?: boolean
  /** The selected value is only pre-filled (default): tapping it again confirms it instead of clearing it. */
  prefilled?: boolean
}) {
  return (
    <div className={`nl-seg${dense ? ' nl-seg-dense' : ''}${wrap ? ' nl-seg-wrap' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = value === o.value
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} title={o.help}
            className={`nl-seg-btn${on ? ` is-on nl-fill-${unconfirmed ? 'unconfirmed' : o.state}` : ''}`}
            onClick={() => onChange(on && !prefilled ? undefined : o.value)}>{o.label}</button>
        )
      })}
    </div>
  )
}
