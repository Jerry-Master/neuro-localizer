// OCR behind an interface (Tesseract.js in the browser today: local and private, the image never leaves the
// device). The text goes through the deterministic parser and the mandatory confirmation step.
export interface OcrResult { text: string; confidence: number }
export interface OcrProvider {
  recognize(image: Blob, lang: 'es' | 'en', onProgress?: (p: number) => void): Promise<OcrResult>
}

export class TesseractProvider implements OcrProvider {
  async recognize(image: Blob, lang: 'es' | 'en', onProgress?: (p: number) => void): Promise<OcrResult> {
    const { createWorker } = await import('tesseract.js')
    // Both languages: clinical notes in Spain mix Spanish words with English eponyms and abbreviations.
    const worker = await createWorker(lang === 'es' ? ['spa', 'eng'] : ['eng', 'spa'], 1, {
      logger: (m: any) => { if (m?.status === 'recognizing text' && typeof m.progress === 'number') onProgress?.(m.progress) },
    })
    try {
      const { data } = await worker.recognize(image)
      return { text: data.text ?? '', confidence: (data.confidence ?? 0) / 100 }
    } finally {
      await worker.terminate()
    }
  }
}
export const defaultOcr: OcrProvider = new TesseractProvider()
export const OCR_LOW_CONFIDENCE = 0.6
