export type LesionType =
  | 'ischemic' | 'hemorrhagic' | 'compressive' | 'neoplastic' | 'demyelinating'
  | 'inflammatory_infectious' | 'degenerative' | 'traumatic' | 'vascular_malformation' | 'unspecified'
  | 'metabolic_toxic' | 'hereditary' | 'autoimmune'
export type Role = 'lesion' | 'candidate' | 'pathway' | 'spared'

/** Entrada de región del contrato neuroloc.highlight/0.1 (docs/02-atlas-ids.md §3). */
export interface RegionEntry {
  atlas_id: string
  role?: Role
  lesion_type?: LesionType
  confidence?: number
  hypothesis?: string
  label?: string
  order?: number | null
  lesion_pattern?: string
}
export interface SpanEntry extends Omit<RegionEntry, 'atlas_id'> { atlas_id: string; from: string; to: string }
export interface HighlightPayload {
  schema?: string
  registry_version?: string
  case_id?: string
  title?: string
  regions: RegionEntry[]
  spans?: SpanEntry[]
  camera_hint?: { focus?: string; view?: string }
  layers_hint?: string[]
}

export type ResolutionStatus = 'ok' | 'fallback' | 'layer_unavailable' | 'unknown_id'
export interface ResolvedEntry {
  requested: string
  status: ResolutionStatus
  used?: string            // ID realmente resaltado (== requested si ok; ancestro si fallback)
  renderIds: string[]      // IDs renderizables afectados
  layer?: string           // capa implicada (para avisos)
  entry: RegionEntry
}

export interface Neuro3DViewerHandle {
  /** API mínima: resalta IDs con un tipo de lesión (rol por defecto 'lesion'). */
  highlight: (ids: string[], lesionType?: LesionType, role?: Role) => void
  /** Aplica un payload completo del contrato neuroloc.highlight/0.1. */
  setPayload: (payload: HighlightPayload | null) => void
  clear: () => void
  getResolution: () => ResolvedEntry[]
  /** Navegación: vista predefinida, restablecer, centrar en la lesión o en una región. */
  setView: (v: ViewName) => void
  resetView: () => void
  focusLesion: () => void
  focusRegion: (atlasId: string | string[]) => void
}
export type ViewName = 'left' | 'right' | 'superior' | 'inferior' | 'anterior' | 'posterior' | 'sagittal' | 'neuraxis'
/** Estado de capas controlado desde fuera (panel de capas). */
export interface LayerUiState { visible: boolean; opacity: number }
export type ContextMode = 'solid' | 'translucent' | 'outline'
