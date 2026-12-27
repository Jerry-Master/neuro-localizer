import { BookOpen, ChartNoAxesGantt, ChevronLeft, Ellipsis, ListChecks, Mic, Plus, TriangleAlert } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { FIELDS, lookupLeaf, SECTIONS } from './catalog/catalog'
import type { Locale } from './catalog/types'
import { Ctx, type AppCtx, type FocusRequest, type FocusSide } from './app/ctx'
import { EXAMPLES, EXAMPLE_GROUPS, SERIES_EXAMPLES } from './app/examples'
import { tr, trn } from './i18n/strings'
import { blockers, serialize } from './model/exam'
import { abnormalCount } from './model/defaults'
import { fileName, fromFile, toFile, type Opened } from './model/file'
import { activeExam, activeIndex, evolutionOf, initialSeries, seriesReducer, toSeries } from './model/series'
import { countWorse, evolutionRows } from './model/evolution-rows'
import { longDate } from './model/moment'
import { evo, evoN } from './i18n/evo'
import { ux, uxn } from './i18n/ux'
import { validateExam } from './model/validate'
import { runEngine, runSeries } from './engine/run'
import { Bold, EvolutionView } from './components/evolution/EvolutionView'
import { DateSheet, type DateSheetMode } from './components/evolution/DateSheet'
import { autoScale, type Scale } from './components/evolution/Timeline'
import { VoiceCapture } from './components/Capture'
import { Logo } from './components/Logo'
import { FinalCheck } from './components/FinalCheck'
import { NATURES, ResultCard } from './components/Result'
import { shownPayload } from './result/affected'
import { present } from './result/present'
import { ReviewBody, ReviewFooter, reviewCounts } from './components/Review'
import { SearchBox, BuilderBody, SyndromeBody } from './components/Search'
import type { AskWhere } from './catalog/ask-where'
import type { Builder } from './catalog/builders'
import type { Pending } from './model/types'
import type { Hit } from './model/search'
import { proposePreset, type PresetSide } from './model/presets'
import type { Preset } from './catalog/types'
import { SectionView } from './components/Section'
import { MiniMap, SectionGrid, SectionSteps } from './components/SectionGrid'
import { Sheet } from './components/Sheet'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ViewerPanel } from './components/Viewer'
import { TutorialButton } from './components/TutorialButton'
import { tut } from './i18n/tutorial'
import { holdVisor, releaseVisor, showHeldVisor } from './router/hash'
import { readMemory, writeMemory, type TutorialMemory } from './tutorial/memory'
import { practiceSeries, scriptedStt, type Scene } from './tutorial/practice'

const Tutorial = lazy(() => import('./tutorial/Tutorial'))
/** Next paint (or a short timer when the tab is hidden and nothing is painted). */
const painted = () => new Promise<void>((ok) => { requestAnimationFrame(() => ok()); window.setTimeout(ok, 120) })
const onScreen = async (sel: string, ms = 5000) => { const t0 = Date.now(); while (!document.querySelector(sel) && Date.now() - t0 < ms) await painted() }

type Panel = null | 'voice' | 'review' | 'final' | 'examples' | 'syndrome' | 'builder'
const useDesktop = () => {
  const q = '(min-width: 1100px)'
  const [d, setD] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q); const f = () => setD(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return d
}

export function App() {
  const params = new URLSearchParams(location.search)
  // ES/EN selector hidden in the demo (decision VP); i18n stays: ?lang=en still works.
  const [l] = useState<Locale>(params.get('lang') === 'en' ? 'en' : 'es')
  // One patient = one or more dated exams. The form always edits the active date (`state`).
  const [series, dispatch] = useReducer(seriesReducer, undefined, initialSeries)
  const state = activeExam(series).state
  const multi = series.exams.length > 1
  const [evoView, setEvoView] = useState(false)
  const [scalePick, setScalePick] = useState<{ id: string; scale: Scale } | null>(null)   // the axis scale the doctor chose, for that date only
  const [dateSheet, setDateSheet] = useState<DateSheetMode | null>(null)
  const [openMore, setOpenMore] = useState<Set<string>>(new Set())
  const [focus, setFocus] = useState<FocusRequest | null>(null)
  // All sections folded at rest: each header already says what will be sent.
  const [open, setOpen] = useState<string>('')
  const [panel, setPanel] = useState<Panel>(null)
  const [result, setResult] = useState<any>(null)
  const [sentExam, setSentExam] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [engineError, setEngineError] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const [nature, setNature] = useState('')
  const [confirmDefaults, setConfirmDefaults] = useState(false)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  const [syn, setSyn] = useState<Preset | null>(null)
  /** the dictated question the open sheet answers */
  const [answering, setAnswering] = useState<string | null>(null)
  const [builder, setBuilder] = useState<Builder | null>(null)
  const [synSide, setSynSide] = useState<PresetSide | undefined>(undefined)
  const [mobileResult, setMobileResult] = useState(false)
  // The fixed «Localizar» bar can wrap and grow: publish its real height so nothing (checkbox, last cards, Anosognosia) hides under it.
  const barRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = barRef.current
    const root = document.documentElement
    if (!el) { root.style.removeProperty('--nl-actionbar-real'); return }
    const set = () => root.style.setProperty('--nl-actionbar-real', `${el.offsetHeight}px`)
    set()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(set); ro.observe(el)
    return () => { ro.disconnect(); root.style.removeProperty('--nl-actionbar-real') }
  })
  const [resView, setResView] = useState(false) // desktop: result on its own screen (viewer left, result right)
  const desktop = useDesktop()
  /** Something was lost or refused: it stays until the doctor closes it (a toast is gone in 2 s). */
  const [alertMsg, setAlertMsg] = useState<string | null>(null)
  const toastT = useRef<number | undefined>(undefined)
  const t = (k: Parameters<typeof tr>[0], p?: Record<string, string | number>) => tr(k, l, p)

  useEffect(() => { document.documentElement.lang = l }, [l])
  useEffect(() => { try { const th = localStorage.getItem('nl-theme'); if (th) document.documentElement.dataset.theme = th } catch { /* ignore */ } }, [])
  const toast = useCallback((m: string) => { setToastMsg(m); window.clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToastMsg(null), 2000) }, [])
  const toggleMore = useCallback((id: string, on?: boolean) => setOpenMore((s) => {
    const n = new Set(s); const want = on ?? !n.has(id); if (want) n.add(id); else n.delete(id); return n
  }), [])
  const ctx: AppCtx = useMemo(() => ({ l, state, dispatch, toast, openMore, toggleMore, focus }), [l, state, toast, openMore, toggleMore, focus])

  const nFindings = Object.keys(state.entries).length
  /** Anything the doctor put there: findings (noted ones too), questions, an onset or more dates. Opening another case would lose it. */
  const started = multi || !!series.onset || state.pending.length > 0 || state.unparsed.length > 0 || Object.values(state.entries).some((e) => e.src !== 'default')
  const nAbnormal = useMemo(() => abnormalCount(state.entries), [state.entries])
  const progressText = uxn('bar.abnormal', nAbnormal, l)
  const { unconf } = reviewCounts(state.entries, state.pending.length)
  const toReview = unconf + state.pending.length
  const blocked = blockers(state).length > 0
  const canLocalize = nFindings > 0 || state.pending.length > 0
  const [confirmAsk, setConfirmAsk] = useState<null | { kind: 'new' } | { kind: 'example'; id: string } | { kind: 'date'; id: string } | { kind: 'file'; opened: Opened }>(null)
  const inEvo = evoView && !(desktop ? resView : mobileResult)
  const ev = useMemo(() => (inEvo ? evolutionOf(series, l, confirmDefaults) : null), [inEvo, series, l, confirmDefaults])
  const rows = useMemo(() => (inEvo ? evolutionRows(series.exams, ev, l) : []), [inEvo, series, ev, l])
  const at = activeIndex(series)

  // Demo hooks for screenshots / examples: ?example=<case>&review=<text>
  useEffect(() => {
    const ex = params.get('example'); const rv = params.get('review'); const go = params.get('localize')
    ;(async () => {
      if (ex) {
        const e = EXAMPLES.find((x) => x.id === ex), s = SERIES_EXAMPLES.find((x) => x.id === ex)
        if (e) dispatch({ type: 'load', exam: await e.load() })
        if (s) { dispatch({ type: 'loadSeries', series: await s.load(), kind: s.kind }); setEvoView(true) }
      }
      if (go && ex) setTimeout(() => document.getElementById('nl-localize-direct')?.click(), 50)
      if (rv) setPanel('voice')
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const localize = async () => {
    setEngineError(false); setProblems([])
    // Dates matter only with several exams or a known onset; otherwise the engine reads the exam without presuming any time.
    const dated = multi || series.onset ? toSeries(series, { locale: l, confirmDefaults }) : null
    let exam: any
    try { exam = serialize(state, { locale: l, confirmDefaults, allowOpen: true }) } catch { setPanel('final'); return }
    for (const x of dated?.exams ?? [{ at: '', exam }]) {
      const v = validateExam(x.exam, l)
      if (!v.ok) { console.error('[NeuroUI] validación', v.raw); setProblems(multi ? v.problems.map((p) => `${longDate(x.at, l)}: ${p}`) : v.problems); setPanel('final'); return }
    }
    setBusy(true)
    try {
      const r = dated ? await runSeries(dated) : { exam, out: await runEngine(exam) }
      exam = r.exam
      setResult(r.out); setSentExam(exam); setPanel(null); setNature('')
      if (desktop) setResView(true); else setMobileResult(true)
      window.scrollTo(0, 0)
    } catch (e) { console.error('[NeuroUI] motor', e); setEngineError(true) } finally { setBusy(false) }
  }


  const lesionType = NATURES.find((n) => n.id === nature)?.viewer
  // The engine abstains («No puedo localizar con seguridad»): the viewer must not paint a candidate as if it were the result.
  const viewerOut = useMemo(() => (result && /^undetermined/.test(present(result).headline) ? { ...result, hypotheses: [], highlight: undefined } : result), [result])
  const payload = useMemo(() => shownPayload(result, sentExam), [result, sentExam])
  const reviewSubtitle = trn('review.subtitle', toReview, l, { pending: state.pending.length })

  const startNew = () => { dispatch({ type: 'reset' }); setConfirmDefaults(false); setResult(null); setMobileResult(false); setResView(false); setEvoView(false); setOpen('') }
  const openExample = async (id: string) => {
    const e = EXAMPLES.find((x) => x.id === id), s = SERIES_EXAMPLES.find((x) => x.id === id)
    if (e) dispatch({ type: 'load', exam: await e.load() })
    if (s) dispatch({ type: 'loadSeries', series: await s.load(), kind: s.kind })
    setResult(null); setMobileResult(false); setResView(false); setOpen(''); setPanel(null); setEvoView(!!s)
  }
  const fileRef = useRef<HTMLInputElement>(null)
  const saveFile = () => {
    const url = URL.createObjectURL(new Blob([toFile(series)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = fileName(series); a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
    const open = series.exams.reduce((n, d) => n + d.state.pending.length, 0)
    toast(open ? ux('file.savedOpen', l, { n: open }) : ux('file.saved', l))
  }
  const openFile = (o: Opened) => {
    dispatch({ type: 'openFile', series: o.series })
    setConfirmDefaults(false); setResult(null); setMobileResult(false); setResView(false); setOpen(''); setPanel(null); setEvoView(o.series.exams.length > 1)
    if (o.skipped) setAlertMsg(ux('file.skipped', l, { n: o.skipped })); else { setAlertMsg(null); toast(ux('file.opened', l)) }
  }
  const pickFile = async (f?: File) => {
    if (fileRef.current) fileRef.current.value = ''   // the same file can be chosen again
    if (!f) return
    let o: Opened
    try { if (f.size > 5e6) throw new Error('too big'); o = fromFile(await f.text()) } catch (e) { console.warn('[NeuroUI] archivo', e); setAlertMsg(ux('file.bad', l)); return }
    if (started) setConfirmAsk({ kind: 'file', opened: o }); else openFile(o)
  }
  const askExample = (id: string) => { if (started) setConfirmAsk({ kind: 'example', id }); else void openExample(id) }
  // ---- Guided tutorial: it plays on this same app with a practice case. What the doctor had is put aside and comes back on exit.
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
  const startTutorial = () => {
    void practice().catch(() => {})
    const y = window.scrollY
    aside.current = () => {
      dispatch({ type: 'openFile', series }); setEvoView(evoView); setOpen(open); setOpenMore(openMore); setResult(result); setSentExam(sentExam); setNature(nature)
      setConfirmDefaults(confirmDefaults); setMobileResult(mobileResult); setResView(resView); setScalePick(scalePick)
      requestAnimationFrame(() => window.scrollTo(0, y))
    }
    document.documentElement.classList.add('nl-tut-on')
    // Back, «Cerrar» in the viewer or Escape there end the tutorial and give the examination back; nothing leaves the app.
    holdVisor(() => endRef.current(false))
    history.pushState({ ...history.state, nlTutorial: true }, '')
    lastScene.current = null
    setMenu(false); setTutNote(null); setTouring(true)
  }
  const endRef = useRef<(finished: boolean, byBack?: boolean) => void>(() => {})
  const lastScene = useRef<Scene | null>(null)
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
    setPanel(scene === 'review' ? 'review' : null); setDateSheet(null); setConfirmAsk(null); setAlertMsg(null); setToastMsg(null); setAnswering(null); setProblems([])
    setNature(''); setConfirmDefaults(false); setOpenMore(new Set()); setFocus(null); setScalePick(null)
    dispatch({ type: 'openFile', series: practiceSeries(scene, l) })
    setOpen(scene === 'motor' || scene === 'scale' ? 'motor' : scene === 'cognition' ? 'cognition' : '')
    setEvoView(scene === 'course' || scene === 'changes')
    if (scene !== 'viewer') showHeldVisor(false)
    if (withResult) {
      const { exam, out } = await practice()
      if (mine !== sceneRun.current) return
      setSentExam(exam); setResult({ ...out }); setMobileResult(true); setResView(true); setSceneNo((n) => n + 1)
    } else { setMobileResult(false); setResView(false); setResult(null) }
    window.scrollTo(0, 0)
    await painted(); await painted()
    if (withResult) await onScreen('.nl-result')
    if (mine !== sceneRun.current) return
    if (scene === 'viewer') { showHeldVisor(true); await onScreen('.nl-viewer.is-full') }
    if (scene === 'review') await onScreen('.nl-review-foot')
    if (mine === sceneRun.current) lastScene.current = scene
  }, [l, practice])
  const endTutorial = useCallback((finished: boolean, byBack = false) => {
    if (!aside.current) return
    sceneRun.current += 1
    releaseVisor(); setPanel(null); setDateSheet(null); setConfirmAsk(null)
    // Drop the tutorial's own history entry, unless Back already did.
    if (!byBack && history.state?.nlTutorial) history.back()
    aside.current?.(); aside.current = null
    document.documentElement.classList.remove('nl-tut-on')
    setTouring(false)
    if (finished) { remember({ hidden: true, step: 0 }); setTutNote('done') }
  }, [remember])
  endRef.current = endTutorial
  const onTutorialStep = useCallback((step: number) => setMemory((m) => { const n = { ...m, step }; writeMemory(n); return n }), [])

  const showEvo = () => { setMobileResult(false); setResView(false); setEvoView(true); window.scrollTo(0, 0) }

  const header = (
    <header className="nl-header">
      {(desktop ? resView : mobileResult)
        ? <button type="button" className="nl-btn nl-btn-tertiary" onClick={() => { setMobileResult(false); setResView(false); setEvoView(false) }}><ChevronLeft size={20} aria-hidden="true" />{t('common.action.edit')}</button>
        : inEvo ? <button type="button" className="nl-btn nl-btn-tertiary" data-evo="to-form" onClick={() => { setEvoView(false); window.scrollTo(0, 0) }}><ChevronLeft size={20} aria-hidden="true" />{t('common.action.edit')}</button>
        : <div className="nl-brand"><Logo /><span className="nl-brand-sub">{t('app.subtitle')}</span></div>}
      <div className="nl-header-actions">
        {!memory.hidden && !touring && !inEvo && !(desktop ? resView : mobileResult) && (
          <TutorialButton l={l} resume={memory.step > 0} onOpen={startTutorial} onHide={() => { remember({ ...memory, hidden: true }); setTutNote('dismissed') }} />
        )}
        {desktop && !inEvo && <>
          <button type="button" className="nl-btn nl-btn-secondary" onClick={() => setPanel('examples')}><BookOpen size={18} aria-hidden="true" />{ux('examples.button', l)}</button>
          <button type="button" className="nl-btn nl-btn-secondary" data-evo="open" onClick={showEvo}><ChartNoAxesGantt size={18} aria-hidden="true" />{evo('open', l)}</button>
          <button type="button" className="nl-btn nl-btn-secondary" data-tut="voice" onClick={() => setPanel('voice')}><Mic size={18} aria-hidden="true" />{t('input.voice')}</button>
        </>}
        <span className="nl-menu">
          <button type="button" className="nl-icon-btn" aria-label={t('app.menu')} aria-expanded={menu} onClick={() => setMenu((m) => !m)}><Ellipsis size={22} /></button>
          {menu && (
            <span className="nl-menu-pop nl-menu-right" role="menu">
              <button type="button" role="menuitem" data-tut="menu" onClick={startTutorial}>{tut('open', l)}</button>
              <button type="button" role="menuitem" onClick={() => { const r = document.documentElement; const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; r.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem('nl-theme', r.dataset.theme) } catch { /* ignore */ } setMenu(false) }}>{l === 'es' ? 'Tema claro / oscuro' : 'Light / dark theme'}</button>
              <a role="menuitem" className="nl-menu-link" href="./revision.html">{ux('review.link', l)}</a>
              <button type="button" role="menuitem" data-file="save" onClick={() => { setMenu(false); saveFile() }}>{ux('file.save', l)}</button>
              <button type="button" role="menuitem" data-file="open" onClick={() => { setMenu(false); fileRef.current?.click() }}>{ux('file.open', l)}</button>
              <button type="button" role="menuitem" onClick={() => { setMenu(false); if (!nFindings && !multi) { startNew() } else setConfirmAsk({ kind: 'new' }) }}>{t('app.newExam')}</button>
            </span>
          )}
        </span>
      </div>
    </header>
  )

  const inputBar = (
    <div className="nl-inputs" role="group" aria-label={t('input.title')}>
      <button type="button" className="nl-input-btn" data-tut="voice" onClick={() => setPanel('voice')}><Mic size={22} aria-hidden="true" />{t('input.voice')}</button>
      <button type="button" className="nl-input-btn" onClick={() => setPanel('examples')}><BookOpen size={22} aria-hidden="true" />{ux('examples.button', l)}</button>
      <button type="button" className="nl-input-btn" data-evo="open" onClick={showEvo}><ChartNoAxesGantt size={22} aria-hidden="true" />{evo('open', l)}</button>
    </div>
  )

  // Search / group jump: open the section (and «Más» when the item lives there), then scroll to the row or group.
  const goTo = (id: string, ptr?: string, group?: string, more?: boolean, side?: FocusSide, block: ScrollLogicalPosition = 'center') => {
    setMobileResult(false); setResView(false); setEvoView(false); setOpen(id)
    if (ptr && side) setFocus((f) => ({ ptr, side, n: (f?.n ?? 0) + 1 }))
    if (more) { toggleMore(`${id}.more`, true); SECTIONS.find((s) => s.id === id)?.groups.forEach((g) => { if (g.more) toggleMore(g.id, true) }) }
    window.setTimeout(() => {
      const sec = document.querySelector(`section[data-section="${id}"]`)
      const el = (ptr ? sec?.querySelector(`[data-ptr="${ptr}"]`) : null) ?? (group ? sec?.querySelector(`[data-group="${group}"]`) : null) ?? sec
      el?.scrollIntoView({ behavior: 'smooth', block })
      if (ptr && el instanceof HTMLElement) { el.classList.add('nl-found'); window.setTimeout(() => { el.classList.remove('nl-found'); setFocus(null) }, 1800) }
    }, 80)
  }
  const onPick = (h: Hit) => {
    if (h.kind === 'syndrome') { setSyn(h.preset); setSynSide(h.side); setPanel('syndrome'); return }
    if (h.kind === 'builder') { setAnswering(null); setBuilder(h.builder); setSynSide(h.side); setPanel('builder'); return }
    if (h.kind === 'item') goTo(h.section.id, h.field.ptr, h.group.id, !!h.group.more || !!h.field.more, h.side)
    else if (h.kind === 'group') goTo(h.section.id, undefined, h.group.id, !!h.group.more)
    else goTo(h.section.id)
  }
  /** A dictated question without answers: ask it in the sheet, or go to its section (it stays pending until answered or discarded). */
  const answerWhere = (w: AskWhere, p: Pending) => {
    if (w.kind === 'section') { setPanel(null); goTo(w.id, undefined, undefined, false, undefined, 'start'); return }
    setBuilder(w.builder); setSynSide(w.side); setAnswering(p.id); setPanel('builder')
  }
  const applySyndrome = (p: Preset, side: PresetSide) => {
    dispatch(proposePreset(p, side, l))
    setSyn(null); setPanel('review')
  }

  const form = (
    <div className="nl-form">
      {multi && <div className="nl-evo-editing"><span><Bold text={evo('form.editing', l, { d: longDate(activeExam(series).at, l) })} /></span><button type="button" className="nl-evo-act" data-evo="back" onClick={showEvo}>{evo('form.back', l)}</button></div>}
      {!desktop && inputBar}
      <SearchBox onPick={onPick} />
      {nFindings === 0 && <p className="nl-empty">{t('copy.empty.findings')}</p>}
      {toReview > 0 && (
        <button type="button" className="nl-review-banner" onClick={() => setPanel('review')}>
          <ListChecks size={20} aria-hidden="true" />{trn('actionbar.pending', toReview, l)}<span className="nl-review-banner-cta">{t('actionbar.review')}</span>
        </button>
      )}
      {open === '' ? <SectionGrid onOpen={setOpen} /> : (
        <div className="nl-sections">
          <MiniMap current={open} onOpen={setOpen} />
          {SECTIONS.filter((s) => s.id === open).map((s) => <SectionView key={s.id} sec={s} open onToggle={() => setOpen('')} />)}
          <SectionSteps current={open} onOpen={(id) => goTo(id, undefined, undefined, false, undefined, 'start')} />
        </div>
      )}
    </div>
  )

  const resultBlock = result ? <ResultCard key={sceneNo} out={result} nature={nature} setNature={setNature} exam={sentExam} onExamine={(id, ptr, side) => {
    // Open that section in the form (mobile: back from the result screen), at the field when there is one, on its side (UI-B-03).
    const ref = ptr ? FIELDS.find((r) => r.field.ptr === ptr) : undefined
    goTo(id, ptr, ref?.group.id, !!ref?.group.more || !!ref?.field.more, side, 'start')
  }} /> : <p className="nl-empty">{t('copy.empty.result')}</p>

  const localizeBtn = (
    <button type="button" className="nl-btn nl-btn-primary nl-localize" disabled={busy || !canLocalize} onClick={() => setPanel('final')}
      aria-label={nAbnormal > 0 ? `${t('common.action.localize')}, ${ux('bar.badgeAria', l, { count: nAbnormal })}` : undefined}>
      {busy ? t('copy.loading.localize') : t('common.action.localize')}
      {!busy && nAbnormal > 0 && <span className="nl-localize-count" aria-hidden="true">{nAbnormal}</span>}
    </button>
  )

  const scale = scalePick?.id === series.active ? scalePick.scale : autoScale(series, at)
  const nWorse = countWorse(rows, at)
  const evoBar = (
    <div className="nl-actionbar nl-evo-bar" ref={barRef}>
      <div className="nl-evo-counts">{/* same count as the form (fields); how many signs the table groups them in is on its own switch */}<span>{evoN('altered', nAbnormal, l)}</span>{nWorse > 0 && <b>{evoN('worsen', nWorse, l)}</b>}</div>
      <button type="button" className="nl-btn nl-btn-primary-blue" data-evo="date" onClick={() => setDateSheet({ kind: 'new' })}><Plus size={20} aria-hidden="true" />{evo('date', l)}</button>
      <button type="button" className="nl-btn nl-btn-primary nl-localize" disabled={busy || !canLocalize} onClick={() => setPanel('final')} aria-label={`${t('common.action.localize')}, ${evoN('altered', nAbnormal, l)}`}>
        {busy ? t('copy.loading.localize') : t('common.action.localize')}{!busy && nAbnormal > 0 && <span className="nl-localize-count" aria-hidden="true">{nAbnormal}</span>}
      </button>
    </div>
  )
  const evoMain = (
    <main className="nl-evo-main">
      {engineError && <p className="nl-notice nl-notice-warn" role="alert"><TriangleAlert size={16} aria-hidden="true" />{t('copy.error.engine')}</p>}
      {series.exams.map((d) => ({ d, n: reviewCounts(d.state.entries, d.state.pending.length).unconf + d.state.pending.length })).filter((x) => x.n > 0).map(({ d, n }) => (
        <button key={d.id} type="button" className="nl-review-banner" data-review-date={d.at} onClick={() => { dispatch({ type: 'selectDate', id: d.id }); setPanel('review') }}>
          <ListChecks size={20} aria-hidden="true" />{longDate(d.at, l)}: {trn('actionbar.pending', n, l)}<span className="nl-review-banner-cta">{t('actionbar.review')}</span>
        </button>))}
      <EvolutionView series={series} rows={rows} scale={scale} picked={scalePick?.id === series.active} onScale={(s) => setScalePick({ id: series.active, scale: s })} desktop={desktop} onSelect={(id) => dispatch({ type: 'selectDate', id })} onOnset={() => setDateSheet({ kind: 'onset' })}
        onDictate={() => setPanel('voice')} onEditDate={(id) => setDateSheet({ kind: 'edit', id })} onAddChange={() => { setEvoView(false); setOpen(''); window.scrollTo(0, 0) }}
        onCell={(ptr) => { const hit = lookupLeaf(ptr); if (hit) goTo(hit.ref.section.id, hit.ref.field.ptr, hit.ref.group.id, !!hit.ref.group.more || !!hit.ref.field.more, hit.side) }} />
    </main>
  )

  // Over the course every date has its own review: say which one, and go on to the next date with something to confirm.
  const nextReview = inEvo ? series.exams.find((d) => d.id !== series.active && reviewCounts(d.state.entries, d.state.pending.length).unconf + d.state.pending.length > 0) : undefined
  const reviewSheet = panel === 'review' && (
    <Sheet key={inEvo ? series.active : 'one'} title={inEvo ? evo('review.date', l, { d: longDate(activeExam(series).at, l) }) : t('review.title')}
      subtitle={[reviewSubtitle, nextReview && evo('review.next', l, { d: longDate(nextReview.at, l) })].filter(Boolean).join(' · ')} onClose={() => setPanel(null)} tall variant={desktop ? 'dialog' : 'sheet'} footer={<ReviewFooter onKeep={() => setPanel(null)} onDone={() => { if (nextReview) dispatch({ type: 'selectDate', id: nextReview.id }); else setPanel(null) }} />}>
      <ReviewBody onWhere={answerWhere} />
    </Sheet>
  )

  return (
    <Ctx.Provider value={ctx}>
      <div className={`nl-app${desktop ? ' is-desktop' : ' is-mobile'}`}>
        {header}
        {inEvo ? evoMain : desktop && resView && result ? (
          <main className="nl-main nl-main-result">
            <section className="nl-col-viewer"><ViewerPanel out={viewerOut} exam={sentExam} payload={payload} lesionType={lesionType} /></section>
            <aside className="nl-col-side nl-col-result" aria-label={t('result.heading')}>
              <div className="nl-side-scroll">{engineError && <p className="nl-notice nl-notice-warn" role="alert"><TriangleAlert size={16} aria-hidden="true" />{t('copy.error.engine')}</p>}{resultBlock}</div>
            </aside>
          </main>
        ) : desktop ? (
          <main className="nl-main">
            <div className="nl-col-form">{form}</div>
            <aside className="nl-col-side" aria-label={t('result.heading')}>
              {panel === 'review' ? (
                <div className="nl-sidepanel">
                  <div className="nl-sidepanel-head"><h2>{t('review.title')}</h2><p className="nl-muted">{reviewSubtitle}</p></div>
                  <div className="nl-sidepanel-body"><ReviewBody onWhere={answerWhere} /></div>
                  <div className="nl-sidepanel-foot"><ReviewFooter onKeep={() => setPanel(null)} /></div>
                </div>
              ) : (
                <>
                  <ViewerPanel out={viewerOut} exam={sentExam} payload={payload} lesionType={lesionType} />
                  <div className="nl-side-scroll">{engineError && <p className="nl-notice nl-notice-warn" role="alert"><TriangleAlert size={16} aria-hidden="true" />{t('copy.error.engine')}</p>}{resultBlock}</div>
                  <div className="nl-side-foot">
                    <span className="nl-muted nl-small">{progressText}</span>
                    {localizeBtn}
                  </div>
                </>
              )}
            </aside>
          </main>
        ) : mobileResult && result ? (
          <main className="nl-main-mobile nl-result-screen">
            <ViewerPanel out={viewerOut} exam={sentExam} payload={payload} lesionType={lesionType} compact />
            {resultBlock}
          </main>
        ) : (
          <main className="nl-main-mobile">{form}</main>
        )}
        {inEvo && evoBar}
        {!inEvo && !desktop && !(mobileResult && result) && (
          <div className="nl-actionbar" ref={barRef}>
            <div className="nl-actionbar-info">
              <span>{progressText}</span>
              {toReview > 0 && <button type="button" className="nl-link" onClick={() => setPanel('review')}>{trn('section.pending', toReview, l)}</button>}
            </div>
            {localizeBtn}
          </div>
        )}
        {reviewSheet && (!desktop || inEvo) && reviewSheet}
        {panel === 'voice' && (
          <Sheet title={t('voice.title')} onClose={() => setPanel(null)} variant={desktop ? 'dialog' : 'sheet'}>
            <VoiceCapture stt={touring ? scriptedStt : undefined} initialText={params.get('review') ?? ''} dated={inEvo ? { series, dispatch } : undefined} onDone={() => setPanel('review')} />
          </Sheet>
        )}
        {panel === 'examples' && (
          <Sheet title={ux('examples.title', l)} subtitle={ux('examples.subtitle', l)} onClose={() => setPanel(null)} variant={desktop ? 'dialog' : 'sheet'}>
            <section className="nl-example-group" aria-labelledby="exg-series">
              <h3 id="exg-series" className="nl-example-group-title">{evo('ex.group', l)} <span className="nl-example-count">{SERIES_EXAMPLES.length}</span></h3>
              <ul className="nl-examples">
                {SERIES_EXAMPLES.map((e) => <li key={e.id}><button type="button" className="nl-example" data-series={e.id} onClick={() => askExample(e.id)}><ChartNoAxesGantt size={20} aria-hidden="true" /><span>{e.name[l]}</span></button></li>)}
              </ul>
            </section>
            {EXAMPLE_GROUPS.map((g) => (
              <section key={g.id} className="nl-example-group" aria-labelledby={`exg-${g.id}`}>
                <h3 id={`exg-${g.id}`} className="nl-example-group-title">{g[l]} <span className="nl-example-count">{g.items.length}</span></h3>
                <ul className="nl-examples">
                  {g.items.map((e) => (
                    <li key={e.id}>
                      <button type="button" className="nl-example" data-example={e.id} onClick={() => askExample(e.id)}>
                        <BookOpen size={20} aria-hidden="true" /><span>{e.name![l]}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </Sheet>
        )}
        {panel === 'syndrome' && syn && (
          <Sheet title={syn.group === 'cn.VII' ? `${ux('syndrome.facial', l)} ${syn.label[l].toLowerCase()}` : syn.label[l]} onClose={() => setPanel(null)} variant={desktop ? 'dialog' : 'sheet'}>
            <SyndromeBody key={`${syn.id}:${synSide ?? ''}`} preset={syn} initialSide={synSide} onApply={(side) => applySyndrome(syn, side)} />
          </Sheet>
        )}
        {panel === 'builder' && builder && (
          <Sheet title={builder.label[l]} onClose={() => setPanel(null)} variant={desktop ? 'dialog' : 'sheet'}>
            <BuilderBody key={`${builder.id}:${synSide ?? ''}:${answering ?? ''}`} builder={builder} initialSide={synSide} onApply={(patches) => { dispatch({ type: 'propose', patches, raw: builder.label[l] }); if (answering) dispatch({ type: 'dismiss', id: answering }); setAnswering(null); setBuilder(null); setPanel('review') }} />
          </Sheet>
        )}
        {panel === 'final' && (
          <Sheet title={t('final.title')} onClose={() => setPanel(null)} variant={desktop ? 'dialog' : 'sheet'} tall
            footer={<>
              {toReview > 0 && <button type="button" className="nl-btn nl-btn-secondary" onClick={() => setPanel('review')}>{t('actionbar.review')}</button>}
              <button type="button" className="nl-btn nl-btn-primary nl-grow" disabled={blocked || busy} onClick={localize}>{busy ? t('copy.loading.localize') : t('final.go')}</button>
            </>}>
            <FinalCheck problems={problems} confirmDefaults={confirmDefaults} setConfirmDefaults={setConfirmDefaults} dates={at + 1} />
            {engineError && <p className="nl-notice nl-notice-warn" role="alert"><TriangleAlert size={16} aria-hidden="true" />{t('copy.error.engine')}</p>}
          </Sheet>
        )}
        <button id="nl-localize-direct" type="button" hidden onClick={localize} />
        {confirmAsk && (
          <ConfirmDialog
            title={confirmAsk.kind === 'new' ? t('app.newExam') : confirmAsk.kind === 'date' ? evo('remove', l) : confirmAsk.kind === 'file' ? ux('file.open', l) : ux('examples.title', l)}
            message={confirmAsk.kind === 'new' ? t('app.newExamConfirm') : confirmAsk.kind === 'date' ? evo('removed.ask', l, { d: longDate(series.exams.find((d) => d.id === confirmAsk.id)?.at ?? '', l) }) : confirmAsk.kind === 'file' ? ux('file.replace', l) : ux('examples.replace', l)}
            onClose={() => setConfirmAsk(null)}
            onConfirm={async () => {
              const ask = confirmAsk
              if (ask.kind === 'file') { setConfirmAsk(null); openFile(ask.opened); return }
              setConfirmAsk(null)
              if (ask.kind === 'new') startNew()
              else if (ask.kind === 'date') dispatch({ type: 'removeDate', id: ask.id })
              else await openExample(ask.id)
            }}
          />
        )}
        {dateSheet && <DateSheet mode={dateSheet} series={series} scale={scale} desktop={desktop} onClose={() => setDateSheet(null)}
          onAdd={(m) => { dispatch({ type: 'addDate', at: m }); setDateSheet(null) }} onMove={(id, m) => { dispatch({ type: 'moveDate', id, at: m }); setDateSheet(null) }}
          onOnset={(onset) => { dispatch({ type: 'setOnset', onset }); setDateSheet(null) }} onRemove={(id) => { setDateSheet(null); setConfirmAsk({ kind: 'date', id }) }} />}
        <input ref={fileRef} type="file" accept=".json,application/json" hidden data-file="input" onChange={(e) => void pickFile(e.target.files?.[0])} />
        {touring && <Suspense fallback={null}><Tutorial l={l} start={memory.step} onStep={onTutorialStep} setScene={setScene} onExit={endTutorial} /></Suspense>}
        {tutNote && !touring && <div className="nl-toast nl-toast-stay" role="status" data-tut="note"><span>{tut(tutNote, l)}</span>
          {tutNote === 'dismissed' && <button type="button" onClick={() => { remember({ ...memory, hidden: false }); setTutNote(null) }}>{tut('undo', l)}</button>}</div>}
        {alertMsg && <div className="nl-toast nl-toast-stay" role="alert"><span>{alertMsg}</span><button type="button" onClick={() => setAlertMsg(null)}>{t('common.action.close')}</button></div>}
        {toastMsg && !alertMsg && <div className="nl-toast" role="status">{toastMsg}</div>}
      </div>
    </Ctx.Provider>
  )
}
