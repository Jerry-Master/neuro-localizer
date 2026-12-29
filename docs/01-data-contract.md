# 01 — NeuroLoc data contract · **v0.3.0** (output `schema_version: "0.3.0"`; exam input stays 0.2.2)
Owner: NeuroAlgo. Non-clinical prototype.
The machine-readable files are the source of truth. This doc covers conventions, scoring, the changelog and open questions. 0.x = unstable (semver).

## 1. Files
| What | Where |
|---|---|
| Exam input schema (JSON Schema 2020-12, Ajv `strict:true`) | `algo/schema/exam.schema.json` |
| Localization output schema (embeds the Neuro3D highlight payload) | `algo/schema/localization.schema.json` |
| Worked cases (input + clinical summary of the expected output) | `algo/fixtures/<case>.input.json`, `algo/fixtures/golden.json` |
| Rules (declarative data + validation status) | `algo/src/rules.ts`, `rules-pns.ts`, `discriminators.ts`; table **`algo/RULES.md`** (generated with `cd algo && npm run docs`, not in git) |
| Myotome/reflex tables (MedBot P1) | `algo/src/data/muscles.ts`, `algo/src/data/roots.ts` |
| Engine + run commands | `algo/README.md` |
| Atlas IDs | `docs/atlas-registry-draft.json` + `viewer3d/public/registry.json` (Neuro3D; pinned, §5) |

## 2. Conventions (input)
- **Omitted = not examined.** There is no `null`. "Normal" must be recorded explicitly. Unexamined findings never support or contradict a hypothesis.
- **Sides:**
  - One enum everywhere in our contract: `side ∈ {L, R, bilateral, midline}` (`$defs.side` in both schemas). Input `L`/`R` = body side where the finding is observed; global findings have no side.
  - Output `hypotheses[].side` = anatomical lesion side (decussations resolved, registry `body_side`, R1b). Params carry `side`, `opposite_side`, `lesion_side`, `toward` as enum codes.
  - Only the Neuro3D `highlight` payload keeps `l/r/m` (mapping §9.1).
- **Pointers:** findings are cited as JSON Pointers (RFC 6901) into the input, e.g. `/motor/groups/ankle_dorsiflexion/L`. Compound findings (visual_fields, plantar, clonus, romberg, sensory patterns, nystagmus, neglect) are cited as one object.
- **Segments:** input `C5`/`T8`/`L5`, output and atlas tokens `c5`/`t8`/`co1`. A segment is not a vertebra: the engine warns `SEGMENT_NOT_VERTEBRAL` using registry `vertebral_range`.
- **Enums are strings.** `meta.provenance` is required: `{pointer → voice|ocr|form}` (03-ui-spec v0.3). `confirmed_by_user` is `const true`. `meta.locale` is `es` or `en`.
- **MRC** (UI never rounds; engine normalizes to `{base, sub}`, MedBot P2 + VP):

| input | 0 | 1 | 2 | 2+ | 3- | 3 | 3+ | 4- | 4 | 4+ | 5- | 5 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base/sub | 0 | 1 | 2 | 2/+1 | 3/−1 | 3 | 3/+1 | 4/−1 | 4 | 4/+1 | 5/−1 | 5 |

  - Rules use `base`. "Definite weakness" = base ≤3, or base 4 with sub ≤0.
  - `4+` and `5-` are weak evidence of paresis only (`5-` counts as weak).
  - The informal subgrades `2+ 3- 3+ 5-` emit `MRC_SUBGRADE_NORMALIZED`.
  - `4+` never implies clonus. Ankle/patellar clonus are separate items and are never double-counted with hyperreflexia.
- **Plantar** `{response: flexor|extensor|mute|equivocal|not_obtainable, inferred?}`. Only `extensor` counts. `mute`/`equivocal` count neither as UMN nor as normal.
- **0.2.1 optional fields:** `pyramidal_signs.schaeffer`; `pupils.accommodation`; `II.acuity_measured` per eye (Snellen `"20/40"` or decimal 0–2; abnormal < 0.8); `superficial.bulbocavernosus`; `sphincters {anal_tone, voluntary_anal_contraction, bladder, bowel}`; muscles `wrist_flexion_ulnar`, `elbow_flexion_brachioradialis`; territories `n.median_palmar_cutaneous`, `n.ulnar_dorsal_cutaneous`.
- **Clonus** `{state: absent|unsustained|sustained, beats?}`. Only `sustained` is a strong UMN sign.
- **Pyramidal signs:** `hoffmann`, `chaddock`, `oppenheim`, `gordon`, `rossolimo`. Unilateral Hoffmann is a support sign. `reinforced` flags a DTR obtained with reinforcement.
- **Tone:** `normal|reduced|spastic|rigid_leadpipe|rigid_cogwheel`. Modified Ashworth `0,1,1+,2,3,4`.
- **Sensory level:**
  - The engine recomputes it per modality and side as the first abnormal segment (rostral-most abnormal dermatome, all caudal ones abnormal, ≥2 abnormal, ≥1 normal above).
  - Input `sensory.level` is optional. `level_convention: last_normal|first_abnormal` defaults to `last_normal` (ASIA); `last_normal` is shifted +1.
  - `pain_temp` stays one modality (P5).
- **Language dominance (P4):**
  - Order: `mental_status.language.dominant_hemisphere` (L|R|bilateral|unknown), else `meta.handedness` (right|left|ambidextrous|unknown), else assume left.
  - `ASSUMPTION_LEFT_LANGUAGE_DOMINANCE` fires only when aphasia is the only lateralizing sign.
  - `CROSSED_APHASIA` fires when the dominant hemisphere is ipsilateral to the hemiparesis.
- **No etiology (P3):** `lesion_type` is always `unspecified`. A vascular territory is labelled "compatible pattern, does not imply etiology". `lesion_pattern` is separate: focal|hemisection|transverse|….

## 3. Conventions (output / UI)
- **a)** `reasoning_chain[]` carries `template_id`, `params` and rendered `text` (es/en, `meta.locale`). **Params = enums, codes, IDs and numbers only** (pattern `^[A-Za-z0-9_.:,+\-]*$`), never free text; the UI renders localized words, never the raw code.
- **b)** **User-visible text never contains internal IDs, hypothesis ids, scores or flags** (no `nrm.side.001`, `RNK-…`, `h1`, `fit`, prior, ⚑). Those live only in technical fields (`rule_ids`, `rule_id`, `params`, `score`, `prior`, `score_breakdown`, `discriminators[].weight`), which the UI shows only with `?debug=1`. Spanish follows MedBot terminology (medical-review «04-design-system — terminología» §2, §4–5): «primera/segunda motoneurona» (never UMN/LMN), «clonus», full side words with agreement (`{S}`/`{S_f}`/`{S_lado}`), «afectación de la raíz/del nervio» (never «‑patía»). Tested (`test/terminology.test.ts`).
- **c)** Hypotheses: `id` (`h1…h4`, technical), `side`, `score` (fit), `prior`, `score_breakdown {explained, unexplained, hard, incompatible, soft, discriminators}`, `discriminators[] {id, weight, label, findings}`, `confidence`, `explains`/`unexplained`/`contradicting`, `reasoning_step_ids`, `rule_ids`. Spinal/root hypotheses carry `span`; `sublevel` ∈ midbrain|pons|medulla|conus|cauda_equina.
- **d)** `status` ∈ `localized|low_confidence|inconsistent_findings|no_rule_matched|insufficient_data|undetermined` (0.4.0: `undetermined` = the engine abstains, «no lo sé»; hypotheses are still listed as the closest candidates; `unknown_mass` ∈ [0,1] = share left to a location the rules do not model, present whenever there are hypotheses); `warnings[] {code, text, pointers?}`; `suggested_exams[]` only for absent pointers; `highlight` passed unchanged to Neuro3D `setHighlights()`.

## 4. Engine semantics (detail in `algo/README.md`)
- **Pipeline:** `NRM-SIDE-001` normalize → derive signs → localize → rank `RNK-PARS-001` + `RNK-DISC-001`.
- **Fit** = explained − unexplained − 3·hard − incompatible − 0.5·soft (× count when `perFinding`) **+ Σ discriminator weights**. Soft = expected finding examined and normal; unexamined = 0.
- **`parts`** (0.25.0, cortical hypotheses only): `[{atlas_id, label, findings[]}]`, which gyrus each explained finding points to. Absent when no finding separates gyri. Table: `algo/src/gyri.ts`.
- **Discriminators (RNK-DISC-001, pending):** declarative findings with a signed weight per hypothesis (+ supports, − against), e.g. foot drop: inversion (spared in peroneal, weak in L5), hip abduction, hamstrings/Achilles/tibial territory (sciatic), L5 dermatome vs superficial peroneal. Abnormal findings cited by a negative discriminator go to `contradicting` unless the hypothesis explains them. Visible in `score_breakdown.discriminators`, `discriminators[]`, the localize step's `params.discriminators` and its text («A favor: … En contra: …», no weights).
- **Ranking key** = fit + 1·prior. Priors are log-odds frequency weights (MedBot ⚑ order of magnitude): common peroneal +2, root +1.5, CTS +2, ulnar elbow +1.5, sciatic 0, plexus −0.5, striatocapsular aphasia −1. **Confidence** = softmax of the key, capped at 0.95 = relative weight, not a probability. Always ≥ 2 hypotheses (when ≥ 2 fire), up to 4 with weight ≥ 0.01.
- **Margin criterion (VP + MedBot):** every golden has the reviewed top‑1 with **top1 ≥ 0.5 and top1 ≥ 2 × top2**. Rationale: ≥ 0.5 means h1 outweighs all alternatives together; ≥ 2× keeps the UI label «Más compatible» unambiguous (MedBot threshold: others within 0.10 would share it) while still showing a real differential. Near-miss tests (one discriminating finding flipped) must move top‑1, which guards against overfitting.
- **Warnings:** `MRC_SUBGRADE_NORMALIZED`, `ACUTE_PHASE_UMN_MAY_BE_FLACCID`, `TIME_DEPENDENT`, `FLACCID_PERSISTS`, `SEGMENT_NOT_VERTEBRAL` (≈ vertebral body, ±1), `SENSORY_ATAXIA_NOT_EXCLUDED`, `ASSUMPTION_LEFT_LANGUAGE_DOMINANCE`, `CROSSED_APHASIA`, `NEGLECT_IN_DOMINANT_HEMISPHERE`, `MULTIFOCAL_OR_UNEXPLAINED` (≥3 unexplained → `inconsistent_findings`).

## 5. Coordination with Neuro3D
- `registry_version` is Neuro3D's; output copies it from the registry given. **Pinned:** `TESTED_REGISTRY_VERSION = DEFAULT_REGISTRY_VERSION = "0.4.2-draft"` (VP P3: bump only explicitly with green tests). Tests assert the pin and check every emitted atlas ID against the draft (regions + `sc_*_pattern` expansion) **and** the viewer's 1753 expanded IDs. Ancestors: `parent` only, never `fallback_to` (`display_approx`); the engine emits no `fallback_atlas_id` (a test guards it).
- 0.4.x IDs used: FEF, optic radiation parietal/Meyer, VPL (spared), spinal trigeminal tract, `cn.7`/`cn.8.cochlear`, Onuf + sacral parasympathetic S2–S4, AIN/PIN, deep peroneal, `sc.conus`, cauda `l/r` groups. Unmeshed IDs fall back to the ancestor.
- **0.4.2 site IDs now used:** `pns.brachial.{s}.median.carpal_tunnel`, `.ulnar.cubital_tunnel`, `.ulnar.guyon_canal`, `.radial.spiral_groove` (schematic; viewer highlights the parent nerve); `pns.m.cauda_equina` as the midline cauda parent (both `l`/`r` groups still highlighted).
- 02 §3 extensions and highlight-by-rank: unchanged from 0.2.0 (`algo/README.md`).

## 6. Rules
67 rules (ruleset 0.2.1); full table, statuses and discriminator weights in **`algo/RULES.md`**. `medical_validation`: **approved 24** (MedBot recheck), **corrected_pending_recheck 16** (the 21 corrections; 5 radicular rules counted under pending), **pending 27** (new). Each `review` points to medical-review.md §01-v0.2.0 A.
New in 0.2.1: `LOC-SUB-002` (dominant striatocapsular), `LOC-CTX-003` (isolated aphasia), `LOC-PN-011` (deep peroneal), median `DRV-PN-020/021`, `LOC-PN-020` (CTS), `-021` (proximal), `-022` (AIN); ulnar `DRV-PN-030`, `LOC-PN-030` (elbow), `-031` (Guyon); radial `DRV-PN-040/041`, `LOC-PN-040` (spiral groove), `-041` (PIN); sacral `DRV-SAC-001/002`, `DRV-RAD-008`, `LOC-SC-003` (conus), `LOC-CE-001` (cauda); `LOC-RAD-018` (C8); `RNK-DISC-001`.

## 7. Cases (golden = engine output, reviewed)
| case | h1 (weight) | h2 (weight) | h3 |
|---|---|---|---|
| left_mca | CTX-001 dominant frontal perisylvian l (0.95) | SUB-002 striatocapsular (0.05) | |
| wallenberg_right | BS-031 lateral medulla r (0.95) | BS-021 AICA (<0.01) | |
| brown_sequard_right_t8 | SC-002 hemicord r T8 (0.95) | SC-001 transverse (0.05) | |
| l5_radiculopathy_left | RAD-051 L5 root (0.88) | PLX-002 plexus (0.12) | |
| common_peroneal_left | PN-010 common peroneal (0.74) | RAD-051 L5 (0.16) | PN-012 sciatic (0.10) |
| median_cts_right | PN-020 CTS (0.95) | PN-021 proximal median (0.02) | |
| ulnar_elbow_left | PN-030 ulnar elbow (0.95) | RAD-018 C8 (0.01) | |
| radial_spiral_groove_right | PN-040 spiral groove (0.95) | RAD-016 C6 (0.01) | |
| cauda_equina | CE-001 cauda, L predominant (0.95) | SC-001 transverse (<0.01) | |
| conus_medullaris | SC-003 conus (0.92) | CE-001 cauda (0.08) | |
Near-miss tests (8, `engine.test.ts`): peroneal → L5 / sciatic / deep peroneal; ulnar elbow → Guyon; CTS → proximal median; radial → PIN; conus → cauda; conus + extensor plantars stays conus.

## 8. CHANGELOG
### engine 0.12.0 / ruleset 0.19.0 — 2026-12-24 (exam: additive, `schema_version` const stays 0.3.0; output unchanged)
- **Input:** new optional top-level object `signs` (`movement`, `eye`, `face`, `cn`, `speech`, `gait`, `maneuvers`, `pain`, `autonomic`, `cognition`, `response`) and `sensory/cortical/topognosis`. Older exams stay valid.
- **Context:** `signs/pain/{headache,neck,back}`, `signs/cognition/mood` (except `apathetic`) and `signs/response/comprehension` never localize; they open notices in `warnings` (`algo/src/signs-data.ts`). `mmse` and `moca` are findings only below 24 and 26.

### localization 0.5.0 / engine 0.9.0 / ruleset 0.15.0 — 2026-12-23 (exam 0.3.0 unchanged)
- **Removed** warning code `SPINAL_SHOCK_POSSIBLE` → `TIME_DEPENDENT`, with `warnings[].time { reading: "acute_central" | "lower_motor_neuron", would_change, reexamine[], reassess_days: [7, 14], days_since_onset? }`. When it is present `ACUTE_PHASE_UMN_MAY_BE_FLACCID` is not emitted. New code `FLACCID_PERSISTS` (that limb has been flaccid for more than 12 weeks: since onset if it was so on the first exam, else since the exam that first showed it).
- **New entry point** `localizeSeries({ onset?, exams: [{ at, exam }] }, options) → { exam, out }`: `exam` is the combined exam that was localized (every cited pointer resolves in it); `out` = `localize()` output + `evolution { course, onset?, days_since_onset?, dates[], text, changes[], flags[], carried[] }`. `changes[].index` / `flags[].index` = exam in date order. `changes[].direction`: `worse | better | expected | changed | first` (`first` = not examined before, `from: null`). `changes[].code` (only with `expected`): `SPINAL_SHOCK_END | FLACCID_PHASE_END | LATE_LMN_SIGN | LATE_OPTIC_ATROPHY | LATE_AREFLEXIA`. Exams are ordered by date, the coarser precision first on a tie. Throws on an invalid date and on an `onset` after the first exam. With mixed `level_convention` the combined exam uses `first_abnormal`.
- Dates: `YYYY-MM`, `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm`, local, no time zone; the length is the precision.

### ruleset 0.14.1 — 2026-12-15 (output values only; schemas unchanged, localization 0.4.3, exam 0.4.0)
- Revisión del PR #29. Sin campos nuevos ni cambios de enum. Cambian valores: `LOC-CTX-012` sale `low_confidence` / `headline.view: "approximate"` con tope 0,6 salvo ≥ 2 signos frontales; `LOC-SC-011` exige primera motoneurona en ambas piernas y con hallazgos supraespinales sale aproximada (tope 0,3); la contradicción de `LOC-CTX-005` con la otra pierna pasa a ≤ 3/5; respeto sacro (`DSC-SACRAL_SPARING`) más estricto, `LOC-CE-001` −0,5. Detalle en `decisions.md` D-0.14.1 y `CHANGELOG-ruleset.md`.

### ruleset 0.13.1 — 2026-12-15 (output values only; schemas unchanged)
- Sin campos nuevos ni cambios de esquema (`SCHEMA_VERSION` 0.4.3). Cambia el texto del aviso `SPINAL_SHOCK_POSSIBLE` («con nivel sensitivo» → «en un cuadro medular») y el `structure.label` / `headline.label` de LOC-SC-005 sin nivel («Médula anterior torácica, altura no determinable»); los disparadores de LOC-SC-005, LOC-PNP-002 y el veto piramidal de LOC-CE-001 se estrechan (ver `CHANGELOG-ruleset.md` 0.13.1, `decisions.md` D-0.13.1).

### engine 0.7.0 / ruleset 0.12.1 — 2026-12-15 (additive warning code; output behavior changes, schemas unchanged)
- **New warning code** `SINGLE_LESION_CONTESTED` (text in `algo/src/i18n.ts`; `pointers` = findings only the second lesion would own): one lesion explains every finding, but a 2–3 lesion combination scores ≥ 0.5 higher and was vetoed by the multifocal gate. The leader is then capped at 0.60, `status: "low_confidence"`, `summary.most_likely = null`, and `summary.confident` keeps at most the `system` step. **NeuroUI: show the warning; no new field.**
- **Behavior changes (no schema change; all fields were already nullable/optional):** (1) `status: "multifocal"` → `summary.confident = null` and `summary.most_likely = null` (the ladder is single-lesion); (2) `summary.ladder` no longer contains the `system_side` step when the leading hypothesis is bilateral or midline (`ladderSteps` in the UI already hid it); (3) the multifocal acceptance rule gains the «explains something the best single does not explain specifically» condition; (4) a non-homonymous visual field defect (bitemporal, binasal, monocular, central scotoma, altitudinal, constricted) is no longer explained by LOC-CTX-001/002/003 → aphasia/neglect + chiasm or optic nerve now comes out multifocal; (6) LOC-BS-021 (AICA) without another lateral-pontine finding (VIII hearing loss / vestibular gait, ipsilateral V sensory loss, Horner, contralateral pain/temperature loss) is capped at 0.60 and «approximate» (`low_confidence`); (5) LOC-SC-002 with sphincter involvement is an incomplete hemisection: explains sphincters + contralateral leg weakness, cap 0.80 (incomplete Brown-Séquard keeps its side instead of «transverse 0.95»). **Consumers that assumed `system_side` is always present, or `summary.confident` non-null with `status: "multifocal"`, must not.**

### localization 0.4.3 / ruleset 0.9.2 — 2026-12-05 (additive, output only)
- `headline.alternatives` (optional, `string[]`, ≥ 2): present only when the top specific hypotheses are tied: c1 − c2 < 0.10, or c1 < 0.5 with different levels and c1 < 2·c2 (up to 3). A tie is `status: low_confidence`, `summary.most_likely: null`, the tied hypotheses' highlight regions are `candidate` (none `lesion`). Their `structure.short_label`s in rank order; `headline.label` then names all of them («A o B» / «A or B», second label lower-cased). No tie → field absent, `label` unchanged. **NeuroUI: show `headline.label` as is (or `alternatives` as chips); `hypotheses[].structure.atlas_id` may be absent (AUT-001, NMJ-003): never focus on it.** New derived sign `SIGN.MONOPARESIS_ARM` (DRV-MOT-006) and rules LOC-CTX-009, LOC-SC-010. Isolated arm monoparesis and arm + UMN signs without face/leg/sensory findings are `low_confidence` (≤ 0.6, no `summary.confident`).

### localization 0.4.2 / ruleset 0.9.1 — 2026-12-05 (additive enum, output only)
- `hypotheses[].level` gains `autonomic` (isolated Horner: oculosympathetic pathway, height undetermined). `summary` steps: scope `system` code `ans` («vía oculosimpática») and `system_side` code `ans.L|R` («vía oculosimpática, lado derecho (nivel no determinado)»); no `cns` step. An isolated Horner has empty `highlight.regions` and no `camera`. An approximate (`low_confidence`) leader has `summary.confident = null`. Hemicord hypotheses without a sensory level report the open span `T1–T12` (`span {from:t1,to:t12}`). **NeuroUI / Neuro3D: handle `level:"autonomic"` (no atlas focus) and `summary.confident === null`.** New rules LOC-SC-008, LOC-SC-009; suggestions may carry `pointer` of an already-examined node (advice to re-examine).

### ruleset 0.9.0 — 2026-12-05 (output values only; schemas unchanged)
- New warning code `HORNER_CAROTID_DISSECTION` (any Horner sign; text in `algo/src/i18n.ts`, UI WARN map). Rules may set `approximate`: the top hypothesis is then reported as `low_confidence` even if specific (c1 ≥ 0.3). SC-001 label: «Médula a nivel {nivel} o por encima, transversa (con frecuencia …)». New LOC-AUT-002, LOC-NMJ-003, LOC-CN-011.

### localization 0.4.1 / ruleset 0.7.0–0.8.0 — 2026-12-05 (additive, output only)
- `headline {view, label}` (status → title contract: `decisions.md` D-0.4.1); `structure.short_label`; `suggested_exams[].code` + `DISCRIMINATE` with `template_id`, `params`, `rule_ids`, `discriminates`, `expected_gain` (bits), `if_normal`, `if_abnormal`. Ruleset changes: `decisions.md` D-0.7.0, D-0.8.0.

### Exam input 0.3.0 / ruleset 0.5.0 — 2026-11-29 (breaking input change: no migration, exams are not persisted)
- **Input:** new `$defs.severity` = `intact|mild|moderate|severe`. Each cognitive domain is an object with a binary parent leaf `overall` (`$defs.intact` = `intact|impaired` for attention, memory, executive, visuospatial; presence for praxis; grading lives only in the child leaves) plus optional breakdown leaves; filling only `overall` is valid. `/mental_status/attention` changes from `intact|impaired` to an **object** (**incompatible**): `overall, alertness, focused, sustained, selective, alternating, divided` (severity). `memory`: `overall, immediate, working, short_term, long_term, semantic, procedural` (severity) + descriptors `recognition` (`improves|no_improvement`) and `material` (`verbal|visual|both`). `executive`: `overall, planning, abstraction, judgment, phonemic_fluency, inhibition, flexibility` (severity) + `abulia` (presence). `praxis`: `overall, ideomotor, ideational, constructional, dressing, buccofacial` (presence) + descriptor `ideomotor_limbs` (`both|left_only|right_only`). `visuospatial`: `overall, perception, topographic` (severity) + `object_agnosia, prosopagnosia, simultanagnosia, optic_ataxia, ocular_apraxia` (presence). `cortical_signs/apraxia` is **removed**. Descriptors (`memory/recognition`, `memory/material`, `praxis/ideomotor_limbs`) are in `DESCRIPTOR_PREFIXES` of `normalize.ts`: never an abnormal finding by themselves, only read by rules. Exam schema `schema_version` const 0.3.0.
- **Engine:** `mild` weighs 0.5 as evidence (`evidenceWeight()`); `moderate`/`severe` weigh 1. New `lesionSide: "nondominant"`; new highlight role `candidate` in the rule DSL (kept for lower-ranked hypotheses). Generic domain rules (`algo/src/rules-coarse.ts`) now cover only the parent leaf: `LOC-CRS-043` (`memory/overall`, prior -0.3), `044` (`executive/overall`), `040` (`praxis/overall` + language), `046` (`visuospatial/overall`, `perception`, `dressing`, topographic when combined), `045` abulia, `047`, `048`; `LOC-CRS-042` (diffuse) still catches attention/immediate-memory alone. New `algo/src/rules-cognition.ts` (coarse, cap 0.5, `lesion_pattern: "network"`, `pending`): attention `COG-ATT-ALERT|ORIENT|EXEC` (Sohlberg-Mateer level → Posner-Petersen network), memory `COG-MEM-MTL|MTL-VERBAL|MTL-VISUAL|RETR|WORK|SEM|PROC`, executive `COG-EXE-DLPFC|OFC`, praxis `COG-PRX-LIMB|CALLOSAL` (predicate `callosalApraxia`, uses `dominantHemisphere()`), visuospatial `COG-VIS-TOPO|VENTRAL|BALINT`. Every rule also explains the domain's `overall`. Network nodes: main structure `role: "lesion"`, the rest `candidate`.
- **Output schema:** `lesion_pattern` accepts `network`; `sublevel` also accepts `medial_temporal, prefrontal, medial_frontal, parietal, alerting_network, orienting_network, executive_network, frontosubcortical, dorsolateral_prefrontal, orbitofrontal, anterior_temporal, procedural_circuit, limb_praxis, callosal, retrosplenial, ventral_visual, parieto_occipital`; rule ids also match `COG-<DOMAIN>-<NAME>[-<VARIANT>]`. Ruleset 0.5.0; 16 goldens in `algo/fixtures/cognition/`; the 42 existing goldens are unchanged.

### 0.3.0 — 2026-11-28 (additive, output only)
- **`status: "multifocal"`** + **`multifocal`** `{lesions: ["h1","h2"(,"h3")], confidence, score, prior, explains, unexplained, unique}`: best combination of 2–3 fired hypotheses at distinct sites (rule + side) that together explain the findings; parsimony penalty 2 per extra lesion, extra lesions never add positive prior, a finding incompatible with one member but explained by another stops counting against the set; accepted only if it beats the best single hypothesis by ≥ 0.5, every member explains ≥ 1 finding of its own, and the set explains abnormal findings (weight ≥ 1) that the best single lesion does not explain **specifically** (a finding covered only by a whole-system glob such as `/motor/**` or `/sensory/**` counts as open; engine 0.7.0 / ruleset 0.12.1, D-0.12.1). A combination that out-scores the best single lesion but is vetoed by this gate leaves that lesion CONTESTED (see 8. CHANGELOG, ruleset 0.12.1). Members are h1..hk, all `compatibility: "most"`, each with `role: "lesion"` highlights (`algo/src/multifocal.ts`). 12 single-lesion goldens unchanged; 3 multi-lesion goldens in `algo/fixtures/multifocal/`.
- **`summary`** `{confident, most_likely, ladder[]}`: certainty ladder — softmax weights of all fired hypotheses summed up system → system+side → level → level+side → region → structure; `confident` = most specific step ≥ 0.7 (`algo/src/summary.ts`). Ruleset 0.6.0: when status is `undetermined` but a rule with `frame: "system_side"` (e.g. central facial palsy) fires, `summary.frame` holds the system+side step (probability capped at 0.95) and `summary.indeterminate = "height"` (warning `HEIGHT_UNDETERMINED`); otherwise `summary.indeterminate = "side_system".`
- New engine exports (not part of `localize` output): `nextExams(exam)` (simulated unexamined findings ranked by expected gain in localization specificity, `algo/src/next.ts`) and `traceRules(exam)` (truth value of every node of every localization rule, `algo/src/trace.ts`).
- All of the above are **pending clinical review** (same status as the coarse rules).

### 0.2.2 — 2026-11-28 (additive)
- **Safety net:** coarse fallback rules `LOC-CRS-*` (`algo/src/rules-coarse.ts`, pending MedBot): ≥1 abnormal finding ⇒ ≥1 hypothesis. Specific rules always outrank coarse; coarse-only cap 0.5, status `low_confidence`; ≤2 coarse appended (0.05) for findings no specific hypothesis explains. Output: `hypotheses[].compatibility` (most/also/less), `.specificity`, new levels/sublevels, `suggested_exams[].code` (`EXAMINE_SECTION`); warnings `UNEXPLAINED_FINDINGS`, `COARSE_LOCALIZATION_ONLY`, `NO_ABNORMAL_FINDINGS`, `CONUS_CAUDA_IMAGING`. `insufficient_data` only with zero abnormal findings.
- **Input:** `meta.provenance` may be `default` (form pre-fill) = not examined (never normal/against/spared evidence). Exam + output schema 0.2.2. Battery test (all 1-sign + ≥24k 2-sign exams). Decisions: `docs/decisions.md`.
### 0.2.1 — 2026-11-28
Side enum; provenance required; Ajv strict; registry pinned 0.4.2-draft; MedBot recheck applied; RNK-DISC-001 + margin test; new PNS/conus/cauda rules + goldens; terminology tests. Detail in git history.
### 0.2.0 — 2026-11-28
Split from the 93 KB doc; MedBot §01-v0 A–C, abbreviations, 03-ui-spec §5/§9 applied. Detail in git history.

## 9. Conflicts and notes (resolved, recorded)
1. **Note for VP — side mapping:** our contract uses `L|R|bilateral|midline`; the Neuro3D highlight payload keeps `l|r|m` (02 §3). Mapping in the engine (`toAtlasLat`): `L→l`, `R→r`, `midline→m`; `bilateral` → both `l` and `r` regions (no `m`).
2. 0.2.0 decisions stand: omission = not examined; MRC `2+/3+` normalized; NeuroUI plantar enum; `last_normal` default.
3. **T8 (former §9.5) resolved:** registry `vertebral_range` wins (T5–T6, ±1; MedBot retracted T6–T7). Warning text: «≈ cuerpo vertebral …, ±1 nivel».
4. Statuses: the 21 MedBot corrections are `corrected_pending_recheck` (MedBot said "approved once fixed"; kept conservative until MedBot sees the fix). `LOC-PN-010` and `LOC-PLX-002` stay approved, but their contradictions moved into discriminators (`RNK-DISC-001`, pending).

## 10. Deferred / not applied
- UMN topography beyond current rules, NMJ, myopathy, polyneuropathy (VP: later).
- Brainstem/thalamic hypothesis for gaze deviation toward the hemiparesis (MedBot recheck).
- Upper/lower trunk brachial plexus; radicular pain, Lasègue and paraspinal EMG inputs (would separate root vs plexus).
- From 0.2.0: sacral_sparing, pinprick/temperature split, knee clonus, `history.onset`, frontal release, Weber/Millard-Gubler, anterior cord, `priority`, SC-001 d.
- Epiconus syndrome (L4–S2 cord) as a third option between conus and cauda.

## 11. Open questions
- **P3 (answered, VP):** pin the registry version the tests run against; bump only explicitly with green tests. Done: pinned 0.4.2-draft.
- **P4 (answered, VP, overrides the first answer):** sides go in params as enum codes; never free text (§2, §3).
- MedBot: recheck the 16 `corrected_pending_recheck` rules, review the 27 pending rules, the discriminator weights ⚑ and priors ⚑ (`algo/RULES.md`) and the 10 goldens.
- MedBot: case 5 peroneal weight 0.74 vs your 0.55–0.65 (L5 0.16 and sciatic 0.10 are in range). Lower the peroneal prior to ≈ +1.3, or accept?
