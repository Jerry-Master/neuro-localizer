// Thin wrapper over the NeuroAlgo engine (pure TS, algo/src/index.ts). The atlas registry is loaded lazily:
// it only enables vertebral-level notes and the registry version.
import { localize, localizeSeries, type Series, nextExams, traceRules, traceCond, deriveSigns, whyNotLevels, LOCALIZE } from '../../../algo/src/index.ts'

let registry: any
export async function loadRegistry() {
  if (!registry) registry = (await import('../../../docs/atlas-registry-draft.json')).default
  return registry
}
export async function runEngine(exam: unknown): Promise<any> {
  return localize(exam as any, { registry: await loadRegistry() })
}
/** Several dated exams: the localization of the combined exam plus `evolution`. `exam` is the one that was localized. */
export async function runSeries(series: Series): Promise<{ exam: any; out: any }> {
  return localizeSeries(series, { registry: await loadRegistry() })
}
export function runEngineSync(exam: unknown, reg?: any): any {
  return localize(exam as any, reg ? { registry: reg } : {})
}

// v3: next best exam (simulates unexamined findings; ~100–400 ms) and rule trace («why not X?»). Both are pure and
// deterministic; the UI calls them after the result is on screen so the main result never waits for them.
export async function runNextExams(exam: unknown): Promise<any[]> {
  await new Promise((r) => setTimeout(r, 30))   // let the result paint first
  return nextExams(exam as any, { registry: await loadRegistry() })
}
/** «Why not level X?»: clinical exclusions per anatomical level absent from the result (ALG-F-11). */
export function runWhyNot(exam: unknown, out: any, l: 'es' | 'en') {
  return whyNotLevels(exam as any, (out?.hypotheses ?? []).filter((h: any) => h.specificity !== 'coarse').map((h: any) => h.level), l)
}
export function runTrace(exam: unknown): any[] { return traceRules(exam as any) }
/** Evaluates one bare condition (derived-sign rule or discriminator) against an exam, once per body side. */
export function traceCondFor(exam: unknown, cond: any, forEach: string): { side: string | null; tree: any }[] {
  const { base } = deriveSigns(exam as any)
  const sides: (string | undefined)[] = forEach === 'side' || forEach === 'side_root' ? ['L', 'R'] : [undefined]
  return sides.map((S) => ({ side: S ?? null, tree: traceCond(cond, { ...base, S } as any) }))
}
export { LOCALIZE }
