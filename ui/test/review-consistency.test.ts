import { describe, expect, it } from 'vitest'
import { allItems } from '../src/review/model'
import { condToNode, nodeText } from '../src/result/explain'

// A rule must never read as «X y no X»: the same condition text positive and negated under one AND.
describe('review texts', () => {
  it('no condition appears both required and forbidden', () => {
    const bad: string[] = []
    for (const i of allItems()) {
      const pos: string[] = [], neg: string[] = []
      const w = (n: any, negated: boolean) => {
        if (n.children?.length || n.op === 'not') (n.children ?? []).forEach((k: any) => w(k, n.op === 'not' ? !negated : negated))
        else (negated ? neg : pos).push(nodeText(n, 'es'))
      }
      w(condToNode(i.rule.when), false)
      if (pos.some((p) => neg.includes(p))) bad.push(i.id)
    }
    expect(bad).toEqual([])
  })
})
