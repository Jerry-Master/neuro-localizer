// Running the engine from the form: serialize and validate every date, run, and keep the result next to the exam that was sent.
import { useState } from 'react'
import type { Locale } from '../catalog/types'
import { serialize } from '../model/exam'
import { toSeries, type SeriesState } from '../model/series'
import type { ExamState } from '../model/types'
import { longDate } from '../model/moment'
import { validateExam } from '../model/validate'
import { runEngine, runSeries } from '../engine/run'

export interface RunInput { series: SeriesState; state: ExamState; l: Locale; confirmDefaults: boolean; multi: boolean }

export const useLocalizeRun = () => {
  const [result, setResult] = useState<any>(null)
  const [sentExam, setSentExam] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [engineError, setEngineError] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  /** onBlocked: something to fix first (the final check shows it); onDone: a result to show. */
  const localize = async ({ series, state, l, confirmDefaults, multi }: RunInput, onBlocked: () => void, onDone: () => void) => {
    setEngineError(false); setProblems([])
    // Dates matter only with several exams or a known onset; otherwise the engine reads the exam without presuming any time.
    const dated = multi || series.onset ? toSeries(series, { locale: l, confirmDefaults }) : null
    let exam: any
    try { exam = serialize(state, { locale: l, confirmDefaults, allowOpen: true }) } catch { onBlocked(); return }
    for (const x of dated?.exams ?? [{ at: '', exam }]) {
      const v = validateExam(x.exam, l)
      if (!v.ok) { console.error('[NeuroUI] validación', v.raw); setProblems(multi ? v.problems.map((p) => `${longDate(x.at, l)}: ${p}`) : v.problems); onBlocked(); return }
    }
    setBusy(true)
    try {
      const r = dated ? await runSeries(dated) : { exam, out: await runEngine(exam) }
      exam = r.exam
      setResult(r.out); setSentExam(exam)
      onDone()
    } catch (e) { console.error('[NeuroUI] motor', e); setEngineError(true) } finally { setBusy(false) }
  }
  return { result, setResult, sentExam, setSentExam, busy, engineError, problems, setProblems, localize }
}
