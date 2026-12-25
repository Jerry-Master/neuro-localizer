// Clinical evidence per rule for the review page: evidence/rules/<RULE-ID>.json, parsed by the engine's pure loader (ALG-F-06).
import { toRuleCitations, type EvidenceDoc, type RuleCitations, type Source, type Stance, type Verdict } from '../../../algo/src/evidence.ts'

import sources from '../../../evidence/sources.json'

const docs = import.meta.glob<EvidenceDoc>('../../../evidence/rules/*.json', { eager: true, import: 'default' })

export const CITATIONS: Record<string, RuleCitations> = toRuleCitations(Object.values(docs), sources as unknown as Record<string, Source>)
export const citationsFor = (ruleId: string): RuleCitations | undefined => CITATIONS[ruleId]

export const EVIDENCE_ES: Record<Verdict, string> = { supported: 'Confirmada', partial: 'Parcial', corrected: 'Corregida', 'needs-source': 'Sin fuente' }

export const STANCE_ES: Record<Stance, string> = { supports: 'Apoya', partial: 'Apoya en parte', contradicts: 'En contra' }
