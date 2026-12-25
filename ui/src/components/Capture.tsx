import { Info, Mic, Square, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp, useT } from '../app/ctx'
import { ux } from '../i18n/ux'
import { DICTATION_EXAMPLES } from '../model/dictation-examples'
import { parseText } from '../parse/parser'
import { defaultStt, type SttProvider, type SttSession } from '../providers/stt'
import type { Source } from '../model/types'
import { evo } from '../i18n/evo'
import { longDate, withPrecision, type Moment } from '../model/moment'
import { activeExam, dateProblem, isBefore, type SeriesAction, type SeriesState } from '../model/series'
import { onsetIn, timedParts } from '../parse/when'

/** Text → deterministic parser → findings proposed as "Sin confirmar" (never sent to the engine directly). */
export function useImport() {
  const { dispatch } = useApp()
  return (src: Source, text: string) => {
    const out = parseText(text)
    dispatch({ type: 'import', src, text, findings: out.findings, pending: out.pending, unparsed: out.unparsed })
  }
}

/** The onset cannot be after an exam: it loses the hour when an exam of that day has none, and is not offered when it is later still. */
const fits = (at: Moment, exams: Moment[]): Moment | null => [at, withPrecision(at, 'day')].find((x) => x.length <= at.length && !exams.some((d) => isBefore(d, x))) ?? null

/** «A los cinco días»: why it cannot be a date, with what was said as the label. */
function BadDate({ text, said }: { text: string; said: string }) {
  const [before, after] = text.split('«\u0001»')
  return <>{before}<b>«{said}»</b>{after}</>
}

export function VoiceCapture({ onDone, stt = defaultStt, initialText = '', dated }: { onDone: () => void; stt?: SttProvider; initialText?: string; /** dictating over the course: time expressions choose the date */ dated?: { series: SeriesState; dispatch: (a: SeriesAction) => void } }) {
  const { l, toast } = useApp()
  const { t } = useT()
  const imp = useImport()
  const [text, setText] = useState(initialText)
  const [interim, setInterim] = useState('')
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<'denied' | 'unsupported' | 'failed' | null>(stt.supported ? null : 'unsupported')
  // Phones: the text box is what the first screen is for, so the sample phrases start folded under it.
  const [examples, setExamples] = useState(() => matchMedia('(min-width: 1100px)').matches)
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
  // «inicio brusco hace 2 horas»: offered as the onset when none is given yet. An exam of that same day stays valid (only the day is kept).
  const [noOnset, setNoOnset] = useState(false)
  const found = dated && !dated.series.onset && !noOnset ? onsetIn(text) : null
  const onset = found && act ? { ...found, at: fits(found.at, [...dated!.series.exams.map((d) => d.at), ...rows.map((r) => r.at).filter((x): x is Moment => !!x)]) } : null
  const process = () => {
    if (!dated || !act) { imp('voice', text); onDone(); return }
    // Only a time expression, or nothing the rules can read: say so and keep the text.
    if (!rows.some((r) => { const p = parseText(r.text); return p.findings.length || p.pending.length || p.unparsed.length }) && !onset) { toast(evo('when.nothing', l)); return }
    if (onset?.at) dated.dispatch({ type: 'setOnset', onset: { at: onset.at, kind: /brusc|subit|sudden/i.test(text) ? 'sudden' : 'approx' } })
    for (const r of rows) { dated.dispatch(r.when ? { type: 'goDate', at: r.at! } : { type: 'selectDate', id: act.id }); imp('voice', r.text) }
    // Several dates: the review starts at the first one with something to confirm and goes on date by date.
    const first = rows.find((r) => { const p = parseText(r.text); return p.findings.length || p.pending.length })
    if (rows.length > 1 && first) dated.dispatch({ type: 'goDate', at: first.at! })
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
      {error === 'unsupported' && <p className="nl-notice nl-notice-info" role="status"><Info size={16} aria-hidden="true" />{t('voice.unsupported')}</p>}
      {error === 'denied' && <p className="nl-notice nl-notice-warn" role="alert"><TriangleAlert size={16} aria-hidden="true" />{t('voice.denied')}</p>}
      {error === 'failed' && <p className="nl-notice nl-notice-warn" role="alert"><TriangleAlert size={16} aria-hidden="true" />{t('voice.denied')}</p>}
      {error !== 'unsupported' && (
        <button type="button" className={`nl-mic${listening ? ' is-on' : ''}`} onClick={listening ? stop : start} aria-pressed={listening}>
          {listening ? <Square size={28} aria-hidden="true" /> : <Mic size={30} aria-hidden="true" />}
          <span>{listening ? t('voice.stop') : t('voice.start')}</span>
        </button>
      )}
      {listening && <p className="nl-listening" role="status"><span className="nl-dot" aria-hidden="true" />{t('voice.listening')} {interim && <em>{interim}</em>}</p>}
      <label className="nl-field">
        <span className="nl-field-label">{t('voice.typed')}</span>
        <textarea className="nl-textarea" rows={5} value={text} onChange={(e) => { setText(e.target.value); setSkip(new Set()); setNoOnset(false) }} />
      </label>
      {dated && !text.trim() && <p className="nl-small nl-muted">{evo('when.help', l)}</p>}
      {dated && text.trim() && !listening && (rows.some((r) => r.when) || onset?.at) && (
        <div data-when>
          <p className="nl-field-label">{evo('when.title', l)}</p>
          <ul className="nl-when">{onset?.at && <li data-when-onset><p><b>{evo('when.onset', l)}</b>: {longDate(onset.at, l)}</p><button type="button" className="nl-evo-act" onClick={() => setNoOnset(true)}>{evo('when.not', l)}</button></li>}{rows.map((r, i) => (
            <li key={i} className={r.bad ? 'is-bad' : ''}>
              <p>{r.bad ? <BadDate text={evo(`when.${r.bad}`, l, { x: '\u0001' })} said={r.when!.raw} /> : <><b>{longDate(r.at!, l)}</b>{!r.known && ` (${evo('when.new', l)})`}: {r.text}</>}</p>
              {r.when && <button type="button" className="nl-evo-act" onClick={() => setSkip(new Set([...skip, r.when!.n]))}>{evo('when.not', l)}</button>}
            </li>))}</ul>
        </div>
      )}
      {!listening && (
        <details className="nl-dict-try" open={examples} onToggle={(e) => setExamples(e.currentTarget.open)}>
          <summary>{ux('dict.examples', l)}</summary>
          <div className="nl-dict-examples">
            {DICTATION_EXAMPLES[l].map((x) => <button type="button" key={x} className="nl-chip nl-dict-example" onClick={() => { setText(x); setSkip(new Set()); setNoOnset(false); setExamples(false) }}>{x}</button>)}
          </div>
        </details>
      )}
    </div>
    <footer className="nl-sheet-foot">
      <button type="button" className="nl-btn nl-btn-primary nl-grow" disabled={!text.trim() || listening || blocked}
        onClick={process}>{t('voice.process')}</button>
    </footer>
    </>
  )
}
