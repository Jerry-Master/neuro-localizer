// Clinical evidence per rule for the review page: evidence/rules/<RULE-ID>.json, parsed by the engine's pure loader (ALG-F-06).
import { toRuleCitations, type EvidenceDoc, type RuleCitations, type Verdict } from '../../../algo/src/evidence.ts'

const docs = import.meta.glob<EvidenceDoc>('../../../evidence/rules/*.json', { eager: true, import: 'default' })

export const CITATIONS: Record<string, RuleCitations> = toRuleCitations(Object.values(docs))
export const citationsFor = (ruleId: string): RuleCitations | undefined => CITATIONS[ruleId]

export const EVIDENCE_ES: Record<Verdict, string> = { supported: 'Confirmada', partial: 'Parcial', corrected: 'Corregida', 'needs-source': 'Sin fuente' }

/** Quotes are trimmed for the panel; the full text stays in the JSON. */
export const shortQuote = (s: string, max = 220) => (s.length <= max ? s : `${s.slice(0, max).replace(/\s+\S*$/, '')} …`)
