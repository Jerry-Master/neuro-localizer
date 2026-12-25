// Rule DSL: types and helpers shared by rules.ts, rules-pns.ts and discriminators.ts.
export type Cond =
  | { all: Cond[] } | { any: Cond[] } | { atLeast: number; of: Cond[] } | { not: Cond }
  | { val: string; in: unknown[] } | { sign: string; side?: "S" | "O" | "any" } | { fn: string; args?: Record<string, unknown> };
export type Text = { es: string; en: string };
export type Validation = "approved" | "corrected_pending_recheck" | "pending";
/** Weighted discriminator reference (RNK-DISC-001): id in discriminators.ts, + supports / − against. */
export interface DiscRef { id: string; weight: number; }
export interface Discriminator { id: string; when: Cond; es: string; en: string; }
export interface DeriveRule {
  id: string; stage: "derive"; forEach: "none" | "side" | "side_root"; when: Cond;
  code: string; bodySide: "S" | "O" | "none"; text: Text; validation: Validation; review: string;
}
export interface HL { atlas_id: string; role: "lesion" | "candidate" | "pathway" | "territory" | "spared"; order?: number; when?: Cond; }
export interface HypTemplate {
  /** 0.6.0: characteristic pattern — the finding fixes system + side; only the height stays open. */
  frame?: "system_side";
  level: string; sublevel?: string; lesionSide: "ipsi" | "contra" | "bilateral" | "midline" | "dominant" | "nondominant";
  span?: "root" | "hemicord" | "transverse" | "params" | { from: string; to: string };
  /** Per-rule confidence cap (low-certainty rules, MedBot ronda 3 ≈0.5 ⚑). */
  cap?: number;
  /** 0.9.0 (MedBot PR #8): «aproximado» — when this hypothesis leads, the status is low_confidence (view «approximate»), never
   *  localized; DISCRIMINATE then looks for the findings its differential references (LEMS without facilitation, ocular MG
   *  without fatigability). */
  approximate?: boolean;
  /** 0.18.0 (ALG-F-13): the triggering sign localizes on its own; with nothing unexplained the null term is lower (nullKeyClear). */
  clearSign?: boolean;
  structure: { atlas_id: string } & Text; syndrome: ({ code: string } & Text) | null;
  territory: ({ atlas_id: string } & Text) | null; lesion_pattern: string; prior: number;
  explains: string[];
  /** 0.24.0: findings this lesion never explains, whatever `explains` says: mostly those of the other side («…/{O}», or «…#{O}» when the side is in the value). */
  never?: string[];
  /** 0.26.0: findings of one same sign (an aphasia noted in four fields): left unexplained, they weigh as one, for this lesion and against its rivals. */
  once?: string[];
  /** 0.25.0: cortical rule named after the gyri its findings point to (gyri.ts): «<this>: giro…». Without any such finding, `structure` stays. */
  gyri?: Text & { /** the lesion is on the medial surface: its motor area is the leg's (paracentral lobule) ; «both»: the two surfaces */ medial?: boolean | "both" };
  /** 0.24.0: replaces the rule's sentence (variants only), when the usual one would name findings that are not there. */
  text?: Text;
  contradicts: { when: Cond; kind: "hard" | "incompatible" | "soft"; perFinding?: boolean }[];
  highlight: HL[]; spans?: { tract: string; side: "s" | "o" | "l" | "r"; role: "lesion" | "pathway"; whole?: boolean }[];
  camera: { focus: string; view: string }; layers: string[];
  /** `always`: shown even if the pointer is already in the exam (advice to RE-examine); `with`: only when one of these rules is a non-leading hypothesis ≥ 0.25. */
  suggest?: ({ pointer: string; always?: boolean; with?: string[] } & Text)[];
  discriminators?: DiscRef[];
}
export interface LocRule {
  id: string; stage: "localize"; forEach: "none" | "side"; root?: string; when: Cond;
  hyp: HypTemplate; variants?: { when: Cond; set: Partial<HypTemplate> }[];
  text: Text; validation: Validation; review: string;
  /** Coarse fallback rule (rules-coarse.ts): used only when no specific rule explains the findings. */
  coarse?: boolean;
}
export type Rule = DeriveRule | LocRule;
export const MB = "medical-review.md §01-v0 A";
export const fn = (name: string, args?: Record<string, unknown>): Cond => ({ fn: name, ...(args ? { args } : {}) });
export const sign = (code: string, side: "S" | "O" | "any" = "S"): Cond => ({ sign: code, side });
const ABN = (...g: string[]): Cond => fn("abn", { items: g.map((x) => ({ g: x })) });
const NON_MOTOR = ["/sensory/**", "/mental_status/**", "/sphincters/**", "/cranial_nerves/**", "/speech/**", "/coordination/**", "/reflexes/frontal_release/**"];
/** 0.9.2 NeuroQA overconfidence round: ISOLATED arm monoparesis = one weak arm and NO corroboration (no sensory, reflex, pyramidal, LMN-motor, cranial, cortical,
 *  sphincter or coordination finding). Root/plexus/cortex cannot be told apart → approximate, capped (see rules.ts RADIC, PLX-010, LOC-CTX-009). */
export const ISO_ARM: Cond = { all: [sign("SIGN.MONOPARESIS_ARM"), { not: ABN(...NON_MOTOR, "/reflexes/**", "/motor/atrophy/**", "/motor/fasciculations/**", "/motor/tone/**", "/motor/ashworth/**", "/motor/maintenance/**", "/motor/scapular_winging/**") }] };
/** Sensory findings of the body half {S}, whatever form box they were recorded in (ALG-B-08, ALG-R-04): body areas, dermatomes, positive
 *  symptoms, the face (V), the side-less overall row and a hemibody pattern OF THAT SIDE («#{S}» checks the pattern's own side). */
export const HEMI_SENSORY = ["/sensory/**/{S}", "/cranial_nerves/V/sensation/**/{S}", "/sensory/overall/*", "/sensory/patterns/hemibody#{S}"];
/** Label of an isolated arm monoparesis (MedBot 0.9.1 §4a): never «raíz C6» / «sistema nervioso periférico»; the differential is explicit. */
export const ISO_ARM_STRUCT = { atlas_id: "pns.brachial.{s}.root_{root}", es: "Debilidad aislada del brazo {S}; raíz cervical, plexo, corteza motora de la mano o médula cervical (faltan reflejos y sensibilidad)", en: "Isolated {S} arm weakness; cervical root, plexus, hand motor cortex or cervical cord (reflexes and sensation missing)" };
/** Arm monoparesis + UMN signs and nothing to separate capsule from cervical cord / cortex (no face, leg, cortical, sensory or cranial finding). */
export const ISO_ARM_UMN: Cond = { all: [sign("SIGN.MONOPARESIS_ARM"), sign("SIGN.UMN_PATTERN"), { not: ABN(...NON_MOTOR) }] };

