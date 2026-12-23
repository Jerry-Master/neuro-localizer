// Form state ⇄ exam JSON (schema 0.2.0). The form is the only source of what is sent.
import { isDenial } from '../catalog/ask-where'
import { allLeaves, COMPOUNDS, lookupLeaf, SCHEMA_VERSION, UI_VERSION } from '../catalog/catalog'
import type { Locale, Txt } from '../catalog/types'
import { t } from '../catalog/values'
import { isNote } from '../catalog/notes'
import { flatten, setAt } from './pointer'
import type { Entry, ExamState, Source } from './types'

import schema from '../../../algo/schema/exam.schema.json'

/** exam 0.2.2 adds 'default' to meta.provenance. Switches on by itself when the schema on disk accepts it
 *  (until then Ajv strict would reject it, so untouched defaults travel as 'form'). */
export const SCHEMA_ACCEPTS_DEFAULT: boolean = ((schema as any).properties?.meta?.properties?.provenance?.additionalProperties?.enum
  ?? (schema as any).$defs?.inputMethod?.enum ?? []).includes('default')
type Method = 'voice' | 'ocr' | 'form' | 'default'
/** Provenance of one entry: untouched defaults are 'default' unless the doctor confirmed them in the final check. */
export const method = (s: Source, confirmDefaults = false, acceptsDefault = SCHEMA_ACCEPTS_DEFAULT): Method =>
  s === 'voice' || s === 'ocr' ? s : s === 'default' && !confirmDefaults && acceptsDefault ? 'default' : 'form'

export interface SerializeOpts {
  locale: Locale; examId?: string; createdAt?: string
  /** Final-check checkbox «Confirmo como normales todos los valores por defecto…»: every untouched default (any section) is sent as 'form'. */
  confirmDefaults?: boolean
  /** Test hook; defaults to what the schema on disk accepts. */
  acceptsDefault?: boolean
  /** Localizar from the preview sheet: pending questions are dropped (unexplored); recorded values are sent even if still unconfirmed. */
  allowOpen?: boolean
}

/** Builds the exam payload from recorded entries. By default throws if anything is unconfirmed or pending. */
export function serialize(state: ExamState, o: SerializeOpts): any {
  const entries = Object.entries(state.entries)
  if (!o.allowOpen && (entries.some(([, e]) => !e.ok) || state.pending.length)) throw new Error('unconfirmed findings')
  const exam: any = { schema_version: SCHEMA_VERSION, meta: {} }
  const provenance: Record<string, string> = {}
  const methods = new Set<string>()
  // Clinical (catalog) order, deterministic.
  const order = new Map(allLeaves().map((p, i) => [p, i]))
  for (const [ptr, e] of entries.sort(([a], [b]) => (order.get(a) ?? 1e9) - (order.get(b) ?? 1e9))) {
    if (isNote(ptr)) continue   // no rule and no schema field yet: shown in the result, never sent
    setAt(exam, ptr, e.v)
    const m = method(e.src, o.confirmDefaults, o.acceptsDefault)
    provenance[ptr] = m
    // input_methods (0.2.2) stays voice | ocr | form: a pre-filled default is not an input method.
    methods.add(m === 'default' ? 'form' : m)
  }
  // A recorded sensory level always travels with its convention (default ASIA: last normal segment).
  if (exam.sensory?.level && !exam.sensory.level_convention) exam.sensory.level_convention = 'last_normal'
  const meta = exam.meta
  exam.meta = {
    exam_id: o.examId ?? `ex-${Date.now().toString(36)}`,
    created_at: o.createdAt ?? new Date().toISOString(),
    locale: o.locale,
    ui_version: UI_VERSION,
    input_methods: methods.size ? [...methods].sort() : ['form'],
    confirmed_by_user: true,
    provenance,
    ...meta,
  }
  return exam
}

/** Loads an exam (e.g. an example case) into form entries. Returns unknown leaves (not representable). */
export function deserialize(exam: any, src: Source = 'form', ok = true): { entries: Record<string, Entry>; unknown: string[] } {
  const entries: Record<string, Entry> = {}
  const unknown: string[] = []
  const prov = exam?.meta?.provenance ?? {}
  for (const [ptr, v] of flatten(exam)) {
    if (ptr === '/schema_version' || (ptr.startsWith('/meta/') && !['/meta/handedness', '/meta/nihss'].includes(ptr))) continue
    if (!lookupLeaf(ptr)) { unknown.push(ptr); continue }
    const p = prov[ptr]
    entries[ptr] = { v: v as any, src: p === 'voice' || p === 'ocr' ? p : src, ok }
  }
  return { entries, unknown }
}

export interface Blocker { kind: 'unconfirmed' | 'pending' | 'incomplete'; text: Txt; ptr?: string }

/** Everything that must be resolved before the exam can be sent. */
export function blockers(state: ExamState): Blocker[] {
  const out: Blocker[] = []
  // Pending questions and unconfirmed proposals never block Localizar: they are treated as not examined (not sent).
  const keys = Object.keys(state.entries)
  for (const c of COMPOUNDS) {
    for (const side of c.base.includes('{S}') ? (['L', 'R'] as const) : [undefined]) {
      const base = side ? c.base.replace('{S}', side) : c.base
      if (!keys.some((k) => k.startsWith(base + '/'))) continue
      for (const r of c.required) if (!state.entries[`${base}/${r}`]) {
        const sideTxt = side ? (side === 'R' ? t(' (lado derecho)', ' (right side)') : t(' (lado izquierdo)', ' (left side)')) : t('', '')
        out.push({ kind: 'incomplete', ptr: `${base}/${r}`, text: t(`${c.label.es}${sideTxt.es}: falta completar`, `${c.label.en}${sideTxt.en}: incomplete`) })
        break
      }
    }
  }
  const vf = state.entries['/cranial_nerves/II/visual_fields/pattern']?.v
  if (typeof vf === 'string') {
    if (vf.startsWith('homonymous') && !state.entries['/cranial_nerves/II/visual_fields/hemifield'])
      out.push({ kind: 'incomplete', ptr: '/cranial_nerves/II/visual_fields/hemifield', text: t('Campos visuales: indica el hemicampo afectado', 'Visual fields: choose the affected hemifield') })
    if (['monocular_loss', 'central_scotoma', 'altitudinal_superior', 'altitudinal_inferior'].includes(vf) && !state.entries['/cranial_nerves/II/visual_fields/eye'])
      out.push({ kind: 'incomplete', ptr: '/cranial_nerves/II/visual_fields/eye', text: t('Campos visuales: indica el ojo afectado', 'Visual fields: choose the affected eye') })
  }
  return out
}

/** Non-blocking notes: unanswered proposals, then plausibility (03 §6.3). */
export function pendingWarning(state: ExamState): Txt | undefined {
  const np = state.pending.filter((p) => p.options.length > 0).length
  if (!np) return undefined
  return np === 1
    ? t('1 hallazgo sin graduar: se localizará sin él', '1 ungraded finding: it will be left out of localization')
    : t(`${np} hallazgos sin graduar: se localizará sin ellos`, `${np} ungraded findings: they will be left out of localization`)
}

/** Dictated and not used: what was said will not reach the engine. Louder than the plausibility notes. */
export function lostWarnings(state: ExamState): Txt[] {
  const out: Txt[] = []
  const pending = pendingWarning(state)
  if (pending) out.push(pending)
  const open = state.pending.filter((p) => !p.options.length && !isDenial(p)).length
  if (open) out.push(open === 1 ? t('1 dato dictado sin completar: se localizará sin él', '1 dictated item left incomplete: it will be left out of localization') : t(`${open} datos dictados sin completar: se localizará sin ellos`, `${open} dictated items left incomplete: they will be left out of localization`))
  const n = state.unparsed.length, said = state.unparsed.map((u) => `«${u.text}»`).slice(0, 3).join(', ') + (n > 3 ? '…' : '')
  if (n) out.push(n === 1 ? t(`No se ha entendido ${said}: se localizará sin ello`, `${said} was not understood: it will be left out of localization`) : t(`No se han entendido ${n} fragmentos (${said}): se localizará sin ellos`, `${n} fragments were not understood (${said}): they will be left out of localization`))
  return out
}

/** Non-blocking plausibility notes (03 §6.3). */
export function softWarnings(state: ExamState): Txt[] {
  const out: Txt[] = []
  const unconf = Object.values(state.entries).filter((e) => !e.ok).length
  if (unconf) out.push(unconf === 1 ? t('1 hallazgo sin confirmar se enviará tal cual', '1 unconfirmed finding will be sent as is') : t(`${unconf} hallazgos sin confirmar se enviarán tal cual`, `${unconf} unconfirmed findings will be sent as is`))
  const v = (p: string) => state.entries[p]?.v
  for (const s of ['L', 'R'] as const) {
    const sideTxt = s === 'R' ? t('lado derecho', 'right side') : t('lado izquierdo', 'left side')
    const clash = (clonus: string, dtr: string) => v(clonus) === 'sustained' && ['0', '1+'].includes(String(v(dtr)))
    if (clash(`/reflexes/clonus/ankle/${s}/state`, `/reflexes/deep_tendon/achilles/${s}`) || clash(`/reflexes/clonus/patellar/${s}/state`, `/reflexes/deep_tendon/patellar/${s}`))
      out.push(t(`Clonus sostenido con reflejo 0–1+ en el mismo lado (${sideTxt.es}): revisa ambos datos.`, `Sustained clonus with a 0–1+ reflex on the same side (${sideTxt.en}): check both findings.`))
  }
  return out
}

export const KNOWN_LEAVES = allLeaves
