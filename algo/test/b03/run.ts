// MedBot batch-03 (docs/medbot-batch-03.md §2): 81 textbook cases × {min, conf}, MedBot's automatic criterion:
// OK = top-1 correct + status localized + confidence ≥ 0.5; incierto = correct structure present (not OK); incorrecto = absent.
// node test/b03/run.ts [idPrefix] [--json out.json]. cases.mjs copied verbatim from /workspace/medbot-notes/batch-03/.
import { localize } from "../../src/index.ts";
import { REGISTRY } from "../helpers.ts";
// @ts-ignore plain JS module from MedBot
import { BASE, CASES } from "./cases.mjs";
const isObj = (x: any) => x && typeof x === "object" && !Array.isArray(x);
const merge = (a: any, b: any): any => { const o = structuredClone(a); for (const [k, v] of Object.entries(b)) o[k] = isObj(v) && isObj(o[k]) ? merge(o[k], v) : structuredClone(v); return o; };
export const b03Exam = (c: any, variant: "min" | "conf") => {
  const exam = merge(variant === "conf" ? BASE : { schema_version: "0.3.0" }, c.patch);
  exam.meta = { exam_id: `b03-${c.id}-${variant}`, locale: "es", input_methods: ["form"], confirmed_by_user: true, handedness: "right",
    provenance: Object.fromEntries(Object.keys(exam).filter((k) => k !== "schema_version" && k !== "meta").map((k) => ["/" + k, "form"])) };
  return exam;
};
export function judge(c: any, out: any) {
  const hyps = out.hypotheses.map((h: any) => ({ atlas: h.structure?.atlas_id ?? null, level: h.level, side: h.side, conf: h.confidence, rule: h.rule_ids[0] }));
  const lesion = (out.highlight?.regions || []).filter((r: any) => r.role === "lesion").map((r: any) => r.atlas_id);
  const t = hyps[0]; const e = c.exp;
  const match = (h: any) => h && e.level.includes(h.level) && (e.side === null || h.side === e.side) && (e.atlas.source === "." || e.atlas.test(h.atlas ?? "") || (h === t ? lesion.some((a: string) => e.atlas.test(a)) : false));
  const top1 = match(t); const anyRank = hyps.findIndex((h: any) => match(h)) + 1;
  return { auto: top1 && out.status === "localized" && t.conf >= 0.5 ? "OK" : top1 || anyRank ? "incierto" : "incorrecto", hyps, top1: !!top1 };
}
export const CASES_B03: any[] = CASES;
if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "";
  const tot: Record<string, Record<string, number>> = { min: {}, conf: {} };
  const rows: any[] = [];
  for (const c of CASES) {
    if (only && !c.id.startsWith(only)) continue;
    for (const v of ["min", "conf"] as const) {
      let auto = "ERROR", out: any = null, hyps: any[] = [];
      try { out = localize(b03Exam(c, v), { registry: REGISTRY }); ({ auto, hyps } = judge(c, out)); } catch (e: any) { auto = "ERROR:" + e.message; }
      const k = auto.startsWith("ERROR") ? "ERROR" : auto; tot[v][k] = (tot[v][k] ?? 0) + 1;
      rows.push({ id: c.id, v, auto, status: out?.status, hyps: hyps.slice(0, 3).map((h) => `${h.rule}|${h.side}|${h.conf}`).join(" ; ") });
    }
  }
  for (const r of rows) if (r.v === "conf" || process.argv.includes("--all")) console.log(r.auto.padEnd(10), r.id.padEnd(34), r.v, r.status, r.hyps);
  console.log("TOTAL", JSON.stringify(tot));
}
