// Shared loader for evidence/ (rules, cases, lexicon). Used by scripts/evidence-index.ts and test/evidence.test.ts.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export type Kind = "rules" | "cases" | "lexicon" | "temporal";
export interface Evidence { id: string; claim: string; verdict: string; notes?: string;
  sources: { ref: string; type: string; page?: string; quote: string; url?: string | null; accessed?: string }[]; file: string }
export const loadEvidence = (kind: Kind): Evidence[] => {
  const dir = `${ROOT}evidence/${kind}/`;
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((f) => ({ ...JSON.parse(readFileSync(dir + f, "utf8")), file: `evidence/${kind}/${f}` }));
};
export const TIER1 = new Set(["textbook", "review", "guideline"]);
import { toRuleCitations, type RuleCitations } from "../src/evidence.ts";
/** evidence/rules/*.json → map rule ID → citations (see src/evidence.ts). */
export const loadRuleCitations = (): Record<string, RuleCitations> => toRuleCitations(loadEvidence("rules"));
