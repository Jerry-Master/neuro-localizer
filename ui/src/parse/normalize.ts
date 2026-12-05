// Text normalization before matching (medical-review.md §B). Index-preserving where it matters:
// `fold` keeps case (needed for D/I/R/L single letters), `low` is the lowercase version of `fold`.

const NUM_ES: Record<string, string> = { cero: '0', uno: '1', una: '1', dos: '2', tres: '3', cuatro: '4', cinco: '5' }
const NUM_EN: Record<string, string> = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5' }

const NUM_BIG: Record<string, string> = { seis: '6', siete: '7', ocho: '8', nueve: '9', diez: '10', once: '11', doce: '12', trece: '13', catorce: '14', quince: '15' }

export const stripAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Normalizes dictation text into a canonical clinical shorthand, keeping case. */
export function canonical(input: string): string {
  let s = input.normalize('NFC')
  s = s.replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[×✕]/g, 'x').replace(/[“”«»]/g, '"').replace(/\u00a0/g, ' ')
  // M.M.S.S. → MMSS, R.C.P. → RCP (internal dots of uppercase abbreviations)
  s = s.replace(/\b(?:[A-ZÁÉÍÓÚÑ]\.){2,}/g, (m) => m.replace(/\./g, ''))
  s = s.replace(/\bF\.O\./g, 'FO').replace(/\bB\.M\./g, 'BM')
  // Dictation: number words → digits; "más/menos" → +/-; "sobre cinco" → /5; "N cruces" → +…
  s = s.replace(/\b((?:s[ií]ndrome del )?uno y medio)\b/gi, '§OAH§$1§')
  s = s.replace(/\b(one[ -]?and[ -]?a[ -]?half)\b/gi, '§OAH§$1§')
  s = s.replace(/\b(cero|uno|una|dos|tres|cuatro|cinco)\b/gi, (m) => NUM_ES[m.toLowerCase()])
  s = s.replace(/\b(zero|one|two|three|four|five)\b/gi, (m) => NUM_EN[m.toLowerCase()])
  s = s.replace(/§OAH§(.*?)§/g, '$1')
  s = s.replace(/\b([0-5])\s+(m[aá]s|plus)\b/gi, '$1+').replace(/\b([0-5])\s+(menos|minus)\b/gi, '$1-')
  s = s.replace(/\b([0-5])([+-]?)\s*(sobre|de|out of)\s*5\b/gi, '$1$2/5')
  s = s.replace(/\b([1-4])\s*cruz(es)?\b/gi, (_m, n) => '+'.repeat(Number(n)))
  s = s.replace(/\bN\.\s*(?=[a-záéíóú]{4,})/gi, 'nervio ')
  // Spoken forms: «cuatro de cinco», «dos sobre cuatro», «Glasgow quince», «nivel de diez».
  s = s.replace(/\b([0-5])([+-]?)\s*(?:sobre|de|out of)\s*cinco\b/gi, '$1$2/5')
  s = s.replace(/\b([0-4])\s*(?:sobre|de|out of)\s*(?:4|cuatro)\b/gi, '$1/4')
  s = s.replace(/\b(glasgow|gcs|nihss)(\s+(?:de\s+)?)(seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince)\b/gi, (_m, a, b, n) => `${a}${b}${NUM_BIG[n.toLowerCase()]}`)
  // Spoken spinal segments: «C seis», «te diez», «ele cinco», «ese uno».
  s = s.replace(/\b(ce|te|ele|ese|C|T|L|S)\s+(\d{1,2}|seis|siete|ocho|nueve|diez|once|doce)\b(?=.*)/g, (m, p, n) => {
    const letter = ({ ce: 'C', te: 'T', ele: 'L', ese: 'S' } as Record<string, string>)[p] ?? p
    return `${letter}${NUM_BIG[String(n).toLowerCase()] ?? n}`
  })
  s = s.replace(/\bTh\s?(\d{1,2})\b/g, 'T$1')
  s = s.replace(/[ \t]+/g, ' ')
  return s
}

export interface Seg { raw: string; fold: string; low: string }
/** Splits into clauses: sentences, lines, semicolons (commas are handled by the parser). */
export function segments(text: string): Seg[] {
  const c = canonical(text)
  return c.split(/(?<!\d)[.](?!\d)|[;\n]|\s+y\s+(?=(?:ROT|RCP|Babinsk|Romberg|fuerza|reflej|marcha|sensibilidad|disartria|nistagmo|pupilas|PICNR|Hoffman|clon))/i)
    .map((r) => r.trim()).filter((r) => r.length > 0)
    .map((raw) => { const fold = stripAccents(raw); return { raw, fold, low: fold.toLowerCase() } })
}
