import fs from "node:fs";
// Atlas coverage audit: runs the engine on fixtures + the single/two-sign battery and resolves every highlighted id against a
// renderable-id manifest. Usage: node scripts/coverage-audit.ts ../viewer3d/pipeline/renderable-ids.json
import { localize } from "../src/index.ts";
import { REGISTRY, load } from "../test/helpers.ts";
import { oneSigns, twoSigns, exam } from "../test/battery.ts";
const reg = JSON.parse(fs.readFileSync("../viewer3d/public/registry.json", "utf8"));
const man = JSON.parse(fs.readFileSync(process.argv[2] ?? "../viewer3d/pipeline/renderable-ids.json", "utf8"));
const rend = new Set<string>(man.ids ?? (Object.values(man) as string[][]).flat());
const parent = new Map<string, string | null>(); const kids = new Map<string, string[]>();
for (const [id, row] of Object.entries<any>(reg.regions)) { const [p, , m] = Array.isArray(row) ? row : [row.parent, row.name_es, row.members]; parent.set(id, p); if (p) (kids.get(p) ?? kids.set(p, []).get(p)!).push(id); for (const x of m ?? []) (kids.get(id) ?? kids.set(id, []).get(id)!).push(x); }
const LEVELS = [...Array.from({ length: 8 }, (_, i) => `c${i + 1}`), ...Array.from({ length: 12 }, (_, i) => `t${i + 1}`), ...Array.from({ length: 5 }, (_, i) => `l${i + 1}`), ...Array.from({ length: 5 }, (_, i) => `s${i + 1}`), "co1"];
const desc = (id: string) => { const o: string[] = []; const st = [id]; const seen = new Set<string>(); while (st.length) { const x = st.pop()!; if (seen.has(x)) continue; seen.add(x); if (rend.has(x)) o.push(x); st.push(...(kids.get(x) ?? [])); } return o; };
const par = (id: string) => parent.has(id) ? parent.get(id)! : id.includes(".") ? id.slice(0, id.lastIndexOf(".")) : null;
const resolve = (id: string) => { let c: string | null = id; let hops = 0; while (c) { const r = desc(c); if (r.length) return { status: c === id ? "ok" : "fallback", used: c, n: r.length, hops }; c = par(c); hops++; } return { status: "none", used: null, n: 0, hops }; };
const cases: [string, any][] = [];
for (const f of fs.readdirSync("fixtures").filter((f) => f.endsWith(".input.json"))) cases.push([f, load(`fixtures/${f}`)]);
const ONE = oneSigns(); ONE.forEach((s, i) => cases.push([`one-${i}`, exam(`one-${i}`, [s])]));
const TWO = twoSigns(ONE); TWO.forEach((p, i) => cases.push([`two-${i}`, exam(`two-${i}`, p)]));
const byId = new Map<string, { roles: Set<string>; n: number; res: any; top: number }>();
let topNone = 0, topFallback = 0, topOk = 0; const statusCount: Record<string, number> = {};
const levelTop: Record<string, Record<string, number>> = {};
for (const [name, e] of cases) {
  const o: any = localize(e, { registry: REGISTRY });
  statusCount[o.status] = (statusCount[o.status] ?? 0) + 1;
  const ents = [...o.highlight.regions];
  for (const s of o.highlight.spans ?? []) { const [, lat, tr] = s.atlas_id.split("."); for (let i = LEVELS.indexOf(s.from); i >= 0 && i <= LEVELS.indexOf(s.to); i++) ents.push({ ...s, atlas_id: `sc.${LEVELS[i]}.${lat}.${tr}` }); }
  let h1 = "none";
  for (const r of ents) {
    const res = resolve(r.atlas_id);
    const x = byId.get(r.atlas_id) ?? { roles: new Set(), n: 0, res, top: 0 }; x.roles.add(r.role); x.n++; byId.set(r.atlas_id, x);
    if (r.hypothesis === "h1" && r.role === "lesion") { x.top++; if (res.status === "ok") h1 = "ok"; else if (res.status === "fallback" && h1 !== "ok") h1 = res.hops > 1 ? "far" : "fallback"; }
  }
  const lv = o.hypotheses[0]?.level ?? "-"; (levelTop[lv] ??= {})[h1] = ((levelTop[lv] ??= {})[h1] ?? 0) + 1;
  if (h1 === "none") topNone++; else if (h1 === "ok") topOk++; else topFallback++;
}
console.log("cases", cases.length, statusCount);
console.log("h1 lesion render: ok", topOk, "fallback", topFallback, "none", topNone);
console.log("by level of h1:", JSON.stringify(levelTop));
const rows = [...byId].filter(([, x]) => x.res.status !== "ok").sort((a, b) => b[1].top - a[1].top || b[1].n - a[1].n);
console.log("non-ok ids:", rows.length);
for (const [id, x] of rows.slice(0, 80)) console.log(x.res.status.padEnd(8), String(x.top).padStart(5), String(x.n).padStart(6), id.padEnd(48), "->", x.res.used, "hops", x.res.hops, [...x.roles].join("/"));
