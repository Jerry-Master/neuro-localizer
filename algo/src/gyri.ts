// 0.25.0: which gyrus each cortical finding points to. A cortical hypothesis with `gyri` is named after the gyri that have a finding,
// instead of a block («perisylvian frontal cortex»), and `parts` tells the UI which finding goes to which gyrus.
// Sources: evidence/tables/TAB-GYR-*.json. A gyrus is listed only when an examined, abnormal finding points to it: the rest of the
// block stays «candidate» in the 3D view. Findings that do not separate gyri (reflexes, tone, plantar, a field defect) are left out.
import type { Fact, Side } from "./normalize.ts";

type T2 = { es: string; en: string };
interface Gyrus {
  /** 0.26.0: arterial surface. A rule names only the gyri of its own one: «medial» = anterior cerebral, «lateral» = middle cerebral. */ on: "medial" | "lateral";
  /** The atlas has no part for the named area (only the whole gyrus): drawn as a candidate, not as the lesion. */ whole?: true;
  id: string; /** registry id without «ctx.{s}.» */ atlas: string[]; name: T2;
  /** 0.27.0: a supporting sign (gaze, grasp, abulia, executive): never the lesion and never in the name; drawn as a possible zone. */ support?: true;
  /** Bands of one gyrus are named together: «giro precentral (cara, mano y brazo)». */ band?: T2;
  /** S = side of the body with the finding (contralateral gyrus); «lang» = language, whatever the side of the hypothesis. */
  hit: (ptr: string, v: any, S: Side) => boolean;
}
const at = (re: RegExp) => (ptr: string, S: Side) => { const m = re.exec(ptr); return !!m && (m[1] === undefined || m[1] === S); };
const FACE = at(/^\/cranial_nerves\/VII\/lower_face\/([LR])$/);
const ARM = at(/^\/motor\/groups\/(?:shoulder|elbow|forearm|wrist|finger|thumb)_[a-z_]+\/([LR])$/);
const LEG = at(/^\/motor\/groups\/(?:hip|knee|ankle|hallux)_[a-z_]+\/([LR])$/);
const GRASP = at(/^\/reflexes\/frontal_release\/grasp\/([LR])$/);
const TACTILE = at(/^\/sensory\/cortical\/[a-z_]+\/([LR])$/);
const APHASIA = "/mental_status/language/aphasia_type";
const LANG = (type: string[]) => (p: string, v: any) => p === APHASIA && type.includes(v);
const ORBITAL = (p: string) => /^\/mental_status\/executive\/(judgment|inhibition)$/.test(p);
const PRE: T2 = { es: "giro precentral", en: "precentral gyrus" };

export const GYRI: Gyrus[] = [
  { id: "ifg", on: "lateral", atlas: ["parsopercularis", "parstriangularis"], name: { es: "giro frontal inferior (porciones opercular y triangular, área de Broca)", en: "inferior frontal gyrus (opercular and triangular parts, Broca's area)" },
    hit: LANG(["broca", "global"]) },
  { id: "m1_face", on: "lateral", atlas: ["precentral.face"], name: PRE, band: { es: "cara", en: "face" }, hit: (p, _v, S) => FACE(p, S) },
  { id: "m1_arm", on: "lateral", atlas: ["precentral.hand"], name: PRE, band: { es: "mano y brazo", en: "hand and arm" }, hit: (p, _v, S) => ARM(p, S) },
  { id: "m1_leg", on: "medial", atlas: ["paracentral.m1_leg"], name: { es: "lóbulo paracentral (pierna)", en: "paracentral lobule (leg)" }, hit: (p, _v, S) => LEG(p, S) },
  { id: "fef", on: "lateral", support: true, atlas: ["caudalmiddlefrontal"], name: { es: "giro frontal medio posterior (campo ocular frontal)", en: "posterior middle frontal gyrus (frontal eye field)" },
    hit: (p) => p === "/cranial_nerves/eom/horizontal_gaze_palsy" || p === "/cranial_nerves/eom/gaze_deviation" },
  { id: "sfg_medial", on: "medial", whole: true, atlas: ["superiorfrontal"], name: { es: "giro frontal superior, cara medial (área motora suplementaria)", en: "medial superior frontal gyrus (supplementary motor area)" },
    hit: (p, v) => LANG(["transcortical_motor"])(p, v) },
  { id: "sfg_grasp", on: "medial", support: true, atlas: ["superiorfrontal"], name: { es: "giro frontal superior, cara medial (área motora suplementaria)", en: "medial superior frontal gyrus (supplementary motor area)" },
    hit: (p, _v, S) => GRASP(p, S) },
  { id: "acc", on: "medial", support: true, atlas: ["caudalanteriorcingulate", "rostralanteriorcingulate"], name: { es: "cíngulo anterior", en: "anterior cingulate" }, hit: (p) => p === "/mental_status/executive/abulia" },
  { id: "dlpfc", on: "lateral", support: true, atlas: ["rostralmiddlefrontal"], name: { es: "giro frontal medio (prefrontal dorsolateral)", en: "middle frontal gyrus (dorsolateral prefrontal)" },
    hit: (p) => /^\/mental_status\/executive\/(planning|abstraction|flexibility|phonemic_fluency)$/.test(p) },
  { id: "ofc_lateral", on: "lateral", support: true, atlas: ["lateralorbitofrontal"], name: { es: "corteza orbitofrontal lateral", en: "lateral orbitofrontal cortex" }, hit: ORBITAL },
  { id: "ofc_medial", on: "medial", support: true, atlas: ["medialorbitofrontal"], name: { es: "corteza orbitofrontal medial", en: "medial orbitofrontal cortex" }, hit: ORBITAL },
  { id: "s1", on: "lateral", atlas: ["postcentral.hand"], name: { es: "giro poscentral (mano)", en: "postcentral gyrus (hand)" }, hit: (p, _v, S) => TACTILE(p, S) },
  { id: "ipl", on: "lateral", atlas: ["inferiorparietal", "supramarginal"], name: { es: "lobulillo parietal inferior", en: "inferior parietal lobule" }, hit: (p) => p === "/mental_status/neglect" },
  { id: "wernicke", on: "lateral", atlas: ["grp_wernicke"], name: { es: "giro temporal superior posterior (área de Wernicke)", en: "posterior superior temporal gyrus (Wernicke's area)" }, hit: LANG(["wernicke", "global"]) },
  { id: "smg", on: "lateral", atlas: ["supramarginal"], name: { es: "giro supramarginal y fascículo arcuato", en: "supramarginal gyrus and arcuate fasciculus" }, hit: LANG(["conduction"]) },
];

export interface GyrusPart { atlas_id: string; label: string; findings: string[]; /** 0.27.0 */ role: "lesion" | "candidate"; }
const LANG_GYRI = new Set(["ifg", "wernicke", "smg", "sfg_medial"]);
/** 0.27.0: lobe of each named gyrus, for one regional name that covers them all (never «frontal» for a temporal or parietal gyrus). */
const LOBE: Record<string, "F" | "P" | "T" | "M"> = { ifg: "F", m1_face: "F", m1_arm: "F", m1_leg: "M", fef: "F", sfg_medial: "M", sfg_grasp: "M", acc: "M", dlpfc: "F", ofc_lateral: "F", ofc_medial: "M", s1: "P", ipl: "P", wernicke: "T", smg: "P" };
const REGION: Record<string, T2> = {
  F: { es: "frontal", en: "frontal" }, P: { es: "parietal", en: "parietal" }, T: { es: "temporal", en: "temporal" }, M: { es: "frontal medial", en: "medial frontal" },
  FP: { es: "frontoparietal", en: "frontoparietal" }, FT: { es: "perisilviana frontotemporal", en: "frontotemporal perisylvian" }, PT: { es: "temporoparietal", en: "temporoparietal" },
  FPT: { es: "perisilviana frontotemporoparietal", en: "frontotemporoparietal perisylvian" },
};
/** I-65-R3-01: aphasias that spare Broca and Wernicke, with the possible zones to draw as candidates (Blumenfeld 3e cap. 19 p. 901; Brazis 8e cap. 20). */
export const SPARING: Record<string, { also: T2; atlas: string[]; es: string; en: string }> = {
  transcortical_motor: { also: { es: "posible zona frontal por delante o por encima del área de Broca", en: "possible frontal zone in front of or above Broca's area" }, atlas: ["rostralmiddlefrontal", "caudalmiddlefrontal", "superiorfrontal"], es: "Corteza frontal {s_f}: por delante o por encima del área de Broca, o área motora suplementaria (cara medial)", en: "{s} frontal cortex: anterior or superior to Broca's area, or supplementary motor area (medial surface)" },
  transcortical_sensory: { also: { es: "posible zona temporoparietal alrededor del área de Wernicke", en: "possible temporoparietal zone around Wernicke's area" }, atlas: ["inferiorparietal", "middletemporal"], es: "Corteza temporoparietal {s_f}: alrededor del área de Wernicke", en: "{s} temporoparietal cortex: around Wernicke's area" },
  mixed_transcortical: { also: { es: "posibles zonas frontera perisilvianas", en: "possible perisylvian border zones" }, atlas: ["rostralmiddlefrontal", "inferiorparietal", "middletemporal"], es: "Corteza perisilviana {s_f}: zonas frontera alrededor de Broca y Wernicke", en: "{s} perisylvian cortex: border zones around Broca's and Wernicke's areas" },
  anomic: { also: { es: "anomia sin localización precisa", en: "anomia without a precise site" }, atlas: [], es: "Corteza perisilviana {s_f} (la afasia anómica no precisa la localización)", en: "{s} perisylvian cortex (anomic aphasia does not pinpoint the site)" },
};
/** Only an aphasia that names no type leaves the language cortex as the lesion: anomic and transcortical ones spare Broca and Wernicke. */
const UNPLACED = ["unclassified"];
const join = (xs: string[], and: string) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);

/** `medial`: the rule is about the medial surface, where the motor area is the leg's; elsewhere it is the face's and the arm's.
 *  Weakness of the other part comes from its fibres in the white matter below, which is told apart from the gyri.
 *  0.26.0: a finding of the other surface names no gyrus here (abulia with a middle cerebral lesion, graphesthesia with an anterior one):
 *  the name of a gyrus never contradicts the territory of the rule.
 *  «both»: an extensive lesion (or two) that takes the two surfaces.
 *  Gyri with a finding among the ones the hypothesis explains. `S` = side of the body of the hypothesis (opposite to the cortex). */
export function gyriOf(explained: Fact[], S: Side, lesion: Side, locale: "es" | "en", medial: boolean | "both") {
  const hits = GYRI.filter((g) => medial === "both" || g.on === (medial ? "medial" : "lateral")).map((g) => ({ g, ptrs: explained.filter((f) => g.hit(f.pointer, f.value, S)).map((f) => f.pointer) })).filter((x) => x.ptrs.length);
  const s = lesion.toLowerCase();
  // 0.27.0: the same gyrus can be hit as a specific finding and as a support one (superior frontal): the specific one wins.
  const parts: GyrusPart[] = hits.filter(({ g }) => !g.support || !hits.some((x) => !x.g.support && x.g.atlas[0] === g.atlas[0]))
    .map(({ g, ptrs }) => ({ atlas_id: `ctx.${s}.${g.atlas[0]}`, label: g.band ? `${g.name[locale]} (${g.band[locale]})` : g.name[locale], findings: ptrs, role: g.support || g.whole ? ("candidate" as const) : ("lesion" as const) }));
  // 0.27.0: an unclassified aphasia keeps the rule's language cortex as the lesion, and says so in the name and in `parts`.
  const aph = explained.find((f) => f.pointer === APHASIA);
  const aphasiaUnplaced = medial !== true && !!aph && UNPLACED.includes(String(aph.value)) && !hits.some((x) => LANG_GYRI.has(x.g.id));
  const named = hits.filter((x) => !x.g.support);
  const deep = medial === "both" ? [] : explained.filter((f) => (medial ? ARM(f.pointer, S) || FACE(f.pointer, S) : LEG(f.pointer, S))).map((f) => f.pointer);
  if (aphasiaUnplaced && named.length) parts.push({ atlas_id: `ctx.${s}.grp_broca`, findings: [APHASIA], role: "lesion",
    label: locale === "es" ? "corteza perisilviana del lenguaje (afasia sin clasificar)" : "perisylvian language cortex (unclassified aphasia)" });
  // QA3-65-04: the white matter of the other part stays even when only supporting signs point to a gyrus.
  if (hits.length && deep.length) parts.push({ atlas_id: `wm.${s}.corona_radiata`, findings: deep, role: "lesion", label: medial
    ? (locale === "es" ? "sustancia blanca subyacente o cápsula interna (fibras de cara y brazo)" : "underlying white matter or internal capsule (face and arm fibres)")
    : (locale === "es" ? "sustancia blanca subyacente (fibras de la pierna)" : "underlying white matter (leg fibres)") });
  const name = (l: "es" | "en") => {
    const out: string[] = [];
    for (const { g } of named) {
      if (!g.band) { out.push(g.name[l]); continue; }
      const same = named.filter((x) => x.g.band && x.g.name === g.name);
      if (same[0].g === g) out.push(`${g.name[l]} (${join(same.map((x) => x.g.band![l]), l === "es" ? "y" : "and").replace(/ y mano y brazo/, ", mano y brazo").replace(/ and hand and arm/, ", hand and arm")})`);
    }
    if (aphasiaUnplaced && named.length) out.push(l === "es" ? "corteza perisilviana del lenguaje" : "perisylvian language cortex");
    return join(out, l === "es" ? "y" : "and");
  };
  // M-65-01 / I-65-01: one or two named structures → those structures with their side, no regional prefix;
  // more → a region that covers every lobe of them. `null` = keep the rule's own base (alternatives, extensive lesion).
  const lobes = [...new Set(named.map((x) => LOBE[x.g.id]))].concat(aphasiaUnplaced ? ["F", "T"] as const : []);
  const key = ["F", "P", "T"].filter((k) => lobes.includes(k as any)).join("") || (lobes.includes("M") ? "M" : "");
  const lat = lobes.includes("M") && lobes.some((k) => k !== "M");
  const side = { es: { m: lesion === "L" ? "izquierdo" : "derecho", f: lesion === "L" ? "izquierda" : "derecha" }, en: lesion === "L" ? "left" : "right" };
  const titled = (l: "es" | "en") => {
    const n = name(l), count = new Set(named.map((x) => x.g.name)).size + (aphasiaUnplaced ? 1 : 0);
    if (count === 1 && !aphasiaUnplaced) { // «giro frontal inferior izquierdo (…)», «left inferior frontal gyrus (…)»
      const i = n.indexOf(" ("); const head = i < 0 ? n : n.slice(0, i), tail = i < 0 ? "" : n.slice(i);
      const t = l === "es" ? `${head} ${/ y /.test(head) ? side.es.m + "s" : side.es.m}${tail}` : `${side.en} ${head}${tail}`; return t[0].toUpperCase() + t.slice(1);
    }
    // M-65-01 / R5-6: two or three structures → the gyri themselves with their side, no regional prefix and no bands (they stay in `parts`).
    const plain = [...new Set(named.map((x) => x.g.name[l].replace(/ \(.*\)$/, "")))];
    if (!aphasiaUnplaced && !lat && plain.length >= 2 && plain.length <= 3) {
      const t = l === "es" ? `${join(plain, "y")} ${side.es.m}s` : `${side.en} ${join(plain, "and")}`;
      return t[0].toUpperCase() + t.slice(1);
    }
    if (!REGION[key] || lat) return null;
    return l === "es" ? `Corteza ${REGION[key].es} ${side.es.f}: ${n}` : `${side.en[0].toUpperCase()}${side.en.slice(1)} ${REGION[key].en} cortex: ${n}`;
  };
  const atlas = hits.flatMap((x) => x.g.atlas.map((a) => ({ atlas_id: `ctx.${s}.${a}`, role: x.g.whole || x.g.support ? ("candidate" as const) : ("lesion" as const) })))
    .filter((a, i, xs) => xs.findIndex((b) => b.atlas_id === a.atlas_id) === i || a.role === "lesion");
  const best = atlas.filter((a) => a.role === "lesion" || !atlas.some((b) => b.atlas_id === a.atlas_id && b.role === "lesion"));
  // I-65-01 (ronda 2): the region of the named gyri, for tie headlines. `null` = the rule's own base.
  const regionName = (l: "es" | "en") => (!REGION[key] || lat ? null : l === "es" ? `Corteza ${REGION[key].es} ${side.es.f}` : `${side.en[0].toUpperCase()}${side.en.slice(1)} ${REGION[key].en} cortex`);
  // I-65-R2-01: with no weakness of face or arm, a lateral rule has nothing that points to the precentral gyrus.
  const faceArm = explained.some((f) => FACE(f.pointer, S) || ARM(f.pointer, S));
  if (!named.length) for (const p of parts) if (p.atlas_id.startsWith("wm.")) p.role = "candidate";
  return { parts, named: named.length, aphasiaUnplaced, faceArm, sparing: aph && medial !== true ? SPARING[String(aph.value)] : undefined, region: { es: regionName("es"), en: regionName("en") }, titled: { es: titled("es"), en: titled("en") }, atlas: best.filter((a, i) => best.findIndex((b) => b.atlas_id === a.atlas_id) === i), name: { es: name("es"), en: name("en") } };
}
