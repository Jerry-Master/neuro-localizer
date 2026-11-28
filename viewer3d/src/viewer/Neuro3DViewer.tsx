import { forwardRef, Suspense, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { CSSProperties, RefObject } from 'react'
type OrbitControlsImpl = { target: THREE.Vector3; update: () => void }
import { LAYERS, type LayerDef } from './layers'
import { Registry, type RegistryJson } from './registry'
import { BASE_COLOR, LESION_COLORS, ROLE_MIX } from './styles'
import type { HighlightPayload, LesionType, Neuro3DViewerHandle, ResolvedEntry, Role } from './types'
import { assetUrl } from './assetUrl'

/** Conjunto de regiones de una malla: atributo de vértice (índice) + lista de atlas_id. */
interface RegionSet { attr: THREE.BufferAttribute; regions: string[] }
/** Malla de una capa: `_region` (+ conjuntos extra como `_terr`, que comparten geometría). */
interface RegionMesh { mesh: THREE.Mesh; sets: RegionSet[]; regions: string[]; layer: string }

export interface Neuro3DViewerProps {
  payload?: HighlightPayload | null
  registryUrl?: string
  lod?: 'auto' | 'high' | 'low'
  showParcels?: boolean
  /** Tinte de fondo de la corteza: parcelas DK o territorios arteriales. */
  baseMode?: 'parcels' | 'territories'
  onResolved?: (r: ResolvedEntry[]) => void
  onRegionSelected?: (atlasId: string, label: string) => void
  onReady?: (info: { registry_version: string; layers: string[] }) => void
  style?: CSSProperties
}

function pickLod(lod: Neuro3DViewerProps['lod']): 'high' | 'low' {
  if (lod && lod !== 'auto') return lod
  const nav = navigator as Navigator & { deviceMemory?: number }
  return (nav.deviceMemory ?? 8) < 4 ? 'low' : 'high'
}

function hashTint(id: string) {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0
  return new THREE.Color().setHSL(((h >>> 0) % 360) / 360, 0.35, 0.72)
}

function Layer({ def, lod, onLoaded }: { def: LayerDef; lod: 'high' | 'low'; onLoaded: (key: string, m: RegionMesh[]) => void }) {
  const gltf = useGLTF(def.url![lod], false, true)
  const meshes = useMemo(() => {
    const out: RegionMesh[] = []
    gltf.scene.traverse(o => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const ud = mesh.userData ?? {}
      const sets: RegionSet[] = []
      const main = mesh.geometry.getAttribute('_region') as THREE.BufferAttribute
      if (main && ud.regions?.length) sets.push({ attr: main, regions: ud.regions })
      for (const [name, ids] of Object.entries((ud.region_sets ?? {}) as Record<string, string[]>)) {
        const a = mesh.geometry.getAttribute(name) as THREE.BufferAttribute
        if (a && ids.length) sets.push({ attr: a, regions: ids })
      }
      if (!sets.length) return
      const n = mesh.geometry.getAttribute('position').count
      if (!mesh.geometry.getAttribute('color')) mesh.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
      mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side: def.base ? THREE.FrontSide : THREE.DoubleSide })
      out.push({ mesh, sets, regions: sets.flatMap(x => x.regions), layer: def.key })
    })
    return out
  }, [gltf, def.key])
  useEffect(() => { onLoaded(def.key, meshes) }, [meshes, def.key, onLoaded])
  return <primitive object={gltf.scene} />
}

/** Encadra la cámara: sin resaltado vista oblicua; con resaltado mira al centroide de lo resaltado. */
function CameraRig({ meshes, focus, controls }: { meshes: RegionMesh[]; focus: THREE.Vector3 | null; controls: RefObject<OrbitControlsImpl | null> }) {
  const { camera, size, invalidate } = useThree()
  useEffect(() => {
    if (!meshes.length) return
    const box = new THREE.Box3(); meshes.forEach(m => box.expandByObject(m.mesh))
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    const cam = camera as THREE.PerspectiveCamera
    const vfov = THREE.MathUtils.degToRad(cam.fov)
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * (size.width / size.height))
    const dist = (sphere.radius / Math.sin(Math.min(vfov, hfov) / 2)) * 0.85
    const off = focus ? focus.clone().sub(sphere.center) : null
    // foco profundo (cerca del centro): vista oblicua desde el lado del foco; si no, mirar al centroide
    const dir = off && off.length() > 0.35 * sphere.radius ? off.setY(0.25 * off.length()).normalize()
      : new THREE.Vector3((off && off.x > 0 ? 1 : -1) * 0.85, 0.3, -0.45).normalize()
    cam.position.copy(sphere.center).addScaledVector(dir, dist)
    cam.near = dist / 20; cam.far = dist * 10; cam.updateProjectionMatrix()
    controls.current?.target.copy(sphere.center); controls.current?.update(); invalidate()
  }, [meshes, focus, camera, size, controls, invalidate])
  return null
}

export const Neuro3DViewer = forwardRef<Neuro3DViewerHandle, Neuro3DViewerProps>(function Neuro3DViewer(props, ref) {
  const { registryUrl = assetUrl('registry.json'), showParcels = true, baseMode = 'parcels', onResolved, onRegionSelected, onReady } = props
  const [registry, setRegistry] = useState<Registry | null>(null)
  const [payload, setPayload] = useState<HighlightPayload | null>(props.payload ?? null)
  const [layerMeshes, setLayerMeshes] = useState<Record<string, RegionMesh[]>>({})
  const [hover, setHover] = useState<string | null>(null)
  const lod = useMemo(() => pickLod(props.lod), [props.lod])
  const controls = useRef<OrbitControlsImpl | null>(null)
  const resolutionRef = useRef<ResolvedEntry[]>([])

  useEffect(() => { setPayload(props.payload ?? null) }, [props.payload])
  useEffect(() => { fetch(registryUrl).then(r => r.json()).then((j: RegistryJson) => setRegistry(new Registry(j))) }, [registryUrl])

  const allMeshes = useMemo(() => Object.values(layerMeshes).flat(), [layerMeshes])
  const renderable = useMemo(() => new Set(allMeshes.flatMap(m => m.regions)), [allMeshes])
  const loadedLayers = useMemo(() => new Set(Object.keys(layerMeshes)), [layerMeshes])

  // capas a montar: base + las que pida el payload (carga perezosa por capa)
  const activeLayers = useMemo(() => {
    const doms = new Set([...(payload?.regions ?? []), ...(payload?.spans ?? [])].map(r => r.atlas_id.split('.')[0]))
    return LAYERS.filter(l => l.url && (l.base || l.domains.some(d => doms.has(d))))
  }, [payload])

  const resolution = useMemo(() => registry ? registry.resolve(payload, renderable, loadedLayers) : [], [registry, payload, renderable, loadedLayers])
  useEffect(() => { resolutionRef.current = resolution; onResolved?.(resolution) }, [resolution, onResolved])
  // gancho de depuración/medición (docs/viewer3d-perf.md)
  useEffect(() => { (window as unknown as Record<string, unknown>).__n3dLoaded = { layers: [...loadedLayers], t: performance.now() } }, [loadedLayers])
  useEffect(() => { if (registry && loadedLayers.size) onReady?.({ registry_version: registry.version, layers: [...loadedLayers] }) }, [registry, loadedLayers, onReady])

  // colorear por vértice + centroide de lo resaltado
  const focus = useMemo(() => {
    const styleOf = new Map<string, THREE.Color>()
    const base = new THREE.Color(BASE_COLOR)
    for (const r of resolution) {
      const col = new THREE.Color(LESION_COLORS[(r.entry.lesion_type ?? 'unspecified') as LesionType])
      const mixed = base.clone().lerp(col, ROLE_MIX[(r.entry.role ?? 'lesion') as Role])
      for (const id of r.renderIds) {
        const prev = styleOf.get(id)  // si hay varias entradas, gana la de rol más fuerte (más saturada)
        if (!prev || ROLE_MIX[(r.entry.role ?? 'lesion') as Role] === 1) styleOf.set(id, mixed)
      }
    }
    const strength = new Map<string, number>()
    for (const r of resolution) for (const id of r.renderIds)
      strength.set(id, Math.max(strength.get(id) ?? 0, ROLE_MIX[(r.entry.role ?? 'lesion') as Role]))
    const sum = new THREE.Vector3(); let n = 0; const p = new THREE.Vector3()
    let hlBase = 0, hlOther = 0, hlVasc = 0
    const deepBase = new THREE.Color('#bdb3ab'), vascBase = new THREE.Color('#a8524b')  // vasos sin resaltar: rojo apagado
    for (const m of allMeshes) {
      const isBase = LAYERS.find(l => l.key === m.layer)?.base
      const isVasc = m.layer === 'vessels'
      const b0 = isBase ? base : isVasc ? vascBase : deepBase
      // tinte de fondo: primer conjunto (parcelas) o el de territorios según baseMode
      const tintSet = baseMode === 'territories' ? (m.sets.find(x => x.regions[0]?.startsWith('terr.')) ?? m.sets[0]) : m.sets[0]
      const tint = tintSet.regions.map(id => showParcels && !isVasc && !id.endsWith('.hemisphere') ? b0.clone().lerp(hashTint(id), baseMode === 'territories' ? 0.45 : 0.28) : b0)
      const setColors = m.sets.map(st => st.regions.map(id => styleOf.get(id) ?? null))
      const setStrength = m.sets.map(st => st.regions.map(id => strength.get(id) ?? 0))
      const col = m.mesh.geometry.getAttribute('color') as THREE.BufferAttribute
      const pos = m.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < col.count; i++) {
        let c: THREE.Color = tint[tintSet.attr.getX(i)] ?? b0; let best = 0
        for (let s2 = 0; s2 < m.sets.length; s2++) {
          const k = m.sets[s2].attr.getX(i); const st = setStrength[s2][k]
          if (st > best) { best = st; c = setColors[s2][k]! }
        }
        col.setXYZ(i, c.r, c.g, c.b)
        if (best > 0) { if (isBase) hlBase++; else hlOther++; if (isVasc) hlVasc++; p.fromBufferAttribute(pos, i); m.mesh.localToWorld(p); sum.add(p); n++ }
      }
      col.needsUpdate = true
    }
    // si solo hay resaltado en capas internas (p.ej. lenticuloestriadas), la corteza pasa a "fantasma"
    // con vasos resaltados la corteza pasa a semitransparente para ver el polígono de Willis
    const ghost = hlOther > 0 && hlBase === 0
    const op = ghost ? 0.18 : hlVasc > 0 ? 0.5 : 1
    for (const m of allMeshes) {
      if (!LAYERS.find(l => l.key === m.layer)?.base) continue
      const mat = m.mesh.material as THREE.MeshStandardMaterial
      mat.transparent = op < 1; mat.opacity = op; mat.depthWrite = op === 1; mat.needsUpdate = true
    }
    return n ? sum.divideScalar(n) : null
  }, [resolution, allMeshes, showParcels, baseMode])

  useImperativeHandle(ref, () => ({
    highlight: (ids, lesionType = 'unspecified', role = 'lesion') =>
      setPayload({ schema: 'neuroloc.highlight/0.1', regions: ids.map(atlas_id => ({ atlas_id, lesion_type: lesionType, role })) }),
    setPayload: p => setPayload(p),
    clear: () => setPayload(null),
    getResolution: () => resolutionRef.current,
  }), [])

  const onLoaded = useMemo(() => (key: string, m: RegionMesh[]) => setLayerMeshes(s => ({ ...s, [key]: m })), [])
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', ...props.style }}>
      <Canvas camera={{ fov: 35, position: [-250, 120, 180] }} dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: true }}
        frameloop="demand" onCreated={st => { (window as unknown as Record<string, unknown>).__n3d = st }} style={{ background: 'linear-gradient(#1b2330, #0e131a)' }}>
        <hemisphereLight args={['#ffffff', '#445566', 1.1]} />
        <directionalLight position={[-200, 300, 200]} intensity={1.6} />
        <directionalLight position={[250, -100, -200]} intensity={0.6} />
        {/* carga perezosa: cada capa se descarga al aparecer su dominio en el payload, sin suspender las demás */}
        {activeLayers.map(def => <Suspense key={def.key} fallback={null}><Layer def={def} lod={lod} onLoaded={onLoaded} /></Suspense>)}
        <PickProxy meshes={allMeshes} onMove={id => setHover(id)} onPick={id => registry && onRegionSelected?.(id, registry.label(id))} />
        <CameraRig meshes={allMeshes} focus={focus} controls={controls} />
        <OrbitControls ref={controls as never} makeDefault enableDamping={false} />
      </Canvas>
      {hover && registry && <div style={tipStyle}>{registry.label(hover)} <code style={{ opacity: 0.7 }}>{hover}</code></div>}
      {!allMeshes.length && <div style={{ ...tipStyle, top: '45%', left: '50%', transform: 'translate(-50%,0)' }}>Cargando atlas…</div>}
    </div>
  )
})

/** Picking: escucha eventos sobre las mallas de las capas (sin añadir draw calls). */
function PickProxy({ meshes, onMove, onPick }: { meshes: RegionMesh[]; onMove: (id: string | null) => void; onPick: (id: string) => void }) {
  const { gl, camera, invalidate } = useThree()
  useEffect(() => {
    const ray = new THREE.Raycaster(); const v = new THREE.Vector2()
    const hit = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect()
      v.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(v, camera)
      const h = ray.intersectObjects(meshes.map(m => m.mesh), false)[0]
      if (!h || !h.face) return null
      const rm = meshes.find(m => m.mesh === h.object)!
      const st = rm.sets[0]
      return st.regions[st.attr.getX(h.face.a)]
    }
    let down = { x: 0, y: 0 }
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY } }
    const onUp = (e: PointerEvent) => { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) { const id = hit(e); if (id) { onPick(id); onMove(id) } } }
    const onMoveEv = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.buttons === 0) onMove(hit(e)) }
    const el = gl.domElement
    el.addEventListener('pointerdown', onDown); el.addEventListener('pointerup', onUp); el.addEventListener('pointermove', onMoveEv)
    return () => { el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointermove', onMoveEv) }
  }, [meshes, gl, camera, onMove, onPick])
  useEffect(() => { invalidate() })
  return null
}

const tipStyle: CSSProperties = {
  position: 'absolute', left: 8, bottom: 8, padding: '4px 8px', background: 'rgba(0,0,0,.65)', color: '#fff',
  font: '12px system-ui', borderRadius: 6, pointerEvents: 'none',
}
