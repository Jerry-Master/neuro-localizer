// Public API (browser-safe: no Node imports).
export { localize, SCHEMA_VERSION, ENGINE_VERSION, RULESET_VERSION, DEFAULT_REGISTRY_VERSION, type Options } from "./engine.ts";
export { RULES, DERIVE, LOCALIZE, RANK_RULE, NRM_RULE } from "./rules.ts";
export { MUSCLES, DTR } from "./data/muscles.ts";
export { MRC_TABLE } from "./normalize.ts";
