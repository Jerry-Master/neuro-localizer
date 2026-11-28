import { layerForId } from './layers'
import type { HighlightPayload, RegionEntry, ResolvedEntry } from './types'

export interface RegistryJson { registry_version: string; regions: Record<string, [string | null, string, string[]?]> }
const LEVELS = [...Array.from({ length: 8 }, (_, i) => `c${i + 1}`), ...Array.from({ length: 12 }, (_, i) => `t${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `l${i + 1}`), ...Array.from({ length: 5 }, (_, i) => `s${i + 1}`), 'co1']

export class Registry {
  version: string
  parent = new Map<string, string | null>()
  name = new Map<string, string>()
  children = new Map<string, string[]>()
  constructor(j: RegistryJson) {
    this.version = j.registry_version
    const kid = (p: string, c: string) => (this.children.get(p) ?? this.children.set(p, []).get(p)!).push(c)
    for (const [id, [p, n, members]] of Object.entries(j.regions)) {
      this.parent.set(id, p); this.name.set(id, n)
      if (p) kid(p, id)
      for (const m of members ?? []) kid(id, m)   // grupos con members explícitos (p.ej. terr.vb.m.basilar)
    }
  }
  label(id: string) { return this.name.get(id) ?? id }
  /** Padre declarado; si el ID no está en el registro, se recorta el último segmento. */
  parentOf(id: string): string | null {
    if (this.parent.has(id)) return this.parent.get(id) ?? null
    const i = id.lastIndexOf('.')
    return i > 0 ? id.slice(0, i) : null
  }
  /** IDs renderizables = el propio ID (si se renderiza) + descendientes renderizables. */
  renderables(id: string, renderable: Set<string>): string[] {
    const out: string[] = []; const stack = [id]; const seen = new Set<string>()
    while (stack.length) {
      const x = stack.pop()!; if (seen.has(x)) continue; seen.add(x)
      if (renderable.has(x)) out.push(x)
      stack.push(...(this.children.get(x) ?? []))
    }
    return out
  }
  resolveOne(entry: RegionEntry, renderable: Set<string>, loadedLayers: Set<string>): ResolvedEntry {
    const requested = entry.atlas_id
    const layer = layerForId(requested)
    if (!layer) return { requested, status: 'unknown_id', renderIds: [], entry }
    if (!layer.url) return { requested, status: 'layer_unavailable', layer: layer.name_es, renderIds: [], entry }
    let cur: string | null = requested
    while (cur) {
      const r = this.renderables(cur, renderable)
      if (r.length) return { requested, status: cur === requested ? 'ok' : 'fallback', used: cur, renderIds: r, layer: layer.name_es, entry }
      cur = this.parentOf(cur)
    }
    // la capa existe pero aún no está cargada, o el ID no tiene ancestro renderizable
    return { requested, status: loadedLayers.has(layer.key) ? 'unknown_id' : 'layer_unavailable', layer: layer.name_es, renderIds: [], entry }
  }
  resolve(p: HighlightPayload | null, renderable: Set<string>, loadedLayers: Set<string>): ResolvedEntry[] {
    if (!p) return []
    const entries: RegionEntry[] = [...p.regions]
    for (const s of p.spans ?? []) {            // sc.<lat>.<tracto> + from/to -> sc.<nivel>.<lat>.<tracto>
      const [, lat, tract] = s.atlas_id.split('.')
      const a = LEVELS.indexOf(s.from), b = LEVELS.indexOf(s.to)
      for (let i = a; i >= 0 && i <= b; i++) entries.push({ ...s, atlas_id: `sc.${LEVELS[i]}.${lat}.${tract}` })
    }
    return entries.map(e => this.resolveOne(e, renderable, loadedLayers))
  }
}
