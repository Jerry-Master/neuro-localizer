// Every option of every form field must be reachable by saying what the form shows («<field> <option> [side]»).
import { describe, expect, it } from 'vitest'
import { FIELDS, isSided, leafPtr } from '../src/catalog/catalog'
import { optionLabel } from '../src/model/format'
import { parseText } from '../src/parse/parser'

const clean = (s: string) => s.replace(/\([^)]*\)/g, ' ').replace(/^[IVX]+(?:[–-][IVX]+)?\s*·/, ' ').replace(/·/g, ' ').replace(/\s+/g, ' ').trim()

export function cases() {
  const out: { text: string; ptr: string; v: unknown }[] = []
  for (const { field: fl, group } of FIELDS) {
    if (fl.control === 'hidden') continue
    const side = isSided(fl) ? ' derecho' : ''
    const ptr = isSided(fl) ? leafPtr(fl, 'R') : fl.ptr
    let name = /^\/motor\//.test(fl.ptr) ? fl.label.es.replace(/[()]/g, '') : clean(fl.label.es)
    if (/^\/motor\/atrophy\//.test(fl.ptr)) name = `atrofia ${name}`
    if (/^\/motor\/fasciculations\//.test(fl.ptr)) name = `fasciculaciones ${name}`
    if (/^\/motor\/groups\//.test(fl.ptr)) name = `fuerza ${name}`
    if (/^\/reflexes\/reinforced\//.test(fl.ptr)) name = `reflejo ${name} con refuerzo`
    if (/^\/reflexes\/deep_tendon\//.test(fl.ptr)) name = `reflejo ${name}`
    if (/^\/sensory\/patterns\//.test(fl.ptr)) continue // multi-field patterns: tested as whole sentences
    if (/^\/sensory\/overall\//.test(fl.ptr)) name = `sensibilidad ${name}`
    if (fl.control === 'bool') { out.push({ text: `${name}${side}`, ptr, v: true }); continue }
    if (fl.control === 'number') { const v = fl.max! >= 3 ? 3 : fl.max!; out.push({ text: `${name} ${v}${side}`, ptr, v }); continue }
    if (fl.control === 'measure') { out.push({ text: `${name} 0,5${side}`, ptr, v: '0,5' }); continue }
    for (const v of fl.options ?? []) {
      const label = fl.control === 'mrc' ? `${v}/5` : clean(optionLabel(fl, v, 'es'))
      const value = fl.control === 'multi' ? [v] : v
      out.push({ text: `${name} ${label}${side}`, ptr, v: value })
    }
    void group
  }
  return out
}

describe('form coverage by dictation', () => {
  it('reaches every field option, either directly or as an option the doctor taps', () => {
    const all = cases()
    const failed = all.filter(({ text, ptr, v }) => {
      const o = parseText(text)
      const same = (p: { ptr: string; v: unknown }) => p.ptr === ptr && JSON.stringify(p.v) === JSON.stringify(v)
      return !o.findings.some(same) && !o.pending.some((q) => q.options.some((x) => x.patch.some(same)))
    })
    if (process.env.COVERAGE_REPORT) console.log(`COV ${all.length - failed.length}/${all.length}\n` + failed.map((f) => `COV ${f.text} => ${f.ptr}=${JSON.stringify(f.v)} :: ${JSON.stringify(parseText(f.text).findings.map((x) => x.ptr + '=' + x.v))}`).join('\n'))
    expect(failed.map((f) => f.text)).toEqual([])
  })
})
