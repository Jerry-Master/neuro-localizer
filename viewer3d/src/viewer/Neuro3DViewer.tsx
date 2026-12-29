import { Component, forwardRef, Suspense, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AdaptiveDpr, CameraControls, CameraControlsImpl, GizmoHelper, Line, PerformanceMonitor, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { LAYERS, layerDefaults, LOADING_TEXT, loadingState, type LayerDef } from './layers'
import { Registry, type RegistryJson } from './registry'
import { lesionColor, ROLE_MIX, SYS_COLORS, TERRITORY_COLOR, TERRITORY_MIX, territoryTint } from './styles'
import { clearView, nerveTrace, assemble, basePosition, dropIsolate, computeStats, cssVar, filteredIndex, fullIndex, makeRegionMaterial, type RegionMesh, type RegionSet } from './scene'
import type { ClipState, ContextMode, HighlightPayload, LayerUiState, LesionType, Neuro3DViewerHandle, ResolvedEntry, Role, ViewName } from './types'
import { explodeGroup, FIXED_GROUPS, functionalUnit, pathStationLabel, pathStations } from './anatomy'
import { assetUrl } from './assetUrl'
import { Icon } from './icons'
import './viewer.css'

export interface RegionPick { id: string; label: string | null; territory?: string; territoryLabel?: string | null; unit?: string[]; layer?: string }
export interface Neuro3DViewerProps {
  payload?: HighlightPayload | null
  registryUrl?: string
  lod?: 'auto' | 'high' | 'low'
  /** Visibilidad/opacidad por capa (clave de layers.ts). Si falta, `layerDefaults(payload)`. */
  layers?: Record<string, LayerUiState>
  /** Cómo se ven los sistemas no implicados cuando hay resaltado. */
  context?: ContextMode
  /** Corteza translúcida automática si la lesión es profunda (tronco, núcleos, médula, vasos). */
  autoGhost?: boolean
  /** Aislar: atenúa todo salvo la estructura seleccionada o, si no hay, lo resaltado. */
  isolate?: boolean
  /** Modo depuración (?debug=1): IDs en etiquetas y ganchos window.__n3d. */
  debug?: boolean
  /** Cubo de orientación (arriba a la derecha). La app de ui/ lo desactiva: sus controles son Ampliar, Estructuras y Recentrar. */
  gizmo?: boolean
  /** Idioma de los avisos de carga. */
  lang?: 'es' | 'en'
  /** v3: exploded view 0 (assembled) – 1 (fully separated). */
  explode?: number
  /** v3: slice plane (null = none). */
  clip?: ClipState | null
  onResolved?: (r: ResolvedEntry[]) => void
  onRegionSelected?: (pick: RegionPick | null) => void
  onViewChange?: (v: ViewName | null) => void
  onReady?: (info: { registry_version: string; layers: string[] }) => void
  style?: CSSProperties
}

const ZERO: LayerUiState = { visible: false, opacity: 1 }
export { layerDefaults }

/** Test-only light mode (e2e on software WebGL): low meshes, DPR 1, no antialias. Opt-in via
 *  localStorage 'nl.viewer.e2eLight' = '1' (set by the Playwright specs); never set by the app, so production is unchanged. */
const e2eLight = (() => { try { return localStorage.getItem('nl.viewer.e2eLight') === '1' } catch { return false } })()
const maxDpr = () => e2eLight ? 1 : Math.min(2, window.devicePixelRatio || 1)

function pickLod(lod: Neuro3DViewerProps['lod']): 'high' | 'low' {
  if (e2eLight) return 'low'
  if (lod && lod !== 'auto') return lod
  const nav = navigator as Navigator & { deviceMemory?: number }
  return (nav.deviceMemory ?? 8) < 4 ? 'low' : 'high'
}
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/* ------------------------------------------------------------------ carga de capas */
function Layer({ def, lod, onLoaded }: { def: LayerDef; lod: 'high' | 'low'; onLoaded: (key: string, m: RegionMesh[]) => void }) {
  const gltf = useGLTF(def.url![lod], false, true)
  const meshes = useMemo(() => {
    const out: RegionMesh[] = []
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse(o => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || mesh.userData?.nlOverlay) return
      assemble(mesh)   // la escena en caché puede venir separada por un visor anterior
      dropIsolate(mesh)   // … o con la lesión aislada
      const ud = mesh.userData ?? {}
      const sets: RegionSet[] = []
      const main = mesh.geometry.getAttribute('_region') as THREE.BufferAttribute
      if (main && ud.regions?.length) sets.push({ name: '_region', attr: main, regions: ud.regions })
      for (const [name, ids] of Object.entries((ud.region_sets ?? {}) as Record<string, string[]>)) {
        const a = mesh.geometry.getAttribute(name) as THREE.BufferAttribute
        if (a && ids.length) sets.push({ name, attr: a, regions: ids })
      }
      if (!sets.length) {   // exterior translúcido de contexto: conserva su material glTF
        const mat = mesh.material as THREE.Material
        out.push({ kind: 'shell', mesh, layer: def.key, sets, regions: [], baseOpacity: mat.userData.nlBaseOpacity ??= mat.opacity, stats: new Map() })
        mesh.raycast = () => {}
        return
      }
      const n = mesh.geometry.getAttribute('position').count
      if (!mesh.geometry.getAttribute('color')) mesh.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
      // 3D-B-07: the cached scene keeps the colours of the previous viewer (another case, another date): start from rest
      { const col = mesh.geometry.getAttribute('color') as THREE.BufferAttribute, b = new THREE.Color(SYS_COLORS[def.key] ?? SYS_COLORS.cortex)
        for (let i = 0; i < col.count; i++) col.setXYZ(i, b.r, b.g, b.b); col.needsUpdate = true }
      if (!mesh.userData.nlMat) mesh.userData.nlMat = makeRegionMaterial(def.base ? THREE.FrontSide : THREE.DoubleSide)
      mesh.material = mesh.userData.nlMat
      const r0 = sets[0].regions[0] ?? ''
      const rm: RegionMesh = { kind: 'region', mesh, sets, regions: sets.flatMap(x => x.regions), layer: def.key, baseOpacity: 1, stats: new Map(),
        hemi: def.key === 'cortex' ? (r0.startsWith('ctx.l') ? 'l' : r0.startsWith('ctx.r') ? 'r' : undefined) : undefined }
      if (def.base) {
        const pre = (mesh.userData.nlPre as THREE.Mesh | undefined) ?? new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true }))
        pre.userData.nlOverlay = true; pre.renderOrder = 3; pre.visible = false; pre.raycast = () => {}
        if (!mesh.userData.nlPre) { mesh.add(pre); mesh.userData.nlPre = pre }
        rm.prepass = pre
      }
      computeStats(rm)
      out.push(rm)
    })
    return out
  }, [gltf, def.key, def.base])
  useEffect(() => { onLoaded(def.key, meshes) }, [meshes, def.key, onLoaded])
  return <primitive object={gltf.scene} />
}

class LayerBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.error('[Neuro3D] fallo al cargar capa', e); this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

/** Aviso de carga: aparece si la espera pasa de 130 ms (en caché no parpadea) y se desvanece cuando la capa ya está pintada. */
const SHOW_MS = 130, FADE_MS = 150
function LoadStatus({ text, kind }: { text: string | null; kind: 'main' | 'extra' }) {
  const [shown, setShown] = useState<string | null>(null)
  const [out, setOut] = useState(false)
  const visible = shown !== null
  useEffect(() => {
    if (text) {
      if (visible) { setShown(text); setOut(false); return }
      const id = window.setTimeout(() => { setShown(text); setOut(false) }, SHOW_MS)
      return () => window.clearTimeout(id)
    }
    if (!visible) return
    let id = 0, raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { setOut(true); id = window.setTimeout(() => setShown(null), FADE_MS) }) })
    return () => { cancelAnimationFrame(raf); window.clearTimeout(id) }
  }, [text, visible])
  return <div className={`n3d-load is-${kind}${out ? ' is-out' : ''}`} role="status" aria-live="polite">{visible && <><i className="n3d-spin" aria-hidden="true" /><span>{shown}</span></>}</div>
}

/* ------------------------------------------------------------------ color y apariencia */
interface Highlight { styleOf: Map<string, THREE.Color>; strength: Map<string, number>; terrOnly: Set<string>; any: boolean }
function buildHighlight(resolution: ResolvedEntry[]): Highlight {
  const styleOf = new Map<string, THREE.Color>(), strength = new Map<string, number>(), terrOnly = new Set<string>()
  const terrCol = new THREE.Color(cssVar('--nl-sys-territory', TERRITORY_COLOR))
  for (const r of resolution) {
    const terr = (r.entry.role as string) === 'territory'   // 3D-B-06: its own faint colour, never the lesion's
    const role = (r.entry.role ?? 'lesion') as Role
    const col = terr ? terrCol : new THREE.Color(lesionColor(r.entry.lesion_type as LesionType | undefined))
    for (const id of r.renderIds) {
      const mix = terr ? TERRITORY_MIX : ROLE_MIX[role] ?? 1
      if (mix >= (strength.get(id) ?? 0)) { strength.set(id, mix); styleOf.set(id, col); if (terr) terrOnly.add(id); else terrOnly.delete(id) }
    }
  }
  return { styleOf, strength, terrOnly, any: strength.size > 0 }
}

interface AppearanceInfo { implicated: Set<string>; hlCortex: number; hlOther: number; hlVasc: number }

function Appearance(props: {
  meshes: RegionMesh[]; hl: Highlight; selectedIds: Set<string>; layers: Record<string, LayerUiState>; context: ContextMode
  autoGhost: boolean; isolate: boolean; hiddenHemi: 'l' | 'r' | null; posKey?: number; effRef: { current: Record<string, number> }
}) {
  const { meshes, hl, selectedIds, layers, context, autoGhost, isolate, hiddenHemi, posKey, effRef } = props
  const invalidate = useThree(s => s.invalidate)
  const terrOn = !!layers.territories?.visible

  // 1) color por vértice (solo cuando cambia el resultado, la selección o el modo territorios)
  const info = useMemo<AppearanceInfo>(() => {
    const implicated = new Set<string>(); let hlCortex = 0, hlOther = 0, hlVasc = 0
    const white = new THREE.Color('#ffffff'), selCol = new THREE.Color(cssVar('--nl-viewer-select', '#1aa3b8'))
    for (const m of meshes) {
      if (m.kind !== 'region') continue
      const base = new THREE.Color(SYS_COLORS[m.layer] ?? SYS_COLORS.cortex)
      const terrSet = m.sets.find(s => s.name === '_terr')
      const sets = m.sets.filter(s => s !== terrSet || terrOn)        // territorios corticales solo con su capa visible
      const tintSet = m.layer === 'territories' ? m.sets[0] : terrOn ? terrSet : undefined
      const tint = tintSet ? tintSet.regions.map(id => base.clone().lerp(territoryTint(id), m.layer === 'territories' ? 1 : 0.55)) : null
      const setCol = sets.map(st => st.regions.map(id => hl.styleOf.get(id) ?? null))
      const setStr = sets.map(st => st.regions.map(id => hl.strength.get(id) ?? 0))
      const setTerr = sets.map(st => st.regions.map(id => hl.terrOnly.has(id)))
      const setSel = sets.map(st => st.regions.map(id => selectedIds.has(id)))
      const col = m.mesh.geometry.getAttribute('color') as THREE.BufferAttribute
      const c = new THREE.Color(); let any = 0
      for (let i = 0; i < col.count; i++) {
        c.copy(tint ? (tint[tintSet!.attr.getX(i)] ?? base) : base)
        let best = 0, sel = false, hc: THREE.Color | null = null, terr = false
        for (let s = 0; s < sets.length; s++) {
          const k = sets[s].attr.getX(i); const st = setStr[s][k]
          if (st > best) { best = st; hc = setCol[s][k]; terr = setTerr[s][k] }
          if (setSel[s][k]) sel = true
        }
        if (hc) { c.lerp(hc, best); if (sel) c.lerp(white, 0.32) }   // la lesión conserva su color; seleccionada, más clara
        else if (sel) c.lerp(selCol, 0.7)               // selección (unidad funcional entera) en color de selección
        col.setXYZ(i, c.r, c.g, c.b)
        if (best > 0 && !terr) any++   // a territory alone does not make its layer «implicated» (the cortex still goes translucent)
      }
      col.needsUpdate = true
      if (any) { implicated.add(m.layer); if (m.layer === 'cortex') hlCortex += any; else hlOther += any; if (m.layer === 'vessels') hlVasc += any }
    }
    return { implicated, hlCortex, hlOther, hlVasc }
  }, [meshes, hl, selectedIds, terrOn])

  // 2) aislar: malla superpuesta con solo los triángulos del foco (comparte atributos, sin copiar vértices)
  useLayoutEffect(() => {
    const focus = selectedIds.size ? selectedIds : new Set([...hl.strength].filter(([, s]) => s > ROLE_MIX.spared).map(([id]) => id))
    for (const m of meshes) {
      if (m.isolate) { dropIsolate(m.mesh); m.isolate = undefined }
      if (!isolate || m.kind !== 'region' || !focus.size) continue
      const keepK = m.sets.map(st => st.regions.map(id => focus.has(id)))
      if (!keepK.some(a => a.some(Boolean))) continue
      const idx = filteredIndex(m, v => m.sets.some((st, s) => keepK[s][st.attr.getX(v)]))
      if (!idx) continue
      const g = new THREE.BufferGeometry()
      for (const [k, a] of Object.entries(m.mesh.geometry.attributes)) g.setAttribute(k, a)
      g.setIndex(idx)
      const ov = new THREE.Mesh(g, makeRegionMaterial(THREE.DoubleSide)); ov.userData.nlOverlay = true; ov.userData.nlIsolate = true; ov.renderOrder = 2
      m.mesh.add(ov); m.isolate = ov
    }
    invalidate()
  }, [meshes, isolate, selectedIds, hl, invalidate, posKey])
  // al desmontarse el visor: la malla base sigue en la caché y no debe llevarse la lesión aislada al visor siguiente
  useLayoutEffect(() => () => { for (const m of meshes) if (m.isolate) { dropIsolate(m.mesh); m.isolate = undefined } }, [meshes])

  // 3) visibilidad / opacidad / contorno (barato: solo uniformes y flags)
  useLayoutEffect(() => {
    const dim = 0.1
    const ghostCortex = autoGhost && info.hlOther > 0 && info.hlCortex === 0
    const deepLesion = info.implicated.has('brainstem') || info.implicated.has('spinal')   // tronco/médula: corteza casi invisible (≤0,1)
    const isoActive = isolate && meshes.some(m => m.isolate)
    for (const m of meshes) {
      const ls = layers[m.layer] ?? ZERO
      const vis = ls.visible && !(hiddenHemi && m.hemi === hiddenHemi)
      m.mesh.visible = vis
      let op = ls.opacity, rim = false
      if (hl.any && !info.implicated.has(m.layer)) { if (context === 'translucent') op *= 0.3; else if (context === 'outline') rim = true }
      // lesión profunda: corteza translúcida (cerebro «de cristal», solo la superficie más cercana); con vasos resaltados, semitransparente
      if (m.layer === 'cortex' && autoGhost && !ls.manual) op = Math.min(op, ghostCortex ? (deepLesion ? 0.08 : 0.16) : info.hlVasc > 0 ? 0.5 : 1)
      // v3: the cerebellum and deep nuclei would hide a brainstem or cord lesion: translucent unless they are implicated
      if (m.layer === 'deep' && autoGhost && !ls.manual && deepLesion && !info.implicated.has('deep')) op = Math.min(op, 0.14)
      effRef.current[m.layer] = op
      if (isoActive) { op = op * dim; rim = rim || m.kind === 'region' }
      const mat = m.mesh.material as THREE.MeshStandardMaterial
      if (m.kind === 'shell') { mat.opacity = m.baseOpacity * Math.min(1, op * (rim ? 0.6 : 1)); mat.depthWrite = false; continue }
      const transparent = op < 0.999 || rim
      if (mat.transparent !== transparent) mat.needsUpdate = true
      mat.transparent = transparent; mat.opacity = op; mat.depthWrite = !transparent
      ;(mat.userData.uRim as { value: number }).value = rim ? 1 : 0
      const usePre = !!m.prepass && transparent && !rim && op > 0.02
      if (m.prepass) m.prepass.visible = usePre
      m.mesh.renderOrder = usePre ? 4 : transparent ? 1 : 0
      m.mesh.userData.nlPickable = vis && op >= 0.3 && !rim
      if (m.isolate) m.isolate.userData.nlPickable = vis
    }
    invalidate()
  }, [meshes, info, hl, layers, context, autoGhost, isolate, hiddenHemi, invalidate])
  return null
}

/* ------------------------------------------------------------------ v3: vista separada y plano de corte */
/** Desplaza grupos anatómicos (lóbulos, núcleos, cerebelo, tronco…) alejándolos del centro del encéfalo. Las posiciones se
 *  escriben en CPU (copia float de las posiciones cuantizadas, solo la primera vez que se separa), así la selección, el
 *  encuadre y «Aislar» siguen funcionando. Con explode = 0 y sin separar nunca no toca nada:
 *  de la separación que dejó otro visor en la caché se encarga `assemble` al montar la capa. */
function Exploder({ meshes, explode, onMoved }: { meshes: RegionMesh[]; explode: number; onMoved: () => void }) {
  const invalidate = useThree(s => s.invalidate)
  const plan = useMemo(() => {
    const cent = new Map<string, { s: THREE.Vector3; n: number }>()
    const p = new THREE.Vector3()
    const per = meshes.filter(m => m.kind === 'region').map(m => {
      const st = m.sets[0]; const groups: string[] = []; const gi = new Map<string, number>()
      const rg = st.regions.map(id => { const g = explodeGroup(id); if (!gi.has(g)) { gi.set(g, groups.length); groups.push(g) } return gi.get(g)! })
      const pos = m.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
      const vg = new Uint16Array(pos.count); m.mesh.updateWorldMatrix(true, false)
      for (let i = 0; i < pos.count; i++) {
        const g = rg[st.attr.getX(i)] ?? 0; vg[i] = g
        if (i % 3 === 0) { basePosition(m.mesh, i, p).applyMatrix4(m.mesh.matrixWorld); const k = groups[g]; const c = cent.get(k) ?? { s: new THREE.Vector3(), n: 0 }; c.s.add(p); c.n++; cent.set(k, c) }
      }
      // triangles whose 3 vertices share a group: while separated, triangles spanning two groups would be stretched into walls
      const idx = fullIndex(m.mesh); const keep: number[] = []
      if (idx) for (let t = 0; t < idx.count; t += 3) { const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2); if (vg[a] === vg[b] && vg[b] === vg[c]) keep.push(a, b, c) }
      const sameIdx = idx && keep.length < idx.count ? new THREE.BufferAttribute(pos.count > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1) : null
      return { m, groups, vg, fullIdx: idx, sameIdx }
    })
    const C = (k: string) => { const c = cent.get(k); return c ? c.s.clone().divideScalar(c.n) : null }
    const th = [C('sub.l.thalamus'), C('sub.r.thalamus')].filter(Boolean) as THREE.Vector3[]
    let center = th.length ? th.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(th.length) : null
    if (!center) { const b = new THREE.Box3(); for (const [k, c] of cent) if (k.startsWith('ctx.')) b.expandByPoint(c.s.clone().divideScalar(c.n)); center = b.isEmpty() ? new THREE.Vector3() : b.getCenter(new THREE.Vector3()) }
    const offsets = new Map<string, THREE.Vector3>()
    for (const [k] of cent) {
      if (FIXED_GROUPS.has(k)) { offsets.set(k, new THREE.Vector3()); continue }
      const c = C(k)!; const d = c.clone().sub(center)
      if (k.startsWith('ctx.')) d.x += Math.sign(d.x || (k.startsWith('ctx.l') ? -1 : 1)) * 25   // hemisferios: hacia fuera
      if (k === 'sc') d.set(0, -1, 0.3)
      const len = d.length() || 1
      offsets.set(k, d.multiplyScalar((k === 'sc' ? 40 : 28 + 0.55 * len) / len))
    }
    return { per, offsets }
  }, [meshes])
  const moved = useRef(false)
  useEffect(() => {
    if (!explode && !moved.current) return
    moved.current = true
    const inv = new THREE.Matrix4(), lin = new THREE.Matrix3(), o = new THREE.Vector3()
    for (const { m, groups, vg, fullIdx, sameIdx } of plan.per) {
      const g = m.mesh.geometry
      if (sameIdx && fullIdx) { const want = explode > 0.001 ? sameIdx : fullIdx; if (g.getIndex() !== want) g.setIndex(want) }
      let base = m.mesh.userData.nlBasePos as Float32Array | undefined
      if (!base) {   // primera vez: posiciones float (las cuantizadas se saldrían de rango al desplazar)
        const q = g.getAttribute('position') as THREE.BufferAttribute; base = new Float32Array(q.count * 3)
        for (let i = 0; i < q.count; i++) { base[3 * i] = q.getX(i); base[3 * i + 1] = q.getY(i); base[3 * i + 2] = q.getZ(i) }
        g.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3)); m.mesh.userData.nlBasePos = base
      }
      m.mesh.updateWorldMatrix(true, false); inv.copy(m.mesh.matrixWorld).invert(); lin.setFromMatrix4(inv)
      const local = groups.map(k => o.copy(plan.offsets.get(k) ?? new THREE.Vector3()).applyMatrix3(lin).multiplyScalar(explode).toArray())
      const arr = (g.getAttribute('position') as THREE.BufferAttribute).array as Float32Array
      for (let i = 0; i < vg.length; i++) { const d = local[vg[i]]; arr[3 * i] = base[3 * i] + d[0]; arr[3 * i + 1] = base[3 * i + 1] + d[1]; arr[3 * i + 2] = base[3 * i + 2] + d[2] }
      g.getAttribute('position').needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox()
    }
    const SHELL: Record<string, string> = { brainstem: 'bs.pons', spinal: 'sc' }
    for (const m of meshes) if (m.kind === 'shell') {
      const k = SHELL[m.layer]; const off = k ? plan.offsets.get(k) : undefined
      if (!m.mesh.userData.nlBaseObjPos) m.mesh.userData.nlBaseObjPos = m.mesh.position.clone()
      m.mesh.position.copy(m.mesh.userData.nlBaseObjPos as THREE.Vector3)
      if (off && m.mesh.parent) { m.mesh.parent.updateWorldMatrix(true, false); lin.setFromMatrix4(inv.copy(m.mesh.parent.matrixWorld).invert()); m.mesh.position.add(o.copy(off).applyMatrix3(lin).multiplyScalar(explode)) }
    }
    invalidate()
    const t = window.setTimeout(() => { for (const { m } of plan.per) { m.stats.clear(); computeStats(m) } onMoved() }, 160)
    return () => window.clearTimeout(t)
  }, [explode, plan, meshes, invalidate, onMoved])
  return null
}

/** Plano de corte (sagital/coronal/axial) sobre todas las capas; la selección ignora lo cortado. */
function Clipper({ meshes, clip, planeRef }: { meshes: RegionMesh[]; clip: ClipState | null; planeRef: RefObject<THREE.Plane | null> }) {
  const gl = useThree(s => s.gl), invalidate = useThree(s => s.invalidate)
  useEffect(() => {
    gl.localClippingEnabled = true
    let plane: THREE.Plane | null = null
    if (clip) {
      // bounds of the head (cortex, deep nuclei, brainstem): a slice through the whole neuraxis would land in the cord
      const b = new THREE.Box3(); for (const m of meshes) if (m.mesh.visible && ['cortex', 'deep', 'brainstem'].includes(m.layer)) b.expandByObject(m.mesh, false)
      if (b.isEmpty()) for (const m of meshes) if (m.mesh.visible) b.expandByObject(m.mesh, false)
      if (!b.isEmpty()) {
        const ax = clip.axis === 'sagittal' ? 0 : clip.axis === 'axial' ? 1 : 2
        const lo = b.min.getComponent(ax), hi = b.max.getComponent(ax), c = lo + (hi - lo) * Math.min(1, Math.max(0, clip.pos))
        const n = new THREE.Vector3(); n.setComponent(ax, -1); plane = new THREE.Plane(n, c)   // conserva el lado < c
      }
    }
    planeRef.current = plane
    for (const m of meshes) {
      const mats = [m.mesh.material, m.isolate?.material, m.prepass?.material].filter(Boolean) as THREE.Material[]
      for (const mat of mats) { const had = (mat.clippingPlanes?.length ?? 0) > 0; mat.clippingPlanes = plane ? [plane] : []; if (had !== !!plane) mat.needsUpdate = true }
    }
    invalidate()
  }, [meshes, clip, gl, invalidate, planeRef])
  return null
}

/* ------------------------------------------------------------------ cámara */
export interface NavApi { setView: (v: ViewName) => void; reset: () => void; focusLesion: () => void; focusIds: (ids: string[]) => void; zoom: (f: number) => void; orbit: (az: number) => void }
const DIR_HOME = new THREE.Vector3(-0.85, 0.3, -0.45).normalize()
// camera-controls (Y arriba): posición = objetivo + r·(sinφ·sinθ, cosφ, sinφ·cosθ). En el atlas +x = der., +y = sup., +z = posterior.
const VIEW_ANGLES: Record<Exclude<ViewName, 'sagittal' | 'neuraxis'>, [number, number]> = {
  left: [-Math.PI / 2, Math.PI / 2], right: [Math.PI / 2, Math.PI / 2], anterior: [Math.PI, Math.PI / 2], posterior: [0, Math.PI / 2],
  superior: [0, 0], inferior: [Math.PI, Math.PI],
}

function Rig(props: {
  meshes: RegionMesh[]; lesionIds: string[]; lesionSide: 'l' | 'r' | null; payloadKey: unknown; hintView?: string; navRef: RefObject<NavApi | null>
  setHiddenHemi: (h: 'l' | 'r' | null) => void; onView: (v: ViewName | null) => void
}) {
  const { meshes, lesionIds, lesionSide, payloadKey, hintView, navRef, setHiddenHemi, onView } = props
  const controls = useRef<CameraControlsImpl>(null)
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera
  const size = useThree(s => s.size)
  const interacted = useRef(false), first = useRef(true)
  const anim = () => !reducedMotion()

  const fitDist = useCallback((r: number) => {
    const vfov = THREE.MathUtils.degToRad(camera.fov)
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * (size.width / Math.max(1, size.height)))
    return r / Math.sin(Math.min(vfov, hfov) / 2)
  }, [camera, size])
  const boundsOfLayers = useCallback((keys: string[] | null, visibleOnly = false) => {
    const b = new THREE.Box3()
    for (const m of meshes) if ((!keys || keys.includes(m.layer)) && (!visibleOnly || m.mesh.visible)) b.expandByObject(m.mesh, false)
    return b
  }, [meshes])
  const boundsOfIds = useCallback((ids: string[]) => {
    const box = new THREE.Box3(); const n = new THREE.Vector3(); let nCount = 0
    const want = new Set(ids)
    for (const m of meshes) for (const [id, st] of m.stats) {
      if (!want.has(id)) continue
      m.mesh.updateWorldMatrix(true, false)
      box.union(st.box.clone().applyMatrix4(m.mesh.matrixWorld))
      if (m.layer === 'cortex') { n.add(st.nsum.clone().transformDirection(m.mesh.matrixWorld).multiplyScalar(st.count)); nCount += st.count }
    }
    return { box, n: nCount ? n.normalize() : null }
  }, [meshes])
  const lookFrom = useCallback((center: THREE.Vector3, dir: THREE.Vector3, r: number, animate: boolean) => {
    const p = center.clone().addScaledVector(dir, fitDist(r))
    controls.current?.setLookAt(p.x, p.y, p.z, center.x, center.y, center.z, animate)
  }, [fitDist])
  useFrame(() => { const c = controls.current; if (c) camera.userData.nlTarget = c.getTarget(camera.userData.nlTarget ?? new THREE.Vector3()) })
  const headSphere = useCallback(() => {
    let b = boundsOfLayers(['cortex', 'brainstem']); if (b.isEmpty()) b = boundsOfLayers(null)
    return b.getBoundingSphere(new THREE.Sphere())
  }, [boundsOfLayers])

  const home = useCallback((animate: boolean) => {
    setHiddenHemi(null); onView(null)
    const s = headSphere(); if (s.radius > 0) lookFrom(s.center, DIR_HOME, s.radius * 0.92, animate)
  }, [headSphere, lookFrom, setHiddenHemi, onView])

  const frameIds = useCallback((ids: string[], animate: boolean, isLesion: boolean) => {
    const deep = ids.length > 0 && ids.every(id => /^(bs|cn|sc)\./.test(id))
    // lesión profunda con lado conocido: encuadra solo ese lado (un ancestro de reserva puede traer estructuras de ambos)
    if (deep && isLesion && lesionSide) {
      const own = ids.filter(id => !id.includes(lesionSide === 'l' ? '.r.' : '.l.')); if (own.length) ids = own
    }
    const { box, n } = boundsOfIds(ids)
    if (box.isEmpty()) { if (isLesion) home(animate); return }
    const s = box.getBoundingSphere(new THREE.Sphere()); const c = s.center
    // lesión en tronco, pares craneales o médula: caja de las regiones con malla resuelta, margen ×1,4, distancia mínima,
    // vista lateral del lado lesionado (tronco) u oblicua posterolateral (médula); sin ocultar hemisferios
    if (deep) {
      const spinal = ids.every(id => id.startsWith('sc.'))
      const sx = lesionSide ? (lesionSide === 'r' ? 1 : -1) : c.x >= 0 ? 1 : -1
      const dir = (spinal ? new THREE.Vector3(0.8 * sx, 0.15, 0.6) : new THREE.Vector3(sx, 0.1, 0)).normalize()
      if (isLesion) { setHiddenHemi(null); onView(null) }
      const r = Math.max(s.radius * 1.4, spinal ? 26 : 60)   // #71 review: 60 keeps the cerebellum and the whole brainstem in view (Horner)
      const p = c.clone().addScaledVector(spinal ? dir : clearView(meshes, ids, c, dir), fitDist(r))
      controls.current?.setLookAt(p.x, p.y, p.z, c.x, c.y, c.z, animate)
      return
    }
    // distancia mínima: contexto anatómico alrededor (nervios periféricos: se ve el miembro, no solo el segmento)
    const pnsOnly = ids.every(id => id.startsWith('pns.'))
    // M-R4-06, #71 review: a cortical lesion is framed with its whole hemisphere (Broca no longer cuts the back of the brain):
    // aim halfway between the lesion and the hemisphere's centre, with a radius that holds the hemisphere's sphere
    let r = pnsOnly ? Math.max(s.radius * 1.8, isLesion ? 120 : 80) : Math.max(s.radius * 1.25, isLesion ? 30 : 18)
    let t = c   // camera target
    if (isLesion && ids.some(id => id.startsWith('ctx.')) && ids.every(id => id.startsWith('ctx.') || id.startsWith('wm.'))) {   // cortex, with or without its white matter (Wernicke)
      const side = s.center.x < 0 ? 'l' : 'r', hb = new THREE.Box3()
      for (const m of meshes) if (m.layer === 'cortex' && m.hemi === side) { m.mesh.updateWorldMatrix(true, false); if (!m.mesh.geometry.boundingBox) m.mesh.geometry.computeBoundingBox(); hb.union(m.mesh.geometry.boundingBox!.clone().applyMatrix4(m.mesh.matrixWorld)) }
      if (!hb.isEmpty()) {
        const hs = hb.getBoundingSphere(new THREE.Sphere())
        t = c.clone().lerp(hs.center, 0.5)
        r = Math.max(r, (t.distanceTo(hs.center) + hs.radius) * 1.02)
      }
    }
    let dir: THREE.Vector3; let hide: 'l' | 'r' | null = null
    if (n) {
      const side = c.x < 0 ? 'l' : 'r'
      if ((side === 'l' && n.x > 0.35) || (side === 'r' && n.x < -0.35)) hide = side === 'l' ? 'r' : 'l'   // cara medial → sagital medio
      dir = n.clone(); dir.y += 0.2; dir.normalize()
    } else {
      const sx = c.x > 2 ? 1 : -1
      dir = new THREE.Vector3(0.8 * sx, 0.3, -0.55).normalize()
    }
    if (isLesion) { setHiddenHemi(hide); onView(hide ? 'sagittal' : null) }
    let d = fitDist(r)
    if (!n) {   // estructura interna dentro del cráneo: cámara fuera de la corteza (cerebro «de cristal»), nunca entre superficies
      const head = headSphere()
      if (head.radius > 0 && c.distanceTo(head.center) < head.radius) d = Math.max(d, head.radius * 1.15 + c.distanceTo(head.center) * 0.5)
    }
    if (!n && !pnsOnly) dir = clearView(meshes, ids, c, dir)
    const p = t.clone().addScaledVector(dir, d)
    controls.current?.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, animate)
  }, [boundsOfIds, home, fitDist, headSphere, setHiddenHemi, onView, lesionSide, meshes])

  const focusLesion = useCallback((animate: boolean) => {
    const ids = lesionIds.filter(id => meshes.some(m => m.stats.has(id)))
    const hv = hintView === 'lateral_l' ? 'left' : hintView === 'lateral_r' ? 'right' : hintView
    const v = hv as ViewName | undefined
    const turn = () => { if (v && v in VIEW_ANGLES) { const [az, pol] = VIEW_ANGLES[v as keyof typeof VIEW_ANGLES]; controls.current?.rotateTo(az, pol, animate); onView(v) } }
    // M-R4-03: with only possible zones (no lesion) the view still looks from the side the engine asks for, not always from the left
    if (!ids.length) { home(animate); turn(); return }
    frameIds(ids, animate, true)
    if (ids.every(id => /^(bs|cn|sc)\./.test(id))) return          // lesión profunda: el encuadre ya fija la vista
    turn()
  }, [lesionIds, meshes, frameIds, home, hintView, onView])

  const setView = useCallback((v: ViewName) => {
    const c = controls.current; if (!c) return
    const animate = anim()
    if (v === 'neuraxis') {
      setHiddenHemi(null)
      const s = boundsOfLayers(null, true).getBoundingSphere(new THREE.Sphere())
      lookFrom(s.center, new THREE.Vector3(-1, 0.12, -0.3).normalize(), s.radius * 0.9, animate)
    } else if (v === 'sagittal') {
      const { box } = boundsOfIds(lesionIds)
      const show: 'l' | 'r' = !box.isEmpty() && box.getCenter(new THREE.Vector3()).x > 2 ? 'r' : 'l'
      setHiddenHemi(show === 'l' ? 'r' : 'l')
      const s = headSphere()
      lookFrom(s.center, new THREE.Vector3(show === 'l' ? 1 : -1, 0, 0), s.radius * 0.8, animate)
    } else {
      setHiddenHemi(null)
      const [az, pol] = VIEW_ANGLES[v]; c.rotateTo(az, pol, animate)
    }
    onView(v)
  }, [boundsOfLayers, boundsOfIds, headSphere, lesionIds, lookFrom, setHiddenHemi, onView])

  useImperativeHandle(navRef, () => ({
    setView, reset: () => focusLesion(anim()), focusLesion: () => focusLesion(anim()),
    focusIds: ids => frameIds(ids, anim(), false),
    zoom: f => { const c = controls.current; if (c) c.dolly(c.distance * f, anim()) },
    orbit: az => { void controls.current?.rotate(az, 0, false) },
  }), [setView, focusLesion, frameIds])

  // límites de zoom según el tamaño del modelo (no atravesar ni perder el modelo)
  useEffect(() => {
    const c = controls.current; if (!c || !meshes.length) return
    const s = boundsOfLayers(null).getBoundingSphere(new THREE.Sphere())
    // zoom: de ~5 % del tamaño del modelo (mín. 10 mm) a 1,15× la distancia que lo encuadra entero
    c.minDistance = Math.max(10, s.radius * 0.05); c.maxDistance = fitDist(s.radius) * 1.15
    // rotación sin voltear (no pasa por los polos) y objetivo confinado a la caja del modelo + 10 %: el usuario no se pierde
    c.minPolarAngle = 0.08; c.maxPolarAngle = Math.PI - 0.08
    const box = boundsOfLayers(null); if (!box.isEmpty()) c.setBoundary(box.clone().expandByScalar(s.radius * 0.1))
    camera.near = 1; camera.far = 6000; camera.updateProjectionMatrix()
  }, [meshes, boundsOfLayers, fitDist, camera])

  // encuadre automático al cargar el caso: solo regiones con rol de lesión; se cancela si el usuario mueve la cámara
  const lesionKey = lesionIds.filter(id => meshes.some(m => m.stats.has(id))).join('|')
  const homeKey = meshes.filter(m => m.layer === 'cortex' || m.layer === 'brainstem').length
  const framedLesion = useRef(false)
  useEffect(() => { interacted.current = false; framedLesion.current = false }, [payloadKey])
  useEffect(() => {
    if (!homeKey) return
    // la primera vez que las mallas de la lesión están cargadas se reencuadra aunque el usuario haya tocado el visor
    // mientras cargaba (un toque o un scroll en móvil no debe dejar la cámara lejos del bulbo o la médula)
    const firstWithLesion = !!lesionKey && !framedLesion.current
    if (interacted.current && !firstWithLesion) return
    if (lesionKey) framedLesion.current = true
    focusLesion(!first.current && anim()); first.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payloadKey, lesionKey, homeKey, size.width, size.height])

  // Mayús + arrastrar = desplazar
  useEffect(() => {
    const set = (e: KeyboardEvent) => { const c = controls.current; if (c) c.mouseButtons.left = e.shiftKey ? 2 /* TRUCK */ : 1 /* ROTATE */ }
    addEventListener('keydown', set); addEventListener('keyup', set)
    return () => { removeEventListener('keydown', set); removeEventListener('keyup', set) }
  }, [])

  // un dedo rota, dos dedos acercan y desplazan; ratón: izq. rota, derecha/Mayús desplaza, rueda acerca
  const A = CameraControlsImpl.ACTION
  const touches = useMemo(() => ({ one: A.TOUCH_ROTATE, two: A.TOUCH_DOLLY_TRUCK, three: A.NONE }), [A])
  return <CameraControls ref={controls} makeDefault regress touches={touches} smoothTime={reducedMotion() ? 0 : 0.3} draggingSmoothTime={0.12}
    dollyToCursor dollySpeed={0.8} onControlStart={() => { interacted.current = true }} />
}

/* ------------------------------------------------------------------ selección y etiquetas */
interface Hit { id: string; point: THREE.Vector3; terr?: string }
function Picker(props: { gizmo: boolean; meshes: RegionMesh[]; clipRef: RefObject<THREE.Plane | null>; onTap: (h: Hit | null, touch: boolean) => void; onDouble: (h: Hit | null) => void; onHover: (h: Hit | null, x: number, y: number) => void }) {
  const { meshes, onTap, onDouble, onHover, gizmo, clipRef } = props
  const gl = useThree(s => s.gl), camera = useThree(s => s.camera)
  useEffect(() => {
    const ray = new THREE.Raycaster(); const v = new THREE.Vector2(); const el = gl.domElement
    const targets = () => {
      const out: THREE.Object3D[] = []
      for (const m of meshes) if (m.kind === 'region' && m.mesh.visible) {
        if (m.mesh.userData.nlPickable) out.push(m.mesh)
        if (m.isolate?.userData.nlPickable) out.push(m.isolate)
      }
      return out
    }
    const hit = (x: number, y: number): Hit | null => {
      const r = el.getBoundingClientRect()
      if (gizmo && x > r.right - 104 && y < r.top + 104) return null           // zona del cubo de orientación
      v.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(v, camera)
      const pl = clipRef.current
      const h = ray.intersectObjects(targets(), false).find(x => !pl || pl.distanceToPoint(x.point) >= 0)
      if (!h || !h.face) return null
      const rm = meshes.find(m => m.mesh === h.object || m.isolate === h.object); if (!rm) return null
      const st = rm.sets[0]; const terrSet = rm.sets.find(s => s.name === '_terr')
      return { id: st.regions[st.attr.getX(h.face.a)], point: h.point.clone(), terr: terrSet?.regions[terrSet.attr.getX(h.face.a)] }
    }
    const active = new Set<number>(); let down = { x: 0, y: 0, t: 0, multi: false }; let last = { x: -99, y: -99, t: 0 }
    const onDown = (e: PointerEvent) => {
      active.add(e.pointerId)
      if (active.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), multi: false }; else down.multi = true
    }
    const onUp = (e: PointerEvent) => {
      active.delete(e.pointerId)
      const now = performance.now()
      if (down.multi || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 || now - down.t > 450 || e.button > 0) return
      const h = hit(e.clientX, e.clientY)
      if (now - last.t < 330 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 32) { last.t = 0; onDouble(h); return }
      last = { x: e.clientX, y: e.clientY, t: now }
      onTap(h, e.pointerType !== 'mouse')
    }
    const onCancel = (e: PointerEvent) => active.delete(e.pointerId)
    let tm = 0
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.buttons) return
      const now = performance.now(); if (now - tm < 45) return; tm = now
      onHover(hit(e.clientX, e.clientY), e.clientX, e.clientY)
    }
    const onLeave = () => onHover(null, 0, 0)
    // M-R4-04: the hover label follows the mouse only; turning or zooming the model leaves it over another structure
    const onHide = () => onHover(null, 0, 0)
    el.addEventListener('pointerdown', onHide); el.addEventListener('wheel', onHide, { passive: true })
    el.addEventListener('pointerdown', onDown); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onCancel)
    el.addEventListener('pointermove', onMove); el.addEventListener('pointerleave', onLeave)
    return () => {
      el.removeEventListener('pointerdown', onHide); el.removeEventListener('wheel', onHide)
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onCancel)
      el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave)
    }
  }, [meshes, gl, camera, onTap, onDouble, onHover, gizmo, clipRef])
  return null
}

/** Coloca las etiquetas ancladas en cada frame renderizado (escritura directa al DOM: sin re-render de React). */
function LabelTracker({ anchors }: { anchors: { el: RefObject<HTMLDivElement | null>; point: THREE.Vector3 | null; follow?: THREE.Object3D; base?: THREE.Vector3 }[] }) {
  const camera = useThree(s => s.camera), size = useThree(s => s.size)
  const v = useMemo(() => new THREE.Vector3(), [])
  const w = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    for (const a of anchors) {
      const el = a.el.current; if (!el) continue
      if (!a.point) { el.style.visibility = 'hidden'; continue }
      v.copy(a.point)
      if (a.follow && a.base) { a.follow.updateWorldMatrix(true, false); a.follow.getWorldPosition(w); v.add(w).sub(a.base) }
      v.project(camera)
      const ok = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05
      el.style.visibility = ok ? 'visible' : 'hidden'
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`
    }
  })
  return null
}

/** Centro (mundo) de un conjunto de regiones con malla; null si ninguna tiene geometría cargada. */
function centerOf(meshes: RegionMesh[], ids: string[]): THREE.Vector3 | null {
  const box = new THREE.Box3()
  for (const m of meshes) for (const id of ids) { const st = m.stats.get(id); if (st) { m.mesh.updateWorldMatrix(true, false); box.union(st.box.clone().applyMatrix4(m.mesh.matrixWorld)) } }
  return box.isEmpty() ? null : box.getCenter(new THREE.Vector3())
}
/** Puntos de la vía en orden de recorrido: un punto por estación, o uno por segmento a lo largo de un tracto (médula, niveles
 *  del tronco), orientados para que la línea sea continua (descendente o ascendente). */
export function pathPoints(meshes: RegionMesh[], ids: string[]): { points: THREE.Vector3[]; stations: { key: string; ids: string[]; at: THREE.Vector3 }[] } {
  const sts = pathStations(ids).map(st => {
    const trace = nerveTrace(meshes, st.ids)
    if (trace.length > 1) return { key: st.key, ids: st.ids, pts: trace }
    if (!st.series) { const c = centerOf(meshes, st.ids); return c ? { key: st.key, ids: st.ids, pts: [c] } : null }
    const byLevel = new Map<string, string[]>()
    for (const id of st.ids) { const lv = id.split('.')[1]; byLevel.set(lv, [...(byLevel.get(lv) ?? []), id]) }
    const pts = [...byLevel.values()].map(xs => centerOf(meshes, xs)).filter((x): x is THREE.Vector3 => !!x).sort((a, b) => b.y - a.y)
    return pts.length ? { key: st.key, ids: st.ids, pts } : null
  }).filter((x): x is { key: string; ids: string[]; pts: THREE.Vector3[] } => !!x)
  const points: THREE.Vector3[] = []; const stations: { key: string; ids: string[]; at: THREE.Vector3 }[] = []
  sts.forEach((st, i) => {
    let pts = st.pts
    if (pts.length > 1) {
      const ref = points[points.length - 1] ?? sts[i + 1]?.pts[0]
      const startNear = ref ? pts[0].distanceTo(ref) <= pts[pts.length - 1].distanceTo(ref) : true
      if (points.length ? !startNear : startNear) pts = [...pts].reverse()   // sin anterior: acabar cerca de la siguiente
    }
    points.push(...pts); stations.push({ key: st.key, ids: st.ids, at: pts[0] })
  })
  return { points, stations }
}
/** Línea de la vía (grosor en píxeles, siempre por delante) y un punto por estación; la activa, más grande. */
function PathTrace({ meshes, ids, active, posKey }: { meshes: RegionMesh[]; ids: string[]; active: number | undefined; posKey: number }) {
  const invalidate = useThree(s => s.invalidate)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { points, stations } = useMemo(() => pathPoints(meshes, ids), [meshes, ids, posKey])
  const col = useMemo(() => cssVar('--nl-viewer-select', '#1aa3b8'), [])
  const dots = useMemo(() => new THREE.BufferGeometry().setFromPoints(stations.map(s => s.at)), [stations])
  const act = useMemo(() => new THREE.BufferGeometry().setFromPoints(active !== undefined && stations[active] ? [stations[active].at] : []), [stations, active])
  useEffect(() => { invalidate(); return () => { dots.dispose(); act.dispose(); invalidate() } }, [dots, act, invalidate])
  if (points.length < 2) return null
  return (
    <group renderOrder={30}>
      <Line points={points} color="#ffffff" lineWidth={7} depthTest={false} depthWrite={false} transparent opacity={0.85} renderOrder={30} />
      <Line points={points} color={col} lineWidth={4} depthTest={false} depthWrite={false} transparent opacity={1} renderOrder={31} />
      <points geometry={dots} renderOrder={32}><pointsMaterial color={col} size={11} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent /></points>
      <points geometry={act} renderOrder={33}><pointsMaterial color="#ffffff" size={17} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent /></points>
    </group>
  )
}

/** Cubo de orientación del paciente (D–I, A–P, Sup.–Inf.; diseño §8.5): texto tal cual, sin mayúsculas forzadas. */
const CUBE_FACES: [string, ViewName][] = [['D', 'right'], ['I', 'left'], ['Sup.', 'superior'], ['Inf.', 'inferior'], ['P', 'posterior'], ['A', 'anterior']]
function Gizmo({ onFace }: { onFace: (v: ViewName) => void }) {
  const mats = useMemo(() => {
    const face = cssVar('--nl-surface', '#ffffff'), text = cssVar('--nl-text', '#101c28'), stroke = cssVar('--nl-border-strong', '#aab6c4')
    return CUBE_FACES.map(([label]) => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!
      g.fillStyle = face; g.fillRect(0, 0, 128, 128); g.strokeStyle = stroke; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122)
      g.fillStyle = text; g.font = '600 46px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 64, 66)
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
      return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.95 })
    })
  }, [])
  return (
    <GizmoHelper alignment="top-right" margin={[52, 52]}>
      <mesh scale={44} material={mats} onClick={e => { e.stopPropagation(); const i = Math.floor((e.faceIndex ?? 0) / 2); onFace(CUBE_FACES[i][1]) }}>
        <boxGeometry />
      </mesh>
    </GizmoHelper>
  )
}

/** Luz que acompaña a la cámara: estructuras verticales (médula) bien iluminadas desde cualquier vista. */
function HeadLight() {
  const light = useRef<THREE.DirectionalLight>(null)
  const camera = useThree(s => s.camera)
  useFrame(() => { const l = light.current; if (!l) return; l.position.copy(camera.position); const t = (camera.userData.nlTarget as THREE.Vector3 | undefined); if (t) l.target.position.copy(t) })
  return <directionalLight ref={light} intensity={0.9} />
}

/* ------------------------------------------------------------------ componente */
export const Neuro3DViewer = forwardRef<Neuro3DViewerHandle, Neuro3DViewerProps>(function Neuro3DViewer(props, ref) {
  const { registryUrl = assetUrl('registry.json'), context = 'solid', autoGhost = true, isolate = false, debug = false, gizmo = true, lang = 'es',
    explode = 0, clip = null, onResolved, onRegionSelected, onViewChange, onReady } = props
  const [registry, setRegistry] = useState<Registry | null>(null)
  const [regError, setRegError] = useState(false)
  const [payload, setPayload] = useState<HighlightPayload | null>(props.payload ?? null)
  const [layerMeshes, setLayerMeshes] = useState<Record<string, RegionMesh[]>>({})
  const [failed, setFailed] = useState<string[]>([])
  const [attempt, setAttempt] = useState(0)
  const [selected, setSelected] = useState<{ id: string; point: THREE.Vector3; touch: boolean; unit?: string[]; follow?: THREE.Object3D; base?: THREE.Vector3; path?: string[]; label?: string; station?: number; stop?: { key: string; ids: string[] }; lang?: 'es' | 'en'; line?: boolean } | null>(null)
  const effRef = useRef<Record<string, number>>({})
  const selRef = useRef(selected); selRef.current = selected
  const [statsVersion, setStatsVersion] = useState(0)
  const clipRef = useRef<THREE.Plane | null>(null)
  const onMoved = useCallback(() => setStatsVersion(v => v + 1), [])
  const [pinVisible, setPinVisible] = useState(false)
  const [hiddenHemi, setHiddenHemi] = useState<'l' | 'r' | null>(null)
  const [dpr, setDpr] = useState(maxDpr)
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem('nl.viewer.hint.v1') } catch { return true } })
  const lod = useMemo(() => pickLod(props.lod), [props.lod])
  const navRef = useRef<NavApi | null>(null)
  const resolutionRef = useRef<ResolvedEntry[]>([])
  const hoverRef = useRef<HTMLDivElement>(null), pinRef = useRef<HTMLDivElement>(null), lesionRef = useRef<HTMLDivElement>(null)
  const everMounted = useRef(new Set<string>())
  const exposeHooks = import.meta.env.DEV || debug

  useEffect(() => { setPayload(props.payload ?? null); setSelected(null) }, [props.payload])
  useEffect(() => {
    let alive = true; setRegError(false)
    fetch(registryUrl).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() })
      .then((j: RegistryJson) => alive && setRegistry(new Registry(j)))
      .catch(e => { console.error('[Neuro3D] registro', e); if (alive) setRegError(true) })
    return () => { alive = false }
  }, [registryUrl, attempt])

  const layers = useMemo(() => props.layers ?? layerDefaults(payload), [props.layers, payload])
  const allMeshes = useMemo(() => Object.values(layerMeshes).flat(), [layerMeshes])
  const renderable = useMemo(() => new Set(allMeshes.flatMap(m => m.regions)), [allMeshes])
  const loadedLayers = useMemo(() => new Set(Object.keys(layerMeshes)), [layerMeshes])

  // montaje perezoso: primero la corteza; el resto cuando su capa se hace visible (y se queda en caché)
  const baseReady = loadedLayers.has('cortex')
  for (const l of LAYERS) if (l.url && !failed.includes(l.key) && (l.base || (baseReady && layers[l.key]?.visible))) everMounted.current.add(l.key)
  const mountList = LAYERS.filter(l => everMounted.current.has(l.key) && !failed.includes(l.key))

  const resolution = useMemo(() => registry ? registry.resolve(payload, renderable, loadedLayers) : [], [registry, payload, renderable, loadedLayers])
  useEffect(() => { resolutionRef.current = resolution; onResolved?.(resolution); if (exposeHooks) console.debug('[Neuro3D] resolución', resolution) }, [resolution, onResolved, exposeHooks])
  useEffect(() => { if (exposeHooks) (window as unknown as Record<string, unknown>).__n3dLoaded = { layers: [...loadedLayers], t: performance.now() } }, [loadedLayers, exposeHooks])
  useEffect(() => { if (registry && loadedLayers.size) onReady?.({ registry_version: registry.version, layers: [...loadedLayers] }) }, [registry, loadedLayers, onReady])

  const hl = useMemo(() => buildHighlight(resolution), [resolution])
  // several lesions (multifocal): frame the first hypothesis's lesion; the UI offers one chip per lesion to jump between them
  const lesionIds = useMemo(() => {
    const les = resolution.filter(r => (r.entry.role ?? 'lesion') === 'lesion')
    const hs = [...new Set(les.map(r => r.entry.hypothesis).filter(Boolean))]
    const first = hs.includes('h1') ? 'h1' : hs[0]
    return [...new Set(les.filter(r => hs.length < 2 || r.entry.hypothesis === first).flatMap(r => r.renderIds))]
  }, [resolution])
  const lesionSide = useMemo<'l' | 'r' | null>(() => {
    let l = 0, r = 0
    for (const x of resolution) if ((x.entry.role ?? 'lesion') === 'lesion') { if (x.requested.includes('.l.')) l++; else if (x.requested.includes('.r.')) r++ }
    return l === r ? null : l > r ? 'l' : 'r'
  }, [resolution])
  const selectedIds = useMemo(() => new Set(selected && registry ? selected.unit ?? [selected.id] : []), [selected, registry])

  // etiqueta de la lesión principal (anclada al centro de sus regiones)
  const lesionAnchor = useMemo(() => {
    const first = resolution.find(r => (r.entry.role ?? 'lesion') === 'lesion' && r.renderIds.length)
    if (!first || !registry) return null
    const box = new THREE.Box3()
    for (const m of allMeshes) for (const id of first.renderIds) { const st = m.stats.get(id); if (st) { m.mesh.updateWorldMatrix(true, false); box.union(st.box.clone().applyMatrix4(m.mesh.matrixWorld)) } }
    if (box.isEmpty()) return null
    const n = new Set(resolution.filter(r => (r.entry.role ?? 'lesion') === 'lesion' && r.renderIds.length).map(r => registry.shortLabel(r.requested))).size
    const name = registry.shortLabel(first.requested)
    return name ? { point: box.getCenter(new THREE.Vector3()), text: n > 1 ? `${name} +${n - 1}` : name } : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolution, allMeshes, registry, statsVersion])

  const pickInfo = useCallback((h: Hit, unit: string[]): RegionPick => ({ id: h.id, label: registry?.label(h.id) ?? null, territory: h.terr,
    territoryLabel: h.terr ? registry?.label(h.terr) ?? null : null, unit, layer: allMeshes.find(m => m.regions.includes(h.id))?.layer }), [registry, allMeshes])
  const followOf = useCallback((id: string) => { const m = allMeshes.find(x => x.regions.includes(id)); if (!m) return {}; m.mesh.updateWorldMatrix(true, false); return { follow: m.mesh as THREE.Object3D, base: m.mesh.getWorldPosition(new THREE.Vector3()) } }, [allMeshes])
  useEffect(() => {
    if (!statsVersion) return
    setSelected(sel => {
      if (!sel) return sel
      if (sel.path) { const st = pathPoints(allMeshes, sel.unit ?? []).stations[sel.station ?? 0]; return st ? { ...sel, point: st.at, stop: st } : sel }
      const box = new THREE.Box3()
      for (const m of allMeshes) for (const id of sel.unit ?? [sel.id]) { const st = m.stats.get(id); if (st) { m.mesh.updateWorldMatrix(true, false); box.union(st.box.clone().applyMatrix4(m.mesh.matrixWorld)) } }
      return box.isEmpty() ? sel : { ...sel, point: box.getCenter(new THREE.Vector3()), follow: undefined, base: undefined }
    })
  }, [statsVersion, allMeshes])
  // vía completa: cuando se carga una capa que faltaba (médula, tronco…), la selección incorpora sus estructuras y se reencuadra
  const pathIds = useMemo(() => selected?.path ? selected.path.filter(id => renderable.has(id)) : null, [selected?.path, renderable])
  const pathLen = useRef(0)
  useEffect(() => {
    if (!pathIds || !registry) { pathLen.current = 0; return }
    if (pathIds.length === pathLen.current) return
    const grew = pathLen.current > 0; pathLen.current = pathIds.length
    setSelected(sel => {
      if (!sel?.path) return sel
      const st = pathPoints(allMeshes, pathIds).stations[sel.station ?? 0]
      return { ...sel, unit: pathIds, ...(st ? { id: st.ids[0], stop: st, point: st.at, follow: undefined, base: undefined } : {}) }
    })
    if (grew) navRef.current?.focusIds(pathIds)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathIds, registry])
  const onTap = useCallback((h: Hit | null, touch: boolean) => {
    if (!h || !registry?.label(h.id)) { setSelected(null); onRegionSelected?.(null); return }
    const unit = functionalUnit(h.id, renderable)
    setSelected({ id: h.id, point: h.point, touch, unit, ...followOf(h.id) }); setPinVisible(true); onRegionSelected?.(pickInfo(h, unit))
  }, [registry, onRegionSelected, pickInfo, renderable, followOf])
  const onDouble = useCallback((h: Hit | null) => {
    if (h && registry) navRef.current?.focusIds(registry.renderables(h.id, renderable).length ? registry.renderables(h.id, renderable) : [h.id])
    else navRef.current?.focusLesion()
  }, [registry, renderable])
  const onHover = useCallback((h: Hit | null, x: number, y: number) => {
    const el = hoverRef.current; if (!el) return
    const name = h && registry ? registry.shortLabel(h.id) : null
    if (!name || (selected && pinVisible && h?.id === selected.id)) { el.style.visibility = 'hidden'; return }
    el.firstChild!.textContent = debug ? `${name} · ${h!.id}` : name
    const r = el.parentElement!.getBoundingClientRect()
    el.style.visibility = 'visible'; el.style.transform = `translate(${x - r.left + 14}px, ${y - r.top + 14}px)`
  }, [registry, debug, selected, pinVisible])
  // M-R4-04: another case or date: the hover label of the previous one goes away
  useEffect(() => { if (hoverRef.current) hoverRef.current.style.visibility = 'hidden' }, [payload])
  // en táctil la etiqueta fija dura 3 s (diseño §8.1); con ratón se queda hasta otro clic
  useEffect(() => { if (!selected?.touch || !pinVisible) return; const t = setTimeout(() => setPinVisible(false), 3000); return () => clearTimeout(t) }, [selected, pinVisible])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!hint) return; const t = setTimeout(() => dismissHint(), 6000); return () => clearTimeout(t) }, [hint])
  const dismissHint = () => { setHint(false); try { localStorage.setItem('nl.viewer.hint.v1', '1') } catch { /* sin almacenamiento */ } }

  useImperativeHandle(ref, () => ({
    highlight: (ids, lesionType = 'unspecified', role = 'lesion') =>
      setPayload({ schema: 'neuroloc.highlight/0.1', regions: ids.map(atlas_id => ({ atlas_id, lesion_type: lesionType, role })) }),
    setPayload: p => setPayload(p),
    clear: () => setPayload(null),
    getResolution: () => resolutionRef.current,
    setView: v => navRef.current?.setView(v),
    resetView: () => navRef.current?.reset(),
    focusLesion: () => navRef.current?.focusLesion(),
    orbit: az => navRef.current?.orbit(az),
    zoom: f => navRef.current?.zoom(f),
    focusRegion: id => { if (registry) navRef.current?.focusIds((Array.isArray(id) ? id : [id]).flatMap(x => registry.renderables(x, renderable))) },
    getLayerOpacity: (layer) => effRef.current[layer] ?? 1,
    selectIds: (ids, focus = true, label, opts) => {
      if (!registry || !ids.length) { setSelected(null); onRegionSelected?.(null); return }
      const unit = [...new Set(ids.flatMap(x => registry.renderables(x, renderable)))]
      if (opts?.path) {
        // la vía puede incluir capas aún no cargadas: se guarda entera y se completa al cargarse (efecto de arriba)
        const first = pathPoints(allMeshes, unit).stations[0]
        setSelected({ id: first?.ids[0] ?? unit[0] ?? ids[0], stop: first, point: first?.at ?? new THREE.Vector3(), touch: false, unit, path: ids, label, station: 0, lang: opts.lang, line: opts.line !== false }); setPinVisible(true)
        pathLen.current = unit.length
        onRegionSelected?.({ id: ids[ids.length - 1], label: label ?? registry.label(ids[0]), unit: ids, layer: allMeshes.find(m => m.regions.includes(unit[0]))?.layer })
        if (focus && unit.length) navRef.current?.focusIds(unit)
        return
      }
      if (!unit.length) return
      const box = new THREE.Box3()
      for (const m of allMeshes) for (const id of unit) { const st = m.stats.get(id); if (st) { m.mesh.updateWorldMatrix(true, false); box.union(st.box.clone().applyMatrix4(m.mesh.matrixWorld)) } }
      setSelected({ id: unit[0], point: box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3()), touch: false, unit, ...followOf(unit[0]) }); setPinVisible(true)
      onRegionSelected?.({ id: label ? ids[ids.length - 1] : unit[0], label: label ?? registry.label(ids[0]) ?? registry.label(unit[0]), unit, layer: allMeshes.find(m => m.regions.includes(unit[0]))?.layer })
      if (focus) navRef.current?.focusIds(unit)
    },
    focusPathStation: (i) => {
      const sel = selRef.current; if (!sel?.path) return
      const st = pathPoints(allMeshes, sel.path.filter(id => renderable.has(id))).stations[i]
      if (!st) return
      setSelected({ ...sel, id: st.ids[0], stop: st, point: st.at, station: i, follow: undefined, base: undefined }); setPinVisible(true)
      navRef.current?.focusIds(st.ids)
    },
    getRenderable: () => [...renderable],
    getLabel: (id) => registry?.label(id) ?? null,
  }), [registry, renderable, allMeshes, onRegionSelected])

  const onLoaded = useCallback((key: string, m: RegionMesh[]) => setLayerMeshes(s => ({ ...s, [key]: m })), [])
  const onView = useCallback((v: ViewName | null) => onViewChange?.(v), [onViewChange])
  const retry = () => {
    for (const l of LAYERS) if (l.url && failed.includes(l.key)) { useGLTF.clear(l.url.high); useGLTF.clear(l.url.low) }
    setFailed([]); setAttempt(a => a + 1)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === '+' || e.key === '=') navRef.current?.zoom(0.2)
    else if (e.key === '-' || e.key === '_') navRef.current?.zoom(-0.25)
    else if (e.key === '0') navRef.current?.reset()
    else if (e.key === 'Escape') { setSelected(null); onRegionSelected?.(null) }
    else return
    e.preventDefault()
  }

  const loading = !regError && !failed.includes('cortex') && (!registry || !baseReady)
  const error = regError || failed.length > 0
  const waiting = regError || failed.includes('cortex') ? {} : loadingState(payload, !!registry && baseReady, mountList.filter(l => !loadedLayers.has(l.key) && layers[l.key]?.visible).map(l => l.key))
  // «Vía completa»: the pin names the whole station the camera is on (3D-F-05), like the tour, not its first piece
  const pinName = !selected || !registry ? null : selected.path && selected.stop
    ? pathStationLabel(selected.stop, id => registry.label(id), id => registry.shortLabel(id), selected.lang)
    : registry.shortLabel(selected.id)
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

  return (
    <div className="n3d" data-loading={loading ? 'atlas' : undefined} style={props.style} tabIndex={0} onKeyDown={onKey} aria-label="Visor 3D del sistema nervioso. Arrastra para rotar, pellizca o usa la rueda para acercar.">
      <Canvas camera={{ fov: 35, position: [-250, 120, 180], near: 1, far: 6000 }} dpr={dpr} performance={{ min: 0.5 }}
        gl={{ antialias: !e2eLight, alpha: true, preserveDrawingBuffer: true }} frameloop="demand"
        onCreated={st => { if (exposeHooks) (window as unknown as Record<string, unknown>).__n3d = st }}>
        <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(maxDpr())} />
        <AdaptiveDpr />
        <hemisphereLight args={['#ffffff', '#445566', 1.1]} />
        <directionalLight position={[-200, 300, 200]} intensity={1.1} />
        <directionalLight position={[250, -100, -200]} intensity={0.45} />
        <HeadLight />
        {mountList.map(def =>
          <LayerBoundary key={`${def.key}:${attempt}`} onError={() => setFailed(f => f.includes(def.key) ? f : [...f, def.key])}>
            <Suspense fallback={null}><Layer def={def} lod={lod} onLoaded={onLoaded} /></Suspense>
          </LayerBoundary>)}
        <Appearance meshes={allMeshes} hl={hl} selectedIds={selectedIds} layers={layers} context={context} autoGhost={autoGhost} isolate={isolate} hiddenHemi={hiddenHemi} posKey={statsVersion} effRef={effRef} />
        <Exploder meshes={allMeshes} explode={explode} onMoved={onMoved} />
        <Clipper meshes={allMeshes} clip={clip} planeRef={clipRef} />
        <Picker gizmo={gizmo} meshes={allMeshes} clipRef={clipRef} onTap={onTap} onDouble={onDouble} onHover={onHover} />
        {pathIds && pathIds.length > 1 && selected?.line !== false && <PathTrace meshes={allMeshes} ids={pathIds} active={selected?.station} posKey={statsVersion} />}
        <Rig meshes={allMeshes} lesionIds={lesionIds} lesionSide={lesionSide} payloadKey={payload} hintView={payload?.camera_hint?.view} navRef={navRef} setHiddenHemi={setHiddenHemi} onView={onView} />
        <LabelTracker anchors={[{ el: pinRef, point: selected && pinVisible ? selected.point : null, follow: selected?.follow, base: selected?.base }, { el: lesionRef, point: lesionAnchor && !(selected && pinVisible) ? lesionAnchor.point : null }]} />
        {gizmo && baseReady && <Gizmo onFace={v => navRef.current?.setView(v)} />}
      </Canvas>

      <div className="n3d-label n3d-hover" ref={hoverRef} aria-hidden="true"><span /></div>
      <div className="n3d-anchor" ref={pinRef} role="status" aria-live="polite">
        {pinName && <span className="n3d-label">{pinName}{debug && <small> · {selected!.id}</small>}</span>}
      </div>
      <div className="n3d-anchor n3d-anchor-lesion" ref={lesionRef} aria-hidden="true">
        {lesionAnchor && <span className="n3d-label">{lesionAnchor.text}</span>}
      </div>

      <LoadStatus kind="main" text={waiting.main ? LOADING_TEXT[lang][waiting.main] : null} />
      <LoadStatus kind="extra" text={waiting.extra ? LOADING_TEXT[lang][waiting.extra] ?? null : null} />
      {error && !loading && <div className="n3d-notice" role="alert">
        <p>{failed.includes('cortex') || regError ? 'No se ha podido cargar el atlas.' : 'No se ha podido cargar parte del modelo.'} Comprueba la conexión e inténtalo de nuevo.</p>
        <button type="button" onClick={retry}>Reintentar</button>
        {debug && <small>{regError ? 'registry.json' : failed.join(', ')}</small>}
      </div>}
      {hint && baseReady && <button type="button" className="n3d-hint" onClick={dismissHint}>
        {coarse ? 'Arrastra para rotar · pellizca para acercar · toca una estructura para ver su nombre · doble toque para centrar'
          : 'Arrastra para rotar · rueda para acercar · clic en una estructura para ver su nombre · doble clic para centrar'}
        <Icon name="x" size={18} /><span className="n3d-sr">Cerrar pista</span>
      </button>}
    </div>
  )
})
