// Phase-3 families (PN + CN): canonical rule form used to prove the table-generated rules are identical to the hand-written
// ones they replaced. Baseline: test/data/family-baseline.json, generated ONCE from the hand-written rules at d24e2d3 (its
// generator and the frozen output hashes of the A/B check were removed with that check; never regenerate the baseline).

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
