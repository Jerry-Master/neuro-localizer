// Maps the engine highlight (contract neuroloc.highlight/0.1) into something the 3D viewer can
// paint: spinal `spans` are a pattern without a level (`sc.<lat>.<tract>`, from/to inclusive) and
// must be expanded to concrete IDs (`sc.t8.r.hemicord`). A span with role `lesion` is the main
// localization — never a candidate. We do not change the engine payload; this is a UI view of it.
import type { HighlightPayload, RegionEntry, Role, SpanEntry } from '../../../viewer3d/src/viewer/types'
import { headlineAlternatives, isTied, present } from './present'

const LEVELS = [
  ...Array.from({ length: 8 }, (_, i) => `c${i + 1}`),
  ...Array.from({ length: 12 }, (_, i) => `t${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `l${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `s${i + 1}`),
  'co1',
] as const

export function expandSpan(span: { atlas_id: string; from?: string; to?: string }): string[] {
  const from = String(span.from ?? '').toLowerCase()
  const to = String(span.to ?? '').toLowerCase()
  const m = span.atlas_id.match(/^sc\.(l|r|m)\.(.+)$/)
  if (!m || !from || !to) return []
  const a = LEVELS.indexOf(from as (typeof LEVELS)[number])
  const b = LEVELS.indexOf(to as (typeof LEVELS)[number])
  if (a < 0 || b < 0) return []
  const [lo, hi] = a <= b ? [a, b] : [b, a]
  return LEVELS.slice(lo, hi + 1).map((lv) => `sc.${lv}.${m[1]}.${m[2]}`)
}

function hypothesisLabel(span: SpanEntry, hypotheses: any[] | undefined): string | undefined {
  const h = hypotheses?.find((x) => x.id === span.hypothesis)
  const lab = h?.structure?.label
  return typeof lab === 'string' && lab.trim() ? lab.trim() : undefined
}

/** Engine highlight → viewer payload: lesion spans become concrete `role: 'lesion'` regions. */
export function mapHighlight(raw: HighlightPayload | null | undefined, hypotheses?: any[]): HighlightPayload | null {
  if (!raw) return null
  const regions: RegionEntry[] = [...(raw.regions ?? [])].filter((r) => typeof r.atlas_id === 'string' && r.atlas_id)
  const leftover: SpanEntry[] = []
  for (const span of raw.spans ?? []) {
    const ids = expandSpan(span)
    if (!ids.length) { leftover.push(span); continue }
    const role = (span.role ?? 'lesion') as Role
    const label = span.label ?? (role === 'lesion' ? hypothesisLabel(span, hypotheses) : undefined)
    for (const atlas_id of ids) {
      if (regions.some((r) => r.atlas_id === atlas_id && (r.role ?? 'lesion') === role && r.hypothesis === span.hypothesis)) continue
      const entry: RegionEntry = {
        atlas_id,
        role,
        lesion_type: span.lesion_type,
        hypothesis: span.hypothesis,
        confidence: span.confidence,
        label,
        order: span.order,
      }
      // Main localization first, so the caption and the viewer's lesion anchor pick it up.
      if (role === 'lesion') regions.unshift(entry)
      else regions.push(entry)
    }
  }
  return withZone({ ...raw, regions, spans: leftover }, hypotheses)
}

/** v3: a coarse main hypothesis without any atlas id (e.g. «peripheral nerve, plexus or root, left side») gets a
 *  display-only compatible zone so the 3D view is never empty: the plexuses and roots of that side, role «candidate». */
export function zoneFor(h: any): string[] {
  const s = h?.side === 'L' ? 'l' : h?.side === 'R' ? 'r' : null
  if (!s) return []
  if (h.level === 'pns_unspecified') return [`pns.brachial.${s}.plexus`, `pns.lumbosacral.${s}.plexus`]
  return []
}
function withZone(p: HighlightPayload, hypotheses?: any[]): HighlightPayload {
  const h1 = hypotheses?.[0]
  if (!h1 || p.regions.some((r) => (r.role ?? 'lesion') === 'lesion' && r.hypothesis === h1.id)) return p
  const zone = zoneFor(h1)
  if (!zone.length) return p
  return { ...p, regions: [...p.regions, ...zone.map((atlas_id) => ({ atlas_id, role: 'candidate' as Role, hypothesis: h1.id, lesion_type: 'unspecified' as const }))] }
}

function dropCamera(p: HighlightPayload): HighlightPayload {
  if (!p.camera_hint) return p
  const { camera_hint: _drop, ...rest } = p
  return rest
}

/** Hypotheses the 3D paints: the main one, the lesions of a multifocal result and the alternatives tied in the headline.
 *  The engine also sends the other alternatives (even at 0 % or contradicted, as candidate or territory): painting them put a
 *  whole ACA territory, in lesion colour, on spinal and peripheral cases. They stay in «En duda», in words only. */
export function paintedHypotheses(out: any): Set<string> {
  const hs: any[] = Array.isArray(out?.hypotheses) ? out.hypotheses : []
  const ids = new Set<string>()
  if (hs[0]?.id) ids.add(hs[0].id)
  for (const id of out?.multifocal?.lesions ?? []) if (typeof id === 'string') ids.add(id)
  const alts = out?.summary?.most_likely ? [] : headlineAlternatives(out)
  if (alts.length >= 2) for (const h of hs) if (h?.id && isTied(h, alts)) ids.add(h.id)
  return ids
}

/** M1 (#70 review): an alternative at 15 % or more is plausible: its zones are drawn as possible (faint), never as the lesion,
 *  and without its territory or pathway. Below that it stays in «En duda», in words only. */
export const PLAUSIBLE = 0.15
export function plausibleAlternatives(out: any, keep = paintedHypotheses(out)): Set<string> {
  const hs: any[] = Array.isArray(out?.hypotheses) ? out.hypotheses : []
  return new Set(hs.filter((h) => h?.id && !keep.has(h.id) && typeof h.confidence === 'number' && h.confidence >= PLAUSIBLE).map((h) => h.id))
}

/** Highlight the viewer should paint. A tie: every alternative or none, never a single camera focus. Missing atlas_id is dropped (Viewer assumes a string). */
export function viewerPayload(out: any | null | undefined): HighlightPayload | null {
  if (!out) return null
  const view = present(out).headline
  if (/^undetermined/.test(view)) return null
  const mapped = mapHighlight(out.highlight, out.hypotheses)
  if (!mapped) return null
  const keep = paintedHypotheses(out), faint = plausibleAlternatives(out, keep)
  /** Main hypotheses as they are; a plausible alternative only as possible zones; the rest is not drawn. */
  const shown = <T extends { hypothesis?: string; role?: string }>(xs: T[]): T[] => xs.flatMap((r) => !r.hypothesis || keep.has(r.hypothesis) ? [r]
    : faint.has(r.hypothesis) && (r.role === 'lesion' || r.role === 'candidate' || r.role === undefined) ? [{ ...r, role: 'candidate' as const }] : [])
  const regions = shown((mapped.regions ?? []).filter((r) => typeof r.atlas_id === 'string' && r.atlas_id))
  let payload: HighlightPayload = { ...mapped, regions, ...(mapped.spans ? { spans: shown(mapped.spans) } : {}) }
  const focus = payload.camera_hint?.focus
  if (typeof focus !== 'string' || !focus) payload = dropCamera(payload)
  const alts = headlineAlternatives(out)
  if (alts.length >= 2) payload = dropCamera(payload)
  return payload
}
