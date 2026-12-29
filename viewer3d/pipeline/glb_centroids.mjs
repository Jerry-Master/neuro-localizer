// Region centroids and bounds of published (meshopt-quantized) GLBs, in the viewer frame (node world matrices applied).
// Usage (from viewer3d/): node pipeline/glb_centroids.mjs out.json public/assets/spinal.high.glb [more.glb …]
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import fs from 'node:fs'
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const mul = (m, p) => [0, 1, 2].map((k) => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k])
const out = {}
for (const f of process.argv.slice(3)) {
  const doc = await io.read(f)
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue
    const M = node.getWorldMatrix(); const ex = mesh.getExtras() ?? {}
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION'); const sets = []
      if (ex.regions && prim.getAttribute('_REGION')) sets.push([prim.getAttribute('_REGION'), ex.regions])
      for (const [nm, ids] of Object.entries(ex.region_sets ?? {})) { const a = prim.getAttribute(nm.toUpperCase()) ?? prim.getAttribute(nm); if (a) sets.push([a, ids]) }
      const hemi = prim.getAttribute('_HEMI'), region = prim.getAttribute('_REGION')
      if (hemi && region) {
        if (hemi.getCount() !== pos.getCount()) throw Error(f + ': incomplete _HEMI')
        for (let i=0; i<pos.getCount(); i++) {
          const id = ex.regions[region.getScalar(i)]
          const wanted = id.split('.').slice(0,3).join('.') + '.hemicord'
          if (ex.region_sets._hemi[hemi.getScalar(i)] !== wanted) throw Error(f + ': wrong _HEMI for ' + id)
        }
      }
      for (const [reg, ids] of sets) {
        const acc = {}
        for (let i = 0; i < pos.getCount(); i++) {
          const p = mul(M, pos.getElement(i, [])); const r = ids[reg.getScalar(i)]
          const a = (acc[r] ??= { n: 0, s: [0, 0, 0], min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] })
          a.n++; for (let k = 0; k < 3; k++) { a.s[k] += p[k]; a.min[k] = Math.min(a.min[k], p[k]); a.max[k] = Math.max(a.max[k], p[k]) }
        }
        for (const [r, a] of Object.entries(acc)) if (!out[r] || out[r].n < a.n) out[r] = { c: a.s.map((x) => +(x / a.n).toFixed(2)), min: a.min.map((x) => +x.toFixed(2)), max: a.max.map((x) => +x.toFixed(2)), n: a.n }
      }
    }
  }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out))
