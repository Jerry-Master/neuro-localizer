// v3 pure logic: compatible zone for coarse results, multifocal presentation, plain-language explanations, functional units
// and pathways of the 3D inspector, decision graph construction. No IDs, pointers or codes may reach clinical text.
import { describe, expect, it } from 'vitest'
import { mapHighlight, zoneFor } from '../src/result/highlight'
import { present } from '../src/result/present'
import { globLabel, nodeText, predicateText, signLabel, templateText } from '../src/result/explain'
import { blurbOf, explodeGroup, fidelityOf, functionalUnit, isSchematic, isSchematicByPattern, pathStationLabel, pathStations, pathwayOf, stationName } from '../../viewer3d/src/viewer/anatomy'
import RENDERABLE from '../../viewer3d/pipeline/renderable-ids.json'
import { buildGraph } from '../src/components/DecisionGraph'
import { localize } from '../../algo/src/index.ts'
import reg from '../../docs/atlas-registry-draft.json'
import mf from '../../algo/fixtures/multifocal/wallenberg_right__peroneal_left.input.json'
import { fullName } from '../src/result/caption'
import mca from '../../algo/fixtures/left_mca.input.json'

const TECH = [/\b[a-z]{2,}_[a-z0-9]+\b/, /\/(motor|sensory|reflexes|cranial_nerves)\//, /\bLOC-|SIGN\.|\{[A-Za-z_]+\}/, /undefined|NaN/]
const clean = (s: string) => TECH.every((re) => !re.test(s))

describe('compatible zone (coarse result without atlas id)', () => {
  it('pns_unspecified left → left plexuses as candidate, only when the main hypothesis has no lesion region', () => {
    expect(zoneFor({ level: 'pns_unspecified', side: 'L' })).toEqual(['pns.brachial.l.plexus', 'pns.lumbosacral.l.plexus'])
    expect(zoneFor({ level: 'undetermined', side: 'bilateral' })).toEqual([])
    const p = mapHighlight({ regions: [] } as any, [{ id: 'h1', level: 'pns_unspecified', side: 'R' }])!
    expect(p.regions.map((r) => [r.atlas_id, r.role])).toEqual([['pns.brachial.r.plexus', 'candidate'], ['pns.lumbosacral.r.plexus', 'candidate']])
    const q = mapHighlight({ regions: [{ atlas_id: 'ctx.l.precentral', role: 'lesion', hypothesis: 'h1' }] } as any, [{ id: 'h1', level: 'pns_unspecified', side: 'R' }])!
    expect(q.regions).toHaveLength(1)
  })
})

describe('multifocal presentation', () => {
  const out = localize(mf as any, { registry: reg as any })
  it('lesions listed together; «others» excludes them', () => {
    const p = present(out)
    expect(p.lesions?.map((h: any) => h.id)).toEqual(['h1', 'h2'])
    expect(p.others.every((h: any) => !['h1', 'h2'].includes(h.id))).toBe(true)
    expect(p.low).toBe(false)
  })
  it('decision graph: four columns, result linked to both lesions, labels without technical text', () => {
    const g = buildGraph(out, mf, 'es')
    expect(new Set(g.nodes.map((n) => n.col))).toEqual(new Set(['findings', 'signs', 'hyps', 'result']))
    expect(g.edges.filter((e) => e.to === 'r')).toHaveLength(2)
    for (const n of g.nodes) { expect(clean(n.label), n.label).toBe(true); if (n.sub) expect(clean(n.sub), n.sub).toBe(true) }
  })
})

describe('decision graph: gyri', () => {
  const out = localize(mca as any, { registry: reg as any }) as any
  const g = buildGraph(out, mca, 'es')
  const gyri = g.nodes.filter((n) => n.col === 'gyri')
  it('each cortical finding goes to its gyrus, and the gyrus to the main localization', () => {
    expect(gyri.map((n) => n.label).join(' | ')).toMatch(/Giro frontal inferior.*Giro precentral \(cara\).*Giro precentral \(mano y brazo\)/)
    const face = gyri.find((n) => /\(cara\)/.test(n.label))!
    expect(g.edges.filter((e) => e.to === face.id).map((e) => e.from)).toEqual(['f:/cranial_nerves/VII/lower_face/R'])
    expect(g.edges.filter((e) => e.from === face.id).map((e) => e.to)).toEqual([`h:${out.hypotheses[0].id}`])
    for (const n of gyri) expect(clean(n.label), n.label).toBe(true)
  })
  it('a finding that goes through a gyrus has no direct link as well; the others keep it', () => {
    const h = `h:${out.hypotheses[0].id}`, via = new Set(g.edges.filter((e) => e.to.startsWith('g:')).map((e) => e.from))
    const direct = g.edges.filter((e) => e.to === h && e.kind === 'explains').map((e) => e.from)
    expect(direct.filter((f) => via.has(f))).toEqual([])
    expect(direct.length + via.size).toBe(out.hypotheses[0].explains.filter((p: string) => g.nodes.some((n) => n.id === `f:${p}`)).length)
  })
})

describe('plain-language explanations', () => {
  it('signs, predicates, globs and templates read as clinical Spanish', () => {
    expect(signLabel('SIGN.MYOTOME_C6', 'es')).toBe('debilidad en el miotoma C6')
    expect(signLabel('SIGN.HORNER', 'es')).toBe('síndrome de Horner')
    expect(predicateText('weakIn', { side: 'L', limb: 'leg' }, 'es')).toBe('debilidad en la pierna izquierda')
    expect(clean(predicateText('abn', { items: [{ g: '/motor/groups/*/{S}' }] }, 'es'))).toBe(true)
    expect(globLabel('/reflexes/plantar/{S}', 'es')).toMatch(/del lado estudiado/)
    expect(globLabel('/reflexes/plantar/{S}', 'es')).not.toMatch(/\bI \(/)
    expect(templateText('Raíz {root} {s}', 'es', 'L')).toBe('Raíz (raíz) izquierdo')
    expect(templateText('Protuberancia lateral inferior (lado {s})', 'es')).toBe('Protuberancia lateral inferior (lado correspondiente)')
    expect(nodeText({ op: 'val', pointer: '/cranial_nerves/XII/tongue_deviation', in: ['{S}'] }, 'es')).toMatch(/hacia el lado estudiado/)
  })
})

describe('3D anatomy helpers', () => {
  const all = ['sc.c5.l.lateral_corticospinal', 'sc.t8.l.lateral_corticospinal', 'sc.t8.l.hemicord', 'ctx.r.precentral', 'wm.r.internal_capsule_posterior_limb',
    'bs.pons.r.corticospinal_tract', 'pns.brachial.l.median', 'pns.brachial.l.median.carpal_tunnel', 'pns.brachial.l.root_c6', 'pns.brachial.l.lateral_cord', 'cn.2.m.chiasm', 'wm.l.optic_tract']
  it('a tap on one level of a tract selects the whole tract; a nerve fragment selects the whole nerve', () => {
    expect(functionalUnit('sc.t8.l.lateral_corticospinal', all).sort()).toEqual(['sc.c5.l.lateral_corticospinal', 'sc.t8.l.lateral_corticospinal'])
    expect(functionalUnit('pns.brachial.l.median.carpal_tunnel', all).sort()).toEqual(['pns.brachial.l.median', 'pns.brachial.l.median.carpal_tunnel'])
    expect(functionalUnit('sc.t8.l.hemicord', all)).toEqual(['sc.t8.l.hemicord'])
  })
  it('the corticospinal pathway crosses: right cortex → left cord', () => {
    const p = pathwayOf('ctx.r.precentral', all)!
    expect(p.key).toBe('corticospinal')
    expect(p.ids).toEqual(expect.arrayContaining(['ctx.r.precentral', 'wm.r.internal_capsule_posterior_limb', 'bs.pons.r.corticospinal_tract', 'sc.c5.l.lateral_corticospinal']))
    expect(pathwayOf('sc.t8.l.lateral_corticospinal', all)!.side).toBe('r')
    expect(pathwayOf('pns.brachial.l.median', all)!.ids).toEqual(expect.arrayContaining(['pns.brachial.l.root_c6', 'pns.brachial.l.lateral_cord', 'pns.brachial.l.median']))
    expect(pathwayOf('cn.2.m.chiasm', all)!.key).toBe('visual')
  })
  it('0.4.0 pathways on the full atlas: anatomical sides, travel order and stations', () => {
    const ids = (RENDERABLE as { ids: string[] }).ids
    // anterior corticospinal descends uncrossed: same side as the cortex, no decussation
    const ant = pathwayOf('sc.t8.l.anterior_corticospinal', ids)!
    expect(ant.side).toBe('l'); expect(ant.ids).toContain('ctx.l.precentral'); expect(ant.ids.some((x) => /\.r\./.test(x))).toBe(false)
    // lateral CST: cortex → capsule → brainstem (rostral to caudal) → opposite cord
    const cst = pathwayOf('ctx.r.precentral', ids)!
    expect(pathStations(cst.ids).map((s) => s.key)).toEqual(['ctx.r.precentral', 'wm.r.corona_radiata', 'wm.r.internal_capsule_posterior_limb', 'bs.*.r.corticospinal_tract', 'bs.medulla.m.pyramidal_decussation', 'sc.*.l.lateral_corticospinal'])
    expect(cst.ids.filter((x) => x.startsWith('bs.'))).toEqual(['bs.midbrain.r.corticospinal_tract', 'bs.pons.r.corticospinal_tract', 'bs.medulla.r.corticospinal_tract', 'bs.medulla.m.pyramidal_decussation'])
    // dorsal columns: one series of both fasciculi (same side as the body), then crossed lemniscus → thalamus → cortex
    const dc = pathwayOf('sc.c5.l.fasciculus_gracilis', ids)!
    expect(dc.side).toBe('r'); expect(pathStations(dc.ids).map((s) => s.key)).toEqual(['sc.*.l.dorsal_columns', 'bs.medulla.l.dorsal_column_nuclei', 'bs.medulla.m.medial_lemniscus_decussation', 'bs.*.r.medial_lemniscus', 'sub.r.vpl', 'ctx.r.postcentral'])
    // spinothalamic already crossed in the cord
    expect(pathwayOf('sc.t2.r.lateral_spinothalamic', ids)!.ids).toContain('ctx.r.postcentral')
    // horizontal gaze: VI nucleus → opposite MLF → opposite III nucleus (an MLF lesion = INO)
    const gz = pathwayOf('bs.pons.r.medial_longitudinal_fasciculus', ids)!
    expect(gz.key).toBe('gaze'); expect(gz.ids).toEqual(expect.arrayContaining(['bs.pons.l.abducens_nucleus', 'bs.midbrain.r.oculomotor_nucleus']))
    // visual: one hemisphere draws a line; the chiasm (both sides) does not
    expect(pathwayOf('wm.l.optic_tract', ids)!.ids.some((x) => /^(wm|sub|ctx)\.r\./.test(x))).toBe(false)
    expect(pathwayOf('cn.2.m.chiasm', ids)!.line).toBe(false)
    expect(pathwayOf('bs.midbrain.l.red_nucleus', ids)!.ids).toContain('sc.c5.r.rubrospinal')
    // 0.4.3 geometry: trigeminal (spinal tract/nucleus of the face side → crossed ventral trigeminothalamic → VPM),
    // oculosympathetic (uncrossed, down to the IML at T1–T2) and corticobulbar (genu → brainstem)
    const tg = pathwayOf('bs.medulla.l.spinal_trigeminal_nucleus', ids)!
    expect(tg.side).toBe('r'); expect(pathStations(tg.ids).map((s) => s.key)).toEqual(['cn.5.l.nerve', 'bs.pons.l.trigeminal_principal_sensory_nucleus', 'bs.*.l.spinal_trigeminal_tract', 'bs.medulla.l.spinal_trigeminal_nucleus', 'bs.*.r.ventral_trigeminothalamic_tract', 'sub.r.vpm', 'ctx.r.postcentral'])
    const sy = pathwayOf('bs.medulla.r.descending_sympathetic', ids)!
    expect(sy.key).toBe('sympathetic')
    // 3D-F-01: the cervical cord (C1–T1) now has its own descending sympathetic geometry between the brainstem and the IML
    expect(sy.ids).toEqual(['bs.midbrain.r.descending_sympathetic', 'bs.pons.r.descending_sympathetic', 'bs.medulla.r.descending_sympathetic',
      ...['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 't1'].map((lv) => `sc.${lv}.r.descending_sympathetic`), 'sc.t1.r.intermediolateral_column', 'sc.t2.r.intermediolateral_column'])
    expect(pathwayOf('sc.c4.l.descending_sympathetic', ids)!.key).toBe('sympathetic')
    expect(pathStations(sy.ids).map((st) => st.key)).toEqual(['bs.*.r.descending_sympathetic', 'sc.*.r.descending_sympathetic', 'sc.*.r.intermediolateral_column'])
    expect(pathwayOf('bs.pons.l.corticobulbar_tract', ids)!.ids).toEqual(['ctx.l.precentral', 'wm.l.internal_capsule_genu', 'bs.midbrain.l.corticobulbar_tract', 'bs.pons.l.corticobulbar_tract', 'bs.medulla.l.corticobulbar_tract'])
    for (const id of ['bs.pons.l.locus_coeruleus', 'sub.r.subthalamic_nucleus', 'sub.l.medial_geniculate', 'bs.medulla.m.area_postrema', 'sc.t3.l.intermediolateral_column']) expect(ids).toContain(id)
    // 3D-F-01: structures that used to borrow their parent's geometry now have their own
    for (const id of ['bs.pons.l.pontine_nuclei', 'bs.pons.r.pontine_nuclei', 'bs.midbrain.m.scp_decussation', 'bs.midbrain.m.trochlear_decussation',
      'sc.c3.l.descending_sympathetic', 'sc.t1.r.descending_sympathetic', 'sc.c5.l.anterior_spinothalamic', 'sc.t10.r.dorsal_spinocerebellar',
      'sc.s2.l.sacral_parasympathetic', 'sc.s4.r.sacral_parasympathetic', 'sc.s3.l.onuf', 'sc.s4.r.onuf']) expect(ids, id).toContain(id)
  })
  it('fidelity badge comes from the registry `fidelity` field, with heuristic fallback', async () => {
    const reg = (await import('../../docs/atlas-registry-draft.json')).default as any
    // ID rows
    expect(fidelityOf('sub.l.thalamus', reg)).toBe('atlas')
    expect(fidelityOf('ctx.l.hemisphere', reg)).toBe('atlas')
    const schem = reg.regions.find((r: any) => r.fidelity === 'schematic').id
    expect(fidelityOf(schem, reg)).toBe('schematic')
    // spinal-cord pattern tracts (not listed as rows)
    expect(fidelityOf('sc.c5.l.lateral_corticospinal', reg)).toBe('atlas')
    expect(fidelityOf('sc.t3.r.intermediolateral_column', reg)).toBe('schematic')
    expect(fidelityOf('sc.l2.l.anterior_spinothalamic', reg)).toBe('schematic')
    // 3D-F-04: fidelity matches the geometry actually drawn (procedural nerves/plexuses schematic; BodyParts3D and Z-Anatomy meshes atlas)
    for (const id of ['cn.1.l.nerve', 'pns.brachial.r.plexus', 'pns.lumbosacral.l.plexus', 'wm.l.internal_capsule_genu']) expect(fidelityOf(id, reg), id).toBe('schematic')
    for (const id of ['sub.l.lateral_geniculate', 'wm.r.optic_tract', 'cn.2.m.chiasm', 'bs.pons.l.abducens_nucleus', 'bs.medulla.r.hypoglossal_nucleus', 'bs.midbrain.l.tectum']) expect(fidelityOf(id, reg), id).toBe('atlas')
    // every drawn structure whose fidelity still differs from the old regex is listed and justified in registry_0_4_4.py
    const drawn = new Set((RENDERABLE as { ids: string[] }).ids)
    const differ = reg.regions.filter((r: any) => drawn.has(r.id) && (r.fidelity === 'schematic') !== isSchematicByPattern(r.id)).map((r: any) => r.id).sort()
    expect(differ.every((id: string) => /^(ctx\.[lr]\.grp_fef$|wm\.[lr]\.internal_capsule_|sub\.[lr]\.lateral_geniculate|wm\.[lr]\.optic_tract|cn\.2\.m\.chiasm|bs\.)/.test(id)), differ.join()).toBe(true)
    // registry wins over the old regex when they disagree
    const synthetic = { regions: [{ id: 'pns.brachial.l.median', fidelity: 'atlas' }, { id: 'sub.l.thalamus', fidelity: 'schematic' }] }
    expect(fidelityOf('pns.brachial.l.median', synthetic)).toBe('atlas')
    expect(isSchematic('sub.l.thalamus', synthetic)).toBe(true)
    // fallback: no registry, or ID missing / without fidelity
    expect(fidelityOf('pns.brachial.l.median')).toBe('schematic')
    expect(fidelityOf('pns.brachial.l.median', { regions: [{ id: 'pns.brachial.l.median' }] })).toBe('schematic')
    expect(fidelityOf('unknown.id', { regions: [] })).toBe('atlas')
    expect(isSchematicByPattern('sub.l.thalamus')).toBe(false)
  })
  it('station names: multi-piece stations get a clinical name, not a piece name (3D-F-03)', () => {
    const ids = (RENDERABLE as { ids: string[] }).ids
    const lab = (id: string) => fullName(reg as never, id)
    const names = (id: string, l: 'es' | 'en' = 'es') => pathStations(pathwayOf(id, ids)!.ids).map((st) => stationName(st, lab, l))
    expect(names('sc.c5.l.fasciculus_gracilis')).toEqual(expect.arrayContaining([expect.stringMatching(/^Cordones posteriores C\d+–S\d+$/), 'Núcleos grácil y cuneiforme', 'Lemnisco medial (tronco del encéfalo)']))
    expect(names('wm.l.optic_tract')).toContain('Radiación óptica')
    expect(names('wm.l.optic_tract', 'en')).toContain('Optic radiation')
    const med = names('pns.brachial.l.median')
    expect(med).toEqual(expect.arrayContaining(['Raíces del plexo braquial C6–T1', 'Troncos del plexo braquial', 'Fascículos del plexo braquial', 'Nervio mediano']))
    expect(names('pns.lumbosacral.l.tibial')[0]).toMatch(/^Raíces del plexo lumbosacro L4–S\d$/)
    for (const n of [...med, ...names('sc.c5.l.fasciculus_gracilis'), ...names('wm.l.optic_tract')]) expect(n).not.toMatch(/izquierd|derech|asa de Meyer|Raíz C|^Fascículo (lateral|medial)|^Tronco superior|^$/)
    // single pieces and cord series keep the registry label (side dropped) and the segmental range
    expect(stationName({ key: 'x', ids: ['sc.c1.r.lateral_corticospinal', 'sc.s5.r.lateral_corticospinal', 'sc.t4.r.lateral_corticospinal'] }, () => 'Haz corticoespinal lateral C1 der.')).toBe('Haz corticoespinal lateral C1–S5')
  })
  it('cord pattern ids get a name from the registry patterns (search, captions)', () => {
    expect(fullName(reg as never, 'sc.s3.l.onuf')).toBe('Núcleo de Onuf S3 izquierdo')
    expect(fullName(reg as never, 'sc.c5.l.hemicord')).toBe('Hemimédula C5 izquierda')
    expect(fullName(reg as never, 'sc.t4.m.anterior_white_commissure')).toBe('Comisura blanca anterior T4')
  })
  it('floating label of a pathway station names the station, not its first piece (3D-F-05)', () => {
    const ids = (RENDERABLE as { ids: string[] }).ids
    const lab = (id: string) => fullName(reg as never, id)
    const short = (id: string) => `short:${id}`
    const sts = pathStations(pathwayOf('pns.brachial.l.median', ids)!.ids)
    const roots = sts.find((st) => st.key === 'pns.brachial.l.roots')!
    expect(pathStationLabel(roots, lab, short)).toBe('Raíces del plexo braquial C6–T1')
    expect(pathStationLabel(roots, lab, short, 'en')).toBe('Brachial plexus roots C6–T1')
    // a single piece keeps the viewer's short label (with the side)
    const nerve = sts.find((st) => st.ids.length === 1)!
    expect(pathStationLabel(nerve, lab, short)).toBe(`short:${nerve.ids[0]}`)
  })
  it('schematic flags, explode groups and clinical blurbs', () => {
    expect(isSchematic('pns.brachial.l.median')).toBe(true)
    expect(isSchematic('sub.l.thalamus')).toBe(false)
    expect(explodeGroup('ctx.l.precentral')).toBe('ctx.l.frontal')
    expect(explodeGroup('ctx.r.cuneus')).toBe('ctx.r.occipital')
    expect(blurbOf('cb.l.hemisphere')).toMatch(/IPSILATERAL/)
    expect(blurbOf('wm.r.internal_capsule_posterior_limb')).toMatch(/hemiparesia/)
  })
})

describe('single-lesion results keep their v2 presentation', () => {
  it('left MCA: no multifocal block, ladder present', () => {
    const out = localize(mca as any, { registry: reg as any })
    expect(present(out).lesions).toBeUndefined()
    expect(out.summary.confident.probability).toBeGreaterThanOrEqual(0.7)
  })
})
