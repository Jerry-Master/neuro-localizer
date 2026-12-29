// Test tiers (docs: CLAUDE.md «Tests»). Sweep tests run the engine over the whole synthetic battery (10–90 s each):
// `npm run test:full` and CI run them; `npm test` (what an agent runs locally while working) skips them.
export const FULL = !!(globalThis as any).process?.env?.NEUROLOC_FULL;
export const SWEEP = { skip: FULL ? false : "barrido de la batería: npm run test:full (CI lo corre siempre)" };
