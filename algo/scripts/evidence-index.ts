// Generates docs/evidence/index.md from evidence/ (node algo/scripts/evidence-index.ts). Do not edit the output by hand.
import { writeFileSync, mkdirSync } from "node:fs";
import { LOCALIZE } from "../src/rules.ts";
import { loadEvidence, ROOT, type Kind } from "./evidence-lib.ts";

const ICON: Record<string, string> = { supported: "✅", corrected: "🛠️", partial: "🟡", "needs-source": "❌" };
const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const src = (e: any) => e.sources.map((s: any) => (s.url ? `[${esc(s.ref)}](${s.url})` : esc(s.ref)) + (s.page ? ` p. ${s.page}` : "")).join("<br>");
const section = (kind: Kind, title: string, label: (id: string) => string) => {
  const ev = loadEvidence(kind);
  const n = (v: string) => ev.filter((e) => e.verdict === v).length;
  return [`## ${title}`, "", `${ev.length} entradas · ✅ ${n("supported")} · 🛠️ ${n("corrected")} · 🟡 ${n("partial")} · ❌ ${n("needs-source")}`, "",
    "| | ID | Afirmación | Fuentes | Notas |", "|---|---|---|---|---|",
    ...ev.map((e) => `| ${ICON[e.verdict]} | [${e.id}](../../${e.file})${label(e.id)} | ${esc(e.claim)} | ${src(e)} | ${esc(e.notes ?? "")} |`), ""];
};
const name = new Map(LOCALIZE.map((r: any) => [r.id, r.hyp.syndrome?.es ?? r.hyp.structure?.es ?? ""]));
const specific = LOCALIZE.filter((r: any) => !r.coarse).map((r: any) => r.id);
const have = new Set(loadEvidence("rules").map((e) => e.id));
const missing = specific.filter((id) => !have.has(id));
const out = ["# Índice de evidencia clínica", "", "Generado por `algo/scripts/evidence-index.ts` desde `evidence/`. Formato y criterios: [`evidence/README.md`](../../evidence/README.md).", "",
  `Cobertura de reglas específicas: **${specific.length - missing.length} / ${specific.length}**.`, "",
  ...section("rules", "Reglas", (id) => (name.get(id) ? `<br><sub>${esc(String(name.get(id)))}</sub>` : "")),
  ...section("cases", "Casos dorados", () => ""), ...section("lexicon", "Léxico", () => ""), ...section("temporal", "Signos que cambian con el tiempo", () => ""),
  "## Reglas sin evidencia todavía", "", missing.map((id) => `\`${id}\``).join(", ") || "—", ""];
mkdirSync(`${ROOT}docs/evidence`, { recursive: true });
writeFileSync(`${ROOT}docs/evidence/index.md`, out.join("\n"));
console.log(`index: ${specific.length - missing.length}/${specific.length} rules`);
