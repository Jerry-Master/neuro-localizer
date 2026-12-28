// Shared loader for evidence/. Used by scripts/evidence-index.ts, test/evidence.test.ts and scripts/gen-review-doc.ts.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { toRuleCitations, type EvidenceDoc, type RuleCitations, type Source } from "../src/evidence.ts";
export const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const KINDS = ["rules", "discriminators", "levels", "tables", "cases", "lexicon", "temporal"] as const;
export type Kind = (typeof KINDS)[number];
export type Evidence = EvidenceDoc & { file: string };
export const loadEvidence = (kind: Kind): Evidence[] => {
  const dir = `${ROOT}evidence/${kind}/`;
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((f) => ({ ...JSON.parse(readFileSync(dir + f, "utf8")), file: `evidence/${kind}/${f}` }));
};
export const loadSources = (): Record<string, Source> => JSON.parse(readFileSync(`${ROOT}evidence/sources.json`, "utf8"));
export const TIER1 = new Set(["textbook", "review", "guideline"]);
/** evidence/<kind>/*.json → map ID → citations (see src/evidence.ts). */
export const loadRuleCitations = (kind: Kind = "rules"): Record<string, RuleCitations> => toRuleCitations(loadEvidence(kind), loadSources());
