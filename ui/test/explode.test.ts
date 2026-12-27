import { describe, expect, it } from 'vitest'
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three'
import { assemble, basePosition, dropIsolate, fullIndex } from '../../viewer3d/src/viewer/scene'

const BASE = [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]
const quad = () => {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(BASE), 3)); g.setIndex([0, 1, 2, 1, 3, 2])
  return new Mesh(g) as any
}
const positions = (m: any) => [...m.geometry.getAttribute('position').array]

describe('«Separar estructuras» on the cached model', () => {
  it('a separated mesh gives its whole geometry back to the next viewer', () => {
    const m = quad(), whole = fullIndex(m)
    // what the viewer does while separated: moved vertices, no triangles between groups, moved shell
    m.userData.nlBasePos = new Float32Array(BASE); m.userData.nlBaseObjPos = new Vector3(1, 2, 3)
    m.geometry.getAttribute('position').array.fill(9); m.geometry.setIndex([0, 1, 2]); m.position.set(7, 7, 7)
    // a plan made meanwhile (another layer loads) still reads the whole model
    expect(fullIndex(m)).toBe(whole)
    expect(basePosition(m, 3, new Vector3()).toArray()).toEqual([1, 1, 0])
    assemble(m)
    expect(positions(m)).toEqual(BASE)
    expect(m.geometry.getIndex()).toBe(whole)
    expect(m.position.toArray()).toEqual([1, 2, 3])
    expect(m.geometry.boundingBox.max.toArray()).toEqual([1, 1, 0])
  })
  it('a mesh that was never separated is left alone', () => {
    const m = quad(), before = m.geometry.getIndex()
    assemble(m)
    expect(positions(m)).toEqual(BASE); expect(m.geometry.getIndex()).toBe(before); expect(m.geometry.boundingBox).toBeNull()
  })
})

describe('«Aislar lesión» on the cached model', () => {
  it('the isolated overlay is removed and the shared attributes stay on the base mesh', () => {
    const m = quad(), g = new BufferGeometry()
    for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a as any)
    const ov = new Mesh(g); ov.userData.nlIsolate = true
    const other = new Mesh(new BufferGeometry()); other.userData.nlOverlay = true
    m.add(ov); m.add(other)
    dropIsolate(m)
    expect(m.children).toEqual([other])
    expect(positions(m)).toEqual(BASE)
  })
})
