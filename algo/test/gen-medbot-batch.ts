// Generate docs/medbot-batch-01.md from the rule tables: node test/gen-medbot-batch.ts
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RULES } from "../src/index.ts";
import { RANK_RULE, DISC_RULE, NRM_RULE } from "../src/rules.ts";
import { DISCRIMINATORS } from "../src/discriminators.ts";
import type { Cond, DeriveRule, LocRule, Rule } from "../src/dsl.ts";
import { RULESET_VERSION, TESTED_REGISTRY_VERSION } from "../src/engine.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url)); // repo root
const OUT = `${ROOT}docs/medbot-batch-01.md`;

const SIGN: Record<string, string> = {
  "SIGN.UMN_PATTERN": "patrón de primera motoneurona",
  "SIGN.NO_UMN_SIGNS": "debilidad sin patrón de primera motoneurona",
  "SIGN.LMN_PATTERN": "patrón de segunda motoneurona",
  "SIGN.NO_PYRAMIDAL_SIGNS": "fuerza normal en los cuatro miembros y plantares no extensores",
  "SIGN.HEMIPARESIS_ARM_GT_LEG": "hemiparesia de predominio braquial",
  "SIGN.HEMIPARESIS_LEG_GT_ARM": "hemiparesia de predominio crural",
  "SIGN.HEMIPARESIS_EQUAL": "hemiparesia proporcionada",
  "SIGN.MONOPARESIS_LEG": "monoparesia crural",
  "SIGN.APHASIA": "afasia",
  "SIGN.CONJUGATE_GAZE_DEVIATION": "desviación conjugada de la mirada",
  "SIGN.NEGLECT": "heminegligencia o extinción",
  "SIGN.HORNER": "síndrome de Horner",
  "SIGN.BULBAR_LMN_IX_X": "afectación de IX–X (paladar, disfagia o disfonía)",
  "SIGN.APPENDICULAR_ATAXIA": "ataxia apendicular",
  "SIGN.MIDLINE_ATAXIA": "ataxia de tronco/línea media",
  "SIGN.SENSORY_LEVEL": "nivel sensitivo",
  "SIGN.DISSOCIATED_SENSORY_LOSS": "disociación espinotalámica",
  "SIGN.DISSOCIATED_POSTERIOR_COLUMN": "disociación de cordones posteriores",
  "SIGN.CROSSED_SENSORY_FACE_BODY": "hipoestesia cruzada (cara de un lado, cuerpo del otro)",
  "SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE": "hemihipoestesia de cara y cuerpo del mismo lado",
  "SIGN.HEMICORD_SENSORY_DISSOCIATION": "disociación sensitiva de hemimédula",
  "SIGN.PERONEAL_MOTOR_PATTERN": "patrón motor peroneo",
  "SIGN.DEEP_PERONEAL_PATTERN": "patrón peroneo profundo",
  "SIGN.NERVE_TERRITORY_SENSORY_LOSS": "pérdida sensitiva limitada a territorio de nervio",
  "SIGN.MEDIAN_HAND_PATTERN": "patrón mediano distal (mano)",
  "SIGN.AIN_PATTERN": "patrón interóseo anterior",
  "SIGN.ULNAR_HAND_PATTERN": "patrón cubital",
  "SIGN.WRIST_DROP": "caída de muñeca y dedos",
  "SIGN.FINGER_DROP_NO_WRIST_DROP": "caída de dedos con extensión de muñeca relativamente conservada",
  "SIGN.SADDLE_SENSORY_LOSS": "hipoestesia en silla de montar",
  "SIGN.SPHINCTER_DYSFUNCTION": "disfunción esfinteriana o reflejos sacros abolidos",
  "SIGN.POLYRADICULAR_LMN": "debilidad polirradicular de segunda motoneurona",
};

const MUS: Record<string, string> = {
  thumb_abduction: "abductor corto del pulgar", thumb_flexion: "flexión del pulgar (FPL)", thumb_extension: "extensión del pulgar",
  finger_abduction: "interóseos/abductor del 5.º", finger_flexion_median: "FDP II–III", finger_flexion_ulnar: "FDP IV–V",
  finger_extension: "extensión de los dedos", finger_flexion: "flexión de los dedos",
  wrist_flexion: "flexión de muñeca (FCR)", wrist_flexion_ulnar: "FCU", wrist_extension: "extensión de muñeca",
  forearm_pronation: "pronación", forearm_supination: "supinación",
  elbow_flexion: "flexión de codo (bíceps)", elbow_flexion_brachioradialis: "braquiorradial", elbow_extension: "extensión de codo (tríceps)",
  shoulder_abduction: "abducción de hombro (deltoides)", shoulder_adduction: "aducción de hombro",
  hip_flexion: "flexión de cadera", hip_extension: "extensión de cadera", hip_abduction: "abducción de cadera",
  knee_extension: "extensión de rodilla", knee_flexion: "flexión de rodilla (isquiotibiales)",
  ankle_dorsiflexion: "dorsiflexión del tobillo", ankle_plantarflexion: "flexión plantar",
  ankle_inversion: "inversión del tobillo", ankle_eversion: "eversión del tobillo", hallux_extension: "extensión del dedo gordo",
};
const DTR: Record<string, string> = {
  biceps: "bicipital", brachioradialis: "braquiorradial", triceps: "tricipital", finger_flexor: "flexores de los dedos",
  patellar: "rotuliano", adductor: "aductor", medial_hamstring: "isquiotibial medial",
  tibialis_posterior: "tibial posterior", achilles: "aquíleo",
};
const NERV: Record<string, string> = {
  "n.median": "mediano", "n.ulnar": "cubital", "n.median_palmar_cutaneous": "rama cutánea palmar del mediano",
  "n.ulnar_dorsal_cutaneous": "rama cutánea dorsal del cubital", "n.medial_antebrachial_cutaneous": "cutáneo medial del antebrazo",
  "n.radial_superficial": "radial superficial", "n.superficial_peroneal": "peroneo superficial",
  "n.deep_peroneal": "peroneo profundo", "n.sural": "sural", "n.tibial_plantar": "tibial (planta)",
};
const sideWord = (s?: string) => s === "O" ? "contralateral" : s === "any" ? "en cualquier lado" : s === "L" ? "izquierdo" : s === "R" ? "derecho" : "";
const mus = (ids: unknown) => (Array.isArray(ids) ? ids : [ids]).map((g) => MUS[String(g)] ?? String(g)).join(", ");
const dtrs = (ids: unknown) => (Array.isArray(ids) ? ids : [ids]).map((g) => DTR[String(g)] ?? String(g)).join(", ");
const regs = (ids: unknown) => (Array.isArray(ids) ? ids : [ids]).map((g) => NERV[String(g)] ?? String(g).replace(/^n\./, "")).join(", ");

const PTR: [RegExp, string][] = [
  [/\/mental_status\/language\/aphasia_type/, "tipo de afasia"],
  [/\/cranial_nerves\/VII\/forehead\/\{S\}/, "frente (VII) del mismo lado"],
  [/\/cranial_nerves\/VII\/lower_face\/\{S\}/, "cara inferior del mismo lado"],
  [/\/cranial_nerves\/VII\/forehead\/[LR]/, "frente (VII)"],
  [/\/cranial_nerves\/VIII\/hearing\/\{S\}/, "audición del mismo lado"],
  [/\/cranial_nerves\/XII\/deviation/, "desviación de la lengua"],
  [/\/cranial_nerves\/II\/visual_fields\/pattern/, "campo visual"],
  [/\/cranial_nerves\/eom\/horizontal_gaze_palsy/, "parálisis de mirada horizontal"],
  [/\/cranial_nerves\/eom\/nystagmus/, "nistagmo"],
  [/\/cranial_nerves\/V\/sensation\/pain_temp/, "dolor/temperatura en territorio del V"],
  [/\/reflexes\/plantar\/[LR]\/response/, "reflejo plantar"],
];
const ptr = (p: string): string => {
  const musPtr = p.match(/\/motor\/groups\/([^/]+)\/\{S\}/);
  if (musPtr) return `${MUS[musPtr[1]] ?? musPtr[1]} del mismo lado`;
  for (const [re, lab] of PTR) if (re.test(p)) return lab;
  return p.replace(/^\//, "").replaceAll("/", " ").replaceAll("{S}", "del mismo lado").replaceAll("{O}", "contralateral");
};
const vals = (xs: unknown[]) => xs.map((v) => ({
  wernicke: "Wernicke", conduction: "conducción", transcortical_sensory: "transcortical sensitiva", anomic: "anómica",
  global: "global", unclassified: "no clasificada", mixed_transcortical: "transcortical mixta",
  broca: "Broca", transcortical_motor: "transcortical motora",
  homonymous_hemianopia: "hemianopsia homónima", homonymous_superior_quadrantanopia: "cuadrantanopsia superior",
  homonymous_inferior_quadrantanopia: "cuadrantanopsia inferior",
  hypo: "hipoestesia", anesthesia: "anestesia", weak: "débil", normal: "normal", extensor: "extensor",
  reduced: "disminuida", absent: "ausente", present: "presente", L: "izquierdo", R: "derecho", "{S}": "hacia el lado del hallazgo", "{O}": "hacia el lado opuesto",
}[String(v)] ?? String(v))).join(", ");

const FN: Record<string, (a: any) => string> = {
  umn: () => "debilidad definida o signo fuerte de 1.ª motoneurona (plantar extensor, espasticidad o clonus sostenido) más un fuerte o ≥2 de apoyo (ROT vivos con asimetría explorada ≥1 grado o 4+; Hoffmann unilateral)",
  noUmn: () => "debilidad definida y plantar flexor explorado, sin patrón de 1.ª motoneurona",
  lmn: () => "debilidad con signos de 2.ª motoneurona en el mismo miembro (hipo/arreflexia de ese miembro, atrofia, fasciculaciones o hipotonía)",
  noPyramidal: () => "fuerza normal en los cuatro miembros y plantares flexores en ambos lados",
  hemiparesis: (a) => a?.mode === "arm_gt_leg"
    ? "hemiparesia de predominio braquial (brazo > pierna, con paresia de pierna, de cara inferior o patrón de 1.ª motoneurona)"
    : a?.mode === "leg_gt_arm" ? "hemiparesia de predominio crural (pierna definida > brazo)"
    : "hemiparesia proporcionada",
  bulbar: () => "disfagia o disfonía, o paladar débil y úvula desviada (el reflejo nauseoso solo apoya)",
  weakIn: (a) => `debilidad${a?.definite === false ? "" : " definida"} ${a?.groups ? "de "+mus(a.groups) : a?.limb === "leg" ? "de la pierna" : a?.limb === "arm" ? "del brazo" : "del miembro"}${a?.side && a.side !== "S" ? ` (${sideWord(a.side)})` : ""}`,
  mus: (a) => `${mus(a.groups ?? a.group)} ${a.is === "normal" ? "normal" : a.is === "definite" ? "con debilidad definida" : "débil"}${a.all ? " (todos)" : a.min ? ` (al menos ${a.min})` : ""}`,
  musBetter: (a) => `${mus(a.group)} ≥${a.by ?? 1} grado mejor que ${mus(a.than)}`,
  dtrIs: (a) => `reflejo ${dtrs(a.reflexes ?? a.reflex)} ${a.is === "reduced" ? "disminuido" : a.is === "brisk" ? "vivo" : "normal"}${a.all ? " (todos)" : ""}${a.side && a.side !== "S" ? ` (${sideWord(a.side)})` : ""}`,
  sensIs: (a) => `sensibilidad en ${regs(a.regions)} ${a.is === "abnormal" ? "alterada" : "normal"}`,
  sensoryDeficit: () => "déficit sensitivo contralateral",
  saddle: () => "hipoestesia en silla de montar (S3–S5)",
  sphincter: () => "disfunción esfinteriana o reflejos sacros abolidos",
  polyradicular: () => "debilidad polirradicular de 2.ª motoneurona en las piernas (raíces que abarcan ≥2 segmentos)",
  dominantIs: (a) => a?.side === "O" ? "el hemisferio de la lesión es el dominante para el lenguaje" : "el lado indicado es el hemisferio dominante",
  gazeRel: (a) => a?.rel === "away" ? "desviación de la mirada hacia el lado opuesto a la hemiparesia" : "desviación de la mirada hacia el mismo lado que la hemiparesia",
  gaze: () => "desviación conjugada de la mirada",
  mainRootWeak: () => "debilidad en músculos cuya raíz principal es esta",
  mainRootSpared: () => "músculos de la raíz principal conservados (por músculo)",
  rootReflexNormal: (a) => `reflejo propio de la raíz (${dtrs(a?.reflexes ?? [])}) normal`,
  peroneal: () => "patrón motor peroneo",
  deepPeroneal: () => "patrón peroneo profundo",
  moreAffected: () => "este lado es el de la pierna más afectada (empate → izquierdo)",
  anyVal: (a) => `${[...new Set((a.pointers as string[]).map(ptr))].join(" o ")}: ${vals(a.in)}`,
  level: (a) => { const mod: Record<string,string> = { pain_temp: "dolor/temperatura", vibration: "vibración", proprioception: "propiocepción", light_touch: "tacto" }; const m = (a?.modalities as string[]|undefined)?.map((x) => mod[x] ?? x).join(", "); return `nivel sensitivo${m ? " ("+m+")" : ""}${a?.side === "O" ? " contralateral" : a?.side === "S" ? " ipsilateral" : ""}`; },
  aphasia: () => "afasia",
  neglect: () => "heminegligencia",
  horner: () => "síndrome de Horner",
  crossed: () => "patrón sensitivo cruzado",
  flaccid: () => "debilidad flácida o arreflexia",
  sacralLevel: () => "nivel sensitivo en segmentos sacros",
  legSymmetry: (a) => a?.is === "symmetric" ? "afectación simétrica de las piernas" : "afectación asimétrica de las piernas",
};

const signLab = (code: string, side?: string) => {
  const m = code.match(/^SIGN\.MYOTOME_(.+)$/); if (m) return `miotomo ${m[1]}`;
  const d = code.match(/^SIGN\.DERMATOME_(.+)$/); if (d) return `dermatoma ${d[1]}`;
  if (code === "SIGN.MULTI_NERVE_SAME_ROOT") return "debilidad en ≥2 nervios con una raíz común";
  const base = SIGN[code] ?? code.replace(/^SIGN\./, "").replaceAll("_", " ").toLowerCase();
  const sd = sideWord(side);
  return sd && side !== "S" ? `${base} (${sd})` : base;
};

const uniqJoin = (xs: string[], sep: string) => [...new Set(xs.filter(Boolean))].join(sep);
const cond = (c: Cond): string => {
  if ("all" in c) return uniqJoin(c.all.map(cond), "; ");
  if ("any" in c) return uniqJoin(c.any.map(cond), " o ");
  if ("atLeast" in c) return `al menos ${c.atLeast} de: ${uniqJoin(c.of.map(cond), "; ")}`;
  if ("not" in c) return `sin ${cond(c.not)}`;
  if ("sign" in c) return signLab(c.sign, c.side);
  if ("fn" in c) return (FN[c.fn] ?? ((a: any) => `${c.fn}${a ? " " + JSON.stringify(a) : ""}`))(c.args);
  if ("val" in c) return `${ptr(c.val)}: ${vals(c.in)}`;
  return "";
};

const STATUS: Record<string, string> = {
  approved: "aprobado · releer discriminadores",
  corrected_pending_recheck: "corregido, pte. rechequeo",
  pending: "pendiente",
};
const SIDE_H: Record<string, string> = {
  ipsi: "lado ipsilateral al hallazgo", contra: "lado contralateral al hallazgo",
  dominant: "hemisferio dominante", midline: "línea media", bilateral: "bilateral",
};
const LEVEL: Record<string, string> = {
  cortex: "corteza", subcortical: "subcortical", brainstem: "tronco", spinal_cord: "médula",
  plexus: "plexo", peripheral_nerve: "nervio periférico", root: "raíz",
};
const wrap = (s: string, max = 500) => (s.length <= max ? s : s.slice(0, max - 1).replace(/[,;][^,;]*$/, "") + "…");
const clean = (t: string) => t
  .replaceAll(/\{s_f\}|\{S_f\}|\{S_lado\}|\{s_lado\}|\{S\}|\{s\}|\{O\}|\{o\}/g, "")
  .replaceAll("N. ", "nervio ")
  .replaceAll("(lado )", "").replaceAll("(lado)", "")
  .replaceAll(/\s{2,}/g, " ").replaceAll(" ,", ",").replaceAll(" ;", ";").trim();
const SUBL: Record<string, string> = { medulla: "bulbo", pons: "protuberancia", midbrain: "mesencéfalo", conus: "cono", cauda_equina: "cola de caballo" };
const squeeze = (t: string) => t
  .replaceAll("patrón de primera motoneurona", "1.ª MN")
  .replaceAll("patrón de 1.ª motoneurona", "1.ª MN")
  .replaceAll("patrón de segunda motoneurona", "2.ª MN")
  .replaceAll("patrón de 2.ª motoneurona", "2.ª MN")
  .replaceAll("de segunda motoneurona", "de 2.ª MN")
  .replaceAll("lado ipsilateral al hallazgo", "ipsilateral")
  .replaceAll("lado contralateral al hallazgo", "contralateral")
  .replaceAll("(en cualquier lado)", "(cualquier lado)")
  .replaceAll(" (lado del hallazgo)", " (lado)")
  .replaceAll("hemiparesia de predominio braquial", "hemiparesia braquial")
  .replaceAll("hemiparesia de predominio crural", "hemiparesia crural")
  .replaceAll("debilidad en músculos cuya raíz principal es esta", "debilidad de la raíz principal")
  .replaceAll("músculos de la raíz principal conservados (por músculo) (por hallazgo)", "raíz principal conservada (por músculo)")
  .replaceAll("músculos de la raíz principal conservados (por músculo) (por músculo)", "raíz principal conservada (por músculo)")
  .replaceAll("músculos de la raíz principal conservados (por músculo)", "raíz principal conservada (por músculo)")
  .replaceAll(" (cualquier lado)", "")
  .replaceAll("síndrome de Horner", "Horner")
  .replaceAll("afectación de IX–X (paladar, disfagia o disfonía)", "IX–X")
  .replaceAll("hipoestesia en silla de montar (S3–S5)", "silla de montar")
  .replaceAll("disfunción esfinteriana o reflejos sacros abolidos", "disfunción esfinteriana")
  .replaceAll("debilidad polirradicular de 2.ª MN en las piernas (raíces que abarcan ≥2 segmentos)", "debilidad polirradicular de 2.ª MN")
  .replaceAll("debilidad definida de dorsiflexión del tobillo, extensión del dedo gordo, eversión del tobillo", "debilidad de músculos peroneos")
  .replaceAll("dolor/temperatura en territorio del V: hipoestesia, anestesia", "hipoestesia termoalgésica del V")
  .replaceAll("desviación de la mirada hacia el lado opuesto a la hemiparesia", "mirada opuesta a la hemiparesia")
  .replaceAll("desviación de la mirada hacia el mismo lado que la hemiparesia", "mirada hacia la hemiparesia")
  .replaceAll("homónima, cuadrantanopsia superior, cuadrantanopsia inferior", "homónima o cuadrantanopsia")
  .replaceAll("frente (VII) del mismo lado", "frente (VII)")
  .replaceAll("audición del mismo lado", "audición")
  .replaceAll("reflejo propio de la raíz (", "reflejo (")
  .replaceAll("nervio periférico, ipsilateral", "nervio, ipsilateral")
  .replaceAll("(predominio )", "").replaceAll(" ()", "")
  .replaceAll(" · corregido", "")
  .replaceAll(" · pendiente", "");
const shortLab = (t: string) => t.replace(/\s*\([^)]*\)/g, "").trim(); // drop parenthetical teaching in disc labels

const block = (r: Rule | { id: string; validation: string; stage?: string }): string => {
  const st = STATUS[(r as any).validation] ?? (r as any).validation;
  const head = r.id === "LOC-PN-010" || r.id === "LOC-PLX-002" ? `**${r.id}** · releer` : `**${r.id}**`;
  if (r.id === "RNK-PARS-001")
    return `${head} — Si: todas las hipótesis disparadas. Concl.: orden por ajuste (explicados − no explicados − contradicciones ± discriminadores) + prior × 1; confianza = peso relativo (techo 0,95), no probabilidad; siempre ≥2 hipótesis si hay dos o más. Prior: peso 1 ⚑.`;
  if (r.id === "RNK-DISC-001")
    return `${head} — Si: discriminadores declarados en la hipótesis. Concl.: suman su peso al ajuste (+ a favor, − en contra); un hallazgo negativo va a «en contra» salvo que la hipótesis lo explique. En el texto clínico solo «A favor / En contra» (pesos en el desglose técnico). Los pesos son ⚑.`;
  const rule = r as Rule;
  if (rule.stage === "derive") {
    const d = rule as DeriveRule;
    return squeeze(`${head} — Si: ${cond(d.when)}. Concl.: ${SIGN[d.code] ?? signLab(d.code)}${d.forEach === "side" ? " (lado del hallazgo)" : ""}.`);
  }
  const loc = rule as LocRule;
  if (loc.root && loc.id.startsWith("LOC-RAD-")) {
    const contra = loc.hyp.contradicts ?? [];
    const soft = contra.filter((c) => c.kind === "soft").map((c) => cond(c.when));
    const discs = loc.hyp.discriminators ?? [];
    const disc = discs.length ? " Disc.: " + discs.map((d) => `${d.weight > 0 ? "+" : "−"}${Math.abs(d.weight)} ${shortLab(DISCRIMINATORS[d.id]?.es ?? d.id)}`).join("; ") + "." : "";
    const excl = soft.length ? ` En contra (suave): ${uniqJoin(soft, ", ")}.` : "";
    return squeeze(`**${loc.id}** — Si: miotomo ${loc.root} o debilidad de la raíz principal; sin 1.ª MN.${excl} Concl.: raíz ${loc.root}, ipsilateral. Prior +${loc.hyp.prior} ⚑.${disc}`);
  }
  const parts = [`${head} — Si: ${wrap(cond(loc.when))}.`];
  const contra = loc.hyp.contradicts ?? [];
  if (contra.length) {
    const by: Record<string, string[]> = { incompatible: [], hard: [], soft: [] };
    for (const c of contra) by[c.kind].push(cond(c.when) + (c.perFinding ? " (por hallazgo)" : ""));
    const bits = ([["incompatible", "Incompatible:"], ["hard", "En contra (fuerte):"], ["soft", "En contra (suave):"]] as const)
      .filter(([k]) => by[k].length).map(([k, lab]) => `${lab} ${uniqJoin(by[k], ", ")}`);
    parts.push(`${wrap(bits.join(". "))}.`);
  }
  const struct = clean(loc.hyp.structure.es.replaceAll("{root}", loc.root ?? ""));
  const sub = loc.hyp.sublevel ? `, ${SUBL[loc.hyp.sublevel] ?? loc.hyp.sublevel}` : "";
  const span = typeof loc.hyp.span === "object" ? `, ${loc.hyp.span.from}–${loc.hyp.span.to}` : loc.root ? `, ${loc.root}` : "";
  const pr = loc.hyp.prior;
  parts.push(`Concl.: ${LEVEL[loc.hyp.level] ?? loc.hyp.level}${sub}${span}, ${SIDE_H[loc.hyp.lesionSide]}: ${shortLab(struct)}. Prior ${pr > 0 ? "+" : ""}${pr} ⚑.`);
  const discs = loc.hyp.discriminators ?? [];
  if (discs.length) parts.push("Disc.: " + discs.map((d) => `${d.weight > 0 ? "+" : "−"}${Math.abs(d.weight)} ${shortLab(DISCRIMINATORS[d.id]?.es ?? d.id)}`).join("; ") + ".");
  return squeeze(parts.join(" "));
};

const IDS_RELOOK = new Set(["LOC-PN-010", "LOC-PLX-002"]);
const all: any[] = [...(RULES as any[]), RANK_RULE, DISC_RULE, NRM_RULE];
const byId = new Map(all.map((r) => [r.id, r]));
const corrected = all.filter((r) => r.validation === "corrected_pending_recheck" && r.id !== "NRM-SIDE-001");
const pendingRad = all.filter((r) => r.validation === "pending" && r.id?.startsWith("LOC-RAD-"));
const pending = all.filter((r) => r.validation === "pending" && !r.id?.startsWith("LOC-RAD-"));
const relook = ["LOC-PN-010", "LOC-PLX-002"].map((id) => byId.get(id)!);

const section = (title: string, rules: any[]) =>
  [`## ${title}`, "", ...rules.map((r) => block(r)), ""].join("\n");

const radTable = (rules: LocRule[]): string => {
  const rows = rules.map((r) => {
    const reflex = (r.hyp.contradicts ?? []).map((c) => cond(c.when)).join(" ");
    const m = /reflejo \(([^)]+)\)/.exec(squeeze(reflex));
    const discs = (r.hyp.discriminators ?? []).map((d) => `${d.weight > 0 ? "+" : "−"}${Math.abs(d.weight)} ${shortLab(DISCRIMINATORS[d.id]?.es ?? d.id)}`).join("; ") || "—";
    return `| ${r.id} | ${r.root} | ${m ? m[1] : "—"} | ${discs} |`;
  });
  return [
    `## Pendientes — raíces (${rules.length})`,
    "",
    "Común: miotomo o debilidad de esa raíz principal; sin 1.ª MN. En contra (suave): raíz principal conservada (por músculo); sin el miotomo; reflejo propio normal. Prior +1.5 ⚑.",
    "",
    "| ID | Raíz | Reflejo | Discriminadores |",
    "|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
};

const md = `# Lote 1 para MedBot — 43 no aprobadas + 2 relecturas. Ruleset ${RULESET_VERSION}, registro ${TESTED_REGISTRY_VERSION}.

Generado con \`node algo/test/gen-medbot-batch.ts\`.

**Cómo responder:** «aprobado» o «corregir» + motivo.

Priors = log-odds de frecuencia (⚑). Disc. ⚑ (RNK-DISC-001). «1.ª / 2.ª MN» = primera / segunda motoneurona.

${section(`Corregidas, pendiente de rechequeo (${corrected.length})`, corrected)}
${section(`Pendientes (${pending.length})`, pending)}
${radTable(pendingRad)}
${section("Relectura (aprobadas; contradictorios → discriminadores)", relook)}
## Preguntas

1. Peroneo común: peso 0,74 vs tu rango 0,55–0,65 (L5 0,16 y ciático 0,10 sí encajan). ¿Prior +2 → +1,3, o se acepta 0,74?
2. ¿Orden de magnitud de discriminadores y priors ⚑? (a) ciático no pierde si la división tibial está conservada; (b) L5 solo −0,25 si inversión o abducción de cadera conservadas; (c) Guyon +0,5 si FDP IV–V/FCU y piel dorsal cubital conservados; (d) prior cola +0,5; (e) prior afasia estriatocapsular −1.
3. En el caso de cola, la 2.ª hipótesis es médula transversa (≈0), no el cono. ¿Aceptable, o el cono debe salir siempre?
4. ¿Añadimos el epicono (médula L4–S2) entre cono y cola?
`;

writeFileSync(OUT, md);
console.log("wrote", OUT, Buffer.byteLength(md), "bytes; rules", corrected.length, pending.length, relook.length);
