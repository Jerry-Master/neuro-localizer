import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp, useT } from '../app/ctx'
import { ux } from '../i18n/ux'
import { DICTATION_EXAMPLES } from '../model/dictation-examples'
import { parseText } from '../parse/parser'
import { defaultStt, type SttProvider, type SttSession } from '../providers/stt'
import type { Source } from '../model/types'
import { evo } from '../i18n/evo'
import { longDate } from '../model/moment'
import { activeExam, dateProblem, type SeriesAction, type SeriesState } from '../model/series'
import { timedParts } from '../parse/when'

/** Text → deterministic parser → findings proposed as "Sin confirmar" (never sent to the engine directly). */
export function useImport() {
  const { dispatch } = useApp()
  return (src: Source, text: string) => {
    const out = parseText(text)
    dispatch({ type: 'import', src, text, findings: out.findings, pending: out.pending, unparsed: out.unparsed })
  }
}

export function VoiceCapture({ onDone, stt = defaultStt, initialText = '', dated }: { onDone: () => void; stt?: SttProvider; initialText?: string; /** dictating over the course: time expressions choose the date */ dated?: { series: SeriesState; dispatch: (a: SeriesAction) => void } }) {
  const { l } = useApp()
  const { t } = useT()
  const imp = useImport()
  const [text, setText] = useState(initialText)
  const [interim, setInterim] = useState('')
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<'denied' | 'unsupported' | 'failed' | null>(stt.supported ? null : 'unsupported')
  const [skip, setSkip] = useState<ReadonlySet<number>>(new Set())
  const act = dated ? activeExam(dated.series) : null
  const parts = dated && act ? timedParts(text, { onset: dated.series.onset?.at, active: act.at }, skip) : []
  const rows = parts.map((p) => {
    const w = p.when, at = w ? w.at : act!.at
    const known = !!at && dated!.series.exams.some((d) => d.at === at)
    const bad = w?.problem ?? (at && !known && dateProblem(dated!.series, at) === 'before' ? 'before' as const : null)
    return { ...p, at, known, bad }
  })
  const blocked = rows.some((r) => r.bad)
  const process = () => {
    if (!dated || !act) { imp('voice', text); onDone(); return }
    for (const r of rows) { dated.dispatch(r.when ? { type: 'goDate', at: r.at! } : { type: 'selectDate', id: act.id }); imp('voice', r.text) }
    onDone()
  }
  const session = useRef<SttSession | null>(null)
  const base = useRef('')
  useEffect(() => () => session.current?.stop(), [])
  const start = () => {
    setError(null); base.current = text ? text + ' ' : ''
    session.current = stt.start(l, {
      onText: (fin, int) => { setText(base.current + fin); setInterim(int) },
      onError: (k) => { setError(k); setListening(false) },
      onEnd: () => { setListening(false); setInterim('') },
    })
    if (session.current) setListening(true)
  }
  const stop = () => { session.current?.stop(); session.current = null; setListening(false) }
  return (
    <>
    <div className="nl-capture">
      <p className="nl-muted">{t('voice.help')}</p>
      {error === 'unsupported' && <p className="nl-notice nl-notice-info" role="status">{t('voice.unsupported')}</p>}
      {error === 'denied' && <p className="nl-notice nl-notice-warn" role="alert">{t('voice.denied')}</p>}
      {error === 'failed' && <p className="nl-notice nl-notice-warn" role="alert">{t('voice.denied')}</p>}
      {error !== 'unsupported' && (
        <button type="button" className={`nl-mic${listening ? ' is-on' : ''}`} onClick={listening ? stop : start} aria-pressed={listening}>
          {listening ? <Square size={28} aria-hidden="true" /> : <Mic size={30} aria-hidden="true" />}
          <span>{listening ? t('voice.stop') : t('voice.start')}</span>
        </button>
      )}
      {listening && <p className="nl-listening" role="status"><span className="nl-dot" aria-hidden="true" />{t('voice.listening')} {interim && <em>{interim}</em>}</p>}
      {!text.trim() && !listening && (
        <div className="nl-dict-examples" role="group" aria-label={ux('dict.examples', l)}>
          <p className="nl-small nl-muted">{ux('dict.examples', l)}</p>
          {DICTATION_EXAMPLES[l].map((x) => <button type="button" key={x} className="nl-chip nl-dict-example" onClick={() => setText(x)}>{x}</button>)}
        </div>
      )}
      {dated && !text.trim() && <p className="nl-small nl-muted">{evo('when.help', l)}</p>}
      {dated && text.trim() && !listening && rows.some((r) => r.when) && (
        <div data-when>
          <p className="nl-field-label">{evo('when.title', l)}</p>
          <ul className="nl-when">{rows.map((r, i) => (
            <li key={i} className={r.bad ? 'is-bad' : ''}>
              <p>{r.bad ? evo(`when.${r.bad}`, l, { x: r.when!.raw }) : <><b>{longDate(r.at!, l)}</b>{!r.known && ` (${evo('when.new', l)})`}: {r.text}</>}</p>
              {r.when && <button type="button" className="nl-evo-act" onClick={() => setSkip(new Set([...skip, r.when!.n]))}>{evo('when.not', l)}</button>}
            </li>))}</ul>
        </div>
      )}
      <label className="nl-field">
        <span className="nl-field-label">{t('voice.typed')}</span>
        <textarea className="nl-textarea" rows={5} value={text} onChange={(e) => { setText(e.target.value); setSkip(new Set()) }} />
      </label>
    </div>
    <footer className="nl-sheet-foot">
      <button type="button" className="nl-btn nl-btn-primary nl-grow" disabled={!text.trim() || listening || blocked}
        onClick={process}>{t('voice.process')}</button>
    </footer>
    </>
  )
}
