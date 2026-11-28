// Rule trace (0.3.0): evaluates EVERY localization rule against an exam and returns the condition tree with the truth
// value of each node, so a clinician can see why a rule fired and — more importantly — why another one did not
// («why not X?»). Pure and deterministic; it does not change localize().
import { evalCond, deriveSigns } from "./engine.ts";
import { LOCALIZE } from "./rules.ts";
import { SIDES, type Side } from "./normalize.ts";
import type { Cond, LocRule } from "./dsl.ts";
import type { Ctx } from "./predicates.ts";

export type TraceNode =
  | { op: "all" | "any"; ok: boolean; children: TraceNode[] }
  | { op: "atLeast"; n: number; met: number; ok: boolean; children: TraceNode[] }
  | { op: "not"; ok: boolean; children: TraceNode[] }
  | { op: "val"; pointer: string; in: unknown[]; actual: unknown; ok: boolean }
  | { op: "sign"; sign: string; side: string; ok: boolean }
  | { op: "fn"; fn: string; args: Record<string, unknown>; ok: boolean; cites: string[] };

const sub = (t: string, S?: Side) => (S ? t.replaceAll("{S}", S).replaceAll("{O}", S === "L" ? "R" : "L") : t);

export function traceCond(c: Cond, ctx: Ctx): TraceNode {
  if ("all" in c) { const ch = c.all.map((x) => traceCond(x, ctx)); return { op: "all", ok: ch.every((x) => x.ok), children: ch }; }
  if ("any" in c) { const ch = c.any.map((x) => traceCond(x, ctx)); return { op: "any", ok: ch.some((x) => x.ok), children: ch }; }
  if ("atLeast" in c) { const ch = c.of.map((x) => traceCond(x, ctx)); const met = ch.filter((x) => x.ok).length; return { op: "atLeast", n: c.atLeast, met, ok: met >= c.atLeast, children: ch }; }
  if ("not" in c) { const ch = traceCond(c.not, ctx); return { op: "not", ok: !ch.ok, children: [ch] }; }
  const r = evalCond(c, ctx);
  if ("val" in c) {
    const p = sub(c.val, ctx.S);
    const actual = p.split("/").slice(1).reduce((o: any, k) => (o == null ? undefined : o[k]), ctx.exam);
    return { op: "val", pointer: p, in: c.in.map((x) => (typeof x === "string" ? sub(x, ctx.S) : x)), actual, ok: r.ok };
  }
  if ("sign" in c) return { op: "sign", sign: c.sign, side: c.side ?? "S", ok: r.ok };
  return { op: "fn", fn: c.fn, args: c.args ?? {}, ok: r.ok, cites: r.cites };
}

export interface RuleTrace { rule_id: string; side: Side | null; fired: boolean; coarse: boolean; level: string; tree: TraceNode; failed: TraceNode[] }

/** Leaves that are false under a true-required path: what would have to change for the rule to fire. */
function failing(n: TraceNode, want = true, out: TraceNode[] = []): TraceNode[] {
  if (n.ok === want) return out;
  if (n.op === "not") return failing(n.children[0], !want, out);
  if (n.op === "all" || n.op === "any" || n.op === "atLeast") {
    // for ALL every false child blocks; for ANY / AT LEAST all false children are alternatives (listed together)
    for (const ch of n.children) if (ch.ok !== want) failing(ch, want, out);
    return out;
  }
  out.push(n);
  return out;
}

export function traceRules(examIn: any, rules: LocRule[] = LOCALIZE): RuleTrace[] {
  const { base } = deriveSigns(examIn);
  const out: RuleTrace[] = [];
  for (const rule of rules) {
    const binds: (Side | undefined)[] = rule.forEach === "side" ? [...SIDES] : [undefined];
    for (const S of binds) {
      const tree = traceCond(rule.when, { ...base, S, root: rule.root });
      out.push({ rule_id: rule.id, side: S ?? null, fired: tree.ok, coarse: !!rule.coarse, level: rule.hyp.level, tree, failed: tree.ok ? [] : failing(tree) });
    }
  }
  return out;
}
