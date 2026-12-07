// Sentence-level pre-pass of the dictation: colloquial phrases, eponyms and syndromes from the catalog dictionary
// (SYNDROMES in catalog.ts, MedBot's lexicon included). Everything it reads is a PROPOSAL «sin confirmar»; it only writes the
// signs the entry defines. It takes the side from the nearest side word, lets a coordination share it, and asks when it has none.
import { SYNDROMES } from '../catalog/catalog'
import type { Preset, Txt } from '../catalog/types'
import { t } from '../catalog/values'
import { forceQuestion, gradeLabel as mrcGradeLabel, gradeOptions, presetPatches, presetSides, UNGRADED, ungradedLabel, type PresetSide } from '../model/presets'
import type { PendingOption } from '../model/types'
import { stripAccents } from './normalize'
import type { Finding, Question } from './parser'

type S = 'R' | 'L'
interface Compiled { preset: Preset; res: { re: RegExp; flip: boolean }[]; needs: RegExp[]; order: number }
let COMPILED: Compiled[] | null = null
function compiled(): Compiled[] {
  if (COMPILED) return COMPILED
  COMPILED = SYNDROMES.filter((p) => p.phrases?.length).map((preset, order) => ({
    preset, order,
    res: preset.phrases!.map((src) => ({ re: new RegExp(src, 'g'), flip: !!preset.flip?.includes(src) })),
    needs: (preset.needs ?? []).map((src) => new RegExp(src, 'g')),
  }))
  return COMPILED
}

const SIDE_WORD = /\b(derech[oa]s?|dcha?|izquierd[oa]s?|izqda?|right|left)\b/g
const sideOf = (w: string): S => (/^(d|right)/.test(w) ? 'R' : 'L')
const opposite = (s: S): S => (s === 'R' ? 'L' : 'R')
const NEGATOR = /(?:^|\s)(?:no|sin|niega|ausencia de|descarta|without)\s+(?:\w+\s+){0,2}$/
// «anosognosia ausente», «disfagia negativa»: the finding is denied right after the phrase.
const DENIED_AFTER = /^\s*(?:ausentes?|negativ[oa]s?|normal(?:es)?|no (?:presente|hay)|conservad[oa]s?)\b/
const FILLER_GAP = /^(?:\s|a|la|el|lo|lado|del|de|en|hacia|por|con|y)*$/

const sideLabel = (s: PresetSide): Txt => (s === 'both' ? t('Ambos lados', 'Both sides') : s === 'R' ? t('Derecho', 'Right') : t('Izquierdo', 'Left'))
const gradeLabel = (g: string): Txt => (/^[0-5]/.test(g) ? mrcGradeLabel(g) : { es: ({ partial: 'Parcial', complete: 'Completa', reduced: 'Disminuido', absent: 'Ausente', weak: 'Débil', hypo: 'Hipoestesia', anesthesia: 'Anestesia', present: 'Presente' } as Record<string, string>)[g] ?? g, en: g })

interface Match { start: number; end: number; c: Compiled; flip: boolean; own?: S; side?: S; sideSpan?: [number, number] }
export interface LexiconResult { findings: Finding[]; pending: Question[]; rest: string }

/** Reads the dictionary phrases of one sentence; returns what it understood and the text it did not consume. */
export function lexiconPass(raw: string, readsAlready: (full: string, start: number, end: number) => boolean = () => false): LexiconResult {
  const fold = stripAccents(raw)
  const none: LexiconResult = { findings: [], pending: [], rest: raw }
  if (fold.length !== raw.length) return none
  const low = fold.toLowerCase()
  // 1. Candidates, then the non-overlapping ones (earliest, longest, first listed).
  const cands: Match[] = []
  const blank: [number, number][] = []
  for (const c of compiled()) {
    const needSpans = c.needs.flatMap((n) => [...low.matchAll(n)].slice(0, 1).map((m) => [m.index!, m.index! + m[0].length] as [number, number]))
    if (c.needs.length && !needSpans.length) continue
    let used = false
    for (const { re, flip } of c.res) for (const m of low.matchAll(re)) {
      if (!m[0].length) continue
      // MedBot's generated entries only claim what the rules do not already read («afasia anómica» is a form option).
      const eponym = /^(mb_115|mb_116|mb_117|mb_118|mb_120|wallenberg|one_and_a_half)$/.test(c.preset.id)
      if (c.preset.id.startsWith('mb_') && !eponym && readsAlready(raw, m.index!, m.index! + m[0].length)) continue
      // «prueba/diapasón de Weber» is the tuning-fork test, not the midbrain eponym.
      if (c.preset.id === 'mb_115' && /\b(?:prueba|diapason|lateraliz|centrado|viii)\b/.test(low)) continue
      // «Paresia del III No/parcial/completa …» already names the field value: leave it to the catalog.
      if (c.preset.id === 'q_cn3' && /\b(?:no|none|parcial(?:es)?|completa|partial|complete|ausente)\b/.test(low)) continue
      cands.push({ start: m.index!, end: m.index! + m[0].length, c, flip })
      used = true
    }
    if (used) blank.push(...needSpans)
  }
  if (!cands.length) return none
  cands.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start) || a.c.order - b.c.order)
  const matches: Match[] = []
  const dropped: Match[] = []
  for (const m of cands) {
    if (matches.length && m.start < matches[matches.length - 1].end) continue
    const pieceStart = Math.max(low.lastIndexOf(',', m.start - 1), low.lastIndexOf(';', m.start - 1)) + 1
    // A denial before the phrase («sin disfagia») leaves the text to the rules; phrases that start with «no» carry their own.
    if (!/^no\b/.test(low.slice(m.start, m.start + 3)) && NEGATOR.test(low.slice(pieceStart, m.start))) { dropped.push(m); continue }
    if (DENIED_AFTER.test(low.slice(m.end))) { dropped.push(m); continue }
    matches.push(m)
  }
  if (!matches.length) return none
  // 2. Sides.
  const sideWords = [...low.matchAll(SIDE_WORD)].map((w) => ({ i: w.index!, end: w.index! + w[0].length, s: sideOf(w[0]) }))
  const pieceEnd = (i: number) => { const e = low.slice(i).search(/[,;]/); return e < 0 ? low.length : i + e }
  const pieceStartOf = (i: number) => Math.max(low.lastIndexOf(',', i - 1), low.lastIndexOf(';', i - 1)) + 1
  matches.forEach((m, k) => {
    if (!m.c.preset.sides) return
    const inside = sideWords.find((w) => w.i >= m.start && w.end <= m.end)
    if (inside) { m.own = inside.s; m.side = m.flip ? opposite(inside.s) : inside.s; return }
    const limit = Math.min(pieceEnd(m.end), matches[k + 1]?.start ?? low.length)
    const after = sideWords.find((w) => w.i >= m.end && w.end <= limit)
    if (after) { m.own = after.s; m.side = m.flip ? opposite(after.s) : after.s; if (FILLER_GAP.test(low.slice(m.end, after.i))) m.sideSpan = [m.end, after.end]; return }
    const lo = Math.max(pieceStartOf(m.start), matches[k - 1]?.end ?? 0)
    const before = [...sideWords].reverse().find((w) => w.end <= m.start && w.i >= lo)
    if (before) { m.own = before.s; m.side = m.flip ? opposite(before.s) : before.s; if (FILLER_GAP.test(low.slice(before.end, m.start))) m.sideSpan = [before.i, before.end] }
  })
  // A coordination shares its side: the nearest sided neighbour in the same comma piece, else the one side of the sentence.
  const sentenceSides = new Set(sideWords.map((w) => w.s))
  matches.forEach((m, k) => {
    if (m.side || !m.c.preset.sides) return
    const piece = pieceStartOf(m.start)
    const neighbour = [matches[k + 1], matches[k - 1]].find((n) => n && n.own && n.c.preset.sides && pieceStartOf(n.start) === piece)
    if (neighbour) { m.side = neighbour.own; return }
    if (sentenceSides.size === 1) m.side = [...sentenceSides][0]
  })
  // 3. Output.
  const findings: Finding[] = []
  const pending: Question[] = []
  for (const m of matches) {
    const p = m.c.preset
    const text = raw.slice(m.start, m.end)
    const sidesOpts: PresetSide[] = m.side ? [m.side] : presetSides(p).length ? presetSides(p) : ['R']
    const grades = p.grades && p.grades.length > 1 ? p.grades : undefined
    const need = [!m.side && p.sides ? 'side' : '', grades ? 'grade' : ''].filter(Boolean)
    const q = p.ask ?? p.label
    if (p.offers?.length) {
      const offers = p.offers.filter((o) => !m.side || Object.keys(o.values).some((ptr) => ptr.endsWith('/' + m.side) || ptr.includes('/' + m.side + '/')))
      const list = offers.length ? offers : p.offers
      if (list.length === 1) Object.entries(list[0].values).forEach(([ptr, v]) => findings.push({ ptr, v, raw: text }))
      else pending.push({ raw: text, question: q, options: list.map((o) => ({ label: o.label, patch: Object.entries(o.values).map(([ptr, v]) => ({ ptr, v })) })) })
      continue
    }
    if (!Object.keys(p.values).length) continue
    if (!need.length) { presetPatches(p, sidesOpts[0]).forEach((x) => findings.push({ ...x, raw: text })); continue }
    if (grades && m.side) {
      presetPatches(p, m.side, UNGRADED).forEach((x) => findings.push({ ...x, raw: text }))
      const force = forceQuestion(p, m.side, 'es')
      const forceEn = forceQuestion(p, m.side, 'en')
      const question = force && forceEn ? t(force.es, forceEn.en) : t(`${q.es}: ¿qué grado?`, `${q.en}: which grade?`)
      pending.push({ raw: text, question, options: gradeOptions(p, m.side) })
      continue
    }
    const options: PendingOption[] = sidesOpts.flatMap((sd) => {
      const base = (grades ?? [undefined]).map((g) => {
        const label = [p.sides && !m.side ? sideLabel(sd).es : '', g ? gradeLabel(g).es : ''].filter(Boolean).join(' · ')
        const labelEn = [p.sides && !m.side ? sideLabel(sd).en : '', g ? gradeLabel(g).en : ''].filter(Boolean).join(' · ')
        return { label: { es: label, en: labelEn }, patch: presetPatches(p, sd, g) }
      })
      if (grades?.some((g) => /^[0-5]/.test(g))) {
        const sl = sideLabel(sd)
        base.push({ label: { es: `${sl.es} · ${ungradedLabel.es}`, en: `${sl.en} · ${ungradedLabel.en}` }, patch: presetPatches(p, sd, UNGRADED) })
      }
      return base
    })
    const force = forceQuestion(p, m.side, 'es')
    const forceEn = forceQuestion(p, m.side, 'en')
    const what = need[0] === 'side' || need.length === 2 ? t('¿qué lado?', 'which side?') : undefined
    const question = force && forceEn
      ? (what ? t(`${force.es}: ${what.es}`, `${forceEn.en}: ${what.en}`) : t(force.es, forceEn.en))
      : t(`${q.es}: ${need.length === 2 ? '¿qué lado y qué grado?' : need[0] === 'side' ? '¿qué lado?' : '¿qué grado?'}`, `${q.en}: ${need.length === 2 ? 'which side and grade?' : need[0] === 'side' ? 'which side?' : 'which grade?'}`)
    pending.push({ raw: text, question, options })
  }
  // 4. Remainder: matched phrases, the side words they consumed and the extra conditions are blanked out.
  const chars = raw.split('')
  const wipe = ([a, b]: [number, number]) => { for (let i = a; i < b; i++) chars[i] = ' ' }
  matches.forEach((m) => { wipe([m.start, m.end]); if (m.sideSpan) wipe(m.sideSpan) })
  blank.forEach(wipe)
  const rest = chars.join('').replace(/\s+/g, ' ').replace(/(?:\s*[,;])+/g, (x) => (x.includes(';') ? ';' : ',')).replace(/^(?:[\s,;]|\b(?:y|e|pero|con|ademas|tambien)\b)+|(?:[\s,;]|\b(?:y|e|pero|con)\b)+$/gi, '').replace(/,\s*(?:y|e|pero)\s+(?=,|$)/g, '')
  return { findings, pending, rest }
}
