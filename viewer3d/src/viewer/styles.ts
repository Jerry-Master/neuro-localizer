import { Color } from 'three'
import type { LesionType, Role } from './types'
/** Tipo de lesión → color: copia 1:1 de los tokens --nl-lesion-* (tema claro) de src/styles/tokens.css.
 *  Sin tipo (`unspecified`) = --nl-lesion-default: color único que no se lee como tipo (MedBot §3.2). */
export const LESION_DEFAULT = '#c2185b'
export const LESION_COLORS: Record<LesionType, string> = {
  ischemic: '#0072b2',                 // --nl-lesion-vascular-ischemic
  hemorrhagic: '#d55e00',              // --nl-lesion-vascular-hemorrhagic
  vascular_malformation: '#aa4499',    // --nl-lesion-vascular-malformation
  neoplastic: '#cc79a7',               // --nl-lesion-tumoral
  demyelinating: '#009e73',            // --nl-lesion-demyelinating
  inflammatory_infectious: '#a67c00',  // --nl-lesion-inflammatory (el contrato aún agrupa inflamatoria/infecciosa)
  autoimmune: '#a67c00',               // --nl-lesion-inflammatory (inflamatoria no infecciosa)
  compressive: '#e69f00',              // --nl-lesion-compressive
  degenerative: '#56b4e9',             // --nl-lesion-degenerative
  traumatic: '#882255',                // --nl-lesion-traumatic
  metabolic_toxic: '#1b7f6a',          // --nl-lesion-metabolic
  hereditary: '#332288',               // --nl-lesion-hereditary
  unspecified: LESION_DEFAULT,         // --nl-lesion-default
}
/** Token CSS de cada tipo (para leer el valor del tema activo, p. ej. oscuro). */
export const LESION_TOKENS: Record<LesionType, string> = {
  ischemic: '--nl-lesion-vascular-ischemic', hemorrhagic: '--nl-lesion-vascular-hemorrhagic', vascular_malformation: '--nl-lesion-vascular-malformation',
  neoplastic: '--nl-lesion-tumoral', demyelinating: '--nl-lesion-demyelinating', inflammatory_infectious: '--nl-lesion-inflammatory',
  autoimmune: '--nl-lesion-inflammatory', compressive: '--nl-lesion-compressive', degenerative: '--nl-lesion-degenerative',
  traumatic: '--nl-lesion-traumatic', metabolic_toxic: '--nl-lesion-metabolic', hereditary: '--nl-lesion-hereditary', unspecified: '--nl-lesion-default',
}
/** Color del tipo en el tema activo (token CSS) con la copia estática como respaldo. */
export function lesionColor(t: LesionType | undefined): string {
  const k = (t && t in LESION_COLORS ? t : 'unspecified') as LesionType
  const v = typeof document !== 'undefined' ? getComputedStyle(document.documentElement).getPropertyValue(LESION_TOKENS[k]).trim() : ''
  return v || LESION_COLORS[k]
}
/** Naturaleza de la lesión en español clínico (MedBot §3.2). `unspecified` no se rotula nunca como tipo. */
export const LESION_NAMES_ES: Record<LesionType, string> = {
  ischemic: 'Vascular isquémica', hemorrhagic: 'Vascular hemorrágica', vascular_malformation: 'Malformación vascular',
  neoplastic: 'Tumoral', demyelinating: 'Desmielinizante', inflammatory_infectious: 'Inflamatoria o infecciosa',
  autoimmune: 'Inflamatoria (no infecciosa)', compressive: 'Compresiva (extrínseca)', degenerative: 'Degenerativa',
  traumatic: 'Traumática', metabolic_toxic: 'Metabólico-tóxica', hereditary: 'Hereditaria', unspecified: 'No indicada',
}
/** Rol en lenguaje de médico (diseño §8.5 v0.2 / MedBot §3.3). */
export const ROLE_NAMES_ES: Record<Role, string> = { lesion: 'Localización más compatible', candidate: 'Posible afectación', pathway: 'Vía implicada', spared: 'Sin signos de afectación' }
export const TERRITORY_ROLE_ES = 'Territorio vascular compatible'
/** Mezcla con el color base según el rol (= --nl-role-*-mix). */
// #70 review: candidate 0.4 so the 3D is as pale as the legend swatch (it was an intense magenta)
export const ROLE_MIX: Record<Role, number> = { lesion: 1, candidate: 0.4, pathway: 0.7, spared: 0.25 }
/** 3D-B-09: a vascular territory is context, not the lesion: its own colour (--nl-sys-territory), faint (= --nl-role-territory-mix). */
export const TERRITORY_MIX = 0.45
/** Colores en reposo por sistema (= --nl-sys-*). Clave = LayerDef.key (incluye claves futuras: white, cerebellum, cranial_nerves). */
export const SYS_COLORS: Record<string, string> = {
  cortex: '#d8cdc4', white: '#cfc6bb', deep: '#bdb3ab', cerebellum: '#c4b5a4', brainstem: '#c9b8a8', cranial_nerves: '#e6c36a',
  spinal: '#e7e2d6', pns: '#e6c36a', vessels: '#a8524b', territories: '#8fb7a8',
}
export const BASE_COLOR = SYS_COLORS.cortex
export const TERRITORY_COLOR = SYS_COLORS.territories

/** Color final de una región según tipo de lesión y rol (mismo cálculo que el visor). */
export const roleColor = (t: LesionType | undefined, r: Role = 'lesion', base = BASE_COLOR) =>
  '#' + new Color(base).lerp(new Color(lesionColor(t)), ROLE_MIX[r] ?? 1).getHexString()

/** Rampa discreta (solo modo territorios): misma tinta, luminosidad por familia arterial y paso por rama. */
const FAMILY_L: [RegExp, number][] = [[/^terr\.aca\./, 0.12], [/^terr\.mca\./, 0], [/^terr\.pca\./, -0.12], [/^terr\.(vb|pica|aica|sca|basilar)/, -0.2]]
export function territoryTint(id: string): Color {
  const c = new Color(TERRITORY_COLOR); const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl)
  const fam = FAMILY_L.find(([re]) => re.test(id))?.[1] ?? 0.05
  const sub = ['frontal', 'parietal', 'temporal', 'occipital', 'insular'].findIndex(s => id.endsWith('.' + s))
  return c.setHSL(hsl.h, hsl.s * 0.8, Math.min(0.85, Math.max(0.3, hsl.l + fam + (sub >= 0 ? (sub - 2) * 0.035 : 0))))
}
