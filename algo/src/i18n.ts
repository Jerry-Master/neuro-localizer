// Deterministic text templates (es/en). Placeholders: {name} replaced from params.
export type Locale = "es" | "en";
export const SIDE_WORD: Record<Locale, Record<string, string>> = {
  es: { L: "izquierdo", R: "derecho", midline: "de la línea media", bilateral: "bilateral" },
  en: { L: "left", R: "right", midline: "midline", bilateral: "bilateral" },
};
/** MedBot 04 §2.2: feminine adjective ({S_f}), genderless «del lado …» ({S_lado}) and «hacia …» ({toward}). Abbreviations only in chips/3D. */
export const SIDE_F: Record<Locale, Record<string, string>> = {
  es: { L: "izquierda", R: "derecha", midline: "de la línea media", bilateral: "bilateral" },
  en: SIDE_WORD.en,
};
export const SIDE_LADO: Record<Locale, Record<string, string>> = {
  es: { L: "del lado izquierdo", R: "del lado derecho", midline: "de la línea media", bilateral: "de ambos lados" },
  en: { L: "on the left", R: "on the right", midline: "in the midline", bilateral: "on both sides" },
};
export const TOWARD: Record<Locale, Record<string, string>> = {
  es: { L: "hacia la izquierda", R: "hacia la derecha", midline: "hacia la línea media" },
  en: { L: "toward the left", R: "toward the right", midline: "toward the midline" },
};
/** Aphasia type enum → localized (MedBot 04 §2.4 T14). */
export const APHASIA_NAME: Record<Locale, Record<string, string>> = {
  es: { broca: "de Broca", wernicke: "de Wernicke", conduction: "de conducción", global: "global", anomic: "anómica", transcortical_motor: "transcortical motora",
    transcortical_sensory: "transcortical sensitiva", mixed_transcortical: "transcortical mixta", unclassified: "no clasificada" },
  en: { broca: "Broca's", wernicke: "Wernicke's", conduction: "conduction", global: "global", anomic: "anomic", transcortical_motor: "transcortical motor",
    transcortical_sensory: "transcortical sensory", mixed_transcortical: "mixed transcortical", unclassified: "unclassified" },
};
/** Nerve territory codes (exam nerveTerritory enum) → localized names; params keep the code. */
export const NERVE_NAME: Record<Locale, Record<string, string>> = {
  es: { "n.axillary": "nervio axilar", "n.musculocutaneous": "nervio musculocutáneo", "n.radial_superficial": "nervio radial superficial",
    "n.medial_antebrachial_cutaneous": "nervio cutáneo medial del antebrazo", "n.median": "nervio mediano", "n.ulnar": "nervio cubital",
    "n.ulnar_dorsal_cutaneous": "rama cutánea dorsal del cubital", "n.median_palmar_cutaneous": "rama cutánea palmar del mediano",
    "n.lateral_femoral_cutaneous": "nervio femorocutáneo", "n.femoral_saphenous": "nervio safeno (femoral)", "n.obturator": "nervio obturador",
    "n.superficial_peroneal": "nervio peroneo superficial", "n.deep_peroneal": "nervio peroneo profundo", "n.sural": "nervio sural", "n.tibial_plantar": "nervio tibial (planta)" },
  en: { "n.axillary": "axillary nerve", "n.musculocutaneous": "musculocutaneous nerve", "n.radial_superficial": "superficial radial nerve",
    "n.medial_antebrachial_cutaneous": "medial antebrachial cutaneous nerve", "n.median": "median nerve", "n.ulnar": "ulnar nerve",
    "n.ulnar_dorsal_cutaneous": "dorsal ulnar cutaneous branch", "n.median_palmar_cutaneous": "palmar cutaneous branch of the median",
    "n.lateral_femoral_cutaneous": "lateral femoral cutaneous nerve", "n.femoral_saphenous": "saphenous (femoral) nerve", "n.obturator": "obturator nerve",
    "n.superficial_peroneal": "superficial peroneal nerve", "n.deep_peroneal": "deep peroneal nerve", "n.sural": "sural nerve", "n.tibial_plantar": "tibial nerve (sole)" },
};
export const render = (tpl: string, params: Record<string, string | number | boolean>): string =>
  tpl.replace(/\{([A-Za-z_]+)\}/g, (m, k) => (k in params ? String(params[k]) : m)).replace(/(?<!\.)\.\.(?!\.)/g, ".");
export const T: Record<string, Record<Locale, string>> = {
  "nrm.side.001": {
    // MedBot 04 §5: technical step — fixed sentence, counts only in params.
    es: "Los hallazgos se agrupan por lado; la cara y el cuerpo se lateralizan por separado. Lo no explorado no se tiene en cuenta.",
    en: "Findings are grouped by side; face and body are lateralized separately. Anything not examined is not taken into account.",
  },
  "rnk.pars.001": {
    // MedBot 04 §5: fixed sentence; scores, priors and weights only in params.ranking / score_breakdown (?debug=1).
    es: "Las posibilidades se ordenan según los hallazgos que explican y los que contradicen, con un ajuste por la frecuencia de cada localización; lo no explorado no cuenta. El peso relativo no es una probabilidad ni un diagnóstico.",
    en: "Possibilities are ordered by the findings they explain and those that contradict them, adjusted for how frequent each site is; anything not examined does not count. The relative weight is neither a probability nor a diagnosis.",
  },
};
T["sec.mental_status"] = { es: "Explorar estado mental y lenguaje.", en: "Examine mental status and language." };
T["sec.speech"] = { es: "Explorar el habla.", en: "Examine speech." };
T["sec.cranial_nerves"] = { es: "Explorar pares craneales y campos visuales.", en: "Examine cranial nerves and visual fields." };
T["sec.motor"] = { es: "Explorar fuerza, tono y trofismo.", en: "Examine strength, tone and bulk." };
T["sec.reflexes"] = { es: "Explorar reflejos osteotendinosos y plantares.", en: "Examine tendon and plantar reflexes." };
T["sec.sensory"] = { es: "Explorar sensibilidad.", en: "Examine sensation." };
T["sec.coordination"] = { es: "Explorar coordinación.", en: "Examine coordination." };
T["sec.gait"] = { es: "Explorar marcha y Romberg.", en: "Examine gait and Romberg." };
T["time.since.onset"] = { es: "después del inicio", en: "after onset" };
T["time.since.seen"] = { es: "desde la primera exploración en que se vio", en: "after the first exam that showed it" };
T["time.change.cns"] = { es: "Si aparecen espasticidad, reflejos vivos o Babinski, se confirma la lesión central. Si la flacidez persiste, hay que pensar en segunda motoneurona.", en: "Spasticity, brisk reflexes or a Babinski sign would confirm the central lesion. Persistent flaccidity points to the lower motor neuron." };
T["time.change.pns"] = { es: "Si aparecen espasticidad, reflejos vivos o Babinski, la lesión es medular y no de la cola de caballo.", en: "Spasticity, brisk reflexes or a Babinski sign would mean a cord lesion, not the cauda equina." };
export const W: Record<string, Record<Locale, string>> = {
  NO_ABNORMAL_FINDINGS: { es: "No hay hallazgos alterados explorados: no se puede localizar. Los valores por defecto del formulario no cuentan como explorados.", en: "No abnormal examined findings: nothing to localize. Form default values do not count as examined." },
  UNEXPLAINED_FINDINGS: { es: "La posibilidad principal deja {n} hallazgo(s) sin explicar (se listan como «sin explicar»).", en: "The leading possibility leaves {n} finding(s) unexplained (listed as unexplained)." },
  UNDETERMINED: { es: "No lo sé: con estos hallazgos ninguna localización es claramente más probable (la mejor alcanza {p} %; {u} % corresponde a localizaciones no modeladas o a falta de datos). Conviene completar la exploración.", en: "I don't know: with these findings no localization is clearly more likely (the best reaches {p} %; {u} % goes to unmodelled localizations or missing data). Complete the examination." },
  COARSE_LOCALIZATION_ONLY: { es: "Hallazgos poco específicos: solo se puede localizar de forma aproximada; la incertidumbre es alta.", en: "Non-specific findings: only an approximate localization is possible; uncertainty is high." },
  CONUS_CAUDA_IMAGING: { es: "Silla de montar o alteración esfinteriana: la exploración no separa con fiabilidad cono, epicono y cola de caballo; requiere imagen urgente de la columna lumbar y el cono.", en: "Saddle or sphincter findings: the exam cannot reliably separate conus, epiconus and cauda equina; urgent imaging of the lumbar spine and conus is needed." },
  ASSUMPTION_LEFT_LANGUAGE_DOMINANCE: { es: "No se indicó la dominancia manual ni del lenguaje: se asume el hemisferio izquierdo.", en: "Aphasia is the only lateralizing sign: left-hemisphere language dominance assumed." },
  CROSSED_APHASIA: { es: "Afasia con hemiparesia ipsilateral al hemisferio dominante: infrecuente; valora una lesión bilateral u otra.", en: "Aphasia with hemiparesis ipsilateral to the dominant hemisphere (rare crossed aphasia, bilateral or other lesion)." },
  ACUTE_PHASE_UMN_MAY_BE_FLACCID: { es: "En la fase aguda, una lesión de primera motoneurona puede cursar con flacidez y sin reflejos; la ausencia de signos piramidales no la descarta.", en: "Central-distribution weakness without clear UMN or LMN signs: an acute upper motor neuron lesion may be flaccid." },
  TIME_DEPENDENT: { es: "La flacidez o la falta de reflejos puede ser solo la fase aguda: esta localización depende del momento de la exploración. Conviene reevaluar en 1–2 semanas.", en: "The flaccidity or absent reflexes may only be the acute phase: this localization depends on when the patient was examined. Reassess in 1–2 weeks." },
  FLACCID_PERSISTS: { es: "La flacidez o la falta de reflejos sigue {d} semanas {since}: el shock ya no la explica bien. Valora una lesión de segunda motoneurona (cono, cola de caballo, raíces o nervios).", en: "Flaccidity or absent reflexes persist {d} weeks {since}: shock no longer explains them well. Consider a lower motor neuron lesion (conus, cauda equina, roots or nerves)." },
  SEGMENT_NOT_VERTEBRAL: { es: "Segmento medular {seg} ≠ nivel vertebral: ≈ cuerpo vertebral {vert}, ±1 nivel (variable entre individuos; no confundir con la apófisis espinosa).", en: "Cord segment {seg} ≠ vertebral level: ≈ vertebral body {vert}, ±1 level (varies between individuals; not the spinous process)." },
  HEIGHT_UNDETERMINED: { es: "Lado y sistema claros ({where}); la altura no se puede determinar con esta exploración.", en: "Side and system are clear ({where}); the height cannot be determined from this exam." },
  HORNER_CAROTID_DISSECTION: { es: "Síndrome de Horner: si es agudo o se acompaña de dolor cervical, facial o cefalea, hay que descartar una disección carotídea (urgente).", en: "Horner syndrome: if acute or with neck, face or head pain, carotid dissection must be ruled out (urgent)." },
  MENINGEAL_SIGNS: { es: "Signos meníngeos: sugieren irritación meníngea (infección o hemorragia subaracnoidea), no una lesión focal; requiere valoración urgente.", en: "Meningeal signs: suggest meningeal irritation (infection or subarachnoid haemorrhage), not a focal lesion; needs urgent assessment." },
  SENSORY_ATAXIA_NOT_EXCLUDED: { es: "Ataxia con propiocepción y vibración no exploradas: no se descarta una ataxia sensitiva.", en: "Ataxia with proprioception/vibration not examined: sensory ataxia not excluded." },
  SINGLE_LESION_CONTESTED: { es: "Una sola lesión («{a}») explica todos los hallazgos, pero dos lesiones («{b}») puntúan mejor; no se puede decidir con esta exploración (confianza limitada; pendiente de validación clínica).", en: "A single lesion («{a}») explains every finding, but two lesions («{b}») score better; this exam cannot decide (confidence limited; pending clinical review)." },
  MULTIFOCAL_LESIONS: { es: "Los hallazgos se explican mejor por {n} lesiones en sitios distintos que por una sola (búsqueda multifocal; pendiente de validación clínica).", en: "The findings are better explained by {n} lesions at distinct sites than by a single one (multifocal search; pending clinical validation)." },
  MULTIFOCAL_OR_UNEXPLAINED: { es: "La posibilidad principal deja {n} hallazgos sin explicar: valora una afectación multifocal o difusa.", en: "The leading hypothesis leaves {n} findings unexplained: consider a multifocal or diffuse process." },
  NEGLECT_IN_DOMINANT_HEMISPHERE: { es: "Negligencia con hemisferio contralateral dominante para el lenguaje: posible (más leve y rara); no se rotula «no dominante».", en: "Neglect with a language-dominant contralateral hemisphere: possible (milder, rare); not labelled \"non-dominant\"." },
  THUNDERCLAP_HEADACHE: { es: "Cefalea brusca, en trueno: hay que descartar una hemorragia subaracnoidea de forma urgente, aunque la exploración sea normal.", en: "Sudden thunderclap headache: subarachnoid hemorrhage must be ruled out urgently, even with a normal exam." },
  PROGRESSIVE_HEADACHE: { es: "Cefalea progresiva: busca papiledema y otros signos de presión intracraneal alta.", en: "Progressive headache: look for papilledema and other signs of raised intracranial pressure." },
  EPISODIC_HEADACHE_DEFICIT: { es: "Cefalea episódica con hallazgos en la exploración: un aura de migraña es transitoria; si el déficit persiste, busca otra causa.", en: "Episodic headache with exam findings: a migraine aura is transient; if the deficit persists, look for another cause." },
  LIMITED_COOPERATION: { es: "El paciente no colabora del todo: la sensibilidad, la fuerza por grupos y las pruebas cognitivas son menos fiables.", en: "The patient does not fully cooperate: sensation, strength by muscle group and cognitive tests are less reliable." },
  MOOD_AND_COGNITION: { es: "El estado de ánimo puede bajar el rendimiento en las pruebas cognitivas: repítelas cuando mejore.", en: "Mood can lower performance in cognitive tests: repeat them once it improves." },
  DELIRIUM_GENERAL_CAUSE: { es: "Delirium: busca una causa general (infección, fármacos, metabólica); los déficits cognitivos no localizan mientras dure.", en: "Delirium: look for a general cause (infection, drugs, metabolic); cognitive deficits do not localize while it lasts." },
  SPINE_PAIN_DEFICIT: { es: "Dolor de espalda con déficit en las piernas o los esfínteres: valora una compresión medular o de la cola de caballo (urgente).", en: "Back pain with a leg or sphincter deficit: consider cord or cauda equina compression (urgent)." },
  PAIN_WITHOUT_DEFICIT: { es: "Dolor sin déficit que lo acompañe: no localiza por sí solo. Conviene comprobar fuerza, reflejos, sensibilidad y esfínteres.", en: "Pain without an accompanying deficit: it does not localize on its own. Check strength, reflexes, sensation and sphincters." },
  NECK_PAIN_DEFICIT: { es: "Dolor cervical con déficit neurológico: valora una compresión cervical y, si fue brusco, una disección arterial.", en: "Neck pain with a neurological deficit: consider cervical compression and, if sudden, an arterial dissection." },
  MRC_SUBGRADE_NORMALIZED: { es: "Subgrado MRC informal normalizado: {detail} (5- = evidencia débil de paresia).", en: "Informal MRC subgrade normalized: {detail} (5- = weak evidence of weakness)." },
};
