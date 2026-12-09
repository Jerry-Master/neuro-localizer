import { BookOpen, ChevronLeft, Ellipsis, ListChecks, Mic } from 'lucide-react'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { FIELDS, SECTIONS } from './catalog/catalog'
import type { Locale } from './catalog/types'
import { Ctx, type AppCtx, type FocusRequest, type FocusSide } from './app/ctx'
import { EXAMPLES, EXAMPLE_GROUPS } from './app/examples'
import { tr, trn } from './i18n/strings'
import { blockers, serialize } from './model/exam'
import { reducer } from './model/store'
import { abnormalCount, initialState } from './model/defaults'
import { ux, uxn } from './i18n/ux'
import { validateExam } from './model/validate'
import { runEngine } from './engine/run'
import { VoiceCapture } from './components/Capture'
import { Logo } from './components/Logo'
import { FinalCheck } from './components/FinalCheck'
import { NATURES, ResultCard } from './components/Result'
import { viewerPayload } from './result/highlight'
import { present } from './result/present'
import { ReviewBody, ReviewFooter, reviewCounts } from './components/Review'
import { SearchBox, SyndromeBody } from './components/Search'
import type { Hit } from './model/search'
import { proposePreset, type PresetSide } from './model/presets'
import type { Preset } from './catalog/types'
import { SectionView } from './components/Section'
import { MiniMap, SectionGrid } from './components/SectionGrid'
import { Sheet } from './components/Sheet'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ViewerPanel } from './components/Viewer'

type Panel = null | 'voice' | 'review' | 'final' | 'examples' | 'syndrome'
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
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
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
  const nAbnormal = useMemo(() => abnormalCount(state.entries), [state.entries])
  const progressText = uxn('bar.abnormal', nAbnormal, l)
  const { unconf } = reviewCounts(state.entries, state.pending.length)
  const toReview = unconf + state.pending.length
  const blocked = blockers(state).length > 0
  const canLocalize = nFindings > 0 || state.pending.length > 0
  const [confirmAsk, setConfirmAsk] = useState<null | { kind: 'new' } | { kind: 'example'; id: string }>(null)

  // Demo hooks for screenshots / examples: ?example=<case>&review=<text>
  useEffect(() => {
    const ex = params.get('example'); const rv = params.get('review'); const go = params.get('localize')
    ;(async () => {
      if (ex) { const e = EXAMPLES.find((x) => x.id === ex); if (e) dispatch({ type: 'load', exam: await e.load() }) }
      if (go && ex) setTimeout(() => document.getElementById('nl-localize-direct')?.click(), 50)
      if (rv) setPanel('voice')
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const localize = async () => {
    setEngineError(false); setProblems([])
    let exam: any
    try { exam = serialize(state, { locale: l, confirmDefaults, allowOpen: true }) } catch { setPanel('final'); return }
    const v = validateExam(exam, l)
    if (!v.ok) { console.error('[NeuroUI] validación', v.raw); setProblems(v.problems); setPanel('final'); return }
    setBusy(true)
    try {
      const out = await runEngine(exam)
      setResult(out); setSentExam(exam); setPanel(null); setNature('')
      if (desktop) setResView(true); else setMobileResult(true)
      window.scrollTo(0, 0)
    } catch (e) { console.error('[NeuroUI] motor', e); setEngineError(true) } finally { setBusy(false) }
  }

  // The engine writes headline/warnings in meta.locale: after a language switch, localize again with the other locale (same exam, same data).
  useEffect(() => {
    if (!result || !sentExam || sentExam.meta?.locale === l) return
    let alive = true
    const ex = { ...sentExam, meta: { ...sentExam.meta, locale: l } }
    runEngine(ex).then((out) => { if (alive) { setResult(out); setSentExam(ex) } }).catch((e) => console.error('[NeuroUI] motor', e))
    return () => { alive = false }
  }, [l, result, sentExam])

  const lesionType = NATURES.find((n) => n.id === nature)?.viewer
  // The engine abstains («No puedo localizar con seguridad»): the viewer must not paint a candidate as if it were the result.
  const viewerOut = useMemo(() => (result && /^undetermined/.test(present(result).headline) ? { ...result, hypotheses: [], highlight: undefined } : result), [result])
  const payload = useMemo(() => viewerPayload(result), [result])
  const reviewSubtitle = trn('review.subtitle', toReview, l, { pending: state.pending.length })

  const header = (
    <header className="nl-header">
      {(desktop ? resView : mobileResult)
        ? <button type="button" className="nl-btn nl-btn-tertiary" onClick={() => { setMobileResult(false); setResView(false) }}><ChevronLeft size={20} aria-hidden="true" />{t('common.action.edit')}</button>
        : <div className="nl-brand"><Logo /><span className="nl-brand-sub">{t('app.subtitle')}</span></div>}
      <div className="nl-header-actions">
        {desktop && <>
          <button type="button" className="nl-btn nl-btn-secondary" onClick={() => setPanel('examples')}><BookOpen size={18} aria-hidden="true" />{ux('examples.button', l)}</button>
          <button type="button" className="nl-btn nl-btn-secondary" onClick={() => setPanel('voice')}><Mic size={18} aria-hidden="true" />{t('input.voice')}</button>
        </>}
        <span className="nl-menu">
          <button type="button" className="nl-icon-btn" aria-label={t('app.menu')} aria-expanded={menu} onClick={() => setMenu((m) => !m)}><Ellipsis size={22} /></button>
          {menu && (
            <span className="nl-menu-pop nl-menu-right" role="menu">
              <button type="button" role="menuitem" onClick={() => { const r = document.documentElement; const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; r.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem('nl-theme', r.dataset.theme) } catch { /* ignore */ } setMenu(false) }}>{l === 'es' ? 'Tema claro / oscuro' : 'Light / dark theme'}</button>
              <a role="menuitem" className="nl-menu-link" href="./revision.html">{ux('review.link', l)}</a>
              <button type="button" role="menuitem" onClick={() => { setMenu(false); if (!nFindings) { dispatch({ type: 'reset' }); setConfirmDefaults(false); setResult(null); setMobileResult(false); setResView(false) } else setConfirmAsk({ kind: 'new' }) }}>{t('app.newExam')}</button>
            </span>
          )}
        </span>
      </div>
    </header>
  )

  const inputBar = (
    <div className="nl-inputs" role="group" aria-label={t('input.title')}>
      <button type="button" className="nl-input-btn" onClick={() => setPanel('voice')}><Mic size={22} aria-hidden="true" />{t('input.voice')}</button>
      <button type="button" className="nl-input-btn" onClick={() => setPanel('examples')}><BookOpen size={22} aria-hidden="true" />{ux('examples.button', l)}</button>
    </div>
  )

  // Search / group jump: open the section (and «Más» when the item lives there), then scroll to the row or group.
  const goTo = (id: string, ptr?: string, group?: string, more?: boolean, side?: FocusSide, block: ScrollLogicalPosition = 'center') => {
    setMobileResult(false); setResView(false); setOpen(id)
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
    if (h.kind === 'item') goTo(h.section.id, h.field.ptr, h.group.id, !!h.group.more || !!h.field.more, h.side)
    else if (h.kind === 'group') goTo(h.section.id, undefined, h.group.id, !!h.group.more)
    else goTo(h.section.id)
  }
  const applySyndrome = (p: Preset, side: PresetSide) => {
    dispatch(proposePreset(p, side, l))
    setSyn(null); setPanel('review')
  }

  const form = (
    <div className="nl-form">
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
        </div>
      )}
    </div>
  )

  const resultBlock = result ? <ResultCard out={result} nature={nature} setNature={setNature} exam={sentExam} onExamine={(id, ptr, side) => {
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

  const reviewSheet = panel === 'review' && (
    <Sheet title={t('review.title')} subtitle={reviewSubtitle} onClose={() => setPanel(null)} tall footer={<ReviewFooter onKeep={() => setPanel(null)} />}>
      <ReviewBody />
    </Sheet>
  )

  return (
    <Ctx.Provider value={ctx}>
      <div className={`nl-app${desktop ? ' is-desktop' : ' is-mobile'}`}>
        {header}
        {desktop && resView && result ? (
          <main className="nl-main nl-main-result">
            <section className="nl-col-viewer"><ViewerPanel out={viewerOut} exam={sentExam} payload={payload} lesionType={lesionType} /></section>
            <aside className="nl-col-side nl-col-result" aria-label={t('result.heading')}>
              <div className="nl-side-scroll">{engineError && <p className="nl-notice nl-notice-warn" role="alert">{t('copy.error.engine')}</p>}{resultBlock}</div>
            </aside>
          </main>
        ) : desktop ? (
          <main className="nl-main">
            <div className="nl-col-form">{form}</div>
            <aside className="nl-col-side" aria-label={t('result.heading')}>
              {panel === 'review' ? (
                <div className="nl-sidepanel">
                  <div className="nl-sidepanel-head"><h2>{t('review.title')}</h2><p className="nl-muted">{reviewSubtitle}</p></div>
                  <div className="nl-sidepanel-body"><ReviewBody /></div>
                  <div className="nl-sidepanel-foot"><ReviewFooter onKeep={() => setPanel(null)} /></div>
                </div>
              ) : (
                <>
                  <ViewerPanel out={viewerOut} exam={sentExam} payload={payload} lesionType={lesionType} />
                  <div className="nl-side-scroll">{engineError && <p className="nl-notice nl-notice-warn" role="alert">{t('copy.error.engine')}</p>}{resultBlock}</div>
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
        {!desktop && !(mobileResult && result) && (
          <div className="nl-actionbar" ref={barRef}>
            <div className="nl-actionbar-info">
              <span>{progressText}</span>
              {toReview > 0 && <button type="button" className="nl-link" onClick={() => setPanel('review')}>{trn('section.pending', toReview, l)}</button>}
            </div>
            {localizeBtn}
          </div>
        )}
        {reviewSheet && !desktop && reviewSheet}
        {panel === 'voice' && (
          <Sheet title={t('voice.title')} onClose={() => setPanel(null)} variant={desktop ? 'dialog' : 'sheet'}>
            <VoiceCapture initialText={params.get('review') ?? ''} onDone={() => setPanel('review')} />
          </Sheet>
        )}
        {panel === 'examples' && (
          <Sheet title={ux('examples.title', l)} subtitle={ux('examples.subtitle', l)} onClose={() => setPanel(null)} variant={desktop ? 'dialog' : 'sheet'}>
            {EXAMPLE_GROUPS.map((g) => (
              <section key={g.id} className="nl-example-group" aria-labelledby={`exg-${g.id}`}>
                <h3 id={`exg-${g.id}`} className="nl-example-group-title">{g[l]} <span className="nl-example-count">{g.items.length}</span></h3>
                <ul className="nl-examples">
                  {g.items.map((e) => (
                    <li key={e.id}>
                      <button type="button" className="nl-example" data-example={e.id} onClick={async () => {
                        if (nAbnormal > 0) { setConfirmAsk({ kind: 'example', id: e.id }); return }
                        dispatch({ type: 'load', exam: await e.load() }); setResult(null); setMobileResult(false); setResView(false); setOpen(''); setPanel(null)
                      }}>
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
        {panel === 'final' && (
          <Sheet title={t('final.title')} onClose={() => setPanel(null)} variant={desktop ? 'dialog' : 'sheet'} tall
            footer={<>
              {toReview > 0 && <button type="button" className="nl-btn nl-btn-secondary" onClick={() => setPanel('review')}>{t('actionbar.review')}</button>}
              <button type="button" className="nl-btn nl-btn-primary nl-grow" disabled={blocked || busy} onClick={localize}>{busy ? t('copy.loading.localize') : t('final.go')}</button>
            </>}>
            <FinalCheck problems={problems} confirmDefaults={confirmDefaults} setConfirmDefaults={setConfirmDefaults} />
            {engineError && <p className="nl-notice nl-notice-warn" role="alert">{t('copy.error.engine')}</p>}
          </Sheet>
        )}
        <button id="nl-localize-direct" type="button" hidden onClick={localize} />
        {confirmAsk && (
          <ConfirmDialog
            title={confirmAsk.kind === 'new' ? t('app.newExam') : ux('examples.title', l)}
            message={confirmAsk.kind === 'new' ? t('app.newExamConfirm') : ux('examples.replace', l)}
            onClose={() => setConfirmAsk(null)}
            onConfirm={async () => {
              const ask = confirmAsk
              setConfirmAsk(null)
              if (ask.kind === 'new') {
                dispatch({ type: 'reset' }); setConfirmDefaults(false); setResult(null); setMobileResult(false); setResView(false)
              } else {
                const e = EXAMPLES.find((x) => x.id === ask.id)
                if (e) { dispatch({ type: 'load', exam: await e.load() }); setResult(null); setMobileResult(false); setResView(false); setOpen(''); setPanel(null) }
              }
            }}
          />
        )}
        {toastMsg && <div className="nl-toast" role="status">{toastMsg}</div>}
      </div>
    </Ctx.Provider>
  )
}
