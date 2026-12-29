// The examples sheet: course examples (several dates) first, then single exams by group.
import { BookOpen, ChartNoAxesGantt } from 'lucide-react'
import type { Locale } from '../catalog/types'
import { evo } from '../i18n/evo'
import { ux } from '../i18n/ux'
import { Sheet } from '../components/Sheet'
import { EXAMPLE_GROUPS, SERIES_EXAMPLES } from './examples'

export function ExamplesSheet({ l, desktop, onClose, onPick }: { l: Locale; desktop: boolean; onClose: () => void; onPick: (id: string) => void }) {
  return (
    <Sheet title={ux('examples.title', l)} subtitle={ux('examples.subtitle', l)} onClose={onClose} variant={desktop ? 'dialog' : 'sheet'}>
      <section className="nl-example-group" aria-labelledby="exg-series">
        <h3 id="exg-series" className="nl-example-group-title">{evo('ex.group', l)} <span className="nl-example-count">{SERIES_EXAMPLES.length}</span></h3>
        <ul className="nl-examples">
          {SERIES_EXAMPLES.map((e) => <li key={e.id}><button type="button" className="nl-example" data-series={e.id} onClick={() => onPick(e.id)}><ChartNoAxesGantt size={20} aria-hidden="true" /><span>{e.name[l]}</span></button></li>)}
        </ul>
      </section>
      {EXAMPLE_GROUPS.map((g) => (
        <section key={g.id} className="nl-example-group" aria-labelledby={`exg-${g.id}`}>
          <h3 id={`exg-${g.id}`} className="nl-example-group-title">{g[l]} <span className="nl-example-count">{g.items.length}</span></h3>
          <ul className="nl-examples">
            {g.items.map((e) => (
              <li key={e.id}>
                <button type="button" className="nl-example" data-example={e.id} onClick={() => onPick(e.id)}>
                  <BookOpen size={20} aria-hidden="true" /><span>{e.name![l]}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  )
}
