// Thin wrapper over the NeuroAlgo engine (pure TS, algo/src/index.ts). The atlas registry is loaded lazily:
// it only enables vertebral-level notes and the registry version.
import { localize } from '../../../algo/src/index.ts'

let registry: any
export async function loadRegistry() {
  if (!registry) registry = (await import('../../../docs/atlas-registry-draft.json')).default
  return registry
}
export async function runEngine(exam: unknown): Promise<any> {
  return localize(exam as any, { registry: await loadRegistry() })
}
export function runEngineSync(exam: unknown, reg?: any): any {
  return localize(exam as any, reg ? { registry: reg } : {})
}
