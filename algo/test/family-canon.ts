// Phase-3 families PoC (PN + CN): canonical forms used to prove the table-generated rules are identical to the
// hand-written ones they replace (golden diff 0). Baseline: test/data/family-baseline.json (node test/gen-family-baseline.ts,
// generated ONCE from the hand-written rules at d24e2d3; never regenerate it from the generated rules).
import { createHash } from "node:crypto";

export const FAMILY_IDS = ["LOC-PN-010", "LOC-PN-011", "LOC-PN-012", "LOC-PN-020", "LOC-PN-021", "LOC-PN-022", "LOC-PN-030", "LOC-PN-031",
  "LOC-PN-040", "LOC-PN-041", "LOC-PN-050", "LOC-CN-003", "LOC-CN-006", "LOC-CN-007", "LOC-CN-008"];
/** Sorted keys; glob lists whose order has no effect (explains, layers) sorted; empty arrays / undefined dropped. */
export const canon = (x: any, key = ""): any => {
  if (Array.isArray(x)) {
    const a = x.map((v) => canon(v));
    return key === "explains" || key === "layers" ? a.map((v) => JSON.stringify(v)).sort().map((s) => JSON.parse(s)) : a;
  }
  if (x && typeof x === "object") {
    const o: any = {};
    for (const k of Object.keys(x).sort()) { const v = x[k]; if (v === undefined || (Array.isArray(v) && !v.length)) continue; o[k] = canon(v, k); }
    return o;
  }
  return x;
};
/** Engine output minus what phase-3 priority 1 adds on purpose (schema_version, engine versions, headline, DISCRIMINATE suggestions, short_label). */
export const maskP3 = (o: any): any => {
  const c = structuredClone(o);
  delete c.schema_version; delete c.headline;
  c.engine = { version: "0.5.0", ruleset_version: "0.6.0" }; // version bumps are intended: pin to the baseline's (d24e2d3)
  c.suggested_exams = (c.suggested_exams ?? []).filter((s: any) => s.code !== "DISCRIMINATE");
  for (const h of c.hypotheses ?? []) delete h.structure?.short_label;
  return c;
};
export const hash = (o: any) => createHash("sha1").update(JSON.stringify(o)).digest("hex").slice(0, 16);
