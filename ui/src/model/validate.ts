// Schema validation of the payload before it reaches the engine. Same settings as algo/test/helpers.ts
// Ajv 2020, strict: true (contract 0.2.1 compiles in strict mode).
import { Ajv2020 } from 'ajv/dist/2020.js'
import schema from '../../../algo/schema/exam.schema.json'
import type { Locale } from '../catalog/types'
import { pointerLabel } from './format'

const ajv = new Ajv2020({ allErrors: true, strict: true, validateFormats: false })
const validateFn = ajv.compile(schema as object)

export interface ValidationResult { ok: boolean; problems: string[]; raw: unknown[] }
export function validateExam(exam: unknown, l: Locale = 'es'): ValidationResult {
  const ok = validateFn(exam) as boolean
  const errs = validateFn.errors ?? []
  // Doctor-facing: only the clinical label of what is incomplete (details go to the dev console).
  const problems = [...new Set(errs.map((e) => {
    const missing = (e.params as any)?.missingProperty
    const ptr = missing ? `${e.instancePath}/${missing}` : e.instancePath
    return pointerLabel(ptr, l) || (l === 'es' ? 'Exploración' : 'Examination')
  }))]
  return { ok, problems, raw: errs }
}
