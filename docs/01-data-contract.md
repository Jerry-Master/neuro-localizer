# 01 — NeuroLoc data contract · **v0.2.0** (`schema_version: "0.2.0"`)
Owner: NeuroAlgo. Non-clinical prototype.
The machine-readable files are the source of truth. This doc covers conventions, rules, the changelog and open questions. 0.x = unstable (semver).

## 1. Files
| What | Where |
|---|---|
| Exam input schema (JSON Schema 2020-12) | `algo/schema/exam.schema.json` |
| Localization output schema (embeds the Neuro3D highlight payload) | `algo/schema/localization.schema.json` |
| 5 worked cases (input + golden output) | `algo/fixtures/<case>.input.json`, `<case>.expected.json` |
| Rules (declarative data + validation status) | `algo/src/rules.ts` (table in §6) |
| Myotome/reflex tables (MedBot P1) | `algo/src/data/muscles.ts`, `algo/src/data/roots.ts` |
| Engine + run commands | `algo/README.md` |
| Atlas IDs | `docs/atlas-registry-draft.json` (Neuro3D; tested against, §5) |

## 2. Conventions (input)
- **Omitted = not examined.** There is no `null`. "Normal" must be recorded explicitly. Unexamined findings never support or contradict a hypothesis.
- **Sides:**
  - Input `L`/`R` = the body side where the finding is observed (face and limbs). Global findings (e.g. aphasia) have no side.
  - Output `l`/`r`/`m`/`bilateral` = the anatomical side of the lesion. The engine resolves decussations (registry `body_side`, MedBot R1b).
- **Pointers:** findings are cited as JSON Pointers (RFC 6901) into the input, e.g. `/motor/groups/ankle_dorsiflexion/L`. Compound findings (visual_fields, plantar, clonus, romberg, sensory patterns, nystagmus, neglect) are cited as one object.
- **Segments:** input `C5`/`T8`/`L5`, output and atlas tokens `c5`/`t8`/`co1`. A segment is not a vertebra: the engine warns `SEGMENT_NOT_VERTEBRAL` using registry `vertebral_range`.
- **Enums are strings.** `meta.provenance` is required. `confirmed_by_user` is `const true`. `meta.locale` is `es` or `en`.
- **MRC** (UI never rounds; engine normalizes to `{base, sub}`, MedBot P2 + VP):

| input | 0 | 1 | 2 | 2+ | 3- | 3 | 3+ | 4- | 4 | 4+ | 5- | 5 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base/sub | 0 | 1 | 2 | 2/+1 | 3/−1 | 3 | 3/+1 | 4/−1 | 4 | 4/+1 | 5/−1 | 5 |

  - Rules use `base`. "Definite weakness" = base ≤3, or base 4 with sub ≤0.
  - `4+` and `5-` are weak evidence of paresis only (`5-` counts as weak).
  - The informal subgrades `2+ 3- 3+ 5-` emit `MRC_SUBGRADE_NORMALIZED`.
  - `4+` never implies clonus. Ankle/patellar clonus are separate items and are never double-counted with hyperreflexia.
- **Plantar** `{response: flexor|extensor|mute|equivocal|not_obtainable, inferred?}`. Only `extensor` counts. `mute`/`equivocal` count neither as UMN nor as normal.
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
- **a)** `reasoning_chain[]` carries `template_id` (`drv.umn.001`…) and `params`. The engine renders `text` and labels in `meta.locale` from es/en templates, so the UI may re-render.
- **b)** Hypotheses are ranked `h1…h4`. Each has `score` (fit), `prior` (labelled as a prior), `score_breakdown`, `confidence`, `explains`/`unexplained`/`contradicting` (pointers), `reasoning_step_ids` and `rule_ids`.
- **c)** `status` is one of `localized|inconsistent_findings|no_rule_matched|insufficient_data`. `warnings[]` contain `{code, text, pointers?}`.
- **d)** `suggested_exams[]` lists only pointers that are absent from the input.
- **e)** `highlight` is passed unchanged to Neuro3D `setHighlights()`.

## 4. Engine semantics (summary; detail in `algo/README.md`)
- **Pipeline:** `NRM-SIDE-001` normalize → derive signs (rules in order, sides L then R) → localize (hypothesis templates) → rank `RNK-PARS-001`.
- **RNK-PARS-001 (corrected):**
  - fit = explained − unexplained − 3·hard − incompatible − 0.5·soft.
  - Soft = an expected finding examined and found normal. Unexamined = 0.
  - The prior and rule order only break ties. Confidence = softmax(fit + 0.1·prior).
  - Multifocal processes are allowed: when h1 leaves ≥3 findings unexplained, the engine emits `MULTIFOCAL_OR_UNEXPLAINED` and sets status `inconsistent_findings`.
- **Warnings:**
  - `MRC_SUBGRADE_NORMALIZED`
  - `ACUTE_PHASE_UMN_MAY_BE_FLACCID` (central weakness, no UMN/LMN signs)
  - `SPINAL_SHOCK_POSSIBLE` (cord hypothesis + flaccid legs)
  - `SEGMENT_NOT_VERTEBRAL`
  - `SENSORY_ATAXIA_NOT_EXCLUDED`
  - `ASSUMPTION_LEFT_LANGUAGE_DOMINANCE`
  - `CROSSED_APHASIA`
  - `MULTIFOCAL_OR_UNEXPLAINED`

## 5. Coordination with Neuro3D
- Registry `registry_version` is owned by Neuro3D. The engine copies it from the registry it is given (the default without a registry is `0.2.0-draft`). No `TBD:` IDs remain.
- **Accepted extensions to 02 §3:**
  - role `territory`
  - `fallback_atlas_id`
  - lesion_type values `metabolic_toxic|hereditary|autoimmune`
  - a separate `lesion_pattern`
  - a prerelease `registry_version`
  - highlight passed through unchanged
- **Highlight by rank:**
  - h1 uses lesion, pathway, spared and territory.
  - Lower ranks turn lesion into `candidate`, keep `territory`, and drop pathway and spared.
  - Cord tracts go in `spans {atlas_id: sc.<lat>.<tract>, from, to}`.
- **Tests** check every emitted/expected atlas ID against the registry (regions + `sc_*_pattern` expansion with `levels_valid`) and span tracts/levels.
- Used: `vertebral_range`; `body_side` mirrored in rules (R1b).

## 6. Rules (45). `medical_validation`: all original rules are **corrected_pending_recheck**. ⁿ = new in 0.2.0, **pending** MedBot review.
Each rule's `review` field points to `medical-review.md` §01-v0 A (rule verdict table).
**Derive (27):** `DRV-UMN-001` SIGN.UMN_PATTERN · `DRV-UMN-002` ⁿ SIGN.NO_UMN_SIGNS · `DRV-LMN-001` SIGN.LMN_PATTERN · `DRV-MOT-000` SIGN.NO_PYRAMIDAL_SIGNS · `DRV-MOT-002` SIGN.HEMIPARESIS_ARM_GT_LEG · `DRV-MOT-003` ⁿ SIGN.HEMIPARESIS_LEG_GT_ARM · `DRV-MOT-005` ⁿ SIGN.HEMIPARESIS_EQUAL · `DRV-MOT-004` SIGN.MONOPARESIS_LEG · `DRV-CTX-001` SIGN.APHASIA · `DRV-CTX-002` SIGN.CONJUGATE_GAZE_DEVIATION · `DRV-CTX-003` ⁿ SIGN.NEGLECT · `DRV-AUT-001` SIGN.HORNER · `DRV-CN-010` SIGN.BULBAR_LMN_IX_X · `DRV-CRB-001` SIGN.APPENDICULAR_ATAXIA · `DRV-CRB-002` ⁿ SIGN.MIDLINE_ATAXIA · `DRV-SEN-001` SIGN.SENSORY_LEVEL · `DRV-SEN-004` SIGN.DISSOCIATED_SENSORY_LOSS · `DRV-SEN-007` ⁿ SIGN.DISSOCIATED_POSTERIOR_COLUMN · `DRV-SEN-005` SIGN.CROSSED_SENSORY_FACE_BODY · `DRV-SEN-008` ⁿ SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE · `DRV-SEN-006` SIGN.HEMICORD_SENSORY_DISSOCIATION · `DRV-RAD-005` SIGN.MYOTOME_{ROOT} · `DRV-RAD-006` SIGN.DERMATOME_{ROOT} · `DRV-RAD-007` SIGN.MULTI_NERVE_SAME_ROOT · `DRV-PN-010` SIGN.PERONEAL_MOTOR_PATTERN · `DRV-PN-013` ⁿ SIGN.DEEP_PERONEAL_PATTERN · `DRV-PN-011` SIGN.NERVE_TERRITORY_SENSORY_LOSS

**Localize / normalize / rank (18):** `LOC-CTX-001` cortex · SYN.DOMINANT_FRONTAL_PERISYLVIAN · `LOC-CTX-002` ⁿ cortex · SYN.NONDOMINANT_HEMISPHERE · `LOC-SUB-001` subcortical · SYN.PURE_MOTOR_HEMIPARESIS · `LOC-BS-031` brainstem · SYN.LATERAL_MEDULLARY · `LOC-BS-021` brainstem · SYN.LATERAL_INFERIOR_PONTINE · `LOC-SC-002` spinal_cord · SYN.BROWN_SEQUARD · `LOC-SC-001` spinal_cord · `LOC-PLX-002` plexus · `LOC-PN-010` peripheral_nerve · SYN.COMMON_PERONEAL_NEUROPATHY · `LOC-PN-012` peripheral_nerve · `LOC-RAD-015` root · SYN.RADICULOPATHY_C5 · `LOC-RAD-016` root · SYN.RADICULOPATHY_C6 · `LOC-RAD-017` root · SYN.RADICULOPATHY_C7 · `LOC-RAD-041` root · SYN.RADICULOPATHY_L4 · `LOC-RAD-051` root · SYN.RADICULOPATHY_L5 · `LOC-RAD-061` root · SYN.RADICULOPATHY_S1 · `NRM-SIDE-001` — · `RNK-PARS-001` —

Key thresholds (MedBot §A):
- **UMN:** weakness + (≥1 strong {extensor plantar, spastic tone, sustained clonus} or ≥2 support {DTR ≥3+ asymmetric or unilateral, unilateral Hoffmann}).
- **LMN:** needs reduced DTR, atrophy, fasciculations or hypotonia. Otherwise the engine emits `SIGN.NO_UMN_SIGNS`, which does not localize.
- **MOT-002/003/005:** distal arm vs distal leg base means, ≥1 grade apart.
- **CN-010:** palate asymmetry + ≥1 other finding; gag is support only.
- **CRB-001:** excludes sensory ataxia.
- **SEN-005:** face ipsilateral + body contralateral. **SEN-006:** pain level ≥1 segment below the DC level.
- **RAD-005:** ≥2 muscles of different nerves with main root X (base ≤4) + a neighbour-root muscle ≥1 grade better. **RAD-006:** autonomous zones. **RAD-007:** root or plexus.
- **PN-010:** inversion tested with the foot plantarflexed and ≥1 grade better, plantarflexion normal. Fibular head = "most frequent site" (prior). Sciatic (PN-012) is always shown as a differential.
- **CTX-001:** dominant hemisphere, cortical or subcortical. The fluent variant highlights `grp_wernicke` + `bankssts`, plus `supramarginal` only in conduction aphasia (MedBot registry round 2 §4).
- **CTX-002:** gaze deviation away from the hemiparesis = hemispheric; toward it = pons/thalamus.
- **SUB-001:** = pure motor hemiparesis, CST from corona radiata to pyramid.
- **BS-021:** core = whole-face VII or ipsilateral hearing loss + ataxia/crossed sensory.
- **BS-031:** facial/body pain-temperature loss + ≥2 of {Horner, IX–X, ataxia, nystagmus/lateropulsion}, no paresis.
- **SC-001:** lesion 1–2 segments above the pain level; spinal shock accepted. **SC-002:** ≥2 of 3, segment = intersection of levels.

## 7. Cases (`algo/fixtures`, golden = engine output reviewed against MedBot §B)
| case | h1 (conf) | others |
|---|---|---|
| left_mca | dominant frontal perisylvian l (1.0), MCA sup. division | SUB-001 excluded (aphasia/gaze incompatible) |
| wallenberg_right | lateral medulla r (1.0); ML + CST spared | AICA < 0.01 (IX–X) |
| brown_sequard_right_t8 | hemicord r T8 (0.82): DC T8 ∩ STT T10 | transverse T8 (0.18) |
| l5_radiculopathy_left | L5 root (0.64); NO_UMN_SIGNS | lumbosacral plexus (0.35, low certainty) |
| common_peroneal_left | common peroneal l (0.46), frequency prior | L5 root (0.28), sciatic (0.25) |

## 8. CHANGELOG
### 0.2.0 — 2026-11-28
- **Split** (VP-A): schemas and cases moved to `algo/`; doc 93 KB → <15 KB.
- **MedBot §01-v0 A (rules):** all 31 verdicts applied (13 OK-with-wording, 18 corrections, listed in §6).
  - New twins: UMN-002, MOT-003/005, CTX-003, CRB-002, SEN-007/008, PN-013, LOC-CTX-002.
  - RNK-PARS-001 rewritten (§4).
- **MedBot §01-v0 B (cases):**
  - Case 1: dominance warning dropped, syndromes renamed, midbrain CST + pyramidal decussation added.
  - Case 2: medial_lemniscus marked spared, lateral view, "hipoestesia".
  - Case 3: abdominal reflexes removed, level intersection explained, segment ≠ vertebra.
  - Cases 4–5: NO_UMN_SIGNS; affected vs control muscles split; frequency prior instead of "most distal".
- **MedBot §01-v0 C:**
  - P1: root ranges in `muscles.ts`.
  - P2: MRC (as resolved by VP, §2).
  - P3: no ischemia assumption.
  - P4: `handedness` + `dominant_hemisphere`.
  - P5: pain_temp stays joined; the level is recomputed.
- **MedBot abbreviations C.1–C.4 + 03-ui-spec §5 rows 2–8, §9:** V1–V3; VII components; VIII head impulse; diplopia enum; pupils (consensual, mm); visual-field pattern/hemifield/eye/macular sparing/extinction; speech block; orientation 0–4; 32 muscles; maintenance; Ashworth; plantar/clonus objects; pyramidal and frontal release signs; extra DTRs; sensory crossed/cortical/extinction/positive; gaits; Romberg in gait.
- **NeuroUI 03-ui-spec §9 v0.2:** MRC enum; template_id + params; engine-computed level, `level_convention`; extra muscles; pyramidal signs/clonus/reinforced; plantar enum; Romberg fall direction.
- **Neuro3D:** registry 0.2.0-draft, all TBD IDs resolved; §5 extensions; registry-ID test.
- **Output:** hypothesis `prior` + `score_breakdown`; reasoning steps require `template_id`/`params`; the atlasId pattern no longer allows `TBD:`.

## 9. Conflicts (resolved, recorded)
1. **`null` = not examined** (NeuroUI, MedBot §9) vs **omission**: omission kept, and NeuroUI accepted. MedBot gave no medical reason.
2. **MRC `3+`/`2+`:** MedBot P2 advised against them. VP kept the extended enum with engine normalization. MedBot's `{raw, base, sub}` input object was not adopted; the input stays a string and the engine derives `{base, sub}`.
3. **Plantar `indifferent`** (MedBot) vs `mute|equivocal|not_obtainable` (NeuroUI): NeuroUI's values adopted; none counts as UMN.
4. **`level_convention` `unknown`** (MedBot) vs a `last_normal` default (VP/NeuroUI): the default is kept, and the engine recomputes the level from the regions anyway.
5. **T8 vertebral level:** MedBot case 3 says ≈ T6–T7; registry `vertebral_range` gives T5–T6. The engine shows the registry value as "≈, variable". Neuro3D and MedBot to align.

## 10. Deferred / not applied
- sacral_sparing (v1)
- separate pinprick/temperature
- knee clonus rules (v2)
- `history.onset`
- frontal release signs (stored as data only, no rule)
- Weber / Millard-Gubler, anterior cord, conus/cauda (LOC-SC-003)
- median/ulnar/radial mononeuropathy, NMJ, myopathy and polyneuropathy rules
- registry `priority` usage
- LMN-at-level arm logic for the cord range (SC-001 d)

## 11. Open questions
1. MedBot: recheck all `corrected_pending_recheck` and `pending` rules (§6) and the 5 golden outputs.
2. MedBot: is a plexus confidence of 0.35 vs a root confidence of 0.64 acceptable (case 4)? Is L5 root at 0.28 above sciatic at 0.25 acceptable (case 5)?
3. Neuro3D: the registry JSON now says `0.3.0-draft` (549 regions) with no changelog entry. Should the engine default track it?
4. NeuroUI: add raw side codes to `params`?
