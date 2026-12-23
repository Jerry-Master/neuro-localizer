// Rows of the evolution table: one clinical line per sign, not one per form field (the arm has 6 muscles, the doctor reads
// «Fuerza del brazo derecho 3/5»). Direction and alerts come from the engine (evolution.changes / flags): never recomputed here.
import type { Direction, Evolution } from '../../../algo/src/index.ts'
import { FIELDS, lookupLeaf, LOWER_DEFAULT, MUSCLES, SECTIONS, UPPER_DEFAULT } from '../catalog/catalog'
import type { Field, Locale, Txt, Value } from '../catalog/types'
import { evo, type EvoKey } from '../i18n/evo'
import { optionLabel, valueState } from './format'
import type { Dated } from './series'

export interface Cell { text: string; abnormal: boolean; /** pre-filled by the form: the engine reads it as not examined */ isDefault: boolean; dir?: Direction; from?: string; empty: boolean }
export interface Row { id: string; section: string; sectionTitle: string; label: string; ptrs: string[]; cells: Cell[]; chips: { code: string; index: number; expected: boolean }[] }

const isArm = new Set<string>([...UPPER_DEFAULT, ...MUSCLES.filter((m) => m.more === 'shoulder' || m.more === 'hand').map((m) => m.id)])
const isLeg = new Set<string>([...LOWER_DEFAULT, ...MUSCLES.filter((m) => m.more === 'hip').map((m) => m.id)])
type Side = 'L' | 'R'
const SIDE_WORD: Record<Side, Txt> = { R: { es: 'derecho', en: 'right' }, L: { es: 'izquierdo', en: 'left' } }
const PLANTAR: Record<string, Txt> = { flexor: { es: 'Flexora', en: 'Flexor' }, extensor: { es: 'Extensora', en: 'Extensor' }, mute: { es: 'Muda', en: 'Mute' } }
/** With fewer altered muscles than this in a limb the row names the muscle (a foot drop is not «leg strength»). */
const LIMB_MIN = 3
type Atom = { kind: string; side?: Side; section: string; order: number; ptrs: string[]; fl: Field }
/** Reading order of the table: strength and reflexes first, as in the bedside note. */
const SECTION_ORDER = ['motor', 'reflexes', 'sensory', 'coordination', 'gait', 'sphincters', 'mental', 'cognition', 'cranial', 'fatigability', 'meningeal']
const ORDER = new Map(FIELDS.map((r, i) => [r.field, i]))

const limbOf = (mus: string) => (isArm.has(mus) ? 'arm' : isLeg.has(mus) ? 'leg' : 'neck')
function atomKey(ptr: string, wholeLimb: Set<string>): { key: string; kind: string; side?: Side } | null {
  const hit = lookupLeaf(ptr); if (!hit || hit.ref.field.control === 'hidden') return null
  const side = hit.side
  const mus = /^\/motor\/groups\/([^/]+)\//.exec(ptr)?.[1]
  if (mus) { const k = limbOf(mus); if (wholeLimb.has(`${k}:${side}`)) return { key: `mrc:${k}:${side}`, kind: `mrc:${k}`, side }; return { key: ptr, kind: `mrc.one:${mus}`, side } }
  if (/^\/mental_status\/language\/(fluency|comprehension|repetition|naming|reading|writing|aphasia_type)$/.test(ptr)) return { key: 'language', kind: 'language' }
  return { key: ptr, kind: hit.ref.field.ptr, side }
}
const mrcNum = (v: Value) => Number.parseInt(String(v), 10) + (String(v).endsWith('+') ? 0.3 : String(v).endsWith('-') ? -0.3 : 0)
const isAbn = (fl: Field, v: Value) => { const s = valueState(fl, v); return s === 'mild' || s === 'severe' }
const RANK: Direction[] = ['worse', 'expected', 'better', 'changed', 'first']

function cellOf(a: Atom, d: Dated, l: Locale): Cell {
  const got = a.ptrs.map((p) => ({ p, e: d.state.entries[p], fl: lookupLeaf(p)!.ref.field })).filter((x) => x.e)
  if (!got.length) return { text: evo('unexplored', l), abnormal: false, isDefault: false, empty: true }
  const abn = got.filter((x) => isAbn(x.fl, x.e.v))
  const isDefault = got.every((x) => x.e.src === 'default')
  if (a.kind.startsWith('mrc')) {
    const w = got.reduce((x, y) => (mrcNum(y.e.v) < mrcNum(x.e.v) ? y : x))
    return { text: `${w.e.v}/5`, abnormal: abn.length > 0, isDefault, empty: false }
  }
  if (a.kind === 'language') return { text: evo(abn.length ? 'val.aphasia' : 'val.normal', l), abnormal: abn.length > 0, isDefault, empty: false }
  const x = got[0]
  const text = a.kind.startsWith('/reflexes/plantar/') && PLANTAR[String(x.e.v)] ? PLANTAR[String(x.e.v)][l] : x.fl.control === 'dtr' ? String(x.e.v) : a.kind.startsWith('/motor/tone/') && x.e.v === 'reduced' ? evo('val.flaccid', l) : optionLabel(x.fl, x.e.v, l)
  return { text, abnormal: abn.length > 0, isDefault, empty: false }
}

/** Engine pointers can be whole objects (/reflexes/plantar/R); form leaves hang from them. */
const covers = (enginePtr: string, leaf: string) => leaf === enginePtr || leaf.startsWith(enginePtr + '/')

export function evolutionRows(exams: Dated[], ev: Evolution | null, l: Locale): Row[] {
  const atoms = new Map<string, Atom>()
  const altered = new Set<string>()
  const weak = new Map<string, Set<string>>()
  for (const d of exams) for (const [p, e] of Object.entries(d.state.entries)) {
    const m = /^\/motor\/groups\/([^/]+)\/([LR])$/.exec(p), hit = lookupLeaf(p)
    if (m && hit && e.src !== 'default' && isAbn(hit.ref.field, e.v)) { const k = `${limbOf(m[1])}:${m[2]}`; weak.set(k, (weak.get(k) ?? new Set()).add(m[1])) }
  }
  const wholeLimb = new Set([...weak].filter(([, v]) => v.size >= LIMB_MIN).map(([k]) => k))
  for (const d of exams) for (const [p, e] of Object.entries(d.state.entries)) {
    const k = atomKey(p, wholeLimb), hit = lookupLeaf(p); if (!k || !hit) continue
    const a = atoms.get(k.key) ?? { kind: k.kind, side: k.side, section: hit.ref.section.id, order: ORDER.get(hit.ref.field)!, ptrs: [], fl: hit.ref.field }
    if (!a.ptrs.includes(p)) a.ptrs.push(p)
    a.order = Math.min(a.order, ORDER.get(hit.ref.field)!)
    atoms.set(k.key, a)
    // A summary the form derived by itself (src default) is not a sign the doctor marked.
    if (isAbn(hit.ref.field, e.v) && e.src !== 'default') altered.add(k.key)
  }
  // The per-modality summary says nothing new next to a level, a region or a pattern (same rule as the section tiles).
  if ([...altered].some((k) => k.startsWith('/sensory/') && !k.startsWith('/sensory/overall/'))) for (const k of [...altered]) if (k.startsWith('/sensory/overall/')) altered.delete(k)
  type Draft = Row & { kind: string; side?: Side; order: number; sig: string }
  const drafts: Draft[] = []
  for (const [key, a] of atoms) {
    if (!altered.has(key)) continue
    const cells = exams.map((d, i) => {
      const c = cellOf(a, d, l)
      const hits = (ev?.changes ?? []).filter((x) => x.index === i && a.ptrs.some((p) => covers(x.pointer, p)))
      const dir = RANK.find((r) => hits.some((h) => h.direction === r))
      return dir && !c.empty ? { ...c, dir } : c
    })
    cells.forEach((c, i) => { if (c.dir && c.dir !== 'first') { const prev = cells.slice(0, i).reverse().find((x) => !x.empty); if (prev && prev.text !== c.text) c.from = prev.text } })
    const chips = [
      ...(ev?.flags ?? []).filter((f) => f.pointers.some((fp) => a.ptrs.some((p) => covers(fp, p)))).map((f) => ({ code: f.code as string, index: f.index, expected: false })),
      ...(ev?.changes ?? []).filter((x) => x.code && a.ptrs.some((p) => covers(x.pointer, p))).map((x) => ({ code: x.code as string, index: x.index, expected: true })),
    ].filter((c, i, xs) => xs.findIndex((y) => y.code === c.code && y.index === c.index) === i)
    drafts.push({ id: key, section: a.section, sectionTitle: SECTIONS.find((s) => s.id === a.section)!.title[l], label: '', ptrs: a.ptrs, cells, chips, kind: a.kind, side: a.side, order: a.order,
      sig: JSON.stringify([cells, chips]) })
  }
  drafts.sort((a, b) => SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section) || a.order - b.order || (a.side === 'R' ? -1 : 1))
  // Same course on both sides → one row.
  const rows: (Draft & { both?: boolean; sideReflexes?: boolean })[] = []
  for (const d of drafts) {
    const twin = d.side && rows.find((r) => r.kind === d.kind && r.side && r.side !== d.side && !r.both && r.sig === d.sig)
    if (twin) { twin.both = true; twin.ptrs = [...twin.ptrs, ...d.ptrs] } else rows.push(d)
  }
  // Every altered tendon reflex of one side with the same course → «Reflejos del lado derecho».
  for (const s of ['R', 'L'] as const) {
    const mine = rows.filter((r) => r.kind.startsWith('/reflexes/deep_tendon/') && r.side === s && !r.both)
    if (mine.length < 3 || new Set(mine.map((r) => r.sig)).size > 1) continue
    mine[0].sideReflexes = true; mine[0].ptrs = mine.flatMap((r) => r.ptrs); mine[0].id = `dtr:${s}`
    for (const r of mine.slice(1)) rows.splice(rows.indexOf(r), 1)
  }
  return rows.map(({ kind, side, both, sideReflexes, sig: _s, order: _o, ...r }) => ({ ...r, id: both ? `${r.id}+` : r.id, label: labelOf(kind, side, !!both, !!sideReflexes, r.ptrs[0], l) }))
}

function labelOf(kind: string, side: Side | undefined, both: boolean, sideReflexes: boolean, ptr: string, l: Locale): string {
  const w = side ? SIDE_WORD[side][l] : ''
  const fem = (s: string) => (l === 'es' ? s.replace(/o$/, 'a') : s)
  const put = (k: EvoKey, sd: string) => (l === 'es' ? `${evo(k, l)} ${sd}` : `${sd.charAt(0).toUpperCase()}${sd.slice(1)} ${evo(k, l).toLowerCase()}`)
  if (sideReflexes) return `${evo('row.reflexSide', l)} ${w}${l === 'en' ? ' side' : ''}`
  if (kind === 'mrc:arm') return both ? evo('row.arms', l) : `${put('row.arm', w)} (MRC)`
  if (kind === 'mrc:leg') return both ? evo('row.legs', l) : `${put('row.leg', fem(w))} (MRC)`
  if (kind === 'mrc:neck') return evo('row.neck', l)
  if (kind === 'language') return evo('row.language', l)
  if (kind === '/motor/tone/upper_limb/{S}') return both ? evo('row.toneU', l) : put('row.toneu', w)
  if (kind === '/motor/tone/lower_limb/{S}') return both ? evo('row.toneL', l) : put('row.tonel', fem(w))
  const fl = lookupLeaf(ptr)!.ref.field
  const base = kind.startsWith('/reflexes/deep_tendon/') ? (l === 'es' ? `${evo('row.reflex', l)} ${fl.label.es.toLowerCase()}` : `${fl.label.en} reflex`) : fl.label[l]
  if (both) return `${base} ${evo('both', l)}`
  if (!side) return base
  if (kind.startsWith('/reflexes/plantar/')) return l === 'es' ? `${base} ${fem(w)}` : `${base}, ${w}`
  return l === 'es' && kind.startsWith('/reflexes/deep_tendon/') ? `${base} ${w}` : `${base} · ${w}`
}

export const isChanged = (r: Row, i: number) => !!r.cells[i]?.dir
export const countAltered = (rows: Row[], i: number) => rows.filter((r) => r.cells[i]?.abnormal && !r.cells[i].isDefault).length
export const countWorse = (rows: Row[], i: number) => rows.filter((r) => r.cells[i]?.dir === 'worse').length
