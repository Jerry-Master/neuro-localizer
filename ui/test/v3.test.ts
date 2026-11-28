// v3 pure logic: compatible zone for coarse results, multifocal presentation, plain-language explanations, functional units
// and pathways of the 3D inspector, decision graph construction. No IDs, pointers or codes may reach clinical text.
import { describe, expect, it } from 'vitest'
import { mapHighlight, zoneFor } from '../src/result/highlight'
import { present } from '../src/result/present'
import { globLabel, nodeText, predicateText, signLabel, templateText } from '../src/result/explain'
import { blurbOf, explodeGroup, functionalUnit, isSchematic, pathwayOf } from '../../viewer3d/src/viewer/anatomy'
import { buildGraph } from '../src/components/DecisionGraph'
import { localize } from '../../algo/src/index.ts'
import reg from '../../docs/atlas-registry-draft.json'
import mf from '../../algo/fixtures/multifocal/wallenberg_right__peroneal_left.input.json'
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
    expect(new Set(g.nodes.map((n) => n.col))).toEqual(new Set([0, 1, 2, 3]))
    expect(g.edges.filter((e) => e.to === 'r')).toHaveLength(2)
    for (const n of g.nodes) { expect(clean(n.label), n.label).toBe(true); if (n.sub) expect(clean(n.sub), n.sub).toBe(true) }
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
