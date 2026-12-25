// Public API (browser-safe: no Node imports).
export { localize, SCHEMA_VERSION, ENGINE_VERSION, RULESET_VERSION, DEFAULT_REGISTRY_VERSION, type Options } from "./engine.ts";
export { RULES, DERIVE, LOCALIZE, RANK_RULE, NRM_RULE } from "./rules.ts";
export { MUSCLES, DTR } from "./data/muscles.ts";
export { MRC_TABLE } from "./normalize.ts";
export { nextExams, type NextExam, type Outcome } from "./next.ts";
export { stripDefaults, deriveSigns } from "./engine.ts";
export { traceRules, traceCond, type RuleTrace, type TraceNode } from "./trace.ts";
export { whyNotLevels, shownLevels, LEVEL_CLAUSES, type WhyNot, type LevelKey } from "./why-not.ts";
export { AREAS, type Area } from "./sensory.ts";
export { PREDICATES } from "./predicates.ts";
export { DISCRIMINATORS } from "./discriminators.ts";
export { COARSE_CAP } from "./engine.ts";
export { localizeSeries, isMoment, isBefore, compareMoments, precisionOf, startOf, daysBetween, type Series, type DatedExam, type Moment, type Precision, type Evolution, type Change, type Direction, type Flag } from "./series.ts";
export { elapsed } from "./series-text.ts";
export { SCORE_CUT, signAbnormal } from "./signs-data.ts";
export { CATCH_ALL } from "./rules-coarse.ts";
