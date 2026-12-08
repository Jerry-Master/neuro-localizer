// Rule citations: a browser-safe view of evidence/rules/<RULE-ID>.json, keyed by rule ID.
// Pure (no node:fs): Node callers load the files with scripts/evidence-lib.ts (loadRuleCitations); the UI can pass
// the parsed JSON from Vite's import.meta.glob("…/evidence/rules/*.json", { eager: true, import: "default" }).
// Used by test/gen-review-doc.ts (REVIEW-FOR-AI.md) and meant for the review page.

export type Verdict = "supported" | "partial" | "corrected" | "needs-source";
export type SourceType = "textbook" | "review" | "guideline" | "case_report" | "atlas";

export interface Citation {
  ref: string;
  type: SourceType;
  /** Printed page(s) in the book, e.g. "582-583"; absent for web sources. */
  page?: string;
  quote: string;
  url?: string | null;
}

export interface RuleCitations {
  ruleId: string;
  claim: string;
  verdict: Verdict;
  notes?: string;
  sources: Citation[];
}

/** Raw evidence document as stored in evidence/rules/*.json (schema: evidence/schema.json). */
export interface EvidenceDoc {
  id: string;
  claim: string;
  verdict: string;
  notes?: string;
  sources: { ref: string; type: string; page?: string; quote: string; url?: string | null }[];
}

export const VERDICTS: readonly Verdict[] = ["supported", "partial", "corrected", "needs-source"];

/** Evidence docs → map rule ID → citations. Throws on a duplicate ID or unknown verdict. */
export function toRuleCitations(docs: Iterable<EvidenceDoc>): Record<string, RuleCitations> {
  const out: Record<string, RuleCitations> = {};
  for (const d of docs) {
    if (!d || typeof d.id !== "string") throw new Error("evidence doc without id");
    if (out[d.id]) throw new Error(`duplicate evidence for ${d.id}`);
    if (!VERDICTS.includes(d.verdict as Verdict)) throw new Error(`${d.id}: unknown verdict ${d.verdict}`);
    out[d.id] = {
      ruleId: d.id,
      claim: d.claim,
      verdict: d.verdict as Verdict,
      ...(d.notes ? { notes: d.notes } : {}),
      sources: (d.sources ?? []).map((s) => ({
        ref: s.ref, type: s.type as SourceType, ...(s.page ? { page: s.page } : {}), quote: s.quote, ...(s.url ? { url: s.url } : {}),
      })),
    };
  }
  return out;
}
