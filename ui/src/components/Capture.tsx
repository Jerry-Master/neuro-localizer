import { Camera, Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp, useT } from '../app/ctx'
import { parseText } from '../parse/parser'
import { defaultOcr, OCR_LOW_CONFIDENCE, type OcrProvider } from '../providers/ocr'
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
      <label className="nl-field">
        <span className="nl-field-label">{t('voice.typed')}</span>
        <textarea className="nl-textarea" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button type="button" className="nl-btn nl-btn-primary nl-block" disabled={!text.trim() || listening}
        onClick={() => { imp('voice', text); onDone() }}>{t('voice.process')}</button>
    </div>
  )
}

export function PhotoCapture({ onDone, ocr = defaultOcr }: { onDone: () => void; ocr?: OcrProvider }) {
  const { l } = useApp()
  const { t } = useT()
  const imp = useImport()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [text, setText] = useState('')
  const [low, setLow] = useState(false)
  const [failed, setFailed] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [reader, setReader] = useState<'preparing' | 'ready' | 'failed'>(ocr.prepare ? 'preparing' : 'ready')
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  // Warm up the text reader in the background as soon as «Foto de notas» opens.
  useEffect(() => {
    let alive = true
    ocr.prepare?.(l).then(() => alive && setReader('ready'), (e) => { console.error('[NeuroUI] OCR prepare', e); if (alive) setReader('failed') })
    return () => { alive = false }
  }, [ocr, l])
  const onFile = async (f: File | undefined) => {
    if (!f) return
    setFailed(false); setLow(false); setBusy(true); setProgress(0)
    setPreview(URL.createObjectURL(f))
    try {
      const r = await ocr.recognize(f, l, setProgress)
      setText(r.text.trim()); setLow(r.confidence < OCR_LOW_CONFIDENCE)
    } catch (e) {
      console.error('[NeuroUI] OCR', e); setFailed(true)
    } finally { setBusy(false) }
  }
  return (
    <div className="nl-capture">
      <p className="nl-muted">{t('photo.help')}</p>
      <label className="nl-btn nl-btn-secondary nl-block nl-file">
        <Camera size={20} aria-hidden="true" />{t('photo.take')}
        <input type="file" accept="image/*" capture="environment" onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {reader === 'preparing' && <p className="nl-progress" role="status"><span>{t('photo.preparing')}</span><span className="nl-bar nl-bar-indeterminate"><span /></span></p>}
      {preview && <img className="nl-preview" src={preview} alt="" />}
      {busy && (
        <div className="nl-progress" role="status">
          <span>{t('photo.reading')}</span>
          <span className="nl-bar"><span style={{ width: `${Math.round(progress * 100)}%` }} /></span>
        </div>
      )}
      {failed && <p className="nl-notice nl-notice-warn" role="alert">{t('photo.failed')}</p>}
      {low && !busy && <p className="nl-notice nl-notice-warn" role="status">{t('photo.lowConfidence')}</p>}
      {(text || (!busy && preview)) && (
        <label className="nl-field">
          <span className="nl-field-label">{t('photo.text')}</span>
          <textarea className="nl-textarea" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      )}
      <button type="button" className="nl-btn nl-btn-primary nl-block" disabled={!text.trim() || busy}
        onClick={() => { imp('ocr', text); onDone() }}>{t('photo.process')}</button>
    </div>
  )
}
