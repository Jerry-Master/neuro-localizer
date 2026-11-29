import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EXAMPLES, EXAMPLE_GROUPS } from '../src/app/examples'
import { runEngineSync } from '../src/engine/run'
import { present } from '../src/result/present'

const FIX = new URL('../../algo/fixtures/', import.meta.url)
const UND = new URL('../../algo/fixtures/undetermined/', import.meta.url)

describe('example cases (0.4.0)', () => {
  it('every fixture is offered, with a name and a group', () => {
    const files = readdirSync(FIX).filter((f) => f.endsWith('.input.json')).map((f) => f.replace('.input.json', ''))
    const ids = EXAMPLES.map((e) => e.id)
    for (const f of files) expect(ids, f).toContain(f)
    for (const e of EXAMPLES) { expect(e.name?.es).toBeTruthy(); expect(e.name?.en).toBeTruthy(); expect(e.group).toBeTruthy() }
  })
  it('grouped by where the lesion is: cortex, brainstem, spinal cord, peripheral, then multifocal', () => {
    expect(EXAMPLE_GROUPS.map((g) => g.id)).toEqual(['cortex', 'brainstem', 'spinal', 'pns', 'cognition', 'multi'])
    expect(EXAMPLE_GROUPS.reduce((a, g) => a + g.items.length, 0)).toBe(EXAMPLES.length)
    expect(EXAMPLES.length).toBeGreaterThanOrEqual(45)
  })
  it('the group matches the level of the engine result', () => {
    const LEVELS: Record<string, string[]> = { cortex: ['cortex', 'subcortical', 'undetermined'], brainstem: ['brainstem', 'cerebellum', 'cranial_nerve'], spinal: ['spinal_cord', 'cns_unspecified'], pns: ['root', 'plexus', 'peripheral_nerve', 'cauda_equina', 'polyneuropathy', 'nmj', 'muscle', 'pns_unspecified'] }
    for (const e of EXAMPLES.filter((x) => x.group !== 'multi' && x.group !== 'cognition')) {
      const out = runEngineSync(JSON.parse(readFileSync(new URL(`${e.id}.input.json`, FIX), 'utf8')))
      expect(LEVELS[e.group!], `${e.id}: ${out.hypotheses[0].level}`).toContain(out.hypotheses[0].level)
    }
  })
})

describe('«no lo sé» (status undetermined)', () => {
  for (const f of readdirSync(UND).filter((x) => x.endsWith('.input.json'))) it(f, () => {
    const out = runEngineSync(JSON.parse(readFileSync(new URL(f, UND), 'utf8')))
    const p = present(out)
    if (out.status === 'insufficient_data') { expect(p.status).toBe('none'); return }
    expect(p).toMatchObject({ status: 'ok', undetermined: true, low: false })
    expect(p.unknown).toBeGreaterThan(0)
  })
})
