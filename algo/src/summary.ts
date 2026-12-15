// Certainty ladder (ruleset 0.3.0, PENDING clinical review). The ranked hypotheses compete for the same findings; their
// relative weights (softmax of the ranking key, as for `confidence`) are summed up a fixed hierarchy:
//   system (central / peripheral) → level (cortex, root, …) → level + side → region (cervical / lumbosacral …) → structure.
// `confident` is the most specific statement whose weight reaches CONFIDENT (default 0.7); `most_likely` is the top
// structure. This turns «uncertain» into «left cervical root (86 %); C6 most likely (41 %)».
import type { Locale } from "./i18n.ts";

export const CONFIDENT = 0.7;
type Lbl = Record<Locale, string>;
export interface LadderHyp { level: string; sublevel?: string; side: string; span?: { from: string; to: string }; structure: string; weight: number; coarse: boolean }
export interface Step { scope: "system" | "system_side" | "level" | "side" | "region" | "structure"; code: string; label: string; probability: number }

const CNS = new Set(["cortex", "hemisphere", "subcortical", "brainstem", "cerebellum", "spinal_cord", "visual_pathway", "cns_unspecified"]);
const AUTO = new Set(["autonomic"]); // 0.9.0: own «oculosympathetic» branch — never inside «sistema nervioso central»
const PNS = new Set(["root", "plexus", "peripheral_nerve", "pns_unspecified", "nmj", "muscle", "cranial_nerve"]);
const SYSTEM: Record<string, Lbl> = {
  cns: { es: "sistema nervioso central", en: "central nervous system" },
  pns: { es: "sistema nervioso periférico", en: "peripheral nervous system" },
  ans: { es: "vía oculosimpática", en: "oculosympathetic pathway" },
};
const LEVEL: Record<string, Lbl> = {
  cortex: { es: "corteza cerebral", en: "cerebral cortex" }, hemisphere: { es: "hemisferio cerebral", en: "cerebral hemisphere" },
  subcortical: { es: "región subcortical", en: "subcortical region" }, brainstem: { es: "tronco del encéfalo", en: "brainstem" },
  cerebellum: { es: "cerebelo", en: "cerebellum" }, spinal_cord: { es: "médula espinal", en: "spinal cord" },
  visual_pathway: { es: "vía visual", en: "visual pathway" }, root: { es: "raíz nerviosa", en: "nerve root" },
  plexus: { es: "plexo", en: "plexus" }, peripheral_nerve: { es: "nervio periférico", en: "peripheral nerve" },
  cranial_nerve: { es: "par craneal", en: "cranial nerve" }, nmj: { es: "unión neuromuscular", en: "neuromuscular junction" },
  muscle: { es: "músculo", en: "muscle" },
};
const SIDE: Record<string, Lbl> = { L: { es: "izquierda", en: "left" }, R: { es: "derecha", en: "right" }, bilateral: { es: "bilateral", en: "bilateral" }, midline: { es: "línea media", en: "midline" } };
const SIDE_M: Record<string, Lbl> = { L: { es: "izquierdo", en: "left" }, R: { es: "derecho", en: "right" }, bilateral: { es: "bilateral", en: "bilateral" }, midline: { es: "de línea media", en: "midline" } };
const MASC = new Set(["hemisphere", "brainstem", "cerebellum", "plexus", "peripheral_nerve", "cranial_nerve", "muscle"]);
const REGION: Record<string, Lbl> = { C: { es: "cervical", en: "cervical" }, T: { es: "torácica", en: "thoracic" }, L: { es: "lumbar", en: "lumbar" }, S: { es: "sacra", en: "sacral" } };

const sysOf = (lv: string) => (CNS.has(lv) ? "cns" : PNS.has(lv) ? "pns" : AUTO.has(lv) ? "ans" : null);
const regionOf = (h: LadderHyp) => (h.level === "root" || h.level === "spinal_cord") && h.span ? h.span.from.toUpperCase()[0] : null;
const sideWord = (lv: string, s: string, l: Locale) => (MASC.has(lv) ? SIDE_M : SIDE)[s]?.[l] ?? "";

/** nullWeight (0.4.0): weight of the unmodelled alternative («no lo sé»); it never adds to any step, so every step is ≤ 1 − unknown. */
export function ladder(hs: LadderHyp[], l: Locale, nullWeight = 0) {
  const total = hs.reduce((a, h) => a + h.weight, 0) + nullWeight || 1;
  const acc = new Map<string, Step>();
  const add = (key: string, st: Omit<Step, "probability">, w: number) => {
    const cur = acc.get(key) ?? { ...st, probability: 0 };
    cur.probability += w / total; acc.set(key, cur);
  };
  for (const h of hs) {
    const sys = sysOf(h.level);
    if (!sys) continue;
    add(sys, { scope: "system", code: sys, label: SYSTEM[sys][l] }, h.weight);
    if (SIDE[h.side] && (h.side === "L" || h.side === "R")) {
      const lbl = sys === "ans" ? (l === "es" ? `vía oculosimpática, lado ${h.side === "L" ? "izquierdo" : "derecho"} (nivel no determinado)` : `oculosympathetic pathway, ${h.side === "L" ? "left" : "right"} side (level undetermined)`)
        : l === "es" ? `${SYSTEM[sys][l]}, lado ${h.side === "L" ? "izquierdo" : "derecho"}` : `${SYSTEM[sys][l]}, ${h.side === "L" ? "left" : "right"} side`;
      add(`${sys}@${h.side}`, { scope: "system_side", code: `${sys}.${h.side}`, label: lbl }, h.weight);
    }
    if (!LEVEL[h.level]) continue;
    const lvKey = `${sys}/${h.level}`;
    add(lvKey, { scope: "level", code: h.level, label: LEVEL[h.level][l] }, h.weight);
    if (!SIDE[h.side]) continue;
    const sdKey = `${lvKey}/${h.side}`;
    const lvSide = `${LEVEL[h.level][l]} ${sideWord(h.level, h.side, l)}`;
    add(sdKey, { scope: "side", code: `${h.level}.${h.side}`, label: lvSide }, h.weight);
    const rg = regionOf(h);
    if (rg && REGION[rg]) {
      const label = l === "es" ? `${LEVEL[h.level][l]} ${REGION[rg][l]} ${sideWord(h.level, h.side, l)}` : `${sideWord(h.level, h.side, l)} ${REGION[rg][l]} ${LEVEL[h.level][l]}`;
      add(`${sdKey}/${rg}`, { scope: "region", code: `${h.level}.${h.side}.${rg}`, label }, h.weight);
    }
    if (!h.coarse) add(`${sdKey}/${rg ?? "-"}/${h.structure}`, { scope: "structure", code: "structure", label: h.structure }, h.weight);
  }
  const ORDER = { system: 0, system_side: 1, level: 2, side: 3, region: 4, structure: 5 };
  const steps = [...acc.values()].map((s) => ({ ...s, probability: Math.round(Math.min(0.99, s.probability) * 100) / 100 }))
    .sort((a, b) => ORDER[a.scope] - ORDER[b.scope] || b.probability - a.probability);
  // the chain of best steps from the top down (each step's best child)
  const chain: Step[] = [];
  let prefix = "";
  // ALG-B-11: the «system + side» rung only when the leading hypothesis has a side; a bilateral or midline leader would
  // otherwise drag in a near-zero «left side» rung from a minor competitor.
  const lead = hs.filter((h) => sysOf(h.level)).reduce<LadderHyp | null>((a, h) => (!a || h.weight > a.weight ? h : a), null);
  const sided = lead?.side === "L" || lead?.side === "R";
  for (const scope of ["system", "system_side", "level", "side", "region", "structure"] as const) {
    if (scope === "system_side" && !sided) continue;
    // system_side is a side-branch (keys «sys@S»): it refines the system step but does not constrain the level prefix
    const opts = [...acc.entries()].filter(([k, s]) => s.scope === scope && (scope === "system_side" ? k.startsWith(prefix + "@") : k.startsWith(prefix)))
      .sort((a, b) => b[1].probability - a[1].probability);
    if (!opts.length) continue;
    chain.push(steps.find((s) => s.scope === scope && s.label === opts[0][1].label && s.code === opts[0][1].code)!);
    if (scope !== "system_side") prefix = opts[0][0];
  }
  const confident = [...chain].reverse().find((s) => s.probability >= CONFIDENT) ?? null;
  const top = chain[chain.length - 1];
  const most = top && top.scope === "structure" ? top : null;
  return { confident, most_likely: most && most !== confident ? most : null, ladder: chain };
}
