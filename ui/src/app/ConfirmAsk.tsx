// «You will lose what you have»: confirm a new exam, an example, a file, or removing a date.
import type { Locale } from '../catalog/types'
import { tr } from '../i18n/strings'
import { evo } from '../i18n/evo'
import { ux } from '../i18n/ux'
import type { Opened } from '../model/file'
import { longDate } from '../model/moment'
import type { SeriesState } from '../model/series'
import { ConfirmDialog } from '../components/ConfirmDialog'

export type ConfirmKind = { kind: 'new' } | { kind: 'example'; id: string } | { kind: 'date'; id: string } | { kind: 'file'; opened: Opened }

export function ConfirmAsk({ l, ask, series, onClose, onConfirm }: { l: Locale; ask: ConfirmKind; series: SeriesState; onClose: () => void; onConfirm: () => void | Promise<void> }) {
  const t = (k: Parameters<typeof tr>[0]) => tr(k, l)
  return (
    <ConfirmDialog
      title={ask.kind === 'new' ? t('app.newExam') : ask.kind === 'date' ? evo('remove', l) : ask.kind === 'file' ? ux('file.open', l) : ux('examples.title', l)}
      message={ask.kind === 'new' ? t('app.newExamConfirm') : ask.kind === 'date' ? evo('removed.ask', l, { d: longDate(series.exams.find((d) => d.id === ask.id)?.at ?? '', l) }) : ask.kind === 'file' ? ux('file.replace', l) : ux('examples.replace', l)}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  )
}
