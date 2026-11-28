import { assetUrl } from './assetUrl'
/** Capas del visor. Para enchufar tronco/médula basta con poner su `url` (glb con atributo
 *  de vértice _REGION + mesh.extras.regions, igual que la corteza; ver docs/viewer3d-pipeline.md). */
export interface LayerDef { key: string; name_es: string; domains: string[]; url: { high: string; low: string } | null; base?: boolean }
export const LAYERS: LayerDef[] = [
  { key: 'cortex', name_es: 'Corteza', domains: ['ctx'], base: true,
    url: { high: assetUrl('assets/cortex.41k.glb'), low: assetUrl('assets/cortex.10k.glb') } },
  { key: 'deep', name_es: 'Núcleos profundos / sustancia blanca / cerebelo', domains: ['sub', 'wm', 'cb'], url: null },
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
  { key: 'pns', name_es: 'Nervios periféricos', domains: ['pns'], url: null },
]
export const layerForId = (id: string) => LAYERS.find(l => l.domains.includes(id.split('.')[0]))
