import { assetUrl } from './assetUrl'
import type { HighlightPayload, LayerUiState } from './types'
/** Capas del visor. Para enchufar tronco/médula basta con poner su `url` (glb con atributo
 *  de vértice _REGION + mesh.extras.regions, igual que la corteza; ver docs/viewer3d-pipeline.md). */
export interface LayerDef { key: string; name_es: string; domains: string[]; url: { high: string; low: string } | null; base?: boolean }
export const LAYERS: LayerDef[] = [
  { key: 'cortex', name_es: 'Corteza', domains: ['ctx'], base: true,
    url: { high: assetUrl('assets/cortex.41k.glb'), low: assetUrl('assets/cortex.10k.glb') } },
  { key: 'deep', name_es: 'Núcleos profundos, cápsula interna, vía óptica y cerebelo', domains: ['sub', 'wm', 'cb'],   // pipeline/build_deep.py
    url: { high: assetUrl('assets/deep.high.glb'), low: assetUrl('assets/deep.low.glb') } },
  { key: 'brainstem', name_es: 'Tronco y pares craneales', domains: ['bs', 'cn'],   // pipeline/build_brainstem.py
    url: { high: assetUrl('assets/brainstem.high.glb'), low: assetUrl('assets/brainstem.low.glb') } },
  { key: 'spinal', name_es: 'Médula espinal', domains: ['sc'],                    // pipeline/build_spinal.py
    url: { high: assetUrl('assets/spinal.high.glb'), low: assetUrl('assets/spinal.low.glb') } },
  // terr.*: los territorios corticales viajan en la malla de corteza (atributo _TERR); este glb añade
  // los profundos/infratentoriales (lenticuloestriadas, coroideas/talamoperforantes, basilar, cerebelosos).
  { key: 'territories', name_es: 'Territorios arteriales', domains: ['terr'],
    url: { high: assetUrl('assets/territories_deep.glb'), low: assetUrl('assets/territories_deep.glb') } },
  { key: 'vessels', name_es: 'Vasos', domains: ['vasc'],                        // pipeline/build_vessels.py (BodyParts3D)
    url: { high: assetUrl('assets/vessels.high.glb'), low: assetUrl('assets/vessels.low.glb') } },
  // Esquema (no anatómico): raíces, cola de caballo, plexos y nervios de los miembros sobre una silueta (pipeline/build_pns.py)
  { key: 'pns', name_es: 'Raíces, plexos y nervios periféricos (esquema)', domains: ['pns'],
    url: { high: assetUrl('assets/pns.glb'), low: assetUrl('assets/pns.glb') } },
]
export const layerForId = (id: string) => LAYERS.find(l => l.domains.includes(id.split('.')[0]))

/** Lesión en tronco, médula o pares craneales (regiones o spans con dominio bs/sc/cn). */
export const isDeepCase = (p: HighlightPayload | null | undefined) =>
  [...(p?.regions ?? []), ...(p?.spans ?? [])].some(r => ['bs', 'sc', 'cn'].includes(r.atlas_id.split('.')[0]))

/** Capas por defecto (diseño §8.2 + listón «modelo completo»): neuroeje siempre; vasos sin caso o si el caso los
 *  implica; territorios solo si el caso los pide. Lesión en bs/sc/cn: arterias ocultas (taparían el bulbo o la médula)
 *  y territorios translúcidos; la corteza la atenúa `autoGhost`. Solo capas con url. Regla única para ui/ y el visor suelto. */
export function layerDefaults(p: HighlightPayload | null | undefined): Record<string, LayerUiState> {
  const doms = new Set([...(p?.regions ?? []), ...(p?.spans ?? [])].map(r => r.atlas_id.split('.')[0]))
  const deep = isDeepCase(p)
  const out: Record<string, LayerUiState> = {}
  for (const l of LAYERS) {
    if (!l.url) continue
    const inCase = l.domains.some(d => doms.has(d))
    // pns (whole-body schematic): only when the case involves roots, plexus or nerves (or the user turns it on)
    const visible = l.key === 'territories' || l.key === 'pns' ? inCase : l.key === 'vessels' ? (!p || (deep ? doms.has('vasc') : inCase || doms.has('terr'))) : true
    out[l.key] = { visible, opacity: l.key === 'territories' && deep ? 0.08 : 1 }
  }
  return out
}
