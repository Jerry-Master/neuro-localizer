import { createContext, useContext } from 'react'
import type { Dispatch } from 'react'
import type { Locale } from '../catalog/types'
import type { Action } from '../model/store'
import type { ExamState } from '../model/types'
import { tr, trn, type Key } from '../i18n/strings'

export interface AppCtx {
  l: Locale
  state: ExamState
  dispatch: Dispatch<Action>
  toast: (msg: string) => void
  /** Groups of "Más" opened by the doctor (their fields become visible). */
  openMore: Set<string>
  toggleMore: (id: string, on?: boolean) => void
  /** Open a sided row on one side (search «codo derecho», a suggestion for the left plantar). `n` makes each request new. */
  focus?: FocusRequest | null
}
export type FocusSide = 'R' | 'L' | 'both'
export interface FocusRequest { ptr: string; side: FocusSide; n: number }
export const Ctx = createContext<AppCtx>(null as unknown as AppCtx)
export const useApp = () => useContext(Ctx)
export function useT() {
  const { l } = useApp()
  return {
    l,
    t: (k: Key, p?: Record<string, string | number>) => tr(k, l, p),
    tn: (base: string, n: number, p?: Record<string, string | number>) => trn(base, n, l, p),
  }
}
