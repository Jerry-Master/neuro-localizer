// Evidence of the headline in the words of a bedside note (UI-F-22): one phrase per sign («Fuerza 3/5 en el brazo derecho»), not one per
// form field. Everything comes from the findings the engine says the hypothesis explains and their value in the exam.
import type { Locale } from '../catalog/types'
import { LOWER_DEFAULT, MODALITY_LABELS, MUSCLES, NERVE_LABELS, UPPER_DEFAULT, lookupLeaf } from '../catalog/catalog'
import { fieldName, findingText, pointerLabel, valueText } from '../model/format'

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
    const weakAt = (k: string) => at(exam, `/cranial_nerves/VII/${k}/${s}`) === 'weak'
    // explained because it is normal (a spared forehead), or only the eyelids: say the finding itself, never a palsy nobody recorded
    if (!weakAt('lower_face') && !weakAt('forehead')) { f.forEach((p) => push(findingText(p, at(exam, p), l), [p])); continue }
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
    // Both sides are one phrase only when the same reflexes are altered on each: a crossed or uneven pattern is told side by side.
    const key = (s: Side) => [...new Set(xs.filter((x) => x.s === s).map((x) => x.r))].sort().join()
    const groups: { sd: Sides; ys: typeof xs }[] = key('R') === key('L') ? [{ sd: 'B', ys: xs }] : (['R', 'L'] as Side[]).map((s) => ({ sd: s as Sides, ys: xs.filter((x) => x.s === s) })).filter((g) => g.ys.length)
    for (const { sd, ys } of groups) {
      if (new Set(ys.map((x) => x.r)).size === 1) {
        const name = (lookupLeaf(ys[0].p)?.ref.field.label[l] ?? '').toLowerCase()
        push(es ? `Reflejo ${name} ${a === 'Reflejos vivos' ? 'vivo' : ys.every((x) => x.v === '0') ? 'abolido' : 'disminuido'} (${sd === 'B' ? 'ambos lados' : word(sd, 'm', l)})` : `${a === 'Reflejos vivos' ? 'Brisk' : 'Reduced'} ${name} reflex (${word(sd, 'm', l)})`, ys.map((x) => x.p)); continue
      }
      const arm = ys.some((x) => ARM_DTR.has(x.r)), leg = ys.some((x) => !ARM_DTR.has(x.r))
      push(`${es ? a : b} ${es ? 'en' : arm && leg ? 'on' : 'in'} ${limb(arm && leg ? 'side' : arm ? 'arm' : 'leg', sd, l)}`, ys.map((x) => x.p))
    }
  }
  // ---- sensation: level first, then where, then the modalities neither of them says; always with the modality
  const modName = (m: string) => (MODALITY_LABELS[m]?.[l] ?? '').toLowerCase()
  const said = new Set<string>()
  const order = Object.keys(MODALITY_LABELS)
  const mods = (ms: Iterable<string>) => { const xs = [...new Set(ms)].sort((a, b) => order.indexOf(a) - order.indexOf(b)); xs.forEach((m) => said.add(m)); return list(xs.map(modName).filter(Boolean), l) }
  const lvl = take(/^\/sensory\/level\//), lvBy = new Map<string, string[]>()
  for (const p of lvl) lvBy.set(p.split('/')[3], [...(lvBy.get(p.split('/')[3]) ?? []), p])
  const sameLevel = new Map<string, { ms: string[]; ptrs: string[] }>()
  for (const [m, ps] of lvBy) { const v = [...new Set(ps.map((p) => String(at(exam, p))))].join(' / '), g = sameLevel.get(v) ?? { ms: [], ptrs: [] }; g.ms.push(m); g.ptrs.push(...ps); sameLevel.set(v, g) }
  for (const [v, g] of sameLevel) push(es ? `Nivel sensitivo ${v} (${mods(g.ms)})` : `Sensory level ${v} (${mods(g.ms)})`, g.ptrs)
  // regions: one phrase per side and set of modalities, so «touch in C6, pain in T4» is not merged into one
  const zones = new Map<string, { z: string; ms: string[]; s: Side; ptrs: string[] }>()
  for (const p of take(/^\/sensory\/regions\//)) {
    const [, , , m, k] = p.split('/'), s = sideOf(p); if (!s) { left.add(p); continue }
    const g = zones.get(`${k}/${s}`) ?? { z: NERVE_LABELS[k]?.[l] ?? k, ms: [], s, ptrs: [] }
    g.ms.push(m); g.ptrs.push(p); zones.set(`${k}/${s}`, g)
  }
  const bySet = new Map<string, { zs: string[]; ms: string[]; s: Sides; ptrs: string[] }>()
  for (const g of zones.values()) {
    const k = `${g.s}|${[...g.ms].sort().join()}`, x = bySet.get(k) ?? { zs: [], ms: g.ms, s: g.s as Sides, ptrs: [] }
    x.zs.push(g.z); x.ptrs.push(...g.ptrs); bySet.set(k, x)
  }
  for (const [k, x] of [...bySet]) {
    const twin = k.startsWith('R|') ? bySet.get(`L${k.slice(1)}`) : undefined
    if (twin && twin.zs.join() === x.zs.join()) { x.s = 'B'; x.ptrs.push(...twin.ptrs); bySet.delete(`L${k.slice(1)}`) }
  }
  for (const x of bySet.values()) {
    const z = x.zs.length > 3 ? `${x.zs[0]}…${x.zs[x.zs.length - 1]}` : x.zs.join(', ')
    push(`${es ? `Sensibilidad ${mods(x.ms)} alterada` : `Abnormal ${mods(x.ms)}`} ${z} (${x.s === 'B' ? (es ? 'ambos lados' : 'both sides') : es ? `lado ${word(x.s, 'm', l)}` : `${word(x.s, 'm', l)} side`})`, x.ptrs)
  }
  const sum = take(/^\/sensory\/overall\//), okay = sum.filter((p) => at(exam, p) === 'normal'), bad = sum.filter((p) => !okay.includes(p))
  const fresh = bad.filter((p) => !said.has(p.split('/')[3])), old = bad.filter((p) => !fresh.includes(p))
  if (fresh.length) push(es ? `Sensibilidad ${mods(fresh.map((p) => p.split('/')[3]))} alterada` : `Abnormal ${mods(fresh.map((p) => p.split('/')[3]))}`, fresh)
  // the summary of a modality already told by its level or region adds its pointer to that phrase, not a new one
  if (old.length) out.find((x) => x.ptrs.some((p) => /^\/sensory\/(level|regions)\//.test(p)))?.ptrs.push(...old)
  if (okay.length) push(es ? `Sensibilidad ${list(okay.map((p) => modName(p.split('/')[3])), l)} normal` : `Normal ${list(okay.map((p) => modName(p.split('/')[3])), l)}`, okay)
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
      : v === 'present' ? fieldName(fl, l)
      : p.startsWith('/reflexes/superficial/') ? (es ? `Reflejo ${fl.label.es.toLowerCase()} ${valueText(fl, v, l).toLowerCase()}` : `${fl.label.en} reflex ${valueText(fl, v, l).toLowerCase()}`)
      // M-R4-05: «Hacia D» / «Hacia I» is a form abbreviation: in a sentence, «hacia la derecha» (gaze palsy, nystagmus…)
      : (fl.dir || /^Hacia [DI]$/.test(valueText(fl, v, 'es'))) && (v === 'L' || v === 'R') ? `${fl.label[l]}: ${es ? `hacia la ${word(v, 'f', l)}` : `to the ${word(v, 'f', l)}`}`
      : `${fieldName(fl, l)}: ${valueText(fl, v, l).toLowerCase()}`
    if (!name) continue
    const g = rest.get(name) ?? { sides: new Set<Side>(), ptrs: [] }
    const s = hit?.side ?? sideOf(p); if (s) g.sides.add(s)
    g.ptrs.push(p); rest.set(name, g)
  }
  for (const [name, g] of rest) push(g.sides.size ? `${name} (${g.sides.size > 1 ? (es ? 'ambos lados' : 'both sides') : es ? `lado ${word([...g.sides][0], 'm', l)}` : `${word([...g.sides][0], 'm', l)} side`})` : name, g.ptrs)
  return out
}
