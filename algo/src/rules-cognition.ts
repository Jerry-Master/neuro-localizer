// Ruleset 0.5.0 — cognitive network / subsystem rules (all `pending` neuropsychology review, docs/medical-review.md).
// Attention: Sohlberg–Mateer levels → Posner–Petersen networks (alerting, orienting, executive). Memory, executive, praxis and
// visuospatial subsystems. Coarse (cap 0.5): they refine the generic domain rules of rules-coarse.ts when child items are altered.
// Every rule also explains the domain's `overall`, so the parent is never counted as unexplained.
import { fn, type Cond, type HL, type LocRule } from "./dsl.ts";

const R = "rules-cognition.ts (0.5.0, pending neuropsychology review)";
const M = "/mental_status";
const abn = (...ptrs: string[]): Cond => fn("abn", { items: ptrs.map((p) => ({ g: `${M}/${p}` })) });
const is = (ptr: string, ...v: string[]): Cond => ({ val: `${M}/${ptr}`, in: v });
/** `a.{}.b` → both hemispheres. */
const LR = (a: string): string[] => [a.replace("{}", "l"), a.replace("{}", "r")];

interface Spec {
  id: string; dom: [string, string]; net: [string, string]; when: Cond; explains: string[];
  level?: string; sublevel: string; lesionSide: LocRule["hyp"]["lesionSide"]; prior?: number; pattern?: string;
  main: string[]; cand?: string[];
}
const N = (x: Spec): LocRule => {
  const hl: HL[] = [...x.main.map((atlas_id) => ({ atlas_id, role: "lesion" as const })), ...(x.cand ?? []).map((atlas_id) => ({ atlas_id, role: "candidate" as const }))];
  return {
    id: x.id, stage: "localize", forEach: "none", coarse: true, validation: "pending", review: R, when: x.when,
    text: { es: `Patrón de ${x.dom[0]} → ${x.net[0]}.`, en: `${x.dom[1]} pattern → ${x.net[1]}.` },
    hyp: { level: x.level ?? "cortex", sublevel: x.sublevel, lesionSide: x.lesionSide, prior: x.prior ?? 0, lesion_pattern: x.pattern ?? "network",
      structure: { atlas_id: x.main[0], es: x.net[0], en: x.net[1] }, syndrome: null, territory: null,
      explains: x.explains.map((g) => (g.startsWith("/") ? g : `${M}/${g}`)), contradicts: [], highlight: hl,
      camera: { focus: x.main[0], view: "auto" }, layers: [] },
  };
};
const ATT: [string, string] = ["atención", "Attention"], MEM: [string, string] = ["memoria", "Memory"], EXE: [string, string] = ["funciones ejecutivas", "Executive function"];
const PRX: [string, string] = ["praxis", "Praxis"], VIS: [string, string] = ["visuoespacial", "Visuospatial"];
const mtlWhen = (extra: Cond): Cond => ({ all: [abn("memory/short_term", "memory/long_term"), { not: is("memory/recognition", "improves") }, extra] });
const mtlExplains = ["memory/overall", "memory/short_term", "memory/long_term"];
const MTL = ["{}.hippocampus", "ctx.{}.parahippocampal", "ctx.{}.entorhinal"];

export const COGNITION_RULES: LocRule[] = [
  // ---- attention (Sohlberg–Mateer → Posner–Petersen)
  N({ id: "COG-ATT-ALERT", dom: ATT, net: ["red de alerta (mantenimiento; lateralizada a la derecha): formación reticular, locus coeruleus, tálamo y frontoparietal derecho", "alerting network (sustained attention; right-lateralised): reticular formation, locus coeruleus, thalamus and right frontoparietal cortex"],
    when: abn("attention/alertness", "attention/focused", "attention/sustained"), explains: ["attention/overall", "attention/alertness", "attention/focused", "attention/sustained"],
    sublevel: "alerting_network", lesionSide: "bilateral",
    main: [...LR("bs.midbrain.{}.reticular_formation"), ...LR("bs.pons.{}.reticular_formation")],
    cand: [...LR("bs.pons.{}.locus_coeruleus"), ...LR("sub.{}.thalamus"), "ctx.r.rostralmiddlefrontal", "ctx.r.inferiorparietal"] }),
  N({ id: "COG-ATT-ORIENT", dom: ATT, net: ["red de orientación (atención selectiva): sistema dorsal frontoparietal y unión temporoparietal derecha, colículo superior y pulvinar", "orienting network (selective attention): dorsal frontoparietal system and right temporoparietal junction, superior colliculus and pulvinar"],
    when: abn("attention/selective"), explains: ["attention/overall", "attention/selective"], sublevel: "orienting_network", lesionSide: "bilateral",
    main: LR("ctx.{}.superiorparietal"), cand: [...LR("ctx.{}.grp_fef"), "ctx.r.supramarginal", ...LR("bs.midbrain.{}.superior_colliculus"), ...LR("sub.{}.thalamus")] }),
  N({ id: "COG-ATT-EXEC", dom: ATT, net: ["red de control ejecutivo (atención alternante y dividida): cíngulo anterior, prefrontal dorsolateral y caudado", "executive control network (alternating and divided attention): anterior cingulate, dorsolateral prefrontal cortex and caudate"],
    when: abn("attention/alternating", "attention/divided"), explains: ["attention/overall", "attention/alternating", "attention/divided"], sublevel: "executive_network", lesionSide: "bilateral",
    main: [...LR("ctx.{}.caudalanteriorcingulate"), ...LR("ctx.{}.rostralanteriorcingulate")], cand: [...LR("ctx.{}.rostralmiddlefrontal"), ...LR("sub.{}.caudate")] }),
  // ---- memory
  N({ id: "COG-MEM-MTL", dom: MEM, net: ["lóbulo temporal medial bilateral y circuito de Papez (hipocampo, parahipocampo, entorrinal, tálamo)", "bilateral medial temporal lobe and Papez circuit (hippocampus, parahippocampal, entorhinal, thalamus)"],
    when: mtlWhen({ not: is("memory/material", "verbal", "visual") }), explains: mtlExplains, sublevel: "medial_temporal", lesionSide: "bilateral",
    main: LR("sub.{}.hippocampus"), cand: [...LR("ctx.{}.parahippocampal"), ...LR("ctx.{}.entorhinal"), ...LR("sub.{}.thalamus")] }),
  N({ id: "COG-MEM-MTL-VERBAL", dom: MEM, net: ["lóbulo temporal medial dominante (memoria verbal)", "dominant medial temporal lobe (verbal memory)"],
    when: mtlWhen(is("memory/material", "verbal")), explains: mtlExplains, sublevel: "medial_temporal", lesionSide: "dominant",
    main: ["sub.{s}.hippocampus"], cand: ["ctx.{s}.parahippocampal", "ctx.{s}.entorhinal", "sub.{s}.thalamus"] }),
  N({ id: "COG-MEM-MTL-VISUAL", dom: MEM, net: ["lóbulos temporales mediales (memoria visual; no fija el lado)", "medial temporal lobes (visual memory; the side stays open)"],
    when: mtlWhen(is("memory/material", "visual")), explains: mtlExplains, sublevel: "medial_temporal", lesionSide: "bilateral",
    main: LR("sub.{}.hippocampus"), cand: [...LR("ctx.{}.parahippocampal"), ...LR("ctx.{}.entorhinal"), ...LR("sub.{}.thalamus")] }),
  N({ id: "COG-MEM-RETR", dom: MEM, net: ["circuito frontal-subcortical (déficit de recuperación que mejora con claves): prefrontal, caudado y tálamo", "frontal-subcortical circuit (retrieval deficit that improves with cues): prefrontal cortex, caudate and thalamus"],
    when: { all: [abn("memory/short_term", "memory/long_term"), is("memory/recognition", "improves")] }, explains: mtlExplains, sublevel: "frontosubcortical", lesionSide: "bilateral",
    main: LR("ctx.{}.rostralmiddlefrontal"), cand: [...LR("sub.{}.caudate"), ...LR("sub.{}.thalamus")] }),
  N({ id: "COG-MEM-WORK", dom: MEM, net: ["memoria de trabajo: corteza prefrontal dorsolateral", "working memory: dorsolateral prefrontal cortex"],
    when: abn("memory/working"), explains: ["memory/overall", "memory/working", "memory/immediate"], sublevel: "dorsolateral_prefrontal", lesionSide: "bilateral",
    main: LR("ctx.{}.rostralmiddlefrontal"), cand: LR("ctx.{}.caudalmiddlefrontal") }),
  N({ id: "COG-MEM-SEM", dom: MEM, net: ["memoria semántica: lóbulo temporal anterior (predominio izquierdo)", "semantic memory: anterior temporal lobe (left-predominant)"],
    when: abn("memory/semantic"), explains: ["memory/overall", "memory/semantic"], sublevel: "anterior_temporal", lesionSide: "bilateral",
    main: LR("ctx.{}.temporalpole"), cand: LR("ctx.{}.inferiortemporal") }),
  N({ id: "COG-MEM-PROC", dom: MEM, net: ["memoria procedimental: ganglios basales, corteza prefrontal y cerebelo (una lesión focal rara vez la altera sola)", "procedural memory: basal ganglia, prefrontal cortex and cerebellum (a focal lesion rarely impairs it alone)"],
    when: abn("memory/procedural"), explains: ["memory/overall", "memory/procedural"], level: "subcortical", sublevel: "procedural_circuit", lesionSide: "bilateral",
    main: [...LR("sub.{}.caudate"), ...LR("sub.{}.putamen")], cand: [...LR("ctx.{}.rostralmiddlefrontal"), ...LR("cb.{}.hemisphere")] }),
  // ---- executive
  N({ id: "COG-EXE-DLPFC", dom: EXE, net: ["circuito prefrontal dorsolateral (planificación, abstracción, flexibilidad, fluidez fonémica)", "dorsolateral prefrontal circuit (planning, abstraction, flexibility, phonemic fluency)"],
    when: abn("executive/planning", "executive/abstraction", "executive/flexibility", "executive/phonemic_fluency"),
    explains: ["executive/overall", "executive/planning", "executive/abstraction", "executive/flexibility", "executive/phonemic_fluency"], sublevel: "dorsolateral_prefrontal", lesionSide: "bilateral",
    main: [...LR("ctx.{}.rostralmiddlefrontal"), ...LR("ctx.{}.caudalmiddlefrontal")], cand: LR("sub.{}.caudate") }),
  N({ id: "COG-EXE-OFC", dom: EXE, net: ["circuito orbitofrontal (juicio, inhibición)", "orbitofrontal circuit (judgment, inhibition)"],
    when: abn("executive/judgment", "executive/inhibition"), explains: ["executive/overall", "executive/judgment", "executive/inhibition"], sublevel: "orbitofrontal", lesionSide: "bilateral",
    main: [...LR("ctx.{}.lateralorbitofrontal"), ...LR("ctx.{}.medialorbitofrontal")], cand: LR("sub.{}.caudate") }),
  // ---- praxis
  N({ id: "COG-PRX-LIMB", dom: PRX, net: ["apraxia de los miembros: supramarginal, parietal inferior y premotor del hemisferio dominante", "limb apraxia: dominant supramarginal, inferior parietal and premotor cortex"],
    when: { all: [abn("praxis/ideomotor", "praxis/ideational"), { not: fn("callosalApraxia") }] }, explains: ["praxis/overall", "praxis/ideomotor", "praxis/ideational"], sublevel: "limb_praxis", lesionSide: "dominant",
    main: ["ctx.{s}.supramarginal"], cand: ["ctx.{s}.inferiorparietal", "ctx.{s}.caudalmiddlefrontal"] }),
  N({ id: "COG-PRX-CALLOSAL", dom: PRX, net: ["apraxia ideomotora solo de la mano no dominante: cuerpo calloso", "ideomotor apraxia of the non-dominant hand only: corpus callosum"],
    when: fn("callosalApraxia"), explains: ["praxis/overall", "praxis/ideomotor"], sublevel: "callosal", lesionSide: "midline", pattern: "focal",
    main: ["wm.m.corpus_callosum"] }),
  // ---- visuospatial
  N({ id: "COG-VIS-TOPO", dom: VIS, net: ["desorientación topográfica: parahipocampo, retroesplenial y precúneo no dominantes", "topographic disorientation: non-dominant parahippocampal, retrosplenial cortex and precuneus"],
    when: abn("visuospatial/topographic"), explains: ["visuospatial/overall", "visuospatial/topographic"], sublevel: "retrosplenial", lesionSide: "nondominant",
    main: ["ctx.{s}.parahippocampal"], cand: ["ctx.{s}.isthmuscingulate", "ctx.{s}.precuneus"] }),
  N({ id: "COG-VIS-VENTRAL", dom: VIS, net: ["vía visual ventral (agnosia de objetos, prosopagnosia): fusiforme, lingual y occipital lateral", "ventral visual stream (object agnosia, prosopagnosia): fusiform, lingual and lateral occipital cortex"],
    when: abn("visuospatial/object_agnosia", "visuospatial/prosopagnosia"), explains: ["visuospatial/overall", "visuospatial/object_agnosia", "visuospatial/prosopagnosia"], sublevel: "ventral_visual", lesionSide: "bilateral",
    main: LR("ctx.{}.fusiform"), cand: [...LR("ctx.{}.lingual"), ...LR("ctx.{}.lateraloccipital")] }),
  N({ id: "COG-VIS-BALINT", dom: VIS, net: ["síndrome de Bálint: región parieto-occipital bilateral", "Bálint syndrome: bilateral parieto-occipital region"],
    when: abn("visuospatial/simultanagnosia", "visuospatial/optic_ataxia", "visuospatial/ocular_apraxia"),
    explains: ["visuospatial/overall", "visuospatial/simultanagnosia", "visuospatial/optic_ataxia", "visuospatial/ocular_apraxia"], sublevel: "parieto_occipital", lesionSide: "bilateral",
    main: LR("ctx.{}.superiorparietal"), cand: [...LR("ctx.{}.precuneus"), ...LR("ctx.{}.lateraloccipital")] }),
];
