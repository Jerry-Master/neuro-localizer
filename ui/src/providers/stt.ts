// Speech-to-text behind an interface so the engine can be swapped (Web Speech API today; a local model later).
// Dictation never reaches the engine directly: the transcript goes through the deterministic parser and the
// mandatory "Revisar y confirmar" step.
export interface SttSession { stop: () => void }
export interface SttHandlers {
  onText: (finalText: string, interim: string) => void
  onError: (kind: 'denied' | 'unsupported' | 'failed') => void
  onEnd: () => void
}
export interface SttProvider {
  readonly supported: boolean
  start(lang: 'es' | 'en', h: SttHandlers): SttSession | null
}

type Rec = any
const Ctor = (): (new () => Rec) | undefined =>
  typeof window === 'undefined' ? undefined : ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition)

export class WebSpeechProvider implements SttProvider {
  get supported() { return !!Ctor() }
  start(lang: 'es' | 'en', h: SttHandlers): SttSession | null {
    const C = Ctor()
    if (!C) { h.onError('unsupported'); return null }
    const r: Rec = new C()
    r.lang = lang === 'es' ? 'es-ES' : 'en-GB'
    r.continuous = true
    r.interimResults = true
    let finalText = ''
    let stopped = false
    r.onresult = (ev: any) => {
      let interim = ''
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i]
        if (res.isFinal) finalText += (finalText ? ' ' : '') + res[0].transcript.trim()
        else interim += res[0].transcript
      }
      h.onText(finalText, interim)
    }
    r.onerror = (ev: any) => {
      const e = ev?.error
      if (e === 'not-allowed' || e === 'service-not-allowed') h.onError('denied')
      else if (e !== 'no-speech' && e !== 'aborted') h.onError('failed')
    }
    // Chrome ends continuous sessions after silence: restart until the doctor presses stop.
    r.onend = () => { if (!stopped) { try { r.start() } catch { h.onEnd() } } else h.onEnd() }
    try { r.start() } catch { h.onError('failed'); return null }
    return { stop: () => { stopped = true; try { r.stop() } catch { h.onEnd() } } }
  }
}
export const defaultStt: SttProvider = new WebSpeechProvider()
