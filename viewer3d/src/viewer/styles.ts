import { Color } from 'three'
import type { LesionType, Role } from './types'
/** Paleta Okabe-Ito / Tol (apta para daltonismo). */
export const LESION_COLORS: Record<LesionType, string> = {
  ischemic: '#0072B2', hemorrhagic: '#D55E00', compressive: '#E69F00', neoplastic: '#CC79A7',
  demyelinating: '#009E73', inflammatory_infectious: '#F0E442', degenerative: '#56B4E9',
  traumatic: '#882255', vascular_malformation: '#AA4499', unspecified: '#444444',
}
export const LESION_NAMES_ES: Record<LesionType, string> = {
  ischemic: 'Isquémica', hemorrhagic: 'Hemorrágica', compressive: 'Compresiva', neoplastic: 'Neoplásica',
  demyelinating: 'Desmielinizante', inflammatory_infectious: 'Inflamatoria/infecciosa', degenerative: 'Degenerativa',
  traumatic: 'Traumática', vascular_malformation: 'Malformación vascular', unspecified: 'No especificada',
}
/** Mezcla con el color base según el rol: lesión = color pleno; candidata = atenuada. */
export const ROLE_MIX: Record<Role, number> = { lesion: 1, candidate: 0.55, pathway: 0.7, spared: 0.25 }
export const BASE_COLOR = '#d8cdc4'

/** Color final de una región según tipo de lesión y rol (mismo cálculo que el visor). */
export const roleColor = (t: LesionType, r: Role = 'lesion') => '#' + new Color(BASE_COLOR).lerp(new Color(LESION_COLORS[t]), ROLE_MIX[r]).getHexString()
