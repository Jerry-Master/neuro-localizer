// Review model (pure): turns the three rule families of the engine into one list of small, individually reviewable
// items, grouped for navigation (anatomical level / sign family / first rule that uses a discriminator).
import { CATCH_ALL, DERIVE, DISCRIMINATORS, LOCALIZE, RULESET_VERSION } from '../../../algo/src/index.ts'
import { signLabel, templateText } from '../result/explain'

export type Tab = 'loc' | 'sig' | 'dis'
export type Verdict = 'ok' | 'objection' | 'unsure'
export type Review = Record<string, { verdict?: Verdict; comment?: string; at?: string }>
export interface Item { id: string; kind: Tab; title: string; group: string; status: string; coarse: boolean; rule: any; code?: string }
export interface Group { key: string; label: string; items: Item[] }
export interface Stats { n: number; a: number; q: number; total: number }

export const REVIEW_KEY = `nl.review.v1.${RULESET_VERSION}`
export const KIND_ES: Record<Tab, string> = { loc: 'localizacion', sig: 'signo', dis: 'discriminador' }
export const STATUS_ES: Record<string, string> = { approved: 'Validada', corrected_pending_recheck: 'Corregida', pending: 'Pendiente' }
export const STATUS_LONG: Record<string, string> = { approved: 'Validada', corrected_pending_recheck: 'Corregida · pendiente de recomprobar', pending: 'Pendiente de validar' }
export const LEVEL_ES: Record<string, string> = {
  cortex: 'Corteza', hemisphere: 'Hemisferio', subcortical: 'Subcortical', brainstem: 'Tronco del encéfalo', cerebellum: 'Cerebelo', spinal_cord: 'Médula espinal',
  root: 'Raíz', plexus: 'Plexo', peripheral_nerve: 'Nervio periférico', cranial_nerve: 'Par craneal', visual_pathway: 'Vía visual', nmj: 'Unión neuromuscular', muscle: 'Músculo',
  autonomic: 'Vía oculosimpática', cns_unspecified: 'SNC', pns_unspecified: 'SNP', undetermined: 'No determinable',
}

/** Map pins: key, label, levels it covers, pin position in the 430-wide map column. The rest go to chips under the map. */
export const MAP_PINS: { key: string; label: string; title: string; levels: string[]; x: number; y: number }[] = [
  { key: 'cortex', label: 'Corteza', title: 'Corteza', levels: ['cortex', 'hemisphere'], x: 14, y: 50 },
  { key: 'subcortical', label: 'Subcortical', title: 'Subcortical', levels: ['subcortical'], x: 284, y: 140 },
  { key: 'brainstem', label: 'Tronco', title: 'Tronco del encéfalo', levels: ['brainstem'], x: 14, y: 300 },
  { key: 'cerebellum', label: 'Cerebelo', title: 'Cerebelo', levels: ['cerebellum'], x: 284, y: 260 },
  { key: 'spinal', label: 'Médula', title: 'Médula espinal', levels: ['spinal_cord'], x: 14, y: 420 },
  { key: 'root', label: 'Raíz y plexo', title: 'Raíces y plexos', levels: ['root', 'plexus'], x: 284, y: 420 },
  { key: 'nerve', label: 'Nervio periférico', title: 'Nervio periférico', levels: ['peripheral_nerve'], x: 150, y: 520 },
]
export const MAP_CHIPS: { key: string; label: string; title: string; levels: string[] }[] = [
  { key: 'cranial', label: 'Pares craneales', title: 'Pares craneales', levels: ['cranial_nerve'] },
  { key: 'visual', label: 'Vía visual', title: 'Vía visual', levels: ['visual_pathway'] },
  { key: 'nmjmus', label: 'Unión NM y músculo', title: 'Unión neuromuscular y músculo', levels: ['nmj', 'muscle'] },
  { key: 'none', label: 'Sin nivel', title: 'Sin nivel anatómico', levels: ['cns_unspecified', 'pns_unspecified', 'autonomic', 'undetermined'] },
]
const LOC_GROUPS: { key: string; label: string; title: string; levels: string[] }[] = [...MAP_PINS, ...MAP_CHIPS]
const levelGroup = (level: string) => LOC_GROUPS.find((g) => g.levels.includes(level))?.key ?? 'none'
export const groupTitle = (tab: Tab, key: string) => (tab === 'sig' ? key : LOC_GROUPS.find((g) => g.key === key)?.title ?? 'Sin nivel anatómico')

const FAMILIES: [string, string[]][] = [
  ['Motor', ['MOT']], ['Sensibilidad', ['SEN']], ['Raíz', ['RAD']], ['Nervio periférico', ['PN']], ['Corteza', ['CTX']], ['Cerebelo', ['CRB']],
  ['Autonómico', ['AUT']], ['Par craneal', ['CN']], ['Piramidal y motoneurona', ['UMN', 'LMN']], ['Sacro', ['SAC']],
]
const familyOf = (id: string) => FAMILIES.find(([, p]) => p.includes(id.split('-')[1]))?.[0] ?? 'Otros'
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const hasToken = (obj: unknown, token: string) => JSON.stringify(obj).includes(`"${token}"`)

let cache: Item[] | null = null
export function allItems(): Item[] {
  if (cache) return cache
  // The catch-all only says «does not localize»: nothing to review in it (ALG-R-03).
  const locs = (LOCALIZE as any[]).filter((r) => r.id !== CATCH_ALL).map<Item>((r) => ({ id: r.id, kind: 'loc', title: cap(templateText(r.hyp.structure.es, 'es')), group: levelGroup(r.hyp.level), status: r.validation, coarse: !!r.coarse, rule: r }))
  const sigs = (DERIVE as any[]).map<Item>((d) => ({
    id: d.id, kind: 'sig', code: d.code, group: familyOf(d.id), status: d.validation, coarse: false, rule: d,
    title: cap(d.code && !String(signLabel(d.code, 'es')).startsWith('signo clínico') ? signLabel(d.code, 'es') : templateText(d.text.es, 'es').split(':')[0]),
  }))
  const diss = Object.values(DISCRIMINATORS as Record<string, any>).map<Item>((x) => {
    const user = (LOCALIZE as any[]).find((r) => (r.hyp.discriminators ?? []).some((d: any) => d.id === x.id))
    return { id: x.id, kind: 'dis', title: cap(x.es), group: user ? levelGroup(user.hyp.level) : 'none', status: 'pending', coarse: false, rule: x }
  })
  return (cache = [...locs, ...sigs, ...diss])
}

export function groupsOf(tab: Tab, items = allItems()): Group[] {
  const mine = items.filter((i) => i.kind === tab)
  const keys = tab === 'sig' ? [...FAMILIES.map(([l]) => l), 'Otros'] : LOC_GROUPS.map((g) => g.key)
  return keys.map((k) => ({ key: k, label: groupTitle(tab, k), items: mine.filter((i) => i.group === k) })).filter((g) => g.items.length)
}

export const verdictState = (v?: Verdict) => (v === 'ok' ? 'n' : v === 'objection' ? 'a' : v === 'unsure' ? 'q' : '')
export function statsOf(items: Item[], rev: Review): Stats {
  const s: Stats = { n: 0, a: 0, q: 0, total: items.length }
  for (const i of items) { const v = rev[i.id]?.verdict; if (v === 'ok') s.n++; else if (v === 'objection') s.a++; else if (v === 'unsure') s.q++ }
  return s
}
export const reviewed = (s: Stats) => s.n + s.a + s.q

/** Localization rules whose condition or contradictions use a derived sign, and derived-sign rules built on it. */
export function signUsers(code: string): { loc: Item[]; sig: Item[] } {
  const items = allItems()
  return {
    loc: items.filter((i) => i.kind === 'loc' && hasToken({ w: i.rule.when, c: i.rule.hyp.contradicts }, code)),
    sig: items.filter((i) => i.kind === 'sig' && i.code !== code && hasToken(i.rule.when, code)),
  }
}
export function discriminatorUsers(id: string): { item: Item; weight: number }[] {
  return allItems().filter((i) => i.kind === 'loc').flatMap((i) => (i.rule.hyp.discriminators ?? []).filter((d: any) => d.id === id).map((d: any) => ({ item: i, weight: d.weight as number })))
}
export const itemOfSign = (code: string) => allItems().find((i) => i.kind === 'sig' && i.code === code)

/** Next unreviewed item after `fromId` in `list` (wraps around). */
export function nextPending(list: Item[], rev: Review, fromId?: string): Item | undefined {
  if (!list.length) return undefined
  const start = Math.max(0, list.findIndex((i) => i.id === fromId))
  for (let k = 1; k <= list.length; k++) { const i = list[(start + k) % list.length]; if (!rev[i.id]?.verdict) return i }
  return undefined
}
