import { describe, expect, it } from 'vitest'
import schema from '../../algo/schema/exam.schema.json'
import { DERMATOMES, lookupLeaf, NERVES } from '../src/catalog/catalog'

const S: any = schema
const resolve = (n: any): any => (n?.$ref ? resolve(S.$defs[n.$ref.split('/').pop()]) : n)
const keysOf = (pn: any): string[] | null => {
  const r = resolve(pn)
  if (r?.enum) return r.enum
  if (r?.anyOf) return [...DERMATOMES, ...NERVES]
  return null
}
/** All leaf pointers the schema accepts (maps expanded over their enumerated keys). */
function leaves(node: any, base: string, out: string[]) {
  const n = resolve(node)
  const merged = { ...n, ...(n.allOf ? Object.assign({}, ...n.allOf.map(resolve).filter((x: any) => x && !x.if)) : {}) }
  if (merged.properties) { for (const [k, v] of Object.entries<any>(merged.properties)) leaves(v, `${base}/${k}`, out); return }
  if (merged.type === 'object' || merged.propertyNames) {
    const ks = merged.propertyNames ? keysOf(merged.propertyNames) : null
    if (ks && merged.additionalProperties) { for (const k of ks) leaves(merged.additionalProperties, `${base}/${k}`, out); return }
  }
  out.push(base)
}

describe('schema → catalog coverage', () => {
  it('every schema leaf has a form field', () => {
    const out: string[] = []
    for (const [k, v] of Object.entries<any>(S.properties)) if (k !== 'schema_version' && k !== 'meta') leaves(v, `/${k}`, out)
    leaves(S.properties.meta.properties.handedness, '/meta/handedness', out)
    leaves(S.properties.meta.properties.nihss, '/meta/nihss', out)
    const missing = out.filter((p) => !lookupLeaf(p))
    expect(missing).toEqual([])
    expect(out.length).toBeGreaterThan(500)
  })
})
