# NeuroLoc v3 — plan toward production readiness

Status: implemented in branch `v3-production`. Verified locally: engine 240/240, UI 81/81, typechecks, build, e2e 24/24 on Chromium (QA `critical.spec.ts` + new `v3.spec.ts`). WebKit projects run in GitHub Actions (`ci.yml`) once the branch is pushed. Still **not for clinical use**: see "What remains before clinical use" at the end.

## 0. Baseline measured before any change

| Check | Result |
|---|---|
| Engine tests (`algo`, node:test) | 223 / 223 |
| UI tests (`ui`, vitest) | 73 / 73 |
| Typecheck app + e2e | clean |
| QA e2e `critical.spec.ts`, Chromium (Pixel 7 + Desktop Chrome) | 14 / 14 |
| QA e2e, WebKit (iPhone 15 + Desktop Safari) | not runnable in the dev sandbox (Playwright CDN blocked) → run in GitHub Actions |

Coverage audit (`algo/scratch/coverage.ts`): the engine was run on **26,925 exams** (10 fixtures + every single-sign exam + 2-sign combinations from the battery) and every highlighted `atlas_id` was resolved against the meshes actually shipped in `viewer3d/public/assets`.

- Only **2,561 / 26,925 (9.5 %)** results had their main lesion drawable in 3D.
- Never drawable: nerve roots (C5–S1), cerebellar hemispheres, internal capsule, optic nerve / chiasm / radiation, olfactory nerve, cauda equina, plexus, every peripheral nerve, thalamus and basal ganglia. The `deep` and `pns` layers had `url: null`.
- **21,738 / 26,925 (81 %)** results were `low_confidence` (only coarse hypotheses).

## 1. Issues → root cause → fix

### 1.1 Parts missing from the 3D atlas
Root cause: two whole layers (`deep`, `pns`) had no mesh, so `Registry.resolve` returned `layer_unavailable` and the viewer showed a notice instead of the lesion.

Fix:
- **`deep.glb`** built from BodyParts3D 4.0 (same source, licence and affine ICP registration to fsaverage already used for the vessels): thalamus, caudate, putamen, globus pallidus, internal capsule (split into anterior limb / genu / posterior limb along its antero-posterior axis), cerebellum (split into left / right hemisphere and vermis), lateral geniculate body, optic nerve, chiasm and tracts. The optic radiation (Meyer loop + parietal fibres) and corona radiata are generated as schematic tubes between atlas landmarks. Script: `viewer3d/pipeline/build_deep.py`.
- **`pns.glb`** generated procedurally (`viewer3d/pipeline/build_pns.py`): ventral/dorsal roots C1–S5 leaving each cord segment of `spinal.glb`, the cauda equina, brachial plexus (roots → trunks → cords), lumbosacral plexus and the named limb nerves on a schematic body in anatomical position (with sub-regions for entrapment sites: carpal tunnel, cubital tunnel, Guyon canal, spiral groove, fibular head). A faint body silhouette gives context. Every region is flagged `fidelity: schematic` and the viewer says so.
- A coverage test (`algo/test/atlas-coverage.test.ts`) fails CI if any atlas id emitted by the engine for the fixtures and the battery has no renderable mesh or ancestor.

### 1.2 3D hard to navigate; no way to separate structures
Fix (viewer3d + ui):
- **Exploded view** ("Separar"): a slider moves structure groups apart along their direction from the brain centre (cortical lobes per hemisphere, cerebellum, brainstem, deep nuclei, cord, nerves), like 3D-brain teaching apps. Positions are updated on the CPU so picking, framing and isolate keep working.
- **Slice plane** (sagittal / coronal / axial) to look inside without hiding layers.
- **View presets** always reachable in full screen (L, R, anterior, posterior, superior, inferior) + "fit all".
- **Structure tree**: per-system and per-structure show / hide, with search.
- Keyboard: arrows rotate, +/- zoom, 0 recentre, F fit.

### 1.3 Clicking a structure highlights something unhelpful
Root cause: a tap picked one tiny region (e.g. one level of one tract) and only lightened it; there was no clinical information.
Fix:
- A tap selects the **functional unit** (e.g. the whole left lateral corticospinal tract, or the whole pathway from motor cortex to the cord) and outlines it; the rest dims.
- An **inspector card** says: name, system, fidelity (atlas vs schematic), its role in the current result (lesion / candidate / pathway / spared, which hypothesis), which of *this patient's* findings it explains, and what a lesion there typically produces. Actions: centre, isolate, hide, show whole pathway.

### 1.4 The doctor cannot validate the algorithm
Fix:
- **Per-case decision graph** ("Cómo se ha llegado"): findings → derived signs → hypotheses → ranking, drawn as a layered graph; each hypothesis node shows explained / unexplained / contradicting findings and the score breakdown in plain words.
- **"Why not X?"**: a rule trace (`traceRules`) evaluates *every* localization rule against the exam and shows, for the rules that did not fire, which condition failed.
- **Rule review page** (`revision.html`): the full rule base rendered as decision trees (ALL / ANY / AT LEAST n / NOT over findings, signs and named predicates), with explains, contradictions, discriminators, priors and validation status. A clinician can mark each rule *agree / objection* with a comment; the review is saved locally and exported as JSON/CSV for the engineering team.

### 1.5 Localization often too uncertain
Fix (engine, additive):
- **Certainty ladder** (`summary`): probabilities of the ranked hypotheses are aggregated up the hierarchy (system → level → side → structure). The result states the most specific statement that reaches 70 % (e.g. "left cervical root, C6 most likely") instead of only "uncertain".
- **Next best exam** (`nextExams()`): for the competing hypotheses, the engine simulates the unexamined findings that discriminate them (abnormal vs normal) and ranks them by the expected gain in localization specificity (depth of the confident ladder step + weight of the top structure), with "if abnormal → …, if normal → …". This turns "uncertain" into a concrete next step.

### 1.6 Several lesions shown as one or as "uncertain"
Root cause: ranking only compared single hypotheses; ≥ 3 unexplained findings only produced a warning.
Fix (engine): a **multifocal search** combines 2–3 fired hypotheses at distinct sites that together explain the findings, with parsimony (each extra lesion costs a fixed penalty) and cross-explanation (a finding incompatible with lesion A but explained by lesion B no longer counts against the pair). If the best combination beats the best single lesion by a margin it is returned in `multifocal`, the status becomes `multifocal`, and the 3D view paints every lesion with its own label. New golden fixtures cover multi-lesion cases; the 10 original goldens are unchanged except for the additive fields.

## 2. Contract changes
Localization schema **0.3.0** (additive over 0.2.2): `multifocal`, `summary`, status `multifocal`. Separate engine exports (not in the `localize` output, so the result never waits for them): `nextExams(exam)` and `traceRules(exam)`. New meshes for the registry's `deep` and `pns` regions.

## 3. Quality gates
- New unit tests: multifocal, summary, next exams, rule trace, atlas coverage, explode/inspector logic.
- New e2e spec `ui/e2e/v3.spec.ts` (QA's `critical.spec.ts` untouched): multi-lesion case shows two lesions, decision graph opens, inspector after a tap, exploded view, rule review page loads; same console/HTTP-error and technical-leak guards.
- CI: the same `e2e` job now also runs on pull requests and on non-`main` branches (no deploy), so WebKit is verified before anything reaches `main`.

## 4. What remains before clinical use
- Clinical validation of the new multifocal / certainty logic and of every rule marked `pending` (the review page exists to do this).
- Prospective evaluation on real, adjudicated cases (sensitivity / top-k accuracy per level).
- Replace schematic PNS geometry with a registered anatomical source.
- Regulatory path (EU MDR software as a medical device, likely class IIa; IEC 62304, ISO 14971 risk file), audit log, authentication, data protection review.

## 5. Release 0.4.0 (first deployment, 2026-11-29) — status and what is left

**Published at** https://neurospot.es/ (GitHub Pages, custom domain). The build uses a relative base (`./`, routing is hash-based), so the same artifact also works at https://jerry-master.github.io/neuro-localizer/ while DNS propagates. Note: once the custom domain is set in *Settings → Pages*, GitHub redirects the `github.io` address to it; to keep the old address alive until DNS has propagated, remove the domain there temporarily (the code needs no change either way). `BASE_PATH=/x/` forces an absolute base if ever needed.

**Done in 0.4.0**
- Engine: open-world softmax with a «no lo sé» term, status `undetermined`, `unknown_mass`; synthetic calibration bench (T 0.75, null key 2; ECE 0.056, Brier 0.078). New rules and 30 new example cases (45 visible, grouped: cortex · brainstem · cord · PNS · multifocal).
- UI: grouped examples, «No puedo localizar con seguridad» state, review window (Cota) merged.
- Viewer: «Vía completa» isolated, traced and toured station by station; pathways corticospinal, corticobulbar, dorsal column, spinothalamic, trigeminal, horizontal gaze, oculosympathetic, rubrospinal, vestibulospinal, visual, peripheral nerves.
- Atlas (registry 0.4.3-draft, see `docs/registry-changelog.md`): VPL/VPM/subthalamic/medial geniculate from Allen; spinal trigeminal tract from Z-Anatomy; anchored schematics for locus coeruleus, PPRF, riMLF, medullary MLF, trigeminal nuclei, gracile/cuneate, descending sympathetic, corticobulbar, ventral trigeminothalamic, cranial nerve fascicles, decussations, raphe, area postrema; IML column (T1–L2). Deep layer re-registered to Allen (it sat ~15–20 mm low).

**Left for a next session (known, not blocking the demo)**
- Clinical review of all new rules, priors, calibration and the schematic structure positions (`docs/medical-review.md`, «PENDIENTE DE REVISIÓN CLÍNICA HUMANA»). Calibration is synthetic, not clinical.
- Vessel layer (`build_vessels.py`) is still aligned only to the cortical surface: deep arteries near the brainstem (basilar, vertebral) may be offset like the deep layer was; apply a depth-weighted version of the Allen refinement.
- Registry ids still without geometry: pontine nuclei, SCP and trochlear decussations, descending sympathetic in the cord (C1–T1), anterior spinothalamic, dorsal spinocerebellar, sacral parasympathetic/Onuf S3–S4. They fall back to their parent.
- Z-Anatomy/ONA brainstem nuclei are narrower than MNI (e.g. olive at x≈7 mm): schematics anchored to them inherit this.
- Viewer polish: a schematic/atlas badge per structure from the registry `fidelity` instead of the regex in `anatomy.ts:isSchematic`; station names for multi-piece stations.
- E2E: the whole-neuraxis WebGL tests are slow on CI software rendering (`test.slow()` in `pathway.spec.ts` and the review test); consider a lighter LOD in CI.
