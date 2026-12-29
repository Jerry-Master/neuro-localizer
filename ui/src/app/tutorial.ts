// Guided tutorial: it plays on this same app with a practice case. What the doctor had is put aside and comes back on exit.
// The app says how to put its screen aside and how to set a scene (TutorialOps); this hook runs the steps, the history entry
// and the held viewer.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Locale } from '../catalog/types'
import { serialize } from '../model/exam'
import { activeExam } from '../model/series'
import { runEngine } from '../engine/run'
import { holdVisor, releaseVisor, showHeldVisor } from '../router/hash'
import { readMemory, writeMemory, type TutorialMemory } from '../tutorial/memory'
import { practiceSeries, type Scene } from '../tutorial/practice'

const painted = () => new Promise<void>((ok) => { requestAnimationFrame(() => ok()); window.setTimeout(ok, 120) })
const onScreen = async (sel: string, ms = 5000) => { const t0 = Date.now(); while (!document.querySelector(sel) && Date.now() - t0 < ms) await painted() }

export interface TutorialOps {
  /** Take a copy of what the doctor has on screen; the function returned puts it back. */
  putAside: () => () => void
  /** Clear sheets, notices and choices and load the practice case as it is at this scene. */
  reset: (scene: Scene) => void
  showResult: (exam: any, out: any) => void
  hideResult: () => void
  closeSheets: () => void
  closeMenu: () => void
}

export const useTutorial = (l: Locale, opsNow: TutorialOps) => {
  const ops = useRef(opsNow); ops.current = opsNow
  const [memory, setMemory] = useState<TutorialMemory>(readMemory)
  const remember = useCallback((m: TutorialMemory) => { setMemory(m); writeMemory(m) }, [])
  const [touring, setTouring] = useState(false)
  const [tutNote, setTutNote] = useState<'dismissed' | 'done' | null>(null)
  const [sceneNo, setSceneNo] = useState(0)   // new key for the result card: every step finds its folds closed
  const aside = useRef<(() => void) | null>(null)
  // The practice case's result, worked out once per language as soon as the tutorial starts, so step 8 does not wait for it.
  const practiceResult = useRef<{ l: Locale; run: Promise<{ exam: any; out: any }> } | null>(null)
  const practice = useCallback(() => {
    if (practiceResult.current?.l !== l) {
      const exam = serialize(activeExam(practiceSeries('ready', l)).state, { locale: l, allowOpen: true })
      const run = runEngine(exam).then((out) => ({ exam, out }))
      run.catch(() => { practiceResult.current = null })
      practiceResult.current = { l, run }
    }
    return practiceResult.current.run
  }, [l])
  useEffect(() => { if (!tutNote) return; const id = window.setTimeout(() => setTutNote(null), 7000); return () => window.clearTimeout(id) }, [tutNote])
  const endRef = useRef<(finished: boolean, byBack?: boolean) => void>(() => {})
  const lastScene = useRef<Scene | null>(null)
  const startTutorial = () => {
    void practice().catch(() => {})
    const y = window.scrollY
    const restore = ops.current.putAside()
    aside.current = () => { restore(); requestAnimationFrame(() => window.scrollTo(0, y)) }
    document.documentElement.classList.add('nl-tut-on')
    // Back, «Cerrar» in the viewer or Escape there end the tutorial and give the examination back; nothing leaves the app.
    holdVisor(() => endRef.current(false))
    history.pushState({ ...history.state, nlTutorial: true }, '')
    lastScene.current = null
    ops.current.closeMenu(); setTutNote(null); setTouring(true)
  }
  useEffect(() => {
    if (!touring) return
    const back = () => endRef.current(false, true)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [touring])
  const sceneRun = useRef(0)
  const setScene = useCallback(async (scene: Scene) => {
    const mine = ++sceneRun.current   // a step left half way must not finish setting its scene over the next one
    // Steps 11–16 share one open viewer: the model, its layers and the structure found stay between them.
    // Only a scene that was set up to the end counts: a viewer step left while loading must not be «kept» half built.
    const keep = scene === 'viewer' && lastScene.current === 'viewer'
    lastScene.current = null
    if (keep) { lastScene.current = scene; showHeldVisor(true); await painted(); return }
    const withResult = scene === 'result' || scene === 'viewer'
    ops.current.reset(scene)
    if (scene !== 'viewer') showHeldVisor(false)
    if (withResult) {
      const { exam, out } = await practice()
      if (mine !== sceneRun.current) return
      ops.current.showResult(exam, out); setSceneNo((n) => n + 1)
    } else ops.current.hideResult()
    window.scrollTo(0, 0)
    await painted(); await painted()
    if (withResult) await onScreen('.nl-result')
    if (mine !== sceneRun.current) return
    if (scene === 'viewer') { showHeldVisor(true); await onScreen('.nl-viewer.is-full') }
    if (scene === 'review') await onScreen('.nl-review-foot')
    if (mine === sceneRun.current) lastScene.current = scene
  }, [practice])
  const endTutorial = useCallback((finished: boolean, byBack = false) => {
    if (!aside.current) return
    sceneRun.current += 1
    releaseVisor(); ops.current.closeSheets()
    // Drop the tutorial's own history entry, unless Back already did.
    if (!byBack && history.state?.nlTutorial) history.back()
    aside.current?.(); aside.current = null
    document.documentElement.classList.remove('nl-tut-on')
    setTouring(false)
    if (finished) { remember({ hidden: true, step: 0 }); setTutNote('done') }
  }, [remember])
  endRef.current = endTutorial
  const onTutorialStep = useCallback((step: number) => setMemory((m) => { const n = { ...m, step }; writeMemory(n); return n }), [])
  return { memory, remember, touring, tutNote, setTutNote, sceneNo, startTutorial, setScene, endTutorial, onTutorialStep }
}
