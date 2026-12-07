// Creates evidence/cases/<id>.json for batch-03 cases that have none yet (never overwrites: manual notes stay).
// A case whose engine top-1 matches its expectation cites the sources of that rule's evidence; the rest take the
// classification in UNCERTAIN (why «not localized» is the right answer, or what is missing). node algo/scripts/gen-case-evidence.ts
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { localize } from "../src/index.ts";
import { REGISTRY } from "../test/helpers.ts";
import { b03Exam, judge, CASES_B03 } from "../test/b03/run.ts";
import { ROOT } from "./evidence-lib.ts";

const UNCERTAIN: Record<string, { verdict: string; rules: string[]; notes: string }> = {
  C01_facial_central_R: { verdict: "supported", rules: ["LOC-CN-009"], notes: "Correctamente incierto: Blumenfeld (Fig. 6.14H) sitúa la parálisis facial central aislada en corteza motora facial o rodilla de la cápsula interna; el lado (hemisferio contralateral) es seguro, la altura no." },
  C08_anomia_aislada: { verdict: "supported", rules: ["LOC-CTX-003"], notes: "Correctamente incierto: la anomia aparece en todos los tipos de afasia y no localiza por sí sola (Blumenfeld KCC 19.6); solo hemisferio dominante." },
  C19_balint: { verdict: "partial", rules: [], notes: "Incierto por regla cognitiva aproximada (COG-VIS-BALINT 0,5). Bálint = parieto-occipital bilateral; falta regla con fuente (pendiente lote cognitivo)." },
  B01c_weber_R_con_VI_erroneo: { verdict: "supported", rules: ["LOC-BS-011", "LOC-CN-006"], notes: "Correctamente multifocal: un VI añadido al Weber no lo explica la lesión mesencefálica; el motor propone dos lesiones." },
  B16_horner_R: { verdict: "supported", rules: ["LOC-AUT-001"], notes: "Correctamente incierto: Blumenfeld KCC 13.5 enumera 7 localizaciones posibles para un Horner aislado." },
  M01b_MG_ocular_sin_fatig: { verdict: "supported", rules: ["LOC-NMJ-003"], notes: "Correctamente aproximado: sin fatigabilidad la miastenia ocular no se confirma; el motor sugiere explorarla." },
  M03_LEMS: { verdict: "supported", rules: ["LOC-NMJ-002", "LOC-PNP-002"], notes: "Correctamente aproximado (0.10.0): sin evolución temporal ni facilitación post-ejercicio, Lambert-Eaton y GBS motor no se separan (StatPearls LEMS/GBS)." },
  P05_L4_L: { verdict: "partial", rules: ["LOC-RAD-041"], notes: "El caso usa inversión débil como dato de L4; Blumenfeld Tabla 8.6 pone la inversión en L5 (tibial posterior). El motor localiza L4 por cuádriceps + rotuliano + dermatoma L4, que sí son L4." },
};
const ev = (id: string) => (existsSync(`${ROOT}evidence/rules/${id}.json`) ? JSON.parse(readFileSync(`${ROOT}evidence/rules/${id}.json`, "utf8")) : null);
mkdirSync(`${ROOT}evidence/cases`, { recursive: true });
let made = 0;
for (const c of CASES_B03) {
  const file = `${ROOT}evidence/cases/${c.id}.json`;
  if (existsSync(file)) continue;
  const out = localize(b03Exam(c, "conf"), { registry: REGISTRY });
  const j = judge(c, out);
  const u = UNCERTAIN[c.id];
  const rules = u ? u.rules : j.auto === "OK" ? [j.hyps[0].rule] : [];
  const sources = rules.flatMap((r) => ev(r)?.sources ?? []);
  const rv = rules.map((r) => ev(r)?.verdict).filter(Boolean);
  const verdict = u ? u.verdict : rv.length && rv.every((v) => v === "supported" || v === "corrected") ? "supported" : sources.length ? "partial" : "needs-source";
  const doc: any = { id: c.id, claim: `${c.name} → ${c.expTxt}`, sources, verdict,
    notes: [u?.notes, `Motor (conf): ${out.status}, ${j.hyps.slice(0, 2).map((h: any) => `${h.rule} ${h.conf}`).join("; ")}. Fuentes heredadas de: ${rules.join(", ") || "—"}.`].filter(Boolean).join(" ") };
  writeFileSync(file, JSON.stringify(doc, null, 2) + "\n"); made++;
}
console.log(`cases: ${made} written`);
