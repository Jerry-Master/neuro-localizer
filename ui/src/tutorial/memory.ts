// What the tutorial button remembers between visits (this browser only, like the theme).
const KEY = 'nl-tutorial'
export interface TutorialMemory { hidden: boolean; /** step left half way (0 = none) */ step: number }
export function readMemory(): TutorialMemory {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return { hidden: m?.hidden === true, step: Number.isInteger(m?.step) && m.step > 0 ? m.step : 0 }
  } catch { return { hidden: false, step: 0 } }
}
export function writeMemory(m: TutorialMemory) { try { localStorage.setItem(KEY, JSON.stringify(m)) } catch { /* private mode */ } }
