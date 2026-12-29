// Rules for the cranial nerves: pupils, eye movements, global cranial nerves, facial palsy and visual fields.
import { t } from '../../catalog/values'
import type { Patch, PendingOption } from '../../model/types'
import { negatedBefore } from '../negation'
import { NEG, NORMALWORD, SIDE_OPTS, sideTxt, meanings, type Rule, type Side } from './shared'

export const pupils: Rule = (s, si, o) => {
  let hit = false
  if (/\b(picnr|pirnc|pinr|pirl|pirla|perrla|perrl|pearl|perl)\b|pupilas isocoricas (y )?normorreactivas|pupils equal and reactive|pupilas iguales y reactivas/.test(s.low)) {
    const accommodation = /\b(perrla|pearl|pirla)\b/.test(s.low)
    for (const sd of ['R', 'L']) {
      o.add(`/cranial_nerves/pupils/size/${sd}`, 'normal', s.raw); o.add(`/cranial_nerves/pupils/light_reaction/${sd}`, 'brisk', s.raw)
      if (accommodation) o.add(`/cranial_nerves/pupils/accommodation/${sd}`, 'brisk', s.raw)
    }
    hit = true
  }
  const deniedPupil = negatedBefore(s.low, /\b(midriasis|miosis|mydria\w*|miotic\w*)/)
  if (deniedPupil) { o.ask(s.raw, t('Alteración pupilar negada: revisa el tamaño en el formulario', 'Pupil abnormality denied: check the size in the form'), []); hit = true }
  if (!deniedPupil && (/\bmidriasis\b|\bmydria/.test(s.low) || (/\bpupila/.test(s.low) && /(?<!no )\bdilatada/.test(s.low)))) { o.sided((sd) => [{ ptr: `/cranial_nerves/pupils/size/${sd}`, v: 'mydriatic' }], si, s.raw, t('Midriasis', 'Mydriasis')); hit = true }
  if (!deniedPupil && /\bmiosis\b|\bmiotic/.test(s.low)) { o.sided((sd) => [{ ptr: `/cranial_nerves/pupils/size/${sd}`, v: 'miotic' }], si, s.raw, t('Miosis', 'Miosis')); hit = true }
  if (/\barreactiva|\bno reactiva|\bnonreactive|\bfixed pupil/.test(s.low)) { o.sided((sd) => [{ ptr: `/cranial_nerves/pupils/light_reaction/${sd}`, v: 'nonreactive' }], si, s.raw, t('Pupila arreactiva', 'Non-reactive pupil')); hit = true }
  if (/\bptosis\b/.test(s.low)) {
    if (NEG.test(s.low)) o.sided((sd) => [{ ptr: `/cranial_nerves/eyelids/ptosis/${sd}`, v: 'none' }], si.sides ? si : { sides: ['R', 'L'] }, s.raw, t('Ptosis', 'Ptosis'))
    else {
      const sides = si.sides
      const opts = (v: string) => (sides ? [{ label: t(v === 'partial' ? 'Parcial' : 'Completa', v === 'partial' ? 'Partial' : 'Complete'), patch: sides.map((sd) => ({ ptr: `/cranial_nerves/eyelids/ptosis/${sd}`, v })) }] :
        SIDE_OPTS.map((so) => ({ label: t(`${v === 'partial' ? 'Parcial' : 'Completa'} · ${so.label.es}`, `${v === 'partial' ? 'Partial' : 'Complete'} · ${so.label.en}`), patch: so.sides.map((sd) => ({ ptr: `/cranial_nerves/eyelids/ptosis/${sd}`, v })) })))
      o.ask(s.raw, t('Ptosis: ¿parcial o completa?', 'Ptosis: partial or complete?'), [...opts('partial'), ...opts('complete')])
    }
    hit = true
  }
  return hit
}

export const eom: Rule = (s, si, o) => {
  let hit = false
  if (/\b(moe|moes)\b.*\b(conservad|normal|complet|sin alteraciones)|\beomi\b|\beoms? intact|\bfull eoms?\b|motilidad ocular (extrinseca|externa) (conservada|normal)/.test(s.low)) {
    for (const sd of ['R', 'L']) {
      o.add(`/cranial_nerves/eom/cn3_palsy/${sd}`, 'none', s.raw); o.add(`/cranial_nerves/eom/cn4_palsy/${sd}`, 'absent', s.raw); o.add(`/cranial_nerves/eom/cn6_palsy/${sd}`, 'none', s.raw)
    }
    hit = true
  }
  if (/\bnista[gn]m\w*|\bnystagmus\b/.test(s.low)) {
    if (/\b(sin|no)\s+(hay\s+)?(nista[gn]m\w*|nystagmus)|\bnista[gn]m\w* (ausente|negativo)\b/.test(s.low)) o.add('/cranial_nerves/eom/nystagmus/present', 'absent', s.raw)
    else {
      o.add('/cranial_nerves/eom/nystagmus/present', 'present', s.raw)
      if (/horizontal(?![- ]?rotatori)/.test(s.low)) o.add('/cranial_nerves/eom/nystagmus/type', 'horizontal', s.raw)
      else if (/rotatori|torsional/.test(s.low) && /horizontal/.test(s.low)) o.add('/cranial_nerves/eom/nystagmus/type', 'horizontal_torsional', s.raw)
      const fp = s.low.match(/fase rapida ((hacia |a )(la )?)?(derecha|izquierda)|beating (right|left)/)
      if (fp) o.add('/cranial_nerves/eom/nystagmus/fast_phase', /derecha|right/.test(fp[0]) ? 'R' : 'L', s.raw)
    }
    hit = true
  }
  if (/\bdiplopi\w*/.test(s.low)) {
    if (NEG.test(s.low)) o.add('/cranial_nerves/eom/diplopia', 'absent', s.raw)
    else o.ask(s.raw, t('Diplopía: ¿de qué tipo?', 'Diplopia: which type?'), (['binocular_horizontal', 'binocular_vertical', 'monocular'] as const).map((v) => ({ patch: [{ ptr: '/cranial_nerves/eom/diplopia', v }] })))
    hit = true
  }
  const dev = s.low.match(/desviacion (oculocefalica|conjugada)( de la mirada)?( hacia (la )?)?(derecha|izquierda)|gaze deviation (to the )?(right|left)/)
  if (dev) { o.add('/cranial_nerves/eom/gaze_deviation', /derecha|right/.test(dev[0]) ? 'R' : 'L', s.raw); hit = true }
  if (/\bino\b|internuclear/.test(s.low) && (/\bausente\b/.test(s.low) || negatedBefore(s.low, /\b(ino\b|oftalmoplejia|internuclear)/))) {
    o.sided((sd) => [{ ptr: `/cranial_nerves/eom/ino/${sd}`, v: 'absent' }], si.sides ? si : { sides: ['R', 'L'] }, s.raw, t('Oftalmoplejía internuclear ausente', 'No INO'))
    hit = true
  } else if (/\bino\b|internuclear/.test(s.low)) {
    o.ask(s.raw, t('Oftalmoplejía internuclear: ¿qué ojo no aduce?', 'Internuclear ophthalmoplegia: which eye fails to adduct?'),
      SIDE_OPTS.map((so) => ({ label: so.label, patch: so.sides.map((sd) => ({ ptr: `/cranial_nerves/eom/ino/${sd}`, v: 'present' })) })))
    hit = true
  }
  return hit
}

const CN_NORMAL: Patch[] = [
  { ptr: '/cranial_nerves/II/visual_fields/pattern', v: 'full' },
  ...(['R', 'L'] as const).flatMap((sd): Patch[] => [
    { ptr: `/cranial_nerves/pupils/size/${sd}`, v: 'normal' }, { ptr: `/cranial_nerves/pupils/light_reaction/${sd}`, v: 'brisk' },
    { ptr: `/cranial_nerves/eom/cn3_palsy/${sd}`, v: 'none' }, { ptr: `/cranial_nerves/eom/cn4_palsy/${sd}`, v: 'absent' }, { ptr: `/cranial_nerves/eom/cn6_palsy/${sd}`, v: 'none' },
    { ptr: `/cranial_nerves/VII/forehead/${sd}`, v: 'normal' }, { ptr: `/cranial_nerves/VII/eye_closure/${sd}`, v: 'normal' }, { ptr: `/cranial_nerves/VII/lower_face/${sd}`, v: 'normal' },
    { ptr: `/cranial_nerves/IX_X/palate_elevation/${sd}`, v: 'normal' },
  ]),
  { ptr: '/cranial_nerves/XII/deviation', v: 'none' },
]
export const cranialGlobal: Rule = (s, _si, o) => {
  const roman = /\b(II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\b|\b(II|I)\s*-\s*XII\b/.test(s.fold)
  const normal = NORMALWORD.test(s.low)
  const pp = /\bpares craneales\b|\bpares cran\b|\bcranial nerves\b|\bcns?\b(?= (ii|2)\b| intact| grossly)/.test(s.low)
  const ppcc = /\bppcc\b/.test(s.low), pc = /\bpc\b/.test(s.low)
  if (!pp && !ppcc && !pc) return false
  const opt: PendingOption = { label: t('Proponer pares craneales normales (II–XII)', 'Propose normal cranial nerves (II–XII)'), patch: CN_NORMAL }
  if (pp && normal) { CN_NORMAL.forEach((p) => o.add(p.ptr, p.v, s.raw)); return true }
  if ((ppcc || pc) && (roman || normal) && !/\b(analitica|tc|rm|eeg|ecg|rx|lcr|ecografia|puncion|perdida|sincope|caida|crisis)\b/.test(s.low)) {
    o.ask(s.raw, t(`«${ppcc ? 'PPCC' : 'PC'}»: ¿pares craneales normales?`, `“${ppcc ? 'PPCC' : 'PC'}”: normal cranial nerves?`), [opt], meanings(ppcc ? 'PPCC' : 'PC'))
    return true
  }
  if (ppcc || pc) { o.ask(s.raw, t(`«${ppcc ? 'PPCC' : 'PC'}»: abreviatura ambigua`, `“${ppcc ? 'PPCC' : 'PC'}”: ambiguous abbreviation`), [], meanings(ppcc ? 'PPCC' : 'PC')); return true }
  return false
}

export const facial: Rule = (s, si, o) => {
  if (/\b(facial (simetric|normal|conservad)|sin asimetria facial|cara simetrica)/.test(s.low)) {
    for (const sd of ['R', 'L']) for (const k of ['forehead', 'eye_closure', 'lower_face']) o.add(`/cranial_nerves/VII/${k}/${sd}`, 'normal', s.raw)
    return true
  }
  // The forehead decides: spared («frente normal», «respeta la frente») = central; involved («incluye / afecta / no arruga la frente») = peripheral.
  const facialCtx = /\bfacial\b|\bcomisura\b|\bhemicara\b|\bcara\b|\bboca\b|\bpfc\b|\bpfp\b/.test(s.low)
  const foreheadSpared = facialCtx && /\bfrente (normal|conservad[ao]|respetad[ao]|preservad[ao]|bien)\b|\b(respeta|respetando|conserva|preserva|sin afectar|no afecta|sin afectacion de)( a)? la frente\b|(?<!\bno )\b(puede|logra|consigue) (arrugar|mover|levantar) (bien )?la frente\b|(?<!\bno )\barruga (bien )?la frente\b/.test(s.low)
  const foreheadHit = facialCtx && /\b(incluye|incluyendo|incluida|afecta|afectando|compromete|con afectacion de)( a)? la frente\b|\bno (puede )?(arruga|arrugar|mueve|levanta|levantar)( bien)? la frente\b|\bfrente (afectada|debil|caida|paralizada)\b/.test(s.low)
  const central = (foreheadSpared && !foreheadHit) || /\bpfc\b|(paralisis|paresia) facial central|central facial|facial central/.test(s.low)
  const periph = (foreheadHit && !foreheadSpared) || /\bpfp\b|(paralisis|paresia) facial periferica|peripheral facial|(?<!fenomeno de |signo de |phenomenon )\bbell\b/.test(s.low)
  // «paresia/parálisis facial derecha» or «caída de comisura» without central/peripheral: never guess, offer both
  const generic = !central && !periph && /(paralisis|paresia|debilidad|asimetria) facial|facial (palsy|weakness)|caida (de la |de )?comisura|desviacion (de la |de )?comisura|(comisura|boca) (desviad|caid|torcid)\w+|(desviad|torcid)\w+ (la )?(comisura|boca)/.test(s.low)
  if (!central && !periph && !generic) return false
  if (negatedBefore(s.low, /\b(pfc|pfp|paralisis|paresia|debilidad|asimetria|caida|desviacion|facial|central facial|peripheral facial|\bbell\b)/)) { o.ask(s.raw, t('Parálisis facial negada: revisa el apartado VII', 'Facial palsy denied: check section VII'), []); return true }
  // «Comisura / boca desviada a la izquierda»: the mouth is pulled toward the healthy side, so the weak side is the opposite one.
  const deviated = /\b(desviacion|desviad[ao]s?|torcid[ao]s?)\b[^,.;]*\b(comisura|boca)\b|\b(comisura|boca)\b[^,.;]*\b(desviad[ao]s?|torcid[ao]s?)\b|\bdesviacion (de la |de )?(comisura|boca)\b/.test(s.low) && !/\bcaid[ao]s?\b/.test(s.low)
  const sides = deviated && si.sides?.length === 1 ? ([si.sides[0] === 'R' ? 'L' : 'R'] as Side[]) : si.sides ?? undefined
  const mk = (sd: Side, kind: 'central' | 'periph'): Patch[] => kind === 'central'
    ? [{ ptr: `/cranial_nerves/VII/lower_face/${sd}`, v: 'weak' }, { ptr: `/cranial_nerves/VII/forehead/${sd}`, v: 'normal' }, { ptr: `/cranial_nerves/VII/eye_closure/${sd}`, v: 'normal' }]
    : [{ ptr: `/cranial_nerves/VII/lower_face/${sd}`, v: 'weak' }, { ptr: `/cranial_nerves/VII/forehead/${sd}`, v: 'weak' }, { ptr: `/cranial_nerves/VII/eye_closure/${sd}`, v: 'weak' }]
  const kinds: ('central' | 'periph')[] = generic ? ['central', 'periph'] : [central ? 'central' : 'periph']
  const labelOf = (kind: 'central' | 'periph') => kind === 'central' ? t('Tercio inferior débil; frente y cierre ocular normales', 'Lower face weak; forehead and eye closure normal') : t('Frente, cierre ocular y tercio inferior débiles', 'Forehead, eye closure and lower face weak')
  const opts = kinds.flatMap((kind) => (sides ? [sides] : [['R'], ['L']] as Side[][]).map((ss) => ({ label: t(`${labelOf(kind).es} (${sideTxt(ss).es})`, `${labelOf(kind).en} (${sideTxt(ss).en})`), patch: ss.flatMap((sd) => mk(sd, kind)) })))
  o.ask(s.raw, t('Parálisis facial: confirma qué componentes están afectados', 'Facial palsy: confirm which components are affected'), opts, 'Indica si se mueve la frente, si cierra el ojo y si se mueve la boca.')
  return true
}

export const fields: Rule = (s, si, o) => {
  const hemi = /\bhemianop\w* homonim\w*|\bhomonymous hemianop\w*/.test(s.low)
  const quad = s.low.match(/\bcuadrantanop\w* (homonim\w* )?(superior|inferior)|\b(superior|inferior) (homonymous )?quadrantanop\w*/)
  const hh = s.fold.match(/\bHH(D|I)?\b/)
  if (/\b(campos visuales|campimetria|cv por confrontacion|visual fields|vfftc)\b/.test(s.low) && NORMALWORD.test(s.low) && !hemi && !quad) {
    o.add('/cranial_nerves/II/visual_fields/pattern', 'full', s.raw); return true
  }
  if ((hemi || quad) && negatedBefore(s.low, /\b(hemianop|cuadrantanop|quadrantanop|homonymous|superior|inferior)/)) { o.ask(s.raw, t('Defecto campimétrico negado: confirma los campos visuales', 'Field defect denied: confirm the visual fields'), [{ label: t('Campos normales', 'Full fields'), patch: [{ ptr: '/cranial_nerves/II/visual_fields/pattern', v: 'full' }] }]); return true }
  if (hemi || quad) {
    const pattern = hemi ? 'homonymous_hemianopia' : /superior/.test(quad![0]) ? 'homonymous_superior_quadrantanopia' : 'homonymous_inferior_quadrantanopia'
    const hf = si.sides?.length === 1 ? si.sides[0] : undefined
    if (hf) { o.add('/cranial_nerves/II/visual_fields/pattern', pattern, s.raw); o.add('/cranial_nerves/II/visual_fields/hemifield', hf, s.raw) }
    else o.ask(s.raw, t('Defecto homónimo: ¿qué hemicampo?', 'Homonymous defect: which hemifield?'),
      (['R', 'L'] as const).map((h) => ({ label: h === 'R' ? t('Hemicampo derecho', 'Right hemifield') : t('Hemicampo izquierdo', 'Left hemifield'), patch: [{ ptr: '/cranial_nerves/II/visual_fields/pattern', v: pattern }, { ptr: '/cranial_nerves/II/visual_fields/hemifield', v: h }] })))
    return true
  }
  if (hh) {
    const hf: Side | undefined = hh[1] === 'D' ? 'R' : hh[1] === 'I' ? 'L' : si.sides?.length === 1 ? si.sides[0] : undefined
    const visual = /\b(campo|visual|occipital|macular|ii)\b/.test(s.low)
    const opts: PendingOption[] = (hf ? [hf] : (['R', 'L'] as Side[])).map((h) => ({
      label: t(`Hemianopsia homónima, hemicampo ${h === 'R' ? 'derecho' : 'izquierdo'}`, `Homonymous hemianopia, ${h === 'R' ? 'right' : 'left'} hemifield`),
      patch: [{ ptr: '/cranial_nerves/II/visual_fields/pattern', v: 'homonymous_hemianopia' }, { ptr: '/cranial_nerves/II/visual_fields/hemifield', v: h }],
    }))
    // Level A: never resolved automatically; context only orders (hemianopia first if visual cues).
    o.ask(s.raw, t('«HH»: ¿hemianopsia homónima o hemihipoestesia? Si es hemihipoestesia, regístrala en Sensibilidad.', '“HH”: homonymous hemianopia or hemihypoaesthesia? If the latter, record it under Sensation.'), visual ? opts : opts, meanings('HH'))
    return true
  }
  return false
}
