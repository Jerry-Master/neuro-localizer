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

/** not_at_level: el tracto medular no existe en ese nivel (registro, levels_valid); no se dibuja ni es un error. */
export type ResolutionStatus = 'ok' | 'fallback' | 'layer_unavailable' | 'unknown_id' | 'not_at_level'
export interface ResolvedEntry {
  requested: string
  status: ResolutionStatus
  used?: string            // ID realmente resaltado (== requested si ok; ancestro si fallback)
  renderIds: string[]      // IDs renderizables afectados
  approx?: boolean         // lo dibujado no es la estructura pedida (fallback_kind=display_approx): hay que rotularlo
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
  /** v3: select a set of structures from outside (structure tree, «whole pathway») — same as a tap, without the tap. */
  /** Selecciona (y opcionalmente encuadra) una unidad. Con `path`, los ids están en el orden de la vía: se dibuja una línea
   *  que la recorre estación a estación y la selección se completa sola cuando se cargan las capas que faltaban (0.4.0).
   *  `lang`: idioma del nombre de estación en la etiqueta flotante (el mismo que el recorrido). */
  selectIds: (ids: string[], focus?: boolean, label?: string, opts?: { path?: boolean; line?: boolean; lang?: 'es' | 'en' }) => void
  /** Nombre (registro del visor) de un id, o null. */
  getLabel: (id: string) => string | null
  /** Recorrido de la vía seleccionada: encuadra la estación i (pathStations) y ancla la etiqueta en ella. */
  focusPathStation: (i: number) => void
  /** Opacidad efectiva (automática o manual) de una capa, sin el atenuado de «Aislar». */
  getLayerOpacity: (layer: string) => number
  /** v3: every region id that currently has geometry (loaded layers). */
  getRenderable: () => string[]
  /** Turns the camera around the model by `azimuth` radians, at once (guided demos move it frame by frame). */
  orbit: (azimuth: number) => void
  /** dolly by a fraction of the distance: positive closer, negative farther */
  zoom: (fraction: number) => void
}
/** v3 slice plane: axis and position 0–1 across the model. */
export interface ClipState { axis: 'sagittal' | 'coronal' | 'axial'; pos: number }
export type ViewName = 'left' | 'right' | 'superior' | 'inferior' | 'anterior' | 'posterior' | 'sagittal' | 'neuraxis'
/** Estado de capas controlado desde fuera (panel de capas). */
export interface LayerUiState { visible: boolean; opacity: number; manual?: boolean }
export type ContextMode = 'solid' | 'translucent' | 'outline'
