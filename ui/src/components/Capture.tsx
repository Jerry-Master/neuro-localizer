import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp, useT } from '../app/ctx'
import { ux } from '../i18n/ux'
import { DICTATION_EXAMPLES } from '../model/dictation-examples'
import { parseText } from '../parse/parser'
import { defaultStt, type SttProvider, type SttSession } from '../providers/stt'
import type { Source } from '../model/types'

/** Text → deterministic parser → findings proposed as "Sin confirmar" (never sent to the engine directly). */
export function useImport() {
  const { dispatch } = useApp()
  return (src: Source, text: string) => {
    const out = parseText(text)
    dispatch({ type: 'import', src, text, findings: out.findings, pending: out.pending, unparsed: out.unparsed })
  }
}

export function VoiceCapture({ onDone, stt = defaultStt, initialText = '' }: { onDone: () => void; stt?: SttProvider; initialText?: string }) {
  const { l } = useApp()
  const { t } = useT()
  const imp = useImport()
  const [text, setText] = useState(initialText)
  const [interim, setInterim] = useState('')
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<'denied' | 'unsupported' | 'failed' | null>(stt.supported ? null : 'unsupported')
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
      <label className="nl-field">
        <span className="nl-field-label">{t('voice.typed')}</span>
        <textarea className="nl-textarea" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
    </div>
    <footer className="nl-sheet-foot">
      <button type="button" className="nl-btn nl-btn-primary nl-grow" disabled={!text.trim() || listening}
        onClick={() => { imp('voice', text); onDone() }}>{t('voice.process')}</button>
    </footer>
    </>
  )
}
