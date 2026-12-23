// Evidence of the headline in the words of a bedside note (UI-F-22): one phrase per sign («Fuerza 3/5 en el brazo derecho»), not one per
// form field. Everything comes from the findings the engine says the hypothesis explains and their value in the exam.
import type { Locale } from '../catalog/types'
import { LOWER_DEFAULT, MODALITY_LABELS, MUSCLES, NERVE_LABELS, UPPER_DEFAULT, lookupLeaf } from '../catalog/catalog'
import { findingText, pointerLabel, valueText } from '../model/format'

export interface Evidence { text: string; ptrs: string[] }
type Side = 'L' | 'R'
type Sides = Side | 'B'
const ARM = new Set([...UPPER_DEFAULT, ...MUSCLES.filter((m) => m.more === 'shoulder' || m.more === 'hand').map((m) => m.id)])
const LEG = new Set([...LOWER_DEFAULT, ...MUSCLES.filter((m) => m.more === 'hip').map((m) => m.id)])
const ARM_DTR = new Set(['biceps', 'brachioradialis', 'triceps', 'finger_flexor'])
const APHASIA: Record<string, [string, string]> = {
  broca: ['Afasia de Broca', "Broca's aphasia"], wernicke: ['Afasia de Wernicke', "Wernicke's aphasia"], global: ['Afasia global', 'Global aphasia'], conduction: ['Afasia de conducción', 'Conduction aphasia'],
}
/** With fewer weak muscles than this the muscle is named: a foot drop is not «weakness of the leg». */
const LIMB_MIN = 3

const at = (o: any, ptr: string): any => ptr.split('/').slice(1).reduce((x, k) => x?.[k], o)
const sideOf = (p: string): Side | null => (/\/([LR])(\/|$)/.exec(p)?.[1] as Side | undefined) ?? null
const mrc = (v: string) => Number.parseInt(v, 10) + (v.endsWith('+') ? 0.3 : v.endsWith('-') ? -0.3 : 0)
const both = (s: Set<Side>): Sides => (s.size > 1 ? 'B' : [...s][0])
const limb = (which: 'arm' | 'leg' | 'side' | 'hemi', s: Sides, l: Locale): string => {
  const R = s === 'R'
  if (l === 'en') return s === 'B' ? { arm: 'both arms', leg: 'both legs', side: 'both sides', hemi: 'all four limbs' }[which] : `the ${R ? 'right' : 'left'} ${which === 'hemi' ? 'arm and leg' : which}`
  return s === 'B' ? { arm: 'ambos brazos', leg: 'ambas piernas', side: 'ambos lados', hemi: 'las cuatro extremidades' }[which] : { arm: `el brazo ${R ? 'derecho' : 'izquierdo'}`, leg: `la pierna ${R ? 'derecha' : 'izquierda'}`, side: `el lado ${R ? 'derecho' : 'izquierdo'}`, hemi: `el brazo y la pierna ${R ? 'derechos' : 'izquierdos'}` }[which]
}
const list = (xs: string[], l: Locale) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${l === 'es' ? 'y' : 'and'} ${xs[xs.length - 1]}`)
const word = (s: Sides, g: 'm' | 'f', l: Locale) => (l === 'en' ? { L: 'left', R: 'right', B: 'bilateral' }[s] : s === 'B' ? 'bilateral' : `${s === 'R' ? 'derech' : 'izquierd'}${g === 'm' ? 'o' : 'a'}`)

/** Evidence phrases in reading order: strength, Babinski, language, face, tone, reflexes, sensation, the rest. */
export function evidencePhrases(h: any, exam: any, l: Locale): Evidence[] {
  const es = l === 'es'
  const left = new Set<string>(h?.explains ?? [])
  const out: Evidence[] = []
  const take = (re: RegExp) => { const xs = [...left].filter((p) => re.test(p)); xs.forEach((p) => left.delete(p)); return xs }
  const push = (text: string, ptrs: string[]) => { if (text) out.push({ text, ptrs }) }

  // ---- strength: the weakest muscle of the limb
  const weak = take(/^\/motor\/groups\//).map((p) => ({ p, m: p.split('/')[3], s: sideOf(p)!, v: String(at(exam, p) ?? '') })).filter((x) => x.v)
  const limbs: { which: 'arm' | 'leg' | 'hemi'; s: Sides; v: string; ptrs: string[] }[] = []
  // A nerve, plexus or root lesion is read by its muscles, not by the whole limb.
  const focal = /nerve|plexus|root/.test(String(h?.level)) && weak.length <= 5
  if (!focal) for (const [which, set] of [['arm', ARM], ['leg', LEG]] as const) {
    const per = (['R', 'L'] as Side[]).map((s) => ({ s, xs: weak.filter((x) => set.has(x.m) && x.s === s) })).filter((x) => x.xs.length >= LIMB_MIN)
      .map((x) => ({ ...x, min: x.xs.reduce((a, b) => (mrc(b.v) < mrc(a.v) ? b : a)).v }))
    const say = (s: Sides, v: string, ptrs: string[]) => limbs.push({ which, s, v, ptrs })
    if (per.length === 2 && per[0].min === per[1].min) say('B', per[0].min, per.flatMap((x) => x.xs.map((y) => y.p)))
    else for (const x of per) say(x.s, x.min, x.xs.map((y) => y.p))
    for (const x of per) for (const y of x.xs) weak.splice(weak.indexOf(y), 1)
  }
  const [a0, a1] = limbs
  if (limbs.length === 2 && a0.which === 'arm' && a1.which === 'leg' && a0.s === a1.s && a0.v === a1.v) limbs.splice(0, 2, { which: 'hemi', s: a0.s, v: a0.v, ptrs: [...a0.ptrs, ...a1.ptrs] })
  for (const x of limbs) push(`${es ? 'Fuerza' : 'Strength'} ${x.v}/5 ${es ? 'en' : 'in'} ${limb(x.which, x.s, l)}`, x.ptrs)
  const byMuscle = new Map<string, typeof weak>()
  for (const x of weak) byMuscle.set(x.m, [...(byMuscle.get(x.m) ?? []), x])
  for (const xs of byMuscle.values()) {
    const name = lookupLeaf(xs[0].p)?.ref.field.label[l] ?? pointerLabel(xs[0].p, l)
    if (xs.length > 1 && xs[0].v === xs[1].v) push(`${name} ${xs[0].v}/5 (${es ? 'ambos lados' : 'both sides'})`, xs.map((x) => x.p))
    else for (const x of xs) push(`${name} ${x.v}/5 (${word(x.s, 'f', l)})`, [x.p])
  }

  // ---- plantar response
  const pl = take(/^\/reflexes\/plantar\//), ext = pl.filter((p) => { const v = at(exam, p); return (v?.response ?? v) === 'extensor' })
  if (ext.length) push(es ? `Babinski ${word(both(new Set(ext.map((p) => sideOf(p)!))), 'm', l)}` : `${word(both(new Set(ext.map((p) => sideOf(p)!))), 'm', l)} Babinski`.replace(/^./, (c) => c.toUpperCase()), ext)
  pl.filter((p) => !ext.includes(p)).forEach((p) => left.add(p))

  // ---- language
  const lang = take(/^\/mental_status\/language\/(fluency|comprehension|repetition|naming|aphasia_type)$/)
  if (lang.length) push((APHASIA[String(exam?.mental_status?.language?.aphasia_type)] ?? ['Afasia', 'Aphasia'])[es ? 0 : 1], lang)

  // ---- face: the forehead tells central from peripheral
  for (const s of ['R', 'L'] as Side[]) {
    const f = take(new RegExp(`^/cranial_nerves/VII/(lower_face|forehead|eye_closure)/${s}$`)); if (!f.length) continue
    const vii = exam?.cranial_nerves?.VII, brow = vii?.forehead?.[s], other = s === 'R' ? 'L' : 'R'
    if (vii?.lower_face?.[s] === 'weak' && brow === 'normal') push(es ? `Parálisis facial ${word(s, 'f', l)} con la frente respetada` : `${s === 'R' ? 'Right' : 'Left'} facial palsy sparing the forehead`, f)
    else if (vii?.lower_face?.[other] === 'weak' && left.has(`/cranial_nerves/VII/lower_face/${other}`)) f.forEach((p) => push(findingText(p, at(exam, p), l), [p]))
    else push(es ? `Parálisis facial ${word(s, 'f', l)}` : `${s === 'R' ? 'Right' : 'Left'} facial palsy`, f)
  }

  // ---- tone
  const tone = take(/^\/motor\/tone\//)
  for (const [val, a, b] of [['spastic', 'Espasticidad', 'Spasticity'], ['reduced', 'Tono flácido', 'Flaccid tone'], ['rigid_cogwheel', 'Rigidez en rueda dentada', 'Cogwheel rigidity'], ['rigid_leadpipe', 'Rigidez en tubo de plomo', 'Lead-pipe rigidity']]) {
    const of = (w: string) => tone.filter((p) => p.includes(`/${w}_limb/`) && at(exam, p) === val)
    const up = of('upper'), lo = of('lower'), sd = (xs: string[]) => both(new Set(xs.map((p) => sideOf(p)!)))
    const say = (w: 'arm' | 'leg' | 'hemi', xs: string[]) => { if (xs.length) push(`${es ? a : b} ${es ? 'en' : 'in'} ${limb(w, sd(xs), l)}`, xs) }
    if (up.length && lo.length && sd(up) === sd(lo)) say('hemi', [...up, ...lo]); else { say('arm', up); say('leg', lo) }
  }

  // ---- tendon reflexes, grouped by direction and limb
  const dtr = take(/^\/reflexes\/deep_tendon\//).map((p) => ({ p, r: p.split('/')[3], s: sideOf(p)!, v: String(at(exam, p) ?? '') })).filter((x) => x.v)
  for (const [test, a, b] of [[(v: string) => Number.parseInt(v, 10) > 2, 'Reflejos vivos', 'Brisk reflexes'], [(v: string) => Number.parseInt(v, 10) < 2, 'Reflejos disminuidos o abolidos', 'Reduced or absent reflexes']] as const) {
    const xs = dtr.filter((x) => test(x.v)); if (!xs.length) continue
    const sd = both(new Set(xs.map((x) => x.s))), names = new Set(xs.map((x) => x.r))
    if (names.size === 1) {
      const name = (lookupLeaf(xs[0].p)?.ref.field.label[l] ?? '').toLowerCase()
      push(es ? `Reflejo ${name} ${a === 'Reflejos vivos' ? 'vivo' : xs.every((x) => x.v === '0') ? 'abolido' : 'disminuido'} (${sd === 'B' ? 'ambos lados' : word(sd, 'm', l)})` : `${a === 'Reflejos vivos' ? 'Brisk' : 'Reduced'} ${name} reflex (${word(sd, 'm', l)})`, xs.map((x) => x.p)); continue
    }
    const arm = xs.some((x) => ARM_DTR.has(x.r)), leg = xs.some((x) => !ARM_DTR.has(x.r))
    push(`${es ? a : b} ${es ? 'en' : arm && leg ? 'on' : 'in'} ${limb(arm && leg ? 'side' : arm ? 'arm' : 'leg', sd, l)}`, xs.map((x) => x.p))
  }

  // ---- sensation: level first, then where, and the per-modality summary only when nothing says where
  const lvl = take(/^\/sensory\/level\//)
  if (lvl.length) push(`${es ? 'Nivel sensitivo' : 'Sensory level'} ${[...new Set(lvl.map((p) => String(at(exam, p))))].join(' / ')}`, lvl)
  const reg = take(/^\/sensory\/regions\//)
  const zonesOf = (s: Side) => {
    const xs = reg.filter((p) => sideOf(p) === s), z = [...new Set(xs.map((p) => p.split('/')[4]))].map((k) => NERVE_LABELS[k]?.[l] ?? k)
    return { s: s as Sides, xs, text: z.length > 3 ? `${z[0]}…${z[z.length - 1]}` : z.join(', ') }
  }
  const zr = zonesOf('R'), zl = zonesOf('L')
  for (const z of zr.text && zr.text === zl.text ? [{ s: 'B' as Sides, xs: [...zr.xs, ...zl.xs], text: zr.text }] : [zr, zl]) if (z.xs.length)
    push(`${es ? 'Sensibilidad alterada' : 'Abnormal sensation'} ${z.text} (${z.s === 'B' ? (es ? 'ambos lados' : 'both sides') : es ? `lado ${word(z.s, 'm', l)}` : `${word(z.s, 'm', l)} side`})`, z.xs)
  const sum = take(/^\/sensory\/overall\//)
  if (sum.length && !lvl.length && !reg.length) {
    const mods = sum.map((p) => (MODALITY_LABELS[p.split('/')[3]]?.[l] ?? '').toLowerCase()).filter(Boolean)
    push(es ? `Sensibilidad ${list(mods, l)} alterada` : `Abnormal ${list(mods, l)}`, sum)
  }
  for (const s of ['R', 'L'] as Side[]) {
    const xs = take(new RegExp(`^/cranial_nerves/V/sensation/.*/${s}$`)); if (!xs.length) continue
    push(`${es ? 'Sensibilidad de la cara alterada' : 'Abnormal facial sensation'} ${[...new Set(xs.map((p) => p.split('/')[5]))].join(', ')} (${es ? `lado ${word(s, 'm', l)}` : `${word(s, 'm', l)} side`})`, xs)
  }

  // ---- everything else keeps its form label; the same finding on both sides is one phrase
  const rest = new Map<string, { sides: Set<Side>; ptrs: string[] }>()
  for (const p of left) {
    const raw = at(exam, p), leaf = raw && typeof raw === 'object' && !Array.isArray(raw) ? ['pattern', 'type', 'state', 'response'].map((k) => `${p}/${k}`).find((x) => lookupLeaf(x) && at(exam, x) !== undefined) ?? p : p
    const v = at(exam, leaf), hit = lookupLeaf(leaf), fl = hit?.ref.field
    const name = /^\/cranial_nerves\/eom\/nystagmus/.test(p) ? (es ? 'Nistagmo' : 'Nystagmus')
      : !fl || v === undefined || typeof v === 'object' ? pointerLabel(p, l)
      : v === 'present' ? fl.label[l]
      : p.startsWith('/reflexes/superficial/') ? (es ? `Reflejo ${fl.label.es.toLowerCase()} ${valueText(fl, v, l).toLowerCase()}` : `${fl.label.en} reflex ${valueText(fl, v, l).toLowerCase()}`)
      : fl.dir && (v === 'L' || v === 'R') ? `${fl.label[l]}: ${es ? `hacia la ${word(v, 'f', l)}` : `to the ${word(v, 'f', l)}`}`
      : `${fl.label[l]}: ${valueText(fl, v, l).toLowerCase()}`
    if (!name) continue
    const g = rest.get(name) ?? { sides: new Set<Side>(), ptrs: [] }
    const s = hit?.side ?? sideOf(p); if (s) g.sides.add(s)
    g.ptrs.push(p); rest.set(name, g)
  }
  for (const [name, g] of rest) push(g.sides.size ? `${name} (${g.sides.size > 1 ? (es ? 'ambos lados' : 'both sides') : es ? `lado ${word([...g.sides][0], 'm', l)}` : `${word([...g.sides][0], 'm', l)} side`})` : name, g.ptrs)
  return out
}
