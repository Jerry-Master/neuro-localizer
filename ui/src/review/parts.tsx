import { Check, X } from 'lucide-react'
import type { Stats, Verdict } from './model'
import { MAP_CHIPS, MAP_PINS, reviewed } from './model'

export function SegBar({ s, h = 8 }: { s: Stats; h?: number }) {
  const rest = Math.max(s.total - s.n - s.a - s.q, 0)
  return (
    <div className="rv-seg" style={{ height: h }} role="img" aria-label={`${reviewed(s)} de ${s.total} revisadas`}>
      <i style={{ flex: s.n, background: 'var(--nl-primary)' }} /><i style={{ flex: s.a, background: 'var(--nl-accent)' }} />
      <i style={{ flex: s.q, background: 'var(--nl-text)' }} /><i style={{ flex: rest, background: 'var(--nl-surface-2)' }} />
    </div>
  )
}

export function Sq({ v }: { v?: Verdict }) {
  return (
    <span className={`rv-sq${v === 'ok' ? ' is-n' : v === 'objection' ? ' is-a' : v === 'unsure' ? ' is-q' : ''}`} aria-label={v === 'ok' ? 'Conforme' : v === 'objection' ? 'Objeción' : v === 'unsure' ? 'Dudas' : 'Pendiente'}>
      {v === 'ok' ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : v === 'objection' ? <X size={15} strokeWidth={3} aria-hidden="true" /> : v === 'unsure' ? '?' : null}
    </span>
  )
}

export function Legend() {
  return (
    <div className="rv-legend">
      <span><i style={{ background: 'var(--nl-primary)' }} />conforme</span><span><i style={{ background: 'var(--nl-accent)' }} />objeción</span>
      <span><i style={{ background: 'var(--nl-text)' }} />dudas</span><span><i style={{ background: 'var(--nl-surface-2)' }} />pendiente</span>
    </div>
  )
}

/** Stylised lateral neuraxis (same drawing as the design board). */
function Neuraxis() {
  return (
    <svg viewBox="0 0 400 420" className="rv-brain" role="img" aria-label="Neuroeje: corteza, cerebelo, tronco y médula" xmlns="http://www.w3.org/2000/svg">
      <g strokeWidth="1.3" stroke="var(--nl-text-muted)">
        <path d="M214 352L236 352L234 420L216 420Z" fill="var(--nl-surface-3)" />
        <path d="M62 196C46 120 104 50 198 46C292 42 352 98 346 168C343 204 322 226 292 233L152 240C108 242 76 228 62 196Z" fill="var(--nl-surface-2)" />
        <path d="M96 214C120 252 190 258 232 236" fill="none" />
        {['M92 170C120 140 150 150 170 128', 'M130 104C150 120 176 108 196 90', 'M186 70C206 96 238 82 262 66', 'M250 100C270 126 300 118 322 96', 'M112 200C150 190 176 206 214 190', 'M226 150C250 172 282 160 306 184', 'M148 140C160 160 140 176 158 192', 'M284 136C292 154 276 168 288 184']
          .map((d) => <path key={d} d={d} fill="none" strokeWidth=".9" opacity=".55" />)}
        <path d="M226 252C240 232 300 228 326 246C340 262 318 296 282 298C250 300 224 280 226 252Z" fill="var(--nl-surface-3)" />
        <path d="M196 226L246 226C252 262 254 290 244 330L236 352L214 352L206 322C196 288 194 256 196 226Z" fill="var(--nl-surface-3)" />
      </g>
    </svg>
  )
}

export function LevelMap({ stats, active, onPick, firedBy }: { stats: Record<string, Stats>; active: string; onPick: (k: string) => void; firedBy: Record<string, number> }) {
  const label = (title: string, s?: Stats, extra = '') => `${title}: ${s ? reviewed(s) : 0} de ${s?.total ?? 0} revisadas${extra}`
  return (
    <div className="rv-map">
      <span className="rv-lbl rv-map-title">Nivel anatómico</span>
      <Neuraxis />
      {MAP_PINS.filter((p) => stats[p.key]?.total).map((p) => {
        const s = stats[p.key]
        return (
          <button key={p.key} type="button" className={`rv-pin${active === p.key ? ' is-on' : ''}${firedBy[p.key] ? ' is-fired' : ''}`} style={{ left: p.x, top: p.y }}
            aria-pressed={active === p.key} aria-label={label(p.title, s, firedBy[p.key] ? ` · ${firedBy[p.key]} se activan con el caso` : '')} onClick={() => onPick(p.key)}>
            <b>{p.label}</b><SegBar s={s} h={5} /><span className="rv-mono">{reviewed(s)}/{s.total}{s.a ? <span className="rv-ko"> · {s.a}✗</span> : null}</span>
          </button>
        )
      })}
      <div className="rv-map-foot">
        <div className="rv-chips">
          {MAP_CHIPS.filter((c) => stats[c.key]?.total).map((c) => (
            <button key={c.key} type="button" className={`rv-tg${active === c.key ? ' is-on' : ''}`} aria-pressed={active === c.key} onClick={() => onPick(c.key)}>
              {c.label}<span className="rv-mono">{reviewed(stats[c.key])}/{stats[c.key].total}</span>
            </button>
          ))}
        </div>
        <Legend />
      </div>
    </div>
  )
}
