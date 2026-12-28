// Stage 10: the headline (status → display table, docs/decisions.md): what the result title may say. Never a structure
// together with «no puedo localizar»; a tie names every tied option and picks none.
import type { Locale } from "../i18n.ts";
import type { Built } from "./hypotheses.ts";

export const buildHeadline = (status: string, summary: any, tieIdx: number[], built: Built, nLesions: number, locale: Locale) => {
  const { hypotheses, regionOf } = built;
  // headline (status → display table, docs/decisions.md): what the result title may say. Never a structure together with
  // «no puedo localizar»: undetermined → no label (height-undetermined → the system + side frame only, not a structure).
  const view = status === "insufficient_data" ? "insufficient" : status === "multifocal" ? "multifocal"
    : status === "undetermined" || status === "no_rule_matched" ? (summary?.indeterminate === "height" ? "undetermined_height" : "undetermined")
    : status === "low_confidence" ? "approximate" : "localized";
  // a TIE (see tieIdx above) must not pick one: label = «A o B» and headline.alternatives = the tied short labels.
  const tied: string[] = [];
  if ((view === "localized" || view === "approximate") && tieIdx.length > 1) for (const i of tieIdx) { const lb = hypotheses[i]?.structure?.short_label as string | undefined; if (lb && !tied.includes(lb)) tied.push(lb); }
  // «A, B y C o D» is ambiguous, so a tie names the region of a cortical lesion without its gyri (unless two regions are the same)
  const tieRegions = tieIdx.map((i) => { const h: any = hypotheses[i]; return regionOf.get(i) ?? (h?.parts ? h.structure.short_label.split(": ")[0] : h?.structure?.short_label); });
  if (tied.length > 1 && tied.length === tieIdx.length && new Set(tieRegions).size === tied.length) tied.splice(0, tied.length, ...tieRegions);
  const lcFirst = (t: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
  const tieLabel = tied.length > 1 ? tied.map((t, i) => (i ? lcFirst(t) : t)).reduce((a, b, i, arr) => (i === 0 ? b : `${a}${i === arr.length - 1 ? (locale === "es" ? " o " : " or ") : ", "}${b}`), "") : null;
  const headline: any = { view, label: view === "localized" || view === "approximate" ? tieLabel ?? hypotheses[0]?.structure.short_label ?? null
    : view === "multifocal" ? hypotheses.slice(0, nLesions).map((h: any) => h.structure.short_label).join(" + ")
    : view === "undetermined_height" ? summary?.frame?.label ?? null : null,
    ...(tied.length > 1 ? { alternatives: tied } : {}) };
  return headline;
};
