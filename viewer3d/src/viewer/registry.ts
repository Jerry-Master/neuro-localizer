import { layerForId } from './layers'
import type { HighlightPayload, RegionEntry, ResolvedEntry } from './types'

/** Formato compacto (build_registry.py): id → [padre, name_es, members?]. Admite además `label_short` como mapa
 *  de primer nivel ({id: corto}), como 4.º elemento del array o en la forma objeto {parent, name_es, label_short, members}. */
type RegionRow = [string | null, string, (string[] | null)?, string?] | { parent?: string | null; name_es: string; label_short?: string; members?: string[] }
export interface RegistryJson { registry_version: string; regions: Record<string, RegionRow>; label_short?: Record<string, string>
  /** Sustitutos de un ID sin malla, en orden, y los IDs cuyo sustituto es solo una aproximación (build_registry.py). */
  fallback?: Record<string, string[]>; approx?: string[]
  /** Niveles donde existe un tracto medular [desde, hasta]; fuera de ellos no se dibuja nada. */
  cord_levels?: Record<string, [string, string]> }
/** Lado del ID (segmento l/r tras el prefijo); null = línea media o sin lado. */
export const sideOfId = (id: string): 'l' | 'r' | null => (id.split('.').slice(1, 3).find((x) => x === 'l' || x === 'r') as 'l' | 'r' | undefined) ?? null
const LEVELS = [...Array.from({ length: 8 }, (_, i) => `c${i + 1}`), ...Array.from({ length: 12 }, (_, i) => `t${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `l${i + 1}`), ...Array.from({ length: 5 }, (_, i) => `s${i + 1}`), 'co1']

export class Registry {
  version: string
  parent = new Map<string, string | null>()
  name = new Map<string, string>()
  short = new Map<string, string>()
  children = new Map<string, string[]>()
  fallback = new Map<string, string[]>()
  approx = new Set<string>()
  private cordLevels = new Map<string, [number, number]>()
  constructor(j: RegistryJson) {
    this.version = j.registry_version
    for (const [id, to] of Object.entries(j.fallback ?? {})) this.fallback.set(id, to)
    for (const id of j.approx ?? []) this.approx.add(id)
    for (const [t, [a, b]] of Object.entries(j.cord_levels ?? {})) this.cordLevels.set(t, [LEVELS.indexOf(a), LEVELS.indexOf(b)])
    const kid = (p: string, c: string) => (this.children.get(p) ?? this.children.set(p, []).get(p)!).push(c)
    for (const [id, row] of Object.entries(j.regions)) {
      const [p, n, members, ls] = Array.isArray(row) ? row : [row.parent ?? null, row.name_es, row.members, row.label_short]
      this.parent.set(id, p); this.name.set(id, n)
      const sh = j.label_short?.[id] ?? ls
      if (sh) this.short.set(id, sh)
      if (p) kid(p, id)
      for (const m of members ?? []) kid(id, m)   // grupos con members explícitos (p.ej. terr.vb.m.basilar)
    }
  }
  /** Nombre en español (name_es); si falta, el del ancestro más cercano; nunca el ID (diseño §8.5). */
  label(id: string): string | null {
    let cur: string | null = id
    for (let i = 0; cur && i < 12; i++) { const n = this.name.get(cur); if (n && n !== cur) return n; cur = this.parentOf(cur) }
    return null
  }
  /** Etiqueta flotante del visor: `label_short` del registro (≤14 car. + lado, MedBot §3.4) si existe para el ID o su
   *  ancestro más cercano con nombre; si no, el nombre actual sin paréntesis explicativos. */
  shortLabel(id: string): string | null {
    let cur: string | null = id
    for (let i = 0; cur && i < 12; i++) {
      const sh = this.short.get(cur)
      if (sh) {
        const lat = cur.split('.').slice(1, 3).find(x => x === 'l' || x === 'r')
        const side = lat === 'l' ? 'izq.' : lat === 'r' ? 'der.' : ''
        const lv = cur.startsWith('sc.') ? cur.split('.')[1].toUpperCase() : ''      // médula: el nivel forma parte de la etiqueta
        const base = lv && /^[CTLS]\d|^CO/.test(lv) && !sh.toUpperCase().includes(lv) ? `${sh} ${lv === 'CO1' ? 'Co1' : lv}` : sh
        return side && !/\b(izq|der)\.?$/.test(base) ? `${base} ${side}` : base
      }
      const n = this.name.get(cur); if (n && n !== cur) break
      cur = this.parentOf(cur)
    }
    const n = this.label(id); return n ? n.replace(/\s*\([^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim() : null
  }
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
    if (!this.existsAtLevel(requested)) return { requested, status: 'not_at_level', layer: layer.name_es, renderIds: [], entry }
    const own = this.renderables(requested, renderable)
    if (own.length) return { requested, status: 'ok', used: requested, renderIds: own, layer: layer.name_es, entry }
    // Sin malla propia: primero el sustituto que declara el registro (y el de ese sustituto); si no hay, el ancestro más cercano.
    // Un ancestro reúne los dos lados y la línea media: una estructura con lado solo enciende las de su lado.
    const side = sideOfId(requested)
    const sided = (id: string) => this.renderables(id, renderable).filter((x) => !side || sideOfId(x) === side)
    const cord = this.cordNearest(requested, renderable)
    if (cord) return { requested, status: 'fallback', used: cord.used, renderIds: cord.ids, layer: layer.name_es, entry, approx: true }
    const seen = new Set<string>([requested])
    for (let cur: string | null = requested; cur; cur = this.parentOf(cur)) {
      const queue = (this.fallback.get(cur) ?? []).map((to) => ({ to, approx: this.approx.has(cur!) }))
      while (queue.length) {
        const { to, approx } = queue.shift()!
        if (seen.has(to)) continue
        seen.add(to)
        const r = sided(to)
        if (r.length) return { requested, status: 'fallback', used: to, renderIds: r, layer: layer.name_es, entry, ...(approx ? { approx: true } : {}) }
        queue.unshift(...(this.fallback.get(to) ?? []).map((x) => ({ to: x, approx: approx || this.approx.has(to) })))
      }
      const r = cur === requested ? [] : sided(cur)
      if (r.length) return { requested, status: 'fallback', used: cur, renderIds: r, layer: layer.name_es, entry }
    }
    // la capa existe pero aún no está cargada, o el ID no tiene ancestro renderizable
    return { requested, status: loadedLayers.has(layer.key) ? 'unknown_id' : 'layer_unavailable', layer: layer.name_es, renderIds: [], entry }
  }
  /** El fascículo cuneiforme acaba en T6 y la columna intermediolateral va de T1 a L2: fuera de ahí no hay nada que dibujar. */
  private existsAtLevel(id: string): boolean {
    const m = /^sc\.([a-z]+\d+)\.[lrm]\.(.+)$/.exec(id), range = m && this.cordLevels.get(m[2]), at = m ? LEVELS.indexOf(m[1]) : -1
    return !range || at < 0 || (at >= range[0] && at <= range[1])
  }
  /** Médula: un tracto sin malla en su nivel se dibuja en el nivel más cercano que la tiene (hasta 5 segmentos) y, si no la hay, como la
   *  hemimédula de ese nivel; nunca encendiendo los demás tractos del corte. Co1 no tiene mallas y usa S5, nunca toda la médula. */
  private cordNearest(id: string, renderable: Set<string>): { used: string; ids: string[] } | null {
    const m = /^sc\.([a-z]+\d+)\.([lrm])\.(.+)$/.exec(id), at = m ? LEVELS.indexOf(m[1]) : -1
    if (!m || at < 0) return null
    const lv = m[1] === 'co1' ? 's5' : m[1], cut = `sc.${lv}.m.cord`
    if (m[3] === 'cord') { const ids = lv === m[1] ? [] : this.renderables(cut, renderable); return ids.length ? { used: cut, ids } : null }
    for (let d = 1; d <= 5; d++) for (const i of [at - d, at + d]) {
      const x = LEVELS[i] && `sc.${LEVELS[i]}.${m[2]}.${m[3]}`
      if (x && renderable.has(x)) return { used: x, ids: [x] }
    }
    const half = (m[2] === 'm' ? ['l', 'r'] : [m[2]]).map((s) => `sc.${lv}.${s}.hemicord`).filter((x) => renderable.has(x))
    return half.length ? { used: half.length === 1 ? half[0] : cut, ids: half } : null
  }
  resolve(p: HighlightPayload | null, renderable: Set<string>, loadedLayers: Set<string>): ResolvedEntry[] {
    if (!p) return []
    const entries: RegionEntry[] = [...p.regions]
    for (const s of p.spans ?? []) {            // sc.<lat>.<tracto> + from/to -> sc.<nivel>.<lat>.<tracto>
      const [, lat, tract] = s.atlas_id.split('.')
      const a = LEVELS.indexOf(s.from), b = LEVELS.indexOf(s.to)
      for (let i = a; i >= 0 && i <= b; i++) entries.push({ ...s, atlas_id: `sc.${LEVELS[i]}.${lat}.${tract}` })
    }
    const out = entries.map(e => this.resolveOne(e, renderable, loadedLayers))
    // «Respetado» pedido por su nombre gana a quien solo lo hereda por encender un grupo entero (nervio mediano → interóseo anterior).
    const spared = new Set(out.filter((r) => r.entry.role === 'spared' && r.status === 'ok').flatMap((r) => r.renderIds))
    return !spared.size ? out : out.map((r) => (r.entry.role === 'spared' ? r : { ...r, renderIds: r.renderIds.filter((id) => id === r.requested || !spared.has(id)) }))
  }
}
