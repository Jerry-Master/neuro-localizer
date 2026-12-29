// Stage 1–2: strip form defaults, normalize the exam into facts and derive the clinical signs (DERIVE rules).
// Shared by localize(), traceRules() and the DISCRIMINATE re-scoring of hypothetical exams.
import { normalize, opp, SIDES, type Side } from "../normalize.ts";
import type { Ctx, Sign, Params } from "../predicates.ts";
import { DERIVE } from "../rules.ts";
import { RADIC_ROOTS } from "../data/roots.ts";
import { evalCond, uniq } from "./eval.ts";

/** exam 0.2.2: values whose meta.provenance is "default" (pre-filled by the form) are NOT examined: removed before
 * scoring, so they never count as normal/against/spared evidence nor as abnormal. Provenance keys may be a leaf or an
 * ancestor pointer (nearest wins). Empty objects left behind are pruned. */
export const stripDefaults = (exam: any): any => {
  const prov: Record<string, string> = exam?.meta?.provenance ?? {};
  if (!Object.values(prov).includes("default")) return exam;
  const method = (p: string): string | undefined => {
    for (let q = p; q; q = q.slice(0, q.lastIndexOf("/"))) if (q in prov) return prov[q];
    return undefined;
  };
  const walk = (node: any, p: string): any => {
    if (p === "/meta" || p === "/schema_version") return node;
    if (method(p) === "default") return undefined;
    if (node === null || typeof node !== "object" || Array.isArray(node)) return node;
    const out: any = {};
    for (const k of Object.keys(node)) { const v = walk(node[k], `${p}/${k}`); if (v !== undefined) out[k] = v; }
    return Object.keys(out).length || p === "" ? out : undefined;
  };
  return walk(exam, "");
};

/** Something that is not an exam (null, a list, a text) or a section without content is «nothing examined», never a finding. */
const isDoc = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const dropNull = (x: any): any => {
  if (!isDoc(x)) return x;
  if (!Object.values(x).some((v) => v === null || isDoc(v))) return x;
  return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== null).map(([k, v]) => [k, dropNull(v)]));
};
const readable = (x: unknown): any => (isDoc(x) ? dropNull(Object.fromEntries(Object.entries(x).filter(([k, v]) => k === "schema_version" || isDoc(v)))) : {});

/** Strip form defaults, normalize and derive the clinical signs. */
export const deriveSigns = (examIn: any) => {
  const exam = stripDefaults(readable(examIn));
  const norm = normalize(exam);
  const signs: Sign[] = [];
  const base: Ctx = { exam, norm, signs };
  for (const rule of DERIVE) {
    const binds: { S?: Side; root?: string }[] = rule.forEach === "none" ? [{}] : rule.forEach === "side" ? SIDES.map((S) => ({ S }))
      : SIDES.flatMap((S) => RADIC_ROOTS.map((r) => ({ S, root: r.root })));
    for (const b of binds) {
      const ctx: Ctx = { ...base, ...b };
      const r = evalCond(rule.when, ctx);
      if (!r.ok) continue;
      const params: Params = { ...r.params, ...(b.root ? { root: b.root } : {}) };
      const bodySide = rule.bodySide === "none" || !b.S ? undefined : rule.bodySide === "S" ? b.S : opp(b.S);
      signs.push({ id: `D${signs.length + 1}`, code: rule.code.replace("{ROOT}", b.root ?? ""), ruleId: rule.id, bound: b.S, bodySide,
        cites: uniq(r.cites), params });
    }
  }

  return { exam, norm, signs, base };
};
export type Derived = ReturnType<typeof deriveSigns>;
