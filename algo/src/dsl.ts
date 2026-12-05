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
  structure: { atlas_id: string } & Text; syndrome: ({ code: string } & Text) | null;
  territory: ({ atlas_id: string } & Text) | null; lesion_pattern: string; prior: number;
  explains: string[]; contradicts: { when: Cond; kind: "hard" | "incompatible" | "soft"; perFinding?: boolean }[];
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

