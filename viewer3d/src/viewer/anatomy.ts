// Anatomical knowledge for the viewer (NeuroLoc v3): exploded-view groups, functional units (what a tap selects),
// pathways (what «show the whole pathway» selects), schematic flags and short clinical blurbs for the inspector.
// Blurbs are standard textbook localization facts written for orientation; they are PENDING clinical review like the rules.

/** Desikan parcel → lobe (exploded view separates lobes like 3D-brain teaching apps). */
const LOBE: Record<string, string> = {
  superiorfrontal: 'frontal', rostralmiddlefrontal: 'frontal', caudalmiddlefrontal: 'frontal', parsopercularis: 'frontal', parstriangularis: 'frontal',
  parsorbitalis: 'frontal', lateralorbitofrontal: 'frontal', medialorbitofrontal: 'frontal', precentral: 'frontal', paracentral: 'frontal', frontalpole: 'frontal',
  superiorparietal: 'parietal', inferiorparietal: 'parietal', supramarginal: 'parietal', postcentral: 'parietal', precuneus: 'parietal',
  superiortemporal: 'temporal', middletemporal: 'temporal', inferiortemporal: 'temporal', bankssts: 'temporal', fusiform: 'temporal', transversetemporal: 'temporal',
  entorhinal: 'temporal', temporalpole: 'temporal', parahippocampal: 'temporal',
  lateraloccipital: 'occipital', lingual: 'occipital', cuneus: 'occipital', pericalcarine: 'occipital',
  rostralanteriorcingulate: 'limbic', caudalanteriorcingulate: 'limbic', posteriorcingulate: 'limbic', isthmuscingulate: 'limbic', insula: 'insula',
}
export const lobeOf = (id: string) => { const m = id.match(/^ctx\.(l|r)\.(.+)$/); return m ? LOBE[m[2]] ?? null : null }

/** Group key used by the exploded view: structures in one group move together. */
export function explodeGroup(id: string): string {
  const [dom, a, b] = id.split('.')
  if (dom === 'ctx') return `ctx.${a}.${lobeOf(id) ?? 'other'}`
  if (dom === 'sub') return `sub.${a}.${b === 'lateral_geniculate' ? 'thalamus' : b}`
  if (dom === 'wm') return b?.startsWith('internal_capsule') ? `wm.${a}.capsule` : b?.startsWith('optic') ? `vis.${a}` : `wm.${a}.${b}`
  if (dom === 'cb') return a === 'm' ? 'cb.vermis' : `cb.${a}`
  if (dom === 'bs') return `bs.${a}`
  if (dom === 'cn') return a === '2' ? 'vis.m' : 'bs.cn'
  if (dom === 'sc') return 'sc'
  if (dom === 'pns') return 'pns'
  if (dom === 'terr') return 'terr'
  if (dom === 'vasc') return 'vasc'
  return dom
}
/** Groups that never move (whole-body / vascular context). */
export const FIXED_GROUPS = new Set(['pns', 'vasc', 'terr'])

/** Structures drawn as schematic geometry (no registered anatomical source). */
export const isSchematic = (id: string) =>
  id.startsWith('pns.') || /optic_radiation|corona_radiata|dentate_nucleus/.test(id) || id.startsWith('cn.1.') || /^sub\.[lr]\.(vpl|vpm|subthalamic)/.test(id)

const LEVELS = [...'12345678'].map((n) => `c${n}`).concat([...Array(12)].map((_, i) => `t${i + 1}`), [...'12345'].map((n) => `l${n}`), [...'12345'].map((n) => `s${n}`), ['co1'])

/** What one tap selects: the whole functional unit, not one fragment (one level of one tract, one piece of a nerve). */
export function functionalUnit(id: string, all: Iterable<string>): string[] {
  const ids = [...all]
  let m = id.match(/^sc\.([a-z0-9]+)\.(l|r|m)\.(.+)$/)
  if (m && m[3] !== 'hemicord' && m[3] !== 'cord') return ids.filter((x) => new RegExp(`^sc\\.[a-z0-9]+\\.${m![2]}\\.${m![3]}$`).test(x))
  m = id.match(/^bs\.[a-z]+\.(l|r|m)\.(.+)$/)
  if (m && /tract|lemniscus|fasciculus|peduncle|sympathetic/.test(m[2])) return ids.filter((x) => new RegExp(`^bs\\.[a-z]+\\.${m![1]}\\.${m![2]}$`).test(x))
  m = id.match(/^pns\.(brachial|lumbosacral)\.(l|r)\.([a-z_]+)(\..+)?$/)
  if (m && !m[3].startsWith('root_')) return ids.filter((x) => x === `pns.${m![1]}.${m![2]}.${m![3]}` || x.startsWith(`pns.${m![1]}.${m![2]}.${m![3]}.`))
  if (/^wm\.(l|r)\.internal_capsule/.test(id)) return [id]
  if (/^cb\.(l|r)\.hemisphere$/.test(id)) return ids.filter((x) => x === id || x === id.replace('hemisphere', 'dentate_nucleus'))
  return [id]
}

export type PathwayKey = 'corticospinal' | 'dcml' | 'spinothalamic' | 'visual' | 'nerve' | 'gaze' | 'trigeminal' | 'rubrospinal' | 'vestibulospinal'
const opp = (s: string) => (s === 'l' ? 'r' : 'l')
/** «Show the whole pathway»: every renderable structure along the pathway the selected structure belongs to, in the order
 *  the signal travels (0.4.0: the viewer draws a line through them in this order; see pathStations). */
export function pathwayOf(id: string, all: Iterable<string>): { key: PathwayKey; side: string; ids: string[]; line?: false } | null {
  const ids = [...all]; const pick = (re: RegExp) => ids.filter((x) => re.test(x))
  let m: RegExpMatchArray | null
  // corticospinal: precentral + corona radiata + posterior limb + brainstem CST (same side) → pyramidal decussation →
  // lateral CST in the opposite cord; the anterior CST (≈10 %) descends uncrossed, on the cortex side.
  if ((m = id.match(/^(?:ctx\.(l|r)\.(?:precentral|paracentral)|wm\.(l|r)\.(?:corona_radiata|internal_capsule_posterior_limb)|bs\.[a-z]+\.(l|r)\.(?:corticospinal_tract|cerebral_peduncle)|sc\.[a-z0-9]+\.(l|r)\.lateral_corticospinal|sc\.[a-z0-9]+\.(l|r)\.anterior_corticospinal)$/))) {
    const s = m[4] ? opp(m[4]) : (m[1] ?? m[2] ?? m[3] ?? m[5])!   // cortex side
    const cord = m[5] ? pick(new RegExp(`^sc\\.[a-z0-9]+\\.${s}\\.anterior_corticospinal$`)) : pick(new RegExp(`^sc\\.[a-z0-9]+\\.${opp(s)}\\.lateral_corticospinal$`))
    return { key: 'corticospinal', side: s, ids: [...pick(new RegExp(`^ctx\\.${s}\\.precentral$`)), ...pick(new RegExp(`^wm\\.${s}\\.(corona_radiata|internal_capsule_posterior_limb)$`)),
      ...pick(new RegExp(`^bs\\.midbrain\\.${s}\\.(corticospinal_tract|cerebral_peduncle)$`)), ...pick(new RegExp(`^bs\\.pons\\.${s}\\.corticospinal_tract$`)), ...pick(new RegExp(`^bs\\.medulla\\.${s}\\.corticospinal_tract$`)),
      ...(m[5] ? [] : pick(/^bs\.medulla\.m\.pyramidal_decussation$/)), ...cord] }
  }
  // dorsal column – medial lemniscus: fasciculi (same side as the body) → gracile/cuneate nuclei → decussation → medial
  // lemniscus (opposite side) → VPL → postcentral gyrus
  if ((m = id.match(/^(?:sc\.[a-z0-9]+\.(l|r)\.fasciculus_(?:gracilis|cuneatus)|bs\.medulla\.(l|r)\.nucleus_(?:gracilis|cuneatus)|bs\.[a-z]+\.(l|r)\.medial_lemniscus|ctx\.(l|r)\.postcentral|sub\.(l|r)\.vpl)$/))) {
    const body = m[1] ?? m[2] ?? opp((m[3] ?? m[4] ?? m[5])!); const s = opp(body)
    return { key: 'dcml', side: s, ids: [...pick(new RegExp(`^sc\\.[a-z0-9]+\\.${body}\\.fasciculus_(gracilis|cuneatus)$`)), ...pick(new RegExp(`^bs\\.medulla\\.${body}\\.nucleus_(gracilis|cuneatus)$`)),
      ...pick(/^bs\.medulla\.m\.lemniscal_decussation$/),
      ...pick(new RegExp(`^bs\\.medulla\\.${s}\\.medial_lemniscus$`)), ...pick(new RegExp(`^bs\\.pons\\.${s}\\.medial_lemniscus$`)), ...pick(new RegExp(`^bs\\.midbrain\\.${s}\\.medial_lemniscus$`)),
      ...(pick(new RegExp(`^sub\\.${s}\\.vpl$`)).length ? pick(new RegExp(`^sub\\.${s}\\.vpl$`)) : pick(new RegExp(`^sub\\.${s}\\.thalamus$`))), ...pick(new RegExp(`^ctx\\.${s}\\.postcentral$`))] }
  }
  // spinothalamic: crosses within 1–2 segments of entry, so the tract in the cord is already on the side of the cortex
  if ((m = id.match(/^(?:sc\.[a-z0-9]+\.(l|r)\.lateral_spinothalamic|bs\.[a-z]+\.(l|r)\.spinothalamic_tract)$/))) {
    const s = (m[1] ?? m[2])!
    return { key: 'spinothalamic', side: s, ids: [...pick(new RegExp(`^sc\\.[a-z0-9]+\\.${s}\\.lateral_spinothalamic$`)),
      ...pick(new RegExp(`^bs\\.medulla\\.${s}\\.spinothalamic_tract$`)), ...pick(new RegExp(`^bs\\.pons\\.${s}\\.spinothalamic_tract$`)), ...pick(new RegExp(`^bs\\.midbrain\\.${s}\\.spinothalamic_tract$`)),
      ...(pick(new RegExp(`^sub\\.${s}\\.vpl$`)).length ? pick(new RegExp(`^sub\\.${s}\\.vpl$`)) : pick(new RegExp(`^sub\\.${s}\\.thalamus$`))), ...pick(new RegExp(`^ctx\\.${s}\\.postcentral$`))] }
  }
  // horizontal gaze toward side X: PPRF X → abducens nucleus X (+ VI nerve) → internuclear axons cross → MLF of the other side
  // ascends → oculomotor nucleus (medial rectus) of the other side (+ III nerve). A lesion of the MLF gives an INO.
  if ((m = id.match(/^(?:bs\.pons\.(l|r)\.(?:abducens_nucleus|pprf)|cn\.6\.(l|r)\.nerve|bs\.[a-z]+\.(l|r)\.medial_longitudinal_fasciculus)$/))) {
    const x = m[1] ?? m[2] ?? opp(m[3]!); const o = opp(x)
    return { key: 'gaze', side: x, ids: [...pick(new RegExp(`^bs\\.pons\\.${x}\\.pprf$`)), ...pick(new RegExp(`^cn\\.6\\.${x}\\.nerve$`)), ...pick(new RegExp(`^bs\\.pons\\.${x}\\.abducens_nucleus$`)),
      ...pick(new RegExp(`^bs\\.medulla\\.${o}\\.medial_longitudinal_fasciculus$`)), ...pick(new RegExp(`^bs\\.pons\\.${o}\\.medial_longitudinal_fasciculus$`)), ...pick(new RegExp(`^bs\\.midbrain\\.${o}\\.medial_longitudinal_fasciculus$`)),
      ...pick(new RegExp(`^bs\\.midbrain\\.${o}\\.oculomotor_nucleus$`)), ...pick(new RegExp(`^cn\\.3\\.${o}\\.nerve$`))] }
  }
  // trigeminal sensation of one side of the face: V nerve → trigeminal nuclei (same side) → crosses → trigeminothalamic
  // fibres → VPM (opposite thalamus) → face area of the opposite postcentral gyrus
  if ((m = id.match(/^(?:cn\.5\.(l|r)\.nerve|bs\.[a-z]+\.(l|r)\.(?:spinal_trigeminal_(?:nucleus|tract)|trigeminal_(?:principal|motor)_nucleus)|sub\.(l|r)\.vpm)$/))) {
    const face = m[1] ?? m[2] ?? opp(m[3]!); const s = opp(face)
    return { key: 'trigeminal', side: s, ids: [...pick(new RegExp(`^cn\\.5\\.${face}\\.nerve$`)), ...pick(new RegExp(`^bs\\.pons\\.${face}\\.trigeminal_principal_nucleus$`)),
      ...pick(new RegExp(`^bs\\.(pons|medulla)\\.${face}\\.spinal_trigeminal_(nucleus|tract)$`)),
      ...(pick(new RegExp(`^sub\\.${s}\\.vpm$`)).length ? pick(new RegExp(`^sub\\.${s}\\.vpm$`)) : pick(new RegExp(`^sub\\.${s}\\.thalamus$`))), ...pick(new RegExp(`^ctx\\.${s}\\.postcentral$`))] }
  }
  // rubrospinal: red nucleus → crosses in the midbrain (ventral tegmental decussation) → opposite lateral column of the cord
  if ((m = id.match(/^(?:bs\.midbrain\.(l|r)\.red_nucleus|sc\.[a-z0-9]+\.(l|r)\.rubrospinal)$/))) {
    const s = m[1] ?? opp(m[2]!)
    return { key: 'rubrospinal', side: s, ids: [...pick(new RegExp(`^bs\\.midbrain\\.${s}\\.red_nucleus$`)), ...pick(new RegExp(`^sc\\.[a-z0-9]+\\.${opp(s)}\\.rubrospinal$`))] }
  }
  // lateral vestibulospinal: vestibular nuclei → uncrossed → anterior column of the cord on the same side
  if ((m = id.match(/^(?:bs\.pons\.(l|r)\.vestibular_nuclei|sc\.[a-z0-9]+\.(l|r)\.vestibulospinal|cn\.8\.(l|r)\.nerve)$/))) {
    const s = (m[1] ?? m[2] ?? m[3])!
    return { key: 'vestibulospinal', side: s, ids: [...pick(new RegExp(`^cn\\.8\\.${s}\\.nerve$`)), ...pick(new RegExp(`^bs\\.pons\\.${s}\\.vestibular_nuclei$`)), ...pick(new RegExp(`^sc\\.[a-z0-9]+\\.${s}\\.vestibulospinal$`))] }
  }
  if (/^(cn\.2\.|wm\.(l|r)\.optic_|sub\.(l|r)\.lateral_geniculate|ctx\.(l|r)\.pericalcarine)/.test(id)) {
    // one hemisphere (a tract, LGN, radiation or cortex was chosen): both optic nerves → chiasm → that side's retrochiasmal
    // pathway (the opposite visual hemifield). The nerves or the chiasm themselves feed both sides: no single line.
    const s = id.match(/^(?:wm|sub|ctx)\.(l|r)\./)?.[1]
    const S = s ?? '(l|r)'
    const order = [/^cn\.2\.(l|r)\.nerve$/, /^cn\.2\.m\.chiasm$/, new RegExp(`^wm\\.${S}\\.optic_tract$`), new RegExp(`^sub\\.${S}\\.lateral_geniculate$`), new RegExp(`^wm\\.${S}\\.optic_radiation_(meyer|parietal)$`), new RegExp(`^ctx\\.${S}\\.pericalcarine$`)]
    return { key: 'visual', side: s ?? 'm', ids: order.flatMap(pick), ...(s ? {} : { line: false as const }) }
  }
  // peripheral nerve: roots → trunks → cords → nerve (brachial), roots → plexus → nerve (lumbosacral)
  if ((m = id.match(/^pns\.(brachial|lumbosacral)\.(l|r)\.([a-z_]+)/))) {
    const [, plex, s, n] = m; const P = (xs: string[]) => xs.flatMap((x) => pick(new RegExp(`^pns\\.${plex}\\.${s}\\.${x}(\\..+)?$`)))
    const BR: Record<string, string[]> = {
      median: ['root_c6', 'root_c7', 'root_c8', 'root_t1', 'upper_trunk', 'middle_trunk', 'lower_trunk', 'lateral_cord', 'medial_cord', 'median', 'anterior_interosseous'],
      ulnar: ['root_c8', 'root_t1', 'lower_trunk', 'medial_cord', 'ulnar'], radial: ['root_c5', 'root_c6', 'root_c7', 'root_c8', 'upper_trunk', 'middle_trunk', 'lower_trunk', 'posterior_cord', 'radial', 'posterior_interosseous'],
      axillary: ['root_c5', 'root_c6', 'upper_trunk', 'posterior_cord', 'axillary'], musculocutaneous: ['root_c5', 'root_c6', 'root_c7', 'upper_trunk', 'lateral_cord', 'musculocutaneous'],
    }
    const LS: Record<string, string[]> = {
      common_peroneal: ['root_l4', 'root_l5', 'root_s1', 'root_s2', 'sciatic', 'common_peroneal', 'deep_peroneal', 'superficial_peroneal'],
      tibial: ['root_l4', 'root_l5', 'root_s1', 'root_s2', 'root_s3', 'sciatic', 'tibial', 'sural'], sciatic: ['root_l4', 'root_l5', 'root_s1', 'root_s2', 'root_s3', 'sciatic', 'tibial', 'common_peroneal'],
      femoral: ['root_l2', 'root_l3', 'root_l4', 'femoral'], obturator: ['root_l2', 'root_l3', 'root_l4', 'obturator'],
    }
    const key = n === 'deep_peroneal' || n === 'superficial_peroneal' ? 'common_peroneal' : n === 'anterior_interosseous' ? 'median' : n === 'posterior_interosseous' ? 'radial' : n === 'sural' ? 'tibial' : n
    const chain = (plex === 'brachial' ? BR : LS)[key]
    if (chain) return { key: 'nerve', side: s, ids: P(chain) }
  }
  return null
}

/** Stations of a pathway, in travel order (0.4.0): consecutive pieces of one tract (cord segments, brainstem levels) form one
 *  station; they are drawn point by point along the tract, other stations by their centre. Used for the drawn line and the
 *  station-by-station tour. */
export function pathStations(ids: string[]): { key: string; ids: string[]; series: boolean }[] {
  const keyOf = (id: string) => id.replace(/^sc\.[a-z0-9]+\.([lr])\.fasciculus_(gracilis|cuneatus)$/, 'sc.*.$1.dorsal_columns').replace(/^sc\.[a-z0-9]+\./, 'sc.*.')
    .replace(/^cn\.2\.[lr]\.nerve$/, 'cn.2.nerves').replace(/^wm\.([lr])\.optic_radiation_(meyer|parietal)$/, 'wm.$1.optic_radiation').replace(/^bs\.(?:midbrain|pons|medulla)\.([lr])\.(corticospinal_tract|medial_lemniscus|spinothalamic_tract|medial_longitudinal_fasciculus)$/, 'bs.*.$1.$2')
    .replace(/^pns\.(brachial|lumbosacral)\.([lr])\.root_.+$/, 'pns.$1.$2.roots').replace(/^pns\.(brachial|lumbosacral)\.([lr])\.(upper|middle|lower)_trunk$/, 'pns.$1.$2.trunks')
    .replace(/^pns\.(brachial|lumbosacral)\.([lr])\.(lateral|medial|posterior)_cord$/, 'pns.$1.$2.cords').replace(/^(pns\.[a-z]+\.[lr]\.[a-z_]+)\..+$/, '$1')
  const out: { key: string; ids: string[]; series: boolean }[] = []
  for (const id of ids) {
    const k = keyOf(id); const last = out[out.length - 1]
    if (last && last.key === k) last.ids.push(id); else out.push({ key: k, ids: [id], series: false })
  }
  for (const st of out) st.series = st.ids.length > 1 && /^(sc|bs)\.\*\./.test(st.key)
  return out
}

type L = { es: string; en: string }
/** Inspector blurb: what the structure does and what a lesion there typically produces (orientation, pending review). */
const BLURBS: [RegExp, L][] = [
  [/^ctx\.[lr]\.(precentral|paracentral)$/, { es: 'Corteza motora primaria. Lesión: debilidad contralateral de primera motoneurona (cara y mano si es lateral; pierna si es medial/paracentral).', en: 'Primary motor cortex. Lesion: contralateral upper motor neuron weakness (face/hand laterally, leg medially).' }],
  [/^ctx\.[lr]\.postcentral$/, { es: 'Corteza somatosensitiva primaria. Lesión: alteración sensitiva cortical contralateral (grafestesia, estereognosia, discriminación).', en: 'Primary somatosensory cortex. Lesion: contralateral cortical sensory loss.' }],
  [/^ctx\.[lr]\.(parsopercularis|parstriangularis)$/, { es: 'Área de Broca en el hemisferio dominante. Lesión: afasia no fluente con comprensión relativamente conservada.', en: "Broca's area (dominant hemisphere). Lesion: non-fluent aphasia." }],
  [/^ctx\.[lr]\.(superiortemporal|bankssts|supramarginal)$/, { es: 'Región perisilviana posterior (área de Wernicke en el dominante). Lesión: afasia fluente con mala comprensión.', en: "Posterior perisylvian region (Wernicke's area if dominant). Lesion: fluent aphasia." }],
  [/^ctx\.[lr]\.(pericalcarine|cuneus|lingual)$/, { es: 'Corteza visual. Lesión: hemianopsia homónima contralateral (a menudo con respeto macular).', en: 'Visual cortex. Lesion: contralateral homonymous hemianopia (often macular sparing).' }],
  [/^ctx\.[lr]\.(inferiorparietal|superiorparietal)$/, { es: 'Corteza parietal asociativa. Lesión: heminegligencia (no dominante), apraxia o agnosia.', en: 'Parietal association cortex. Lesion: neglect (non-dominant), apraxia.' }],
  [/^ctx\./, { es: 'Corteza cerebral. Los déficits corticales son contralaterales y suelen acompañarse de signos «corticales» (afasia, negligencia, alteración sensitiva cortical, campo visual).', en: 'Cerebral cortex. Cortical deficits are contralateral, often with cortical signs.' }],
  [/^sub\.[lr]\.(thalamus|vpl|vpm)$/, { es: 'Tálamo: relevo sensitivo. Lesión: hipoestesia hemicorporal contralateral (cara, brazo y pierna), a veces dolor talámico.', en: 'Thalamus: sensory relay. Lesion: contralateral hemisensory loss.' }],
  [/^sub\.[lr]\.lateral_geniculate$/, { es: 'Cuerpo geniculado lateral: relevo de la vía visual. Lesión: hemianopsia homónima contralateral.', en: 'Lateral geniculate body. Lesion: contralateral homonymous hemianopia.' }],
  [/^sub\.[lr]\.(caudate|putamen|globus_pallidus)$/, { es: 'Ganglios basales. Lesión: trastornos del movimiento contralaterales; con la cápsula adyacente, hemiparesia.', en: 'Basal ganglia. Lesion: contralateral movement disorder; with the adjacent capsule, hemiparesis.' }],
  [/^wm\.[lr]\.internal_capsule_posterior_limb$/, { es: 'Brazo posterior de la cápsula interna: haz corticoespinal y fibras sensitivas. Lesión: hemiparesia pura proporcionada contralateral (cara, brazo y pierna).', en: 'Posterior limb of the internal capsule. Lesion: pure proportionate contralateral hemiparesis.' }],
  [/^wm\.[lr]\.internal_capsule_genu$/, { es: 'Rodilla de la cápsula interna: fibras corticobulbares. Lesión: paresia facial central y disartria contralaterales.', en: 'Genu of the internal capsule (corticobulbar). Lesion: contralateral central facial palsy and dysarthria.' }],
  [/^wm\.[lr]\.internal_capsule_anterior_limb$/, { es: 'Brazo anterior de la cápsula interna: fibras frontotalámicas y frontopontinas. Lesión: poco expresiva motoramente.', en: 'Anterior limb of the internal capsule. Lesion: few motor signs.' }],
  [/^wm\.[lr]\.corona_radiata$/, { es: 'Corona radiada (esquema): fibras de proyección. Lesión: hemiparesia contralateral, a menudo de predominio braquial o crural.', en: 'Corona radiata (schematic). Lesion: contralateral hemiparesis.' }],
  [/^wm\.[lr]\.optic_radiation_meyer$/, { es: 'Asa de Meyer (esquema): fibras visuales del lóbulo temporal. Lesión: cuadrantanopsia homónima superior contralateral.', en: "Meyer's loop (schematic). Lesion: contralateral superior quadrantanopia." }],
  [/^wm\.[lr]\.optic_radiation_parietal$/, { es: 'Radiación óptica parietal (esquema). Lesión: cuadrantanopsia homónima inferior contralateral.', en: 'Parietal optic radiation (schematic). Lesion: contralateral inferior quadrantanopia.' }],
  [/^wm\.[lr]\.optic_tract$/, { es: 'Cintilla óptica. Lesión: hemianopsia homónima contralateral incongruente.', en: 'Optic tract. Lesion: incongruous contralateral homonymous hemianopia.' }],
  [/^cn\.2\.m\.chiasm$/, { es: 'Quiasma óptico. Lesión: hemianopsia bitemporal.', en: 'Optic chiasm. Lesion: bitemporal hemianopia.' }],
  [/^cn\.2\.[lr]\.nerve$/, { es: 'Nervio óptico. Lesión: pérdida visual monocular ipsilateral, defecto pupilar aferente.', en: 'Optic nerve. Lesion: ipsilateral monocular visual loss, afferent pupillary defect.' }],
  [/^cn\.1\./, { es: 'Nervio y tracto olfatorio (esquema). Lesión: anosmia ipsilateral.', en: 'Olfactory nerve/tract (schematic). Lesion: ipsilateral anosmia.' }],
  [/^cb\.[lr]\.(hemisphere|dentate_nucleus)$/, { es: 'Hemisferio cerebeloso. Lesión: ataxia de los miembros IPSILATERAL (dismetría, disdiadococinesia, temblor intencional).', en: 'Cerebellar hemisphere. Lesion: IPSILATERAL limb ataxia.' }],
  [/^cb\.m\.vermis$/, { es: 'Vermis cerebeloso. Lesión: ataxia de la marcha y del tronco con miembros relativamente conservados.', en: 'Cerebellar vermis. Lesion: gait and truncal ataxia.' }],
  [/^bs\.[a-z]+\.[lr]\.corticospinal_tract$|^bs\.midbrain\.[lr]\.cerebral_peduncle$/, { es: 'Haz corticoespinal en el tronco (antes de decusar). Lesión: hemiparesia contralateral; con un par craneal ipsilateral, síndrome alterno.', en: 'Corticospinal tract in the brainstem. Lesion: contralateral hemiparesis; with an ipsilateral cranial nerve, crossed syndrome.' }],
  [/^bs\.[a-z]+\.[lr]\.spinothalamic_tract$/, { es: 'Vía espinotalámica en el tronco (ya cruzada). Lesión: hipoalgesia termoalgésica del hemicuerpo contralateral.', en: 'Spinothalamic tract in the brainstem. Lesion: contralateral pain/temperature loss.' }],
  [/^bs\.[a-z]+\.[lr]\.medial_lemniscus$/, { es: 'Lemnisco medial (vía de los cordones posteriores, ya cruzada). Lesión: pérdida de vibración y posición contralateral.', en: 'Medial lemniscus. Lesion: contralateral vibration/position loss.' }],
  [/^bs\.medulla\.[lr]\.spinal_trigeminal/, { es: 'Núcleo/tracto espinal del trigémino. Lesión: hipoalgesia facial IPSILATERAL (patrón cruzado si se asocia a la vía espinotalámica).', en: 'Spinal trigeminal nucleus/tract. Lesion: ipsilateral facial pain loss.' }],
  [/^bs\.medulla\.[lr]\.(nucleus_ambiguus|ambiguus)/, { es: 'Núcleo ambiguo (IX, X). Lesión: disfagia, disfonía y paladar débil ipsilaterales.', en: 'Nucleus ambiguus. Lesion: ipsilateral dysphagia, dysphonia.' }],
  [/^bs\.[a-z]+\.[lr]\.descending_sympathetic$/, { es: 'Vía simpática descendente. Lesión: síndrome de Horner ipsilateral.', en: 'Descending sympathetic pathway. Lesion: ipsilateral Horner syndrome.' }],
  [/^bs\.medulla/, { es: 'Bulbo raquídeo. Lesiones laterales: síndrome de Wallenberg; mediales: hemiparesia contralateral y XII ipsilateral.', en: 'Medulla. Lateral lesions: Wallenberg; medial: contralateral hemiparesis + ipsilateral XII.' }],
  [/^bs\.pons/, { es: 'Protuberancia. Lesión: pares V–VIII ipsilaterales con déficits largos contralaterales.', en: 'Pons. Lesion: ipsilateral CN V–VIII with contralateral long-tract signs.' }],
  [/^bs\.midbrain/, { es: 'Mesencéfalo. Lesión: III par ipsilateral con hemiparesia contralateral (Weber) u otros síndromes.', en: 'Midbrain. Lesion: ipsilateral CN III with contralateral hemiparesis (Weber).' }],
  [/^cn\./, { es: 'Par craneal o su núcleo. Los déficits de pares craneales son ipsilaterales a la lesión.', en: 'Cranial nerve or nucleus: deficits are ipsilateral.' }],
  [/^sc\.[a-z0-9]+\.[lr]\.lateral_corticospinal$/, { es: 'Haz corticoespinal lateral (ya cruzado). Lesión: debilidad de primera motoneurona IPSILATERAL por debajo del nivel.', en: 'Lateral corticospinal tract. Lesion: IPSILATERAL UMN weakness below the level.' }],
  [/^sc\.[a-z0-9]+\.[lr]\.lateral_spinothalamic$/, { es: 'Haz espinotalámico lateral (cruzado 1–2 segmentos por encima de la entrada). Lesión: hipoalgesia CONTRALATERAL desde 1–2 segmentos por debajo.', en: 'Lateral spinothalamic tract. Lesion: CONTRALATERAL pain/temperature loss from 1–2 segments below.' }],
  [/^sc\.[a-z0-9]+\.[lr]\.fasciculus_(gracilis|cuneatus)$/, { es: 'Cordón posterior (sin cruzar). Lesión: pérdida de vibración y posición IPSILATERAL por debajo del nivel.', en: 'Dorsal column. Lesion: IPSILATERAL vibration/position loss below the level.' }],
  [/^sc\.[a-z0-9]+\.[lr]\.ventral_horn$/, { es: 'Asta anterior. Lesión: debilidad de segunda motoneurona en el miotoma del segmento.', en: 'Anterior horn. Lesion: LMN weakness in the segment myotome.' }],
  [/^sc\./, { es: 'Médula espinal. El nivel medular NO coincide con el vertebral (en el adulto el segmento suele estar por encima de su vértebra).', en: 'Spinal cord. Cord segment ≠ vertebral level.' }],
  [/^pns\.cauda_equina|^pns\.m\.cauda_equina/, { es: 'Cola de caballo (esquema): raíces lumbosacras dentro del saco dural bajo el cono. Lesión: déficit radicular asimétrico de segunda motoneurona, silla de montar, esfínteres.', en: 'Cauda equina (schematic). Lesion: asymmetric LMN radicular deficits, saddle loss, sphincters.' }],
  [/^pns\.[a-z]+\.[lr]\.root_/, { es: 'Raíz nerviosa (esquema). Lesión: debilidad en el miotoma, reflejo de esa raíz disminuido y alteración sensitiva en el dermatoma.', en: 'Nerve root (schematic). Lesion: myotomal weakness, reduced root reflex, dermatomal sensory change.' }],
  [/_trunk$|_cord$/, { es: 'Plexo braquial (esquema). Lesión: debilidad y alteración sensitiva que abarcan varios nervios y raíces.', en: 'Brachial plexus (schematic). Lesion: deficit spanning several nerves and roots.' }],
  [/\.median\.carpal_tunnel$/, { es: 'Nervio mediano en el túnel carpiano (esquema). Lesión: hipoestesia de los dedos I–III y debilidad del abductor corto del pulgar.', en: 'Median nerve at the carpal tunnel (schematic).' }],
  [/\.ulnar\.cubital_tunnel$/, { es: 'Nervio cubital en el codo (esquema). Lesión: debilidad de interóseos y flexor profundo IV–V, hipoestesia cubital de la mano.', en: 'Ulnar nerve at the elbow (schematic).' }],
  [/\.ulnar\.guyon_canal$/, { es: 'Nervio cubital en el canal de Guyon (esquema). Lesión: debilidad intrínseca de la mano; el dorso cubital puede estar respetado.', en: "Ulnar nerve at Guyon's canal (schematic)." }],
  [/\.radial\.spiral_groove$/, { es: 'Nervio radial en el canal de torsión (esquema). Lesión: caída de muñeca y dedos con tríceps conservado.', en: 'Radial nerve at the spiral groove (schematic). Lesion: wrist drop, triceps spared.' }],
  [/\.common_peroneal$/, { es: 'Nervio peroneo común (esquema; cabeza del peroné). Lesión: pie caído con eversión débil e inversión conservada.', en: 'Common peroneal nerve (schematic). Lesion: foot drop, weak eversion, inversion spared.' }],
  [/^pns\./, { es: 'Nervio periférico (esquema). Lesión: debilidad y alteración sensitiva limitadas a su territorio, con reflejos de segunda motoneurona.', en: 'Peripheral nerve (schematic). Lesion: deficit limited to its territory.' }],
  [/^vasc\./, { es: 'Arteria. Su oclusión afecta al territorio vascular que irriga.', en: 'Artery. Occlusion affects its territory.' }],
  [/^terr\./, { es: 'Territorio arterial: área irrigada por una arteria (orientativo; hay variación individual).', en: 'Arterial territory (individual variation).' }],
]
export const blurbOf = (id: string, l: 'es' | 'en' = 'es') => BLURBS.find(([re]) => re.test(id))?.[1][l] ?? null

/** Layer key → system name for the inspector. */
export const SYSTEM_ES: Record<string, string> = {
  cortex: 'Corteza cerebral', deep: 'Núcleos profundos, sustancia blanca, vía óptica y cerebelo', brainstem: 'Tronco del encéfalo y pares craneales',
  spinal: 'Médula espinal', pns: 'Sistema nervioso periférico (esquema)', vessels: 'Arterias', territories: 'Territorios arteriales',
}
export { LEVELS }
