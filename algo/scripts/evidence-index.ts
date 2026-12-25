// Generates docs/evidence/index.md from evidence/ (node algo/scripts/evidence-index.ts). Do not edit the output by hand.
import { writeFileSync, mkdirSync } from "node:fs";
import { LOCALIZE, DERIVE } from "../src/rules.ts";
import { refText, sourceUrl } from "../src/evidence.ts";
import { loadEvidence, loadSources, ROOT, type Kind } from "./evidence-lib.ts";

const ICON: Record<string, string> = { supported: "✅", corrected: "🛠️", partial: "🟡", "needs-source": "❌" };
const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const SOURCES = loadSources();
const short = (k: string) => { const s = SOURCES[k]; return `${(s.authors ?? s.title).split(/[ ,]/)[0]} ${s.year ?? ""}`.trim(); };
const MARK: Record<string, string> = { supports: "", partial: " (parcial)", contradicts: " (en contra)" };
const src = (e: any) => e.sources.map((s: any) => { const u = sourceUrl(SOURCES[s.src]); const n = esc(short(s.src)); return (u ? `[${n}](${u})` : n) + (s.page ? ` p. ${s.page}` : s.section ? `, ${esc(s.section)}` : "") + MARK[s.stance]; }).join("<br>");
const section = (kind: Kind, title: string, label: (id: string) => string) => {
  const ev = loadEvidence(kind);
  const n = (v: string) => ev.filter((e) => e.verdict === v).length;
  return [`## ${title}`, "", `${ev.length} entradas · ✅ ${n("supported")} · 🛠️ ${n("corrected")} · 🟡 ${n("partial")} · ❌ ${n("needs-source")}`, "",
    "| | ID | Afirmación | Fuentes | Notas |", "|---|---|---|---|---|",
    ...ev.map((e) => `| ${ICON[e.verdict]} | [${e.id}](../../${e.file})${label(e.id)} | ${esc(e.claim)} | ${src(e)} | ${esc(e.notes ?? "")} |`), ""];
};
const name = new Map(LOCALIZE.map((r: any) => [r.id, r.hyp.syndrome?.es ?? r.hyp.structure?.es ?? ""]));
const specific = [...LOCALIZE, ...DERIVE].map((r: any) => r.id);
const works = (id: string) => new Set(loadEvidence("rules").find((e) => e.id === id)?.sources.filter((s) => s.stance !== "contradicts").map((s) => s.src)).size;
const two = specific.filter((id) => works(id) >= 2).length;
const have = new Set(loadEvidence("rules").map((e) => e.id));
const missing = specific.filter((id) => !have.has(id));
const out = ["# Índice de evidencia clínica", "", "Generado por `algo/scripts/evidence-index.ts` desde `evidence/`. Formato y criterios: [`evidence/README.md`](../../evidence/README.md).", "",
  `Reglas y signos con alguna fuente: **${specific.length - missing.length} / ${specific.length}**; con dos o más fuentes distintas: **${two}**.`, "",
  ...section("rules", "Reglas", (id) => (name.get(id) ? `<br><sub>${esc(String(name.get(id)))}</sub>` : "")),
  ...section("discriminators", "Datos que distinguen hipótesis", () => ""), ...section("levels", "Exclusiones por nivel", () => ""), ...section("tables", "Tablas de músculos, reflejos y raíces", () => ""),
  ...section("cases", "Casos dorados", () => ""), ...section("lexicon", "Léxico", () => ""), ...section("temporal", "Signos que cambian con el tiempo", () => ""),
  "## Bibliografía", "", ...Object.values(SOURCES).map((s) => `- ${refText(s)}.${sourceUrl(s) ? ` <${sourceUrl(s)}>` : ""}${s.note ? ` ${s.note}` : ""}`), "",
  "## Reglas sin evidencia todavía", "", missing.map((id) => `\`${id}\``).join(", ") || "—", ""];
mkdirSync(`${ROOT}docs/evidence`, { recursive: true });
writeFileSync(`${ROOT}docs/evidence/index.md`, out.join("\n"));
console.log(`index: ${specific.length - missing.length}/${specific.length} rules`);
