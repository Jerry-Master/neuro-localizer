// Rule citations: a browser-safe view of evidence/<kind>/<ID>.json + evidence/sources.json, keyed by ID.
// Pure (no node:fs): Node callers load the files with scripts/evidence-lib.ts (loadRuleCitations); the UI passes the parsed
// JSON from Vite's import.meta.glob. Used by scripts/gen-review-doc.ts (REVIEW-FOR-AI.md) and by the review page.
// Sources are cited, never quoted: `says` is our own wording of what the source states (X-B-01, evidence/README.md).

export type Verdict = "supported" | "partial" | "corrected" | "needs-source";
export type SourceType = "textbook" | "review" | "guideline" | "study" | "case_report";
export type Stance = "supports" | "partial" | "contradicts";

/** One work in evidence/sources.json. */
export interface Source {
  authors: string | null; title: string; edition?: string; year?: number; publisher?: string; type: SourceType;
  doi?: string; pmid?: string; url?: string; note?: string;
}
export interface Citation {
  src: string;
  /** Full reference: authors, title, edition, publisher or journal, year. */
  ref: string;
  type: SourceType;
  /** Printed page(s), e.g. "582-583"; absent when the edition has no printed pages. */
  page?: string;
  section?: string;
  stance: Stance;
  /** What the source states, in our own words. */
  says: string;
  /** What was done about a source that contradicts the rule. */
  resolution?: string;
  url?: string;
}
export interface RuleCitations { ruleId: string; claim: string; verdict: Verdict; notes?: string; sources: Citation[] }

/** Raw evidence document as stored in evidence/<kind>/*.json (schema: evidence/schema.json). */
export interface EvidenceDoc {
  id: string; claim: string; verdict: string; notes?: string;
  sources: { src: string; page?: string; section?: string; stance: string; says: string; resolution?: string }[];
}

export const VERDICTS: readonly Verdict[] = ["supported", "partial", "corrected", "needs-source"];

export const refText = (s: Source): string =>
  [s.authors, `${s.title}${s.edition ? `, ${s.edition}` : ""}`, [s.publisher, s.year].filter(Boolean).join(", ")].filter(Boolean).map((x) => String(x).replace(/\.$/, "")).join(". ");
export const sourceUrl = (s: Source): string | undefined => s.url ?? (s.doi ? `https://doi.org/${s.doi}` : s.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${s.pmid}/` : undefined);

/** Evidence docs → map ID → citations. Throws on a duplicate ID, an unknown verdict or a source missing from the catalogue. */
export function toRuleCitations(docs: Iterable<EvidenceDoc>, catalogue: Record<string, Source>): Record<string, RuleCitations> {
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
      sources: (d.sources ?? []).map((s) => {
        const w = catalogue[s.src]; if (!w) throw new Error(`${d.id}: unknown source ${s.src}`);
        const url = sourceUrl(w);
        return { src: s.src, ref: refText(w), type: w.type, ...(s.page ? { page: s.page } : {}), ...(s.section ? { section: s.section } : {}), stance: s.stance as Stance, says: s.says,
          ...(s.resolution ? { resolution: s.resolution } : {}), ...(url ? { url } : {}) };
      }),
    };
  }
  return out;
}
