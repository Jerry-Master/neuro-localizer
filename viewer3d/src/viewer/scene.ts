import * as THREE from 'three'

/** Conjunto de regiones de una malla: atributo de vértice (índice) + lista de atlas_id. */
export interface RegionSet { name: string; attr: THREE.BufferAttribute; regions: string[] }
/** Estadística local (espacio de la malla) de una región: caja, suma de normales, nº de vértices. */
export interface RegionStats { box: THREE.Box3; nsum: THREE.Vector3; count: number }
/** Malla de una capa. `region`: lleva _REGION (coloreable, seleccionable). `shell`: exterior translúcido de contexto. */
export interface RegionMesh {
  kind: 'region' | 'shell'
  mesh: THREE.Mesh
  layer: string
  sets: RegionSet[]
  regions: string[]
  hemi?: 'l' | 'r'
  baseOpacity: number
  stats: Map<string, RegionStats>
  isolate?: THREE.Mesh
  /** Pase previo solo de profundidad (corteza translúcida): se ve solo la superficie más cercana, sin surcos superpuestos. */
  prepass?: THREE.Mesh
}

/** Material con «contorno» (rim/fresnel) activable por uniforme: alpha *= silueta. Coste: 1 dot por fragmento. */
export function makeRegionMaterial(side: THREE.Side) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side })
  const uRim = { value: 0 }
  mat.userData.uRim = uRim
  mat.onBeforeCompile = sh => {
    sh.uniforms.uRim = uRim
    sh.fragmentShader = 'uniform float uRim;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
      `float nlRim = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
       diffuseColor.a *= mix(1.0, clamp(pow(nlRim, 2.2) * 1.8, 0.04, 1.0), uRim);
       #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey = () => 'nl-rim'
  return mat
}

/** Una pasada por vértice: caja y normales por región para cada conjunto (para encuadrar y elegir dirección). */
export function computeStats(m: RegionMesh) {
  const pos = m.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
  const nor = m.mesh.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined
  const p = new THREE.Vector3(), n = new THREE.Vector3()
  for (const st of m.sets) {
    const loc: RegionStats[] = st.regions.map(() => ({ box: new THREE.Box3(), nsum: new THREE.Vector3(), count: 0 }))
    for (let i = 0; i < pos.count; i++) {
      const s = loc[st.attr.getX(i)]; if (!s) continue
      p.fromBufferAttribute(pos, i); s.box.expandByPoint(p); s.count++
      if (nor) { n.fromBufferAttribute(nor, i); s.nsum.add(n) }
    }
    st.regions.forEach((id, k) => { if (loc[k].count) m.stats.set(id, loc[k]) })
  }
}

/** Índice completo de la malla unida. «Separar estructuras» lo cambia por uno sin los triángulos entre grupos; se guarda la
 *  primera vez que se pide, así que hay que llamarla antes de separar. */
export const fullIndex = (mesh: THREE.Mesh) => (mesh.userData.nlFullIdx ??= mesh.geometry.getIndex()) as THREE.BufferAttribute | null

/** Lee la posición unida (sin separar) de un vértice, esté o no separada la malla. */
export function basePosition(mesh: THREE.Mesh, i: number, out: THREE.Vector3) {
  const base = mesh.userData.nlBasePos as Float32Array | undefined
  return base ? out.fromArray(base, 3 * i) : out.fromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute, i)
}

/** Deshace «Separar estructuras». La escena vive en la caché de useGLTF y sobrevive al visor: un visor nuevo, con el control a
 *  cero, la recibiría separada. Si nunca se separó no toca nada. */
export function assemble(mesh: THREE.Mesh) {
  const g = mesh.geometry, { nlFullIdx, nlBasePos, nlBaseObjPos } = mesh.userData
  if (nlFullIdx && g.getIndex() !== nlFullIdx) g.setIndex(nlFullIdx)
  if (nlBasePos) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute
    ;(pos.array as Float32Array).set(nlBasePos); pos.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox()
  }
  if (nlBaseObjPos) mesh.position.copy(nlBaseObjPos)
}

/** Quita la malla de «Aislar lesión» colgada de `mesh`. Comparte atributos con la malla base: se sueltan sin liberarlos. La
 *  escena vive en la caché de useGLTF, así que una malla que se quede colgada aparece en el visor siguiente. */
export function dropIsolate(mesh: THREE.Mesh) {
  for (const c of [...mesh.children]) {
    if (!c.userData?.nlIsolate) continue
    mesh.remove(c)
    const g = (c as THREE.Mesh).geometry
    for (const k of Object.keys(g.attributes)) g.deleteAttribute(k)
    g.dispose()
  }
}

/** Índice con solo los triángulos cuyos 3 vértices pertenecen a `keep` (para «Aislar»). */
export function filteredIndex(m: RegionMesh, keep: (vertex: number) => boolean): THREE.BufferAttribute | null {
  const g = m.mesh.geometry; const idx = g.getIndex(); const n = idx ? idx.count : g.getAttribute('position').count
  const out: number[] = []
  for (let t = 0; t < n; t += 3) {
    const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2
    if (keep(a) && keep(b) && keep(c)) out.push(a, b, c)
  }
  if (!out.length) return null
  return new THREE.BufferAttribute(g.getAttribute('position').count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)
}

/** Lee una variable CSS (tokens --nl-*) del documento. */
export const cssVar = (name: string, fallback: string) =>
  (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || fallback

/** Trace elongated limb nerves along the centres of successive transverse bins.
 * Roots and plexus groups branch, so they keep their separate station markers. */
export function nerveTrace(meshes: RegionMesh[], ids: string[]) {
  if (!ids.length || !ids.every(id => /^pns\.[^.]+\.[lr]\.(?!root_|.*_cord|.*_trunk)/.test(id))) return []
  const bins = new Map<number, {sum:THREE.Vector3; count:number}>()
  const p = new THREE.Vector3()
  for (const m of meshes) {
    if (m.layer !== 'pns' || m.kind !== 'region') continue
    const st = m.sets[0], pos = m.mesh.geometry.getAttribute('position')
    const keep = st.regions.map(id => ids.includes(id))
    m.mesh.updateWorldMatrix(true,false)
    for (let i=0; i<pos.count; i++) {
      if (!keep[st.attr.getX(i)]) continue
      p.fromBufferAttribute(pos,i).applyMatrix4(m.mesh.matrixWorld)
      const k = Math.floor(p.y/12)
      const bin = bins.get(k) ?? {sum:new THREE.Vector3(), count:0}
      bin.sum.add(p); bin.count++; bins.set(k,bin)
    }
  }
  return [...bins.values()].map(b => b.sum.divideScalar(b.count)).sort((a,b) => b.y-a.y)
}

/** Prefer a short unobstructed view from the affected side. Bounding boxes are
 * a cheap proxy for occlusion, evaluated only when framing internal targets. */
export function clearView(meshes: RegionMesh[], ids: string[], center: THREE.Vector3, initial: THREE.Vector3) {
  const targets = new Set(ids)
  const obstacles: THREE.Box3[] = []
  for (const m of meshes) {
    if (!m.mesh.visible || !['deep','brainstem','territories'].includes(m.layer)) continue
    m.mesh.updateWorldMatrix(true,false)
    for (const [id,st] of m.stats) {
      if (targets.has(id)) continue
      const box = st.box.clone().applyMatrix4(m.mesh.matrixWorld)
      if (!box.containsPoint(center) && box.distanceToPoint(center)<65) obstacles.push(box)
    }
  }
  const ray = new THREE.Ray(center)
  let best = initial, score = Infinity
  for (const angle of [0,.38,-.38,.75,-.75]) {
    const dir = initial.clone().applyAxisAngle(new THREE.Vector3(0,1,0),angle)
    if (initial.x*dir.x < 0) continue
    ray.direction.copy(dir)
    const cost = Math.abs(angle) + obstacles.reduce((n,box) => n + Number(ray.intersectsBox(box)),0)
    if (cost < score) { best = dir; score = cost }
  }
  return best
}
