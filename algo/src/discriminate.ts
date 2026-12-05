// DISCRIMINATE (localization 0.4.1, PENDING clinical review): «evidencia adicional». When the result is uncertain (top-1 not
// ≥ 2× top-2 among the competing hypotheses, coarse-only, or «no lo sé»), list the unexamined findings that best separate the
// competing hypotheses. Computed from the rules themselves (explains / contradicts / discriminators / suggest of each
// competing rule give the candidate findings; the engine's own scorer re-scores those hypotheses on the exam plus one
// hypothetical finding, normal or abnormal). Expected gain = entropy reduction (bits) over the competing set with the two
// outcomes weighted ½ / ½ (no likelihood model: symmetric on purpose, like next.ts). Deterministic. Pure helpers here; the
// re-scoring lives in engine.ts (it needs the scorer closure).
import type { Cond } from "./dsl.ts";
import { DISCRIMINATORS } from "./discriminators.ts";
import { MUSCLES } from "./data/muscles.ts";
import { RADIC_ROOTS } from "./data/roots.ts";

export const DISC_MAX = 3;            // suggestions returned
export const DISC_CANDIDATES = 12;    // findings re-scored (cost bound: 2 outcomes × ≤3 hypotheses each)
export const DISC_MIN_GAIN = 0.1;     // bits
export const DISC_COMPETE = 3;        // competing hypotheses considered

const condPointers = (c: Cond, out: string[]) => {
  if ("all" in c) c.all.forEach((x) => condPointers(x, out));
  else if ("any" in c) c.any.forEach((x) => condPointers(x, out));
  else if ("atLeast" in c) c.of.forEach((x) => condPointers(x, out));
  else if ("not" in c) condPointers(c.not, out);
  else if ("val" in c) out.push(c.val);
  else if ("fn" in c) {
    const a: any = c.args ?? {};
    for (const it of (a.items ?? []) as { g: string }[]) out.push(it.g);
    for (const p of (a.pointers ?? []) as string[]) out.push(p);
    for (const g of [a.group, ...(a.groups ?? []), ...(a.than ?? [])].filter((x) => typeof x === "string")) out.push(`/motor/groups/${g}/{S}`);
    for (const r of [a.reflex, ...(a.reflexes ?? [])].filter((x) => typeof x === "string")) out.push(`/reflexes/deep_tendon/${r}/{S}`);
    for (const r of (a.regions ?? []) as string[]) out.push(`/sensory/regions/*/${r}/{S}`);
  }
};

export interface RuleLike {
  root?: string; when: Cond;
  hyp: { explains: string[]; contradicts: { when: Cond }[]; discriminators?: { id: string }[]; suggest?: { pointer: string }[] };
}
/** Candidate globs for one rule binding (rule, template, bound side): what the rule REFERENCES (trigger 2, contradictions,
 *  discriminators, suggest, root muscles/reflexes 2). The plain explains list is not a clue (it would let any finding the rule
 *  merely tolerates, e.g. a cutaneous nerve, become a «discriminating» exam). */
export function clueGlobs(rule: RuleLike, tpl: RuleLike["hyp"], S: "L" | "R" | undefined): Map<string, number> {
  const strong: string[] = [];
  for (const s of tpl.suggest ?? []) strong.push(s.pointer);
  for (const c of tpl.contradicts) { const ps: string[] = []; condPointers(c.when, ps); strong.push(...ps.filter((x) => !x.endsWith("/**"))); }
  for (const d of tpl.discriminators ?? []) { const def = DISCRIMINATORS[d.id]; if (def) condPointers(def.when, strong); }
  condPointers(rule.when, strong);
  if (rule.root) {
    for (const m of MUSCLES) if (m.roots.includes(rule.root)) strong.push(`/motor/groups/${m.id}/{S}`);
    for (const r of RADIC_ROOTS.find((x) => x.root === rule.root)?.reflexes ?? []) strong.push(`/reflexes/deep_tendon/${r}/{S}`);
  }
  const sides: ("L" | "R")[] = S ? [S] : ["L", "R"];
  const out = new Map<string, number>();
  const add = (g: string, w: number) => {
    if (g.includes("{ROOT_MUSCLES}")) return;
    for (const s of sides) { const b = g.replaceAll("{S}", s).replaceAll("{O}", s === "L" ? "R" : "L"); out.set(b, Math.max(out.get(b) ?? 0, w)); }
  };
  // a whole-section glob («/sensory/**», e.g. «any objective sensory change» against MN/NMJ) is not a specific clue
  strong.filter((g) => !g.endsWith("/**")).forEach((g) => add(g, 2));
  return out;
}
export const globRe = (g: string) => new RegExp("^" + g.split("/").slice(1).map((s) => (s === "**" ? "(?:/[^/]+)*" : s === "*" ? "/[^/]+" : "/" + s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))).join("") + "$");

/** Typed exam template for the UI (i18n): never free text. */
export function examTemplate(p: string): { template_id: string; params: Record<string, string> } {
  const k = p.split("/").slice(1);
  const last = k[k.length - 1];
  const side: Record<string, string> = last === "L" || last === "R" ? { side: last } : {};
  const body = side.side ? k.slice(0, -1) : k;
  if (body[0] === "motor" && body[1] === "groups" && body.length === 3) return { template_id: "EXAM.MUSCLE", params: { group: body[2], ...side } };
  if (body[0] === "reflexes" && body[1] === "deep_tendon" && body.length === 3) return { template_id: "EXAM.REFLEX", params: { reflex: body[2], ...side } };
  if (body[0] === "reflexes" && body[1] === "plantar") return { template_id: "EXAM.PLANTAR", params: { ...side } };
  if (body[0] === "sensory" && body[1] === "regions" && body.length === 4) return { template_id: "EXAM.SENSORY_AREA", params: { modality: body[2], area: body[3], ...side } };
  if (body[0] === "cranial_nerves") return { template_id: "EXAM.CRANIAL_NERVE", params: { item: body.slice(1).join("."), ...side } };
  return { template_id: "EXAM.FINDING", params: { section: body[0], item: body.slice(1).join("."), ...side } };
}

/** Short structure label (0.4.1 structure.short_label): the label up to the first «;», without long parenthetical asides
 *  (short ones such as «(III)» stay), capitalized. Deterministic. */
export function shortLabel(label: string): string {
  let s = label.split(/;\s/)[0];
  let prev = "";
  while (prev !== s) { prev = s; s = s.replace(/\s*\(([^()]{9,})\)/g, ""); }
  s = s.replace(/\s{2,}/g, " ").replace(/\s+([,.:])/g, "$1").trim().replace(/[,:]$/, "");
  return s ? s[0].toLocaleUpperCase() + s.slice(1) : label;
}

export const entropy = (keys: number[], temp: number): number => {
  const fin = keys.filter((k) => Number.isFinite(k));
  if (fin.length < 2) return 0;
  const k0 = Math.max(...fin); const w = fin.map((k) => Math.exp((k - k0) / temp)); const t = w.reduce((a, b) => a + b, 0);
  return -w.reduce((a, x) => a + (x / t) * Math.log2(x / t), 0);
};
