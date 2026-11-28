// Deterministic text templates (es/en). Placeholders: {name} replaced from params.
export type Locale = "es" | "en";
export const SIDE_WORD: Record<Locale, Record<string, string>> = {
  es: { L: "izq.", R: "der.", l: "izq.", r: "der.", m: "línea media", bilateral: "bilateral" },
  en: { L: "left", R: "right", l: "left", r: "right", m: "midline", bilateral: "bilateral" },
};
export const render = (tpl: string, params: Record<string, string | number>): string =>
  tpl.replace(/\{([A-Za-z_]+)\}/g, (m, k) => (k in params ? String(params[k]) : m)).replace(/(?<!\.)\.\.(?!\.)/g, ".");
export const T: Record<string, Record<Locale, string>> = {
  "nrm.side.001": {
    es: "Normalización: {n_abnormal} hallazgos anormales (pares craneales: {n_head}; cuerpo izq.: {n_L}; cuerpo der.: {n_R}; sin lado: {n_global}). Cara y cuerpo se agrupan por separado; no explorado = omitido.",
    en: "Normalization: {n_abnormal} abnormal findings (cranial nerves: {n_head}; left body: {n_L}; right body: {n_R}; unsided: {n_global}). Face and body are grouped separately; not examined = omitted.",
  },
  "rnk.pars.001": {
    es: "Ranking por ajuste (explicados − sin explicar − contradicciones; no explorado = 0); prior de frecuencia y parsimonia solo desempatan: {ranking}.",
    en: "Ranking by fit (explained − unexplained − contradictions; not examined = 0); frequency prior and parsimony only break ties: {ranking}.",
  },
};
export const W: Record<string, Record<Locale, string>> = {
  ASSUMPTION_LEFT_LANGUAGE_DOMINANCE: { es: "La afasia es el único signo lateralizador: se asume hemisferio izquierdo dominante.", en: "Aphasia is the only lateralizing sign: left-hemisphere language dominance assumed." },
  CROSSED_APHASIA: { es: "Afasia con hemiparesia ipsilateral al hemisferio dominante (afasia cruzada rara, lesión bilateral u otra).", en: "Aphasia with hemiparesis ipsilateral to the dominant hemisphere (rare crossed aphasia, bilateral or other lesion)." },
  ACUTE_PHASE_UMN_MAY_BE_FLACCID: { es: "Paresia de distribución central sin signos UMN ni LMN claros: en fase aguda una lesión de primera motoneurona puede ser flácida.", en: "Central-distribution weakness without clear UMN or LMN signs: an acute upper motor neuron lesion may be flaccid." },
  SPINAL_SHOCK_POSSIBLE: { es: "Paresia flácida/arrefléxica con nivel sensitivo: posible shock medular.", en: "Flaccid/areflexic weakness with a sensory level: possible spinal shock." },
  SEGMENT_NOT_VERTEBRAL: { es: "Segmento medular {seg} ≠ nivel vertebral: ≈ vértebra {vert} (aprox., variable entre individuos).", en: "Cord segment {seg} ≠ vertebral level: ≈ vertebra {vert} (approximate, varies between individuals)." },
  SENSORY_ATAXIA_NOT_EXCLUDED: { es: "Ataxia con propiocepción/vibración no exploradas: no se excluye ataxia sensitiva.", en: "Ataxia with proprioception/vibration not examined: sensory ataxia not excluded." },
  MULTIFOCAL_OR_UNEXPLAINED: { es: "La hipótesis principal deja {n} hallazgos sin explicar: valorar lesión multifocal o difusa.", en: "The leading hypothesis leaves {n} findings unexplained: consider a multifocal or diffuse process." },
  MRC_SUBGRADE_NORMALIZED: { es: "Subgrado MRC informal normalizado: {detail} (5- = evidencia débil de paresia).", en: "Informal MRC subgrade normalized: {detail} (5- = weak evidence of weakness)." },
};
