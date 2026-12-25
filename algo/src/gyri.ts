// 0.25.0: which gyrus each cortical finding points to. A cortical hypothesis with `gyri` is named after the gyri that have a finding,
// instead of a block («perisylvian frontal cortex»), and `parts` tells the UI which finding goes to which gyrus.
// Sources: evidence/tables/TAB-GYR-*.json. A gyrus is listed only when an examined, abnormal finding points to it: the rest of the
// block stays «candidate» in the 3D view. Findings that do not separate gyri (reflexes, tone, plantar, a field defect) are left out.
import type { Fact, Side } from "./normalize.ts";

type T2 = { es: string; en: string };
interface Gyrus {
  id: string; /** registry id without «ctx.{s}.» */ atlas: string[]; name: T2;
  /** Bands of one gyrus are named together: «giro precentral (cara, mano y brazo)». */ band?: T2;
  /** S = side of the body with the finding (contralateral gyrus); «lang» = language, whatever the side of the hypothesis. */
  hit: (ptr: string, v: any, S: Side) => boolean;
}
const at = (re: RegExp) => (ptr: string, S: Side) => { const m = re.exec(ptr); return !!m && (m[1] === undefined || m[1] === S); };
const FACE = at(/^\/cranial_nerves\/VII\/(?:lower_face|automatic_voluntary_dissociation)\/([LR])$/);
const ARM = at(/^\/motor\/groups\/(?:shoulder|elbow|forearm|wrist|finger|thumb)_[a-z_]+\/([LR])$/);
const LEG = at(/^\/motor\/groups\/(?:hip|knee|ankle|hallux)_[a-z_]+\/([LR])$/);
const GRASP = at(/^\/reflexes\/frontal_release\/grasp\/([LR])$/);
const TACTILE = at(/^\/sensory\/cortical\/[a-z_]+\/([LR])$/);
const APHASIA = "/mental_status/language/aphasia_type";
const LANG = (type: string[]) => (p: string, v: any) => p === APHASIA && type.includes(v);
const PRE: T2 = { es: "giro precentral", en: "precentral gyrus" };

export const GYRI: Gyrus[] = [
  { id: "ifg", atlas: ["parsopercularis", "parstriangularis"], name: { es: "giro frontal inferior (porciones opercular y triangular, área de Broca)", en: "inferior frontal gyrus (opercular and triangular parts, Broca's area)" },
    hit: LANG(["broca", "global"]) },
  { id: "m1_face", atlas: ["precentral.face"], name: PRE, band: { es: "cara", en: "face" }, hit: (p, _v, S) => FACE(p, S) },
  { id: "m1_arm", atlas: ["precentral.hand"], name: PRE, band: { es: "mano y brazo", en: "hand and arm" }, hit: (p, _v, S) => ARM(p, S) },
  { id: "m1_leg", atlas: ["paracentral.m1_leg"], name: { es: "lóbulo paracentral (pierna)", en: "paracentral lobule (leg)" }, hit: (p, _v, S) => LEG(p, S) },
  { id: "fef", atlas: ["caudalmiddlefrontal"], name: { es: "giro frontal medio posterior (campo ocular frontal)", en: "posterior middle frontal gyrus (frontal eye field)" },
    hit: (p) => p === "/cranial_nerves/eom/horizontal_gaze_palsy" || p === "/cranial_nerves/eom/gaze_deviation" },
  { id: "sfg_medial", atlas: ["superiorfrontal"], name: { es: "giro frontal superior, cara medial (área motora suplementaria)", en: "medial superior frontal gyrus (supplementary motor area)" },
    hit: (p, v, S) => GRASP(p, S) || LANG(["transcortical_motor"])(p, v) },
  { id: "acc", atlas: ["caudalanteriorcingulate", "rostralanteriorcingulate"], name: { es: "cíngulo anterior", en: "anterior cingulate" }, hit: (p) => p === "/mental_status/executive/abulia" },
  { id: "dlpfc", atlas: ["rostralmiddlefrontal"], name: { es: "giro frontal medio (prefrontal dorsolateral)", en: "middle frontal gyrus (dorsolateral prefrontal)" },
    hit: (p) => /^\/mental_status\/executive\/(planning|abstraction|flexibility|phonemic_fluency)$/.test(p) },
  { id: "ofc", atlas: ["lateralorbitofrontal", "medialorbitofrontal"], name: { es: "corteza orbitofrontal", en: "orbitofrontal cortex" }, hit: (p) => /^\/mental_status\/executive\/(judgment|inhibition)$/.test(p) },
  { id: "s1", atlas: ["postcentral"], name: { es: "giro poscentral", en: "postcentral gyrus" }, hit: (p, _v, S) => TACTILE(p, S) },
  { id: "ipl", atlas: ["inferiorparietal", "supramarginal"], name: { es: "lobulillo parietal inferior", en: "inferior parietal lobule" }, hit: (p) => p === "/mental_status/neglect" },
  { id: "wernicke", atlas: ["grp_wernicke"], name: { es: "giro temporal superior posterior (área de Wernicke)", en: "posterior superior temporal gyrus (Wernicke's area)" }, hit: LANG(["wernicke", "global"]) },
  { id: "smg", atlas: ["supramarginal"], name: { es: "giro supramarginal", en: "supramarginal gyrus" }, hit: LANG(["conduction"]) },
];

export interface GyrusPart { atlas_id: string; label: string; findings: string[]; }
const join = (xs: string[], and: string) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);

/** `medial`: the rule is about the medial surface, where the motor area is the leg's; elsewhere it is the face's and the arm's.
 *  Weakness of the other part comes from its fibres in the white matter below, which is told apart from the gyri.
 *  Gyri with a finding among the ones the hypothesis explains. `S` = side of the body of the hypothesis (opposite to the cortex). */
export function gyriOf(explained: Fact[], S: Side, lesion: Side, locale: "es" | "en", medial: boolean) {
  const hits = GYRI.filter((g) => !(medial ? ["m1_face", "m1_arm"] : ["m1_leg"]).includes(g.id)).map((g) => ({ g, ptrs: explained.filter((f) => g.hit(f.pointer, f.value, S)).map((f) => f.pointer) })).filter((x) => x.ptrs.length);
  const s = lesion.toLowerCase();
  const parts: GyrusPart[] = hits.map(({ g, ptrs }) => ({ atlas_id: `ctx.${s}.${g.atlas[0]}`, label: g.band ? `${g.name[locale]} (${g.band[locale]})` : g.name[locale], findings: ptrs }));
  const deep = explained.filter((f) => (medial ? ARM(f.pointer, S) || FACE(f.pointer, S) : LEG(f.pointer, S))).map((f) => f.pointer);
  if (parts.length && deep.length) parts.push({ atlas_id: `wm.${s}.corona_radiata`, findings: deep, label: medial
    ? (locale === "es" ? "sustancia blanca subyacente (fibras de cara y brazo)" : "underlying white matter (face and arm fibres)")
    : (locale === "es" ? "sustancia blanca subyacente (fibras de la pierna)" : "underlying white matter (leg fibres)") });
  const name = (l: "es" | "en") => {
    const out: string[] = [];
    for (const { g } of hits) {
      if (!g.band) { out.push(g.name[l]); continue; }
      const same = hits.filter((x) => x.g.band && x.g.name === g.name);
      if (same[0].g === g) out.push(`${g.name[l]} (${join(same.map((x) => x.g.band![l]), l === "es" ? "y" : "and").replace(/ y mano y brazo/, ", mano y brazo").replace(/ and hand and arm/, ", hand and arm")})`);
    }
    return join(out, l === "es" ? "y" : "and");
  };
  return { parts, atlas: hits.flatMap((x) => x.g.atlas.map((a) => `ctx.${s}.${a}`)), name: { es: name("es"), en: name("en") } };
}
