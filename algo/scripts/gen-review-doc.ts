// Generate algo/REVIEW-FOR-AI.md: a STANDALONE document with every rule of the engine, for review by an AI model
// (non-physician) that flags suspected clinical errors before the human doctors look at them.
// Run: npm run docs (or node scripts/gen-review-doc.ts). Output is git-ignored: generate it when a reviewer needs it.
import { writeFileSync, readdirSync, readFileSync } from "node:fs";
import { RULES, DERIVE, RANK_RULE, MUSCLES, DTR, localize } from "../src/index.ts";
import { DISCRIMINATORS } from "../src/discriminators.ts";
import { RADIC_ROOTS } from "../src/data/roots.ts";
import { RULESET_VERSION, ENGINE_VERSION, COARSE_CAP, COARSE_APPENDED, TESTED_REGISTRY_VERSION } from "../src/engine.ts";
import { MF_PARSIMONY, MF_MARGIN, MF_MAX_LESIONS } from "../src/multifocal.ts";
import { loadRuleCitations, ROOT as REPO } from "./evidence-lib.ts";

const ROOT = REPO + "algo/";
const load = (rel: string): any => JSON.parse(readFileSync(ROOT + rel, "utf8"));

// ---------------------------------------------------------------- citations (evidence/rules/<ID>.json)
const CITES = loadRuleCitations();
const citeMd = (id: string): string => {
  const c = CITES[id];
  if (!c) return "- Evidence: none — no file `evidence/rules/" + id + ".json` yet (no cited source).";
  const L = [`- Evidence (\`evidence/rules/${id}.json\`): **${c.verdict.toUpperCase()}** — ${c.claim}`];
  for (const s of c.sources) L.push(`  - ${s.ref}${s.page ? `, p. ${s.page}` : ""} ${s.section ? `, ${s.section}` : ""} (${s.type}, ${s.stance})${s.url ? ` <${s.url}>` : ""}: ${s.says}${s.resolution ? ` [${s.resolution}]` : ""}`);
  if (c.notes) L.push(`  - Notes: ${c.notes.replace(/\s+/g, " ")}`);
  return L.join("\n");
};

type Cond = any;
const q = (v: unknown): string => (typeof v === "string" ? v : JSON.stringify(v));
const argStr = (a: Record<string, unknown> | undefined): string =>
  a ? Object.entries(a).map(([k, v]) => `${k}=${Array.isArray(v) ? "[" + v.map(q).join(", ") + "]" : q(v)}`).join("; ") : "";

/** Condition tree → readable pseudo-text (inline if short, else indented). */
const cond = (c: Cond, ind = 0): string => {
  const pad = "  ".repeat(ind);
  const inline = (x: Cond): string => {
    if ("all" in x) return "(" + x.all.map(inline).join(" AND ") + ")";
    if ("any" in x) return "(" + x.any.map(inline).join(" OR ") + ")";
    if ("atLeast" in x) return `AT_LEAST_${x.atLeast}_OF(` + x.of.map(inline).join(", ") + ")";
    if ("not" in x) return "NOT " + inline(x.not);
    if ("val" in x) return `exam[${x.val}] ∈ {${x.in.map(q).join(", ")}}`;
    if ("sign" in x) return `sign ${x.sign}${x.side && x.side !== "S" ? ` (side ${x.side === "O" ? "OPPOSITE" : "ANY"})` : ""}`;
    return `${x.fn}(${argStr(x.args)})`;
  };
  const s = inline(c);
  if (s.length <= 150) return s;
  if ("all" in c || "any" in c) {
    const op = "all" in c ? "AND" : "OR", xs: Cond[] = c.all ?? c.any;
    const wrap = (x: Cond) => { const t = cond(x, ind + 1).trimStart(); return t.includes("\n") ? "(" + t + "\n" + pad + "  )" : t; };
    return xs.map((x, i) => `${pad}${i ? op + " " : "   "}${wrap(x)}`).join("\n");
  }
  if ("atLeast" in c) return `${pad}AT_LEAST ${c.atLeast} OF:\n` + c.of.map((x: Cond) => cond(x, ind + 1)).join("\n");
  if ("not" in c) return `${pad}NOT\n` + cond(c.not, ind + 1);
  return pad + s;
};
const block = (c: Cond): string => { const s = cond(c); return s.includes("\n") ? "\n```\n" + s + "\n```" : " `" + s + "`"; };

// ---------------------------------------------------------------- predicate glossary (plain language, derived from predicates.ts)
const GLOSSARY: Record<string, string> = {
  umn: "Upper-motor-neuron (UMN) pattern on body side S. Needs weakness on S (any grade ≤4+/5−-or-worse in an arm/leg group; if only 4+/5− weakness, a STRONG sign is mandatory) AND (≥1 STRONG sign OR ≥2 SUPPORT signs). STRONG = extensor plantar | spastic tone | sustained clonus. SUPPORT = hyperreflexia (DTR ≥3+ and ≥1 grade above the examined contralateral, or 4+) | unilateral Hoffmann | Chaddock/Oppenheim/Gordon present. Clonus and hyperreflexia count as ONE evidence group.",
  noUmn: "Definite weakness on S, plantar examined and flexor, and no UMN pattern on S.",
  lmn: "Lower-motor-neuron (LMN) pattern on S: DEFINITE weakness (MRC ≤4−) on S, no UMN pattern, AND ≥1 of {a reliable DTR of the weak limb is 0, or ≥1 grade below the examined contralateral (or ≤1+ if contralateral not examined), atrophy present, fasciculations present}. Hypotonia only supports (never sufficient). Medial hamstring and tibialis posterior reflexes are low-reliability and ignored.",
  noPyramidal: "Both arms and both legs examined and all 5/5, both plantars flexor, no spasticity, no sustained clonus. (Does not prove the tract is intact.)",
  hemiparesis: "mode=arm_gt_leg: arm distal mean MRC ≥1 grade lower than leg distal mean, definite arm weakness, plus (any leg weakness OR weak lower face OR UMN pattern). mode=leg_gt_arm: both limbs definitely weak and leg mean ≥1 grade lower. mode=equal: both limbs definitely weak and means within <1 grade. Distal groups only for the means.",
  monoLeg: "Definite weakness in one leg; both arms and the other leg examined and normal.",
  aphasia: "mental_status.language.aphasia_type is present and not 'none'.",
  gaze: "Conjugate gaze deviation to L or R (and, if a horizontal gaze palsy was examined, it must be toward the opposite side or none).",
  gazeRel: "Gaze deviation relative to body side S: rel=toward → deviated toward S; rel=away → deviated toward the side opposite S.",
  neglect: "Neglect side = S (mental_status.neglect) OR sensory extinction present on S.",
  horner: "Partial ptosis AND miotic pupil on S, with no CN III palsy on S.",
  bulbar: "Palate asymmetry (weak palate on S and/or uvula deviated away from S) AND (dysphagia or dysphonia present, OR both weak palate and deviated uvula). Reduced gag is support only.",
  ataxia: "≥2 appendicular coordination tests abnormal on S (finger-nose dysmetria/intention tremor, heel-shin ataxic, rapid alternating dysdiadochokinesia, rebound impaired), all examined strength groups on S ≥4 (base), and vibration/proprioception not abnormal.",
  midlineAtaxia: "Truncal ataxia present and no appendicular ataxia sign.",
  level: "A sensory level exists (any modality, any side unless side given). Levels are stored as FIRST ABNORMAL segment; input levels given as 'last normal' (ASIA default) are shifted +1. If no level is given it is computed from dermatome regions: rostral-most abnormal dermatome with all examined caudal dermatomes abnormal, ≥2 abnormal and ≥1 normal rostral.",
  dissocStt: "Pain/temperature abnormal while vibration and proprioception are both normal.",
  dissocDc: "Vibration and/or proprioception abnormal while pain/temperature is normal.",
  crossed: "Facial pain/temperature loss (V1–V3) on S AND body pain/temperature pattern (hemibody/crossed, not including face) on the opposite side.",
  sameSideHemi: "Face and body pain/temperature loss on the same side S (or a hemibody pattern including the face).",
  hemicord: "Posterior-column (vibration/proprioception) level on S and pain/temperature level on the opposite side, the latter ≥1 segment more caudal.",
  myotome: "(per root X, side S) ≥2 weak muscles (MRC ≤4) of DIFFERENT nerves whose main root is X, ≥1 definitely weak, and ≥1 muscle of an adjacent root (X±1) at least 1 grade better and not weak; no UMN pattern on S.",
  dermatome: "(per root X, side S) the ONLY abnormal dermatome on side S (any modality) is X.",
  multiNerve: "Weak muscles (MRC ≤4) of ≥2 distinct nerves (sciatic ignored when its branches are present) that share ≥1 common root; no UMN pattern on S.",
  mainRootWeak: "Muscles whose MAIN root is X: ≥1 definitely weak and ≥ half of the examined ones weak.",
  rootListedWeak: "Weak muscles (MRC ≤4) whose root range includes X: ≥2 muscles from ≥2 nerves.",
  multiNerveThisRoot: "multiNerve holds and the shared roots include X.",
  mainRootSpared: "≥1 muscle with main root X examined and not weak (expected finding absent → used as a soft contradiction).",
  rootReflexNormal: "A listed reflex of root X examined and exactly 2+ on S.",
  peroneal: "Dorsiflexion, hallux extension and eversion all ≤4; inversion ≥4 and ≥1 grade better than dorsiflexion; plantarflexion examined and normal.",
  deepPeroneal: "Dorsiflexion and hallux extension weak (≤4); eversion examined and normal.",
  territoryLoss: "All abnormal sensory regions on S are peripheral-nerve territories (names starting 'n.'), none dermatomal.",
  legNormal: "Leg examined (≥1 group) all normal and plantar not extensor.",
  weakIn: "Weakness (default: definite) in the listed groups/limb on S, at least `min` groups.",
  flaccid: "Weakness in the limb on S plus reduced tone or areflexia (DTR 0) in that limb (spinal/cerebral shock pattern).",
  mus: "Muscle-group state on S: is=weak (any weakness incl. 4+/5−) | definite (≤4−) | normal (examined and not weak). `groups` with min=N (default 1) or all=true.",
  musBetter: "Group examined and ≥`by` (default 1) grades better than EVERY weak examined reference group in `than` (relative sparing).",
  dtrIs: "Reflex state on S: reduced = 0, or ≥1 grade below examined contralateral, or ≤1+ if contralateral not examined; normal = exactly 2+; brisk = ≥3+.",
  sensIs: "Sensory regions listed (any modality) on S: abnormal = ≥1 region abnormal; normal = ≥1 region examined and none abnormal.",
  sensoryDeficit: "Any sensory deficit on body side S (region abnormal, or hemibody/crossed pattern on S).",
  legSymmetry: "is=symmetric: both legs weak, no group differing ≥2 grades, summed MRC deficit within 1 grade (or 25%). is=asymmetric: only one leg weak, or ≥2 groups differing ≥2 grades, or deficit gap ≥ max(3, 50%).",
  saddle: "Saddle (S3–S5) sensory loss (pattern or sacral dermatomes, either side).",
  sphincter: "Reduced/absent anal tone or voluntary contraction, bladder retention/overflow, bowel incontinence, or reduced/absent anal or bulbocavernosus reflex.",
  hemibodyDc: "hemibody pattern limited to vibration/position, face not included, on the given side.",
  dermatomesOnly: "the bilateral distal sensory loss is recorded only as root dermatomes.",
  polyradicular: "LMN leg weakness (definite) on muscles whose main roots span ≥3 segments (first-to-last index ≥2), no UMN pattern.",
  dominantIs: "The hemisphere on side `side` is the language-dominant one (explicit dominant_hemisphere, else handedness; default LEFT dominant).",
  callosalApraxia: "Ideomotor apraxia confined to the non-dominant hand and no ideational apraxia.",
  anyVal: "Any listed exam pointer ({S}/{O} substituted) has one of the listed values.",
  sacralLevel: "A computed/input sensory level at S1 or more caudal.",
  moreAffected: "Side S is the more affected leg (summed MRC deficit; tie → L).",
  abn: "Coarse matcher: ≥`min` (default 1) ABNORMAL findings whose pointer matches any item glob (and allowed values/object fields), excluding `exclude` globs.",
  patternSpan: "A sensory 'suspended' pattern exists; gives span from/to (default C5–T1).",
  bilatUmn: "UMN evidence on BOTH sides (extensor plantar, sustained clonus, spasticity, Hoffmann, DTR ≥3+) with ≥1 non-reflex (strong) sign somewhere; symmetric hyperreflexia alone is not enough.",
  armsGtLegs: "Both arms definitely weak and distal arm mean ≥1 grade lower than distal leg mean, on both sides.",
  centralSpan: "Always true: span from the suspended pattern if given, else C5–T1.",
  areflexia: "≥`min` (default 4) reliable reflexes reduced (0 or 1+), on both sides.",
  proximalSym: "Bilateral definite proximal weakness with distal muscles normal or ≥1 grade better.",
  distalSensoryBilateral: "Stocking/stocking-glove pattern, or distal leg territories abnormal on BOTH sides.",
  rigidity: "Lead-pipe or cogwheel rigidity on S.",
  alsPattern: "LMN signs (atrophy/fasciculations) in ≥2 of {bulbar, arms, legs} AND UMN evidence somewhere (brisk jaw jerk, spastic/mixed dysarthria, UMN signs in a limb).",
};

// ---------------------------------------------------------------- rule rendering
const SEV: Record<string, string> = { hard: "HARD (−3 each)", incompatible: "INCOMPATIBLE (−1 per abnormal finding it cites)", soft: "SOFT (−0.5)" };
const status = (v: string) => (v === "approved" ? "APPROVED-BY-DOCTOR" : v === "corrected_pending_recheck" ? "CORRECTED-AWAITING-RECHECK" : "PENDING-NO-DOCTOR-REVIEW");

const deriveMd = (r: any): string => [
  `### ${r.id} → sign \`${r.code}\`  [${status(r.validation)}]`,
  `- Evaluated: ${r.forEach === "none" ? "once" : r.forEach === "side" ? "once per body side S ∈ {L,R}" : "once per side S and per root"}. Sign is about body side: ${r.bodySide === "S" ? "S" : r.bodySide === "O" ? "OPPOSITE of S" : "none/global"}.`,
  `- Fires when:${block(r.when)}`,
  `- Clinical text (es): ${r.text.es}`,
  citeMd(r.id),
].join("\n");

const locMd = (r: any): string => {
  const h = r.hyp;
  const L = [
    `### ${r.id}  [${status(r.validation)}]${r.coarse ? "  (COARSE fallback rule)" : ""}`,
    `- Evaluated: ${r.forEach === "side" ? "once per body side S ∈ {L,R} (S = side of the body findings)" : "once (no side binding)"}${r.root ? `; root = ${r.root}` : ""}.`,
    `- Fires when:${block(r.when)}`,
    `- Clinical text (es): ${r.text.es}`,
    `- Hypothesis: level=\`${h.level}${h.sublevel ? "/" + h.sublevel : ""}\`; lesion side=${h.lesionSide}${h.lesionSide === "ipsi" ? " (same side as S)" : h.lesionSide === "contra" ? " (OPPOSITE of S)" : ""}; structure=\`${h.structure.atlas_id || "—"}\` “${h.structure.es}”; prior=${h.prior}${h.cap !== undefined ? `; confidence cap=${h.cap}` : ""}${h.span ? `; span=${JSON.stringify(h.span)}` : ""}; pattern=${h.lesion_pattern}${h.syndrome ? `; syndrome=“${h.syndrome.es}”` : ""}${h.territory ? `; vascular territory=\`${h.territory.atlas_id}\`` : ""}.`,
    `- Explains (exam pointer globs; abnormal findings matching these count as explained): ${h.explains.length ? h.explains.map((g: string) => "`" + g + "`").join(", ") : "—"}`,
  ];
  if (h.contradicts.length) {
    L.push("- Contradicted by:");
    for (const c of h.contradicts) L.push(`  - ${SEV[c.kind]}${c.perFinding ? ", per finding" : ""} if:${block(c.when).replace(/\n/g, "\n  ")}`);
  }
  if (h.discriminators?.length) L.push(`- Discriminators (weight added to fit; + supports, − against): ${h.discriminators.map((d: any) => `${d.id.replace("DSC-", "")} ${d.weight > 0 ? "+" : ""}${d.weight}`).join(", ")}`);
  for (const v of r.variants ?? []) L.push(`- Variant: when${block(v.when).replace(/\n/g, "\n  ")} → overrides ${Object.keys(v.set).join(", ")}${v.set.structure ? ` (structure \`${v.set.structure.atlas_id}\` “${v.set.structure.es}”)` : ""}${v.set.prior !== undefined ? ` prior=${v.set.prior}` : ""}${v.set.lesionSide ? ` lesion side=${v.set.lesionSide}` : ""}${v.set.level ? ` level=${v.set.level}` : ""}`);
  L.push(citeMd(r.id));
  return L.join("\n");
};

// ---------------------------------------------------------------- golden cases
const casesDir = ROOT + "fixtures";
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(d + "/" + e.name) : e.name.endsWith(".input.json") ? [d + "/" + e.name] : []);
const REGISTRY = load("../docs/atlas-registry-draft.json");
const caseRows = walk(casesDir).sort().map((f) => {
  const out = localize(JSON.parse(readFileSync(f, "utf8")), { registry: REGISTRY });
  const h = out.hypotheses?.[0];
  return `| ${f.replace(casesDir + "/", "").replace(".input.json", "")} | ${out.status} | ${h ? `${h.level}${h.sublevel ? "/" + h.sublevel : ""} · ${h.side} · ${h.structure.label} · ${h.rule_ids[0]} · conf ${h.confidence}` : "—"} |`;
});

// ---------------------------------------------------------------- assemble
const derive = (RULES as any[]).filter((r) => r.stage === "derive");
const loc = (RULES as any[]).filter((r) => r.stage === "localize");
const specific = loc.filter((r) => !r.coarse), coarse = loc.filter((r) => r.coarse);
const counts = (rs: any[]) => ["approved", "corrected_pending_recheck", "pending"].map((v) => `${rs.filter((r) => r.validation === v).length} ${v}`).join(", ");
const W = RANK_RULE.weights;

const out = `# NeuroLoc / neurospot — complete rule set for AI review (ruleset ${RULESET_VERSION}, engine ${ENGINE_VERSION})

> Standalone document. You do not need the source code. Generated by \`algo/scripts/gen-review-doc.ts\` (\`npm run docs\`) from the rule tables — never edit by hand.
> **PROTOTYPE, NOT FOR CLINICAL USE.**

## 0. Your task

You are a reviewer **who is not a physician**. Your job is to reduce the workload of the neurologists who will validate this system: find rules that are *probably wrong* so they are fixed **before** a doctor sees them. Do not try to be the final authority; flag, explain, and propose a fix. Be explicit about confidence.

The system takes a structured neurological **exam only (no history)** and returns ranked hypotheses of **where in the nervous system the lesion is** (anatomical localization: cortex, subcortical, brainstem, cerebellum, spinal cord, root, plexus, peripheral nerve, NMJ, muscle). It is deterministic and rule-based; every rule below is the complete logic.

### What to check, in priority order
1. **Anatomical/physiological correctness**: is the condition → structure mapping what standard neuroanatomy says (decussations, laterality, tract course, root/nerve supply, dermatomes/myotomes, vascular territories)? Pay special attention to **laterality** (\`ipsi\`/\`contra\`, \`S\` vs \`O\`) — the most error-prone item: crossed vs uncrossed pathways (corticospinal crosses at the pyramidal decussation, spinothalamic crosses within 1–2 segments of entry, dorsal columns cross at the medulla, trigeminal pain/temperature fibres descend ipsilaterally then cross, etc.).
2. **Logical errors**: conditions that can never fire together (contradictory), conditions so loose they fire on normal/non-localizing exams, conditions so strict they never fire, \`AND\`/\`OR\` mix-ups, \`NOT\` misuse, wrong side bound.
3. **Contradictions/discriminators**: a finding listed as *explained* that the structure cannot produce; a finding listed as *contradicting* that the structure *can* produce; discriminator signs (+/−) reversed; **HARD** contradictions (−3) that should be softer or vice-versa.
4. **Priors and weights**: magnitudes that put a rare entity above a common one for a typical presentation (all priors/weights marked ⚑ are order-of-magnitude judgements, so only flag *clear* mismatches).
5. **Over-claiming**: a rule that names a very specific structure/syndrome from thin evidence (a single sign), or a text claim that implies etiology/diagnosis (the system should localize, not diagnose).
6. **Thresholds**: MRC cut-offs, reflex comparisons, segment shifts, "≥N findings" counts.
7. **Missing**: common syndromes or discriminators that a general neurologist would expect and are absent (list only the high-value ones).
8. **Consistency**: same clinical idea implemented differently across rules (different thresholds, side conventions), duplicated or shadowed rules, text (Spanish) that disagrees with the condition.

### Required output format
Return a single list. One item per suspected problem:
\`\`\`
- rule: <ID or "ENGINE"/"PREDICATE name">
  severity: critical | major | minor | question       (critical = would localize to the wrong side/structure on a typical case)
  category: laterality | anatomy | logic | contradiction | prior-weight | over-claim | threshold | missing | consistency
  finding: <what is wrong, 1–3 sentences, cite the exact condition/field>
  why: <the neuroanatomy/clinical reasoning; name the textbook fact you rely on>
  fix: <concrete proposed change, in the same notation as this document>
  confidence: high | medium | low        (be honest; low = "a neurologist should look")
\`\`\`
Rules you checked and found fine do not need to be listed. At the end give: (a) the 10 items a doctor should look at first, (b) the rules you could not judge and why. **Do not invent anatomy**; if unsure, say "question". Do not flag stylistic issues or Spanish wording unless it changes meaning.

## 1. How to read this document

### 1.1 Pipeline
1. **Normalize**: the exam (JSON; fields addressed by JSON Pointer, e.g. \`/motor/groups/ankle_dorsiflexion/L\`) is flattened into *facts*. Each fact is classed **abnormal** or normal. Only **examined** fields exist; a missing field = not examined = no evidence either way (form defaults flagged \`provenance: default\` are stripped before scoring).
2. **Derive** (§4): rules turn raw findings into named **signs** (e.g. \`SIGN.UMN_PATTERN\` on side R).
3. **Localize** (§6): rules fire when their condition holds and propose a **hypothesis** (a structure + lesion side). Rules run per body side \`S\` ∈ {L, R} when marked so.
4. **Score & rank** (§2): each hypothesis gets \`fit\` from what it explains, what is left unexplained, and contradictions; \`key = fit + prior\`; confidences are a softmax over keys including an "unknown" term.
5. Output: top ≤4 hypotheses with confidence, a "certainty ladder", warnings, suggested next exams. The engine may abstain ("undetermined").

### 1.2 Notation
- **S** = the body side where the finding is; **O** = the opposite body side. For rules with \`forEach: side\` both L and R are tried independently. \`{S}\`/\`{O}\` in pointers/globs are replaced by \`L\`/\`R\`.
- **Lesion side** of a hypothesis: \`ipsi\` = same side as S; \`contra\` = opposite of S (e.g. cortical lesion causing right-body weakness is left = contra); \`midline\`, \`bilateral\`; \`dominant\`/\`nondominant\` = language-dominant hemisphere (default **left dominant** unless exam says otherwise; right-handed or unknown → left).
- **Atlas IDs**: \`ctx.l.precentral\` = left precentral cortex; \`{s}\` in an ID is the *lesion side* letter (l/r), \`{o}\` the opposite; \`wm\` white matter, \`sub\` subcortical nuclei, \`bs.<midbrain|pons|medulla>.<l|r|m>.<structure>\` brainstem, \`cb\` cerebellum, \`sc.<segment>.<l|r|m>.<tract>\` cord, \`pns\` roots/plexus/nerves, \`cn.<N>.<l|r>.<part>\` cranial nerves, \`terr\` vascular territory. Only the *meaning* matters for review.
- **MRC strength** 0–5 with sub-grades; engine uses base grade: *definite weakness* = ≤4− (i.e. 4−, 4, 3…); *weak evidence* = 4+ or 5− (counts 0.5 in scoring). "Weak" in predicates = any weakness incl. 4+/5−.
- Sensory levels are the **first abnormal segment**. Reflex scale 0, 1+, 2+ (normal), 3+, 4+.
- Pointer globs: \`*\` = one path segment, \`**\` = any number.
- **Evidence** line under each rule: citations from \`evidence/rules/<ID>.json\` — verdict SUPPORTED (a tier-1 source matches trigger, side and level), PARTIAL (core supported, some detail uncited), CORRECTED (the source contradicted the rule and it was fixed), NEEDS-SOURCE; then each source with page and a short quote. "none" = no evidence file yet (treat as unsourced).
- Validation status tags: **APPROVED-BY-DOCTOR** (a medical advisor reviewed and accepted — still check, but lower priority), **CORRECTED-AWAITING-RECHECK**, **PENDING-NO-DOCTOR-REVIEW** (highest value to review). ⚑ = order-of-magnitude judgement.

## 2. Scoring and ranking (RNK-PARS-001, RNK-DISC-001) — engine-wide

For every hypothesis (rule × side that fired):
- \`explained\` = Σ evidence weights of **abnormal** findings matching its \`explains\` globs and not contradicted. Weight 1 per finding; **0.5** if the finding is weak evidence (MRC 4+/5−) or a "mild" mental-status item.
- \`unexplained\` = Σ weights of all other abnormal findings (anywhere in the exam) not contradicted by this hypothesis.
- Contradictions: each clause fires whenever its condition holds on the exam (any boolean, on normal or abnormal findings): **hard** ×${W.hard} once, **soft** ×${W.soft} once (×number of cited findings if marked per-finding), **incompatible** ×${W.incompatible} per cited abnormal finding (min 1). The cited findings only decide which findings are removed from the "explained" set.
- \`fit = ${W.explained}·explained − ${W.unexplained}·unexplained − ${W.hard}·hard − ${W.incompatible}·incompatible − ${W.soft}·soft + Σ discriminator weights\`.
- Findings cited by a **negative** discriminator and not explained by the rule are removed from the unexplained pool (already paid by the weight).
- \`key = fit + ${W.prior}·prior\` (prior = log-odds frequency weight; the catch-all rule \`LOC-CRS-099\` uses key = prior only).
- Ties: rule order, then side L before R.
- **Confidence** (open world): \`conf_i = exp(key_i/T) / (Σ_j exp(key_j/T) + exp(nullKey/T))\`, T=${RANK_RULE.temperature}, nullKey=${RANK_RULE.nullKey}, max ${RANK_RULE.maxConfidence}; the null term = "a localization these rules do not model / insufficient evidence" (\`unknown_mass\`). **Abstain** ("undetermined") when top confidence < ${RANK_RULE.abstainBelow} or unknown mass ≥ top confidence. Constants fitted on a *synthetic* bench (not clinical data).
- Top 2 always shown; others only if conf ≥ 0.01 (max 4). A rule may carry its own confidence \`cap\`.
- **Coarse fallback rules** (§6.2, §6.3): used only when no specific rule fired (confidence cap ${COARSE_CAP}); otherwise ≤2 coarse hypotheses are appended with fixed weight ${COARSE_APPENDED} for findings no specific hypothesis explains.
- **Multifocal search**: tries 2–${MF_MAX_LESIONS} specific hypotheses at distinct sites jointly (score = union explained − remaining unexplained − contradictions + prior(max prior + Σ min(0, other priors)) − ${MF_PARSIMONY}·(k−1)); accepted only if every member explains ≥1 finding no other member does and it beats the best single hypothesis by ≥ ${MF_MARGIN}. A second lesion thus needs roughly 2 findings of its own.
- A rule with lesion side \`dominant\` that fires on body side S requires the dominant hemisphere to be opposite S, else it is skipped with warning "crossed aphasia".
- Engine warnings (informational): acute-phase UMN may look flaccid; spinal shock possible; segment ≠ vertebral level; sensory ataxia not excluded when proprioception/vibration unexamined; conus vs cauda not separable by exam (imaging note); language dominance assumed left; neglect in dominant hemisphere.

Pinned atlas registry: \`${TESTED_REGISTRY_VERSION}\`. Counts — derive rules: ${derive.length} (${counts(derive)}); specific localize rules: ${specific.length} (${counts(specific)}); coarse/cognitive localize rules: ${coarse.length} (${counts(coarse)}).

## 3. Reference tables

### 3.1 Muscle groups (the only motor groups in the exam)
Columns: id · muscle · usual root range · **main** clinical root ("-" = no single main root) · nerve (branch) · distal? (distal groups drive arm-vs-leg comparisons).

| id | muscle | roots | main | nerve (branch) | distal |
|---|---|---|---|---|---|
${MUSCLES.map((m) => `| ${m.id} | ${m.muscle} | ${m.roots[0]}–${m.roots[m.roots.length - 1]} | ${m.main} | ${m.nerve}${m.branch ? " (" + m.branch + ")" : ""} | ${m.distal ? "yes" : ""} |`).join("\n")}

### 3.2 Deep tendon reflexes (root ranges; low reliability = ignored for LMN inference)
${Object.entries(DTR).map(([k, v]) => `- ${k}: ${v.roots.join(", ")}${v.lowReliability ? " (low reliability)" : ""}`).join("\n")}

### 3.3 Radiculopathy roots (one LOC-RAD rule per root, generated from this table)
| root | rule | plexus | reflex(es) | reflex contradicts if normal? | overlapping nerve territories (sensory confounders) | gait signs | prior |
|---|---|---|---|---|---|---|---|
${RADIC_ROOTS.map((r) => `| ${r.root} | ${r.locRule} | ${r.plexus} | ${r.reflexes.join(", ")} | ${r.reflexContradicts ? "yes" : "no (support only)"} | ${r.overlapTerritories.join(", ")} | ${r.gait.join(", ") || "—"} | ${r.prior} |`).join("\n")}

## 4. Predicate glossary (named clinical tests used in conditions)
Conditions use: \`AND\`, \`OR\`, \`NOT\`, \`AT_LEAST_N_OF\`, \`exam[pointer] ∈ {values}\` (exact value test; absent = false), \`sign X\` (derived sign exists bound to side S; "OPPOSITE" = bound to O; "ANY" = either side) and these predicates. Predicates that take a side use S unless told otherwise.

${Object.keys(GLOSSARY).map((k) => `- **${k}** — ${GLOSSARY[k]}`).join("\n")}

## 5. Derive rules (findings → signs)
${derive.map(deriveMd).join("\n\n")}

## 6. Localization rules

### 6.1 Specific rules (${specific.length})
${specific.map(locMd).join("\n\n")}

### 6.2 Coarse fallback and cognitive-network rules (${coarse.length})
Coarse rules map a finding family to the coarsest correct level/side. They are low-confidence by design (cap ${COARSE_CAP}). Cognitive-network rules (\`COG-*\`) map neuropsychological patterns to cortical networks.

${coarse.map(locMd).join("\n\n")}

## 7. Discriminators (${Object.keys(DISCRIMINATORS).length})
Named findings referenced by hypotheses with a weight. They only fire when their findings were *examined*.

${Object.entries(DISCRIMINATORS).map(([id, d]: [string, any]) => `- **${id}** — ${d.es} — fires when:${block(d.when)}`).join("\n")}

## 8. Golden cases (current engine behaviour on the test fixtures)
These are synthetic cases built to have a known answer. Use them to sanity-check the rules: does the top-1 make clinical sense for the case name?

| case | status | top-1 hypothesis |
|---|---|---|
${caseRows.join("\n")}
`;
// Self-check (was a test on the committed file): every rule has its section, and its Evidence line matches evidence/rules.
const sections = out.split(/\n(?=### )/);
for (const r of [...derive, ...loc]) {
  const sec = sections.find((s) => s.startsWith(`### ${r.id} `));
  if (!sec) throw new Error(`${r.id}: no section in REVIEW-FOR-AI.md`);
  const c = CITES[r.id];
  if (c ? !sec.includes(`- Evidence (\`evidence/rules/${r.id}.json\`): **${c.verdict.toUpperCase()}**`) || c.sources.some((s) => !sec.includes(s.ref)) : !sec.includes("- Evidence: none"))
    throw new Error(`${r.id}: Evidence line does not match evidence/rules/${r.id}.json`);
}
writeFileSync(`${ROOT}REVIEW-FOR-AI.md`, out);
console.log("wrote REVIEW-FOR-AI.md", out.length, "chars,", derive.length + loc.length, "rules");
