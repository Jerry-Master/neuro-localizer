// OCR behind an interface (Tesseract.js in the browser today: the image never leaves the device, only the
// language data is downloaded once). The text goes through the deterministic parser and the mandatory
// confirmation step.
export interface OcrResult { text: string; confidence: number }
export interface OcrProvider {
  /** Optional background warm-up (engine + language data). Resolves when ready; rejects if it cannot load. */
  prepare?(lang: 'es' | 'en'): Promise<void>
  recognize(image: Blob, lang: 'es' | 'en', onProgress?: (p: number) => void): Promise<OcrResult>
}

type Worker = import('tesseract.js').Worker

export class TesseractProvider implements OcrProvider {
  private workers = new Map<string, Promise<Worker>>()
  private progress: ((p: number) => void) | undefined

  private worker(lang: 'es' | 'en'): Promise<Worker> {
    let w = this.workers.get(lang)
    if (!w) {
      w = (async () => {
        const { createWorker } = await import('tesseract.js')
        // Both languages: clinical notes in Spain mix Spanish words with English eponyms and abbreviations.
        return createWorker(lang === 'es' ? ['spa', 'eng'] : ['eng', 'spa'], 1, {
          logger: (m: any) => { if (m?.status === 'recognizing text' && typeof m.progress === 'number') this.progress?.(m.progress) },
        })
      })()
      w.catch(() => this.workers.delete(lang)) // allow a retry after a failed load
      this.workers.set(lang, w)
    }
    return w
  }
  async prepare(lang: 'es' | 'en') { await this.worker(lang) }
  async recognize(image: Blob, lang: 'es' | 'en', onProgress?: (p: number) => void): Promise<OcrResult> {
    const w = await this.worker(lang)
    this.progress = onProgress
    const { data } = await w.recognize(image)
    return { text: data.text ?? '', confidence: (data.confidence ?? 0) / 100 }
  }
}
export const defaultOcr: OcrProvider = new TesseractProvider()
export const OCR_LOW_CONFIDENCE = 0.6
