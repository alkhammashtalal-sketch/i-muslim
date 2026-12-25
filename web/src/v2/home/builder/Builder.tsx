// «صمّم صفحتك» (add-on 0072-add256, Talal 26 November 15:24 «موافق»; board Builder, approved as it is, go.md 15:33): the
// reader builds the home section by section, in seven steps, over a live preview of their own page; then «صفحتك جاهزة».
// Its own chunk (App.tsx loads it when opened). The preview is the home's own page (MihrabHome in preview mode, given
// by App), scaled and scrolled to the section in hand, ringed in gold, the rest dimmed; no labels on it (§2). The
// options are drawn from the real skins with the reader's data (Thumbs.tsx, §4). While open, the home's sky rests
// (idle.ts holdSky): no second sky runs beside the preview (§6). The design, the draft and «تصميمي» are kept with the
// other settings (§5, settings.ts), so they travel to iCloud and the backup file with them.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { langMeta, numberLocale, useI18n } from '../../../i18n'
import { OVER, useClockOver } from '../../../native/status-bar'
import type { Settings } from '../../../settings'
import { holdSky } from '../sky/idle'
import { reducedMotion } from '../sky/full/states'
import { useFit } from '../mihrab/fit'
import type { LookDef } from '../sections/registry'
import { DEFAULTS, STEPS, choose, defOf, fits, optionsOf, rebase, startOf, draftOf, designOf, type Design, type DesignKey, type StepId } from './model'
import { builderText, fillB, type BuilderText } from './strings'
import { Thumb, ThumbFactory } from './Thumbs'
import './builder.css'

type Props = {
  settings: Settings
  update: (p: Partial<Settings>) => void
  /** the home's page drawn with a look (App.tsx: MihrabHome in preview mode) */
  page: (def: LookDef) => ReactNode
  onClose: () => void
  onDone: () => void
}

const TITLE: Record<StepId, [keyof BuilderText, keyof BuilderText]> = {
  base: ['baseTitle', 'baseHint'],
  hero: ['heroTitle', 'heroHint'],
  next: ['nextTitle', 'nextHint'],
  ask: ['askTitle', 'askHint'],
  tiles: ['tilesTitle', 'tilesHint'],
  name: ['nameTitle', 'nameHint'],
  cards: ['cardsTitle', 'cardsHint'],
}
/** The step's short name (the «عدّل جزء» list, the base change's line). */
const stepName = (b: BuilderText, s: StepId) => (s === 'base' ? b.baseTitle : (b[TITLE[s][0]] as string))

/** A text that keeps to its frame (add255 §5 fit.ts). */
function Fit({ children, className = '' }: { children: ReactNode; className?: string }) {
  const r = useRef<HTMLSpanElement>(null)
  useFit(r, undefined, [children])
  return (
    <span ref={r} className={`bd-fit ${className}`}>
      {children}
    </span>
  )
}

export default function Builder({ settings, update, page, onClose, onDone }: Props) {
  const { lang } = useI18n()
  const b = builderText(lang)
  const dir = langMeta(lang).dir
  const num = (n: number) => new Intl.NumberFormat(numberLocale(lang)).format(n)
  const start = useMemo(() => startOf(draftOf(settings.draft), designOf(settings.mine)), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [d, setD] = useState<Design>(start.d)
  // 0–6: the steps; 7: «صفحتك جاهزة»
  const [step, setStep] = useState(start.step)
  const [tab, setTab] = useState<'crest' | 'arch'>('crest')
  const [ask, setAsk] = useState<{ key: DesignKey; id: string } | null>(null)
  const [changed, setChanged] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const def = useMemo(() => defOf(d), [d])

  // the phone's clock over this page's paper, the home under it whatever it is
  useClockOver('paper', OVER.layer)
  // the home's sky rests while the builder is open (§6)
  useEffect(() => {
    holdSky(true)
    return () => holdSky(false)
  }, [])
  // the draft (§5): kept at every change, so leaving midway keeps it; not before the first change
  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    if (step < STEPS.length) update({ draft: { d, step } })
  }, [d, step]) // eslint-disable-line react-hooks/exhaustive-deps
  // Escape leaves (the draft stays)
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && (ask ? setAsk(null) : editing ? setEditing(false) : onClose())
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [ask, editing, onClose])
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    root.current?.focus({ preventScroll: true })
  }, [])

  const setBase = (base: Design['base'], then?: { key: DesignKey; id: string }) => {
    const r = rebase(d, base)
    let next = r.design
    if (then) next = choose(next, then.key, then.id)
    const names = r.changed.filter((k) => k !== then?.key && k !== 'crest').map((k) => stepName(b, k as StepId))
    setChanged(names.length ? fillB(b.changed, { list: names.join(lang === 'ar' ? '، ' : ', ') }) : null)
    setD(next)
  }
  const pick = (key: DesignKey, id: string) => {
    if (!fits(key, id, d.base)) return setAsk({ key, id })
    setChanged(null)
    setD(choose(d, key, id))
  }

  const apply = () => {
    update({ mine: d, mineOn: true, draft: undefined })
    onDone()
  }
  const revert = () => {
    // «السماء في المحراب», and «تصميمي» kept (§5)
    update({ mine: d, mineOn: false, look: 'mihrab', draft: undefined })
    onDone()
  }

  const id = STEPS[step] as StepId | undefined
  const total = STEPS.length
  return (
    <div ref={root} className="bd-root" dir={dir} role="dialog" data-back={step > 0 && step < total && !ask && !editing ? '.bd-back' : true} aria-modal="true" aria-labelledby="bd-title" tabIndex={-1} data-testid="builder" data-step={id ?? 'ready'}>
      <ThumbFactory page={page} />
      <header className="bd-top">
        <div className="bd-bar">
          <button type="button" className="bd-back" onClick={() => (step === 0 || step === total ? onClose() : setStep(step - 1))} aria-label={b.close} data-testid="builder-back">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
          <h2 id="bd-title" className="bd-title">
            <Fit>{id ? b.title : b.readyTitle}</Fit>
          </h2>
          <span className="bd-count" data-testid="builder-count">
            {id ? <Fit>{fillB(b.stepOf, { n: num(step + 1), total: num(total) })}</Fit> : null}
          </span>
        </div>
        {id && (
          <div className="bd-dots" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span key={s} className={`bd-dot${i < step ? ' is-done' : i === step ? ' is-on' : ''}`} />
            ))}
          </div>
        )}
      </header>

      {id === 'base' ? (
        <BaseStep b={b} d={d} lang={lang} page={page} onBase={(base) => setBase(base)} />
      ) : id ? (
        <StepView b={b} step={step} id={id} d={d} def={def} lang={lang} tab={tab} setTab={setTab} page={page} changed={changed} onPick={pick} num={num} />
      ) : (
        <Ready b={b} d={d} def={def} page={page} />
      )}

      <div className="bd-actions">
        {id ? (
          <>
            <button type="button" className="bd-btn is-primary" onClick={() => (setChanged(null), setStep(step + 1))} data-testid="builder-next">
              <Fit>{b.next}</Fit>
            </button>
            {step > 0 && (
              <button type="button" className="bd-btn" onClick={() => (setChanged(null), setStep(step - 1))} data-testid="builder-prev">
                <Fit>{b.prev}</Fit>
              </button>
            )}
          </>
        ) : (
          <>
            <button type="button" className="bd-revert" onClick={revert} data-testid="builder-revert">
              <Fit>{b.revert}</Fit>
            </button>
            <button type="button" className="bd-btn is-primary" onClick={apply} data-testid="builder-apply">
              <Fit>{b.apply}</Fit>
            </button>
            <button type="button" className="bd-btn" onClick={() => setEditing(true)} data-testid="builder-edit">
              <Fit>{b.edit}</Fit>
            </button>
          </>
        )}
      </div>

      {ask && (
        <div className="bd-scrim" onClick={() => setAsk(null)}>
          <div className="bd-confirm" role="alertdialog" aria-modal="true" aria-labelledby="bd-confirm-t" onClick={(e) => e.stopPropagation()} data-testid="builder-confirm">
            <p id="bd-confirm-t" className="bd-confirm-t">
              {d.base === 'paper' ? b.needSky : b.needPaper}
            </p>
            <div className="bd-confirm-row">
              <button
                type="button"
                className="bd-btn is-primary"
                autoFocus
                onClick={() => {
                  setBase(d.base === 'paper' ? 'sky' : 'paper', ask)
                  setAsk(null)
                }}
                data-testid="builder-confirm-yes"
              >
                <Fit>{b.changeBase}</Fit>
              </button>
              <button type="button" className="bd-btn" onClick={() => setAsk(null)} data-testid="builder-confirm-no">
                <Fit>{b.cancel}</Fit>
              </button>
            </div>
          </div>
        </div>
      )}
      {editing && (
        <div className="bd-scrim" onClick={() => setEditing(false)}>
          <div className="bd-confirm" role="dialog" aria-modal="true" aria-labelledby="bd-edit-t" onClick={(e) => e.stopPropagation()} data-testid="builder-edit-list">
            <p id="bd-edit-t" className="bd-confirm-t">
              {b.edit}
            </p>
            <ol className="bd-edit-list">
              {STEPS.map((s, i) => (
                <li key={s}>
                  <button
                    type="button"
                    className="bd-edit-item"
                    onClick={() => {
                      setEditing(false)
                      setStep(i)
                    }}
                    data-testid={`builder-edit-${s}`}
                  >
                    <span className="bd-edit-n">{num(i + 1)}</span>
                    <Fit>{stepName(b, s)}</Fit>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  )
}

/** Step 1, «الأساس»: the two large cards and the note under them (board screen 2). */
function BaseStep({ b, d, lang, onBase }: { b: BuilderText; d: Design; lang: string; page: (def: LookDef) => ReactNode; onBase: (base: Design['base']) => void }) {
  const total = STEPS.length
  return (
    <div className="bd-base">
      <h3 className="bd-h">
        <Fit>{b.baseTitle}</Fit>
      </h3>
      <p className="bd-hint">{b.baseHint}</p>
      <div className="bd-base-cards" role="radiogroup" aria-label={b.baseTitle}>
        {(['paper', 'sky'] as const).map((base) => {
          const on = d.base === base
          const name = base === 'paper' ? b.basePaper : b.baseSky
          return (
            <button key={base} type="button" role="radio" aria-checked={on} className={`bd-opt is-big${on ? ' is-on' : ''}`} onClick={() => onBase(base)} aria-label={fillB(b.optionAria, { name, state: on ? b.selected : b.notSelected, n: new Intl.NumberFormat(numberLocale(lang)).format(1), total: new Intl.NumberFormat(numberLocale(lang)).format(total) })} data-testid={`builder-base-${base}`}>
              <span className="bd-opt-pic">
                <Thumb def={defOf(DEFAULTS[base])} section="page" lang={lang} w={183} h={340} />
                {on && <Tick />}
              </span>
              <span className="bd-opt-name">
                <Fit>{name}</Fit>
              </span>
            </button>
          )
        })}
      </div>
      <p className="bd-note">{b.baseNote}</p>
    </div>
  )
}

function Tick() {
  return (
    <span className="bd-tick" aria-hidden="true">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <path d="M5 12l5 5 9-10" />
      </svg>
    </span>
  )
}

/** Steps 2–7: the live preview on top, the white sheet with the options below (board screens 3 and 4). */
function StepView({ b, step, id, d, def, lang, tab, setTab, page, changed, onPick, num }: { b: BuilderText; step: number; id: Exclude<StepId, 'base'>; d: Design; def: LookDef; lang: string; tab: 'crest' | 'arch'; setTab: (t: 'crest' | 'arch') => void; page: (def: LookDef) => ReactNode; changed: string | null; onPick: (key: DesignKey, id: string) => void; num: (n: number) => string }) {
  const [title, hint] = TITLE[id]
  const tabs = id === 'hero' && d.base === 'paper'
  const key: DesignKey = id === 'hero' && tabs && tab === 'crest' ? 'crest' : id
  // the options on this base first, the others after them (faded, §3)
  const all = id === 'hero' ? optionsOf('hero', d.base, tabs ? tab : 'arch') : optionsOf(id, d.base)
  const opts = [...all.filter((o) => fits(key, o, d.base)), ...all.filter((o) => !fits(key, o, d.base))]
  return (
    <>
      <Preview def={def} section={id} page={page} label={b.preview} />
      <div className="bd-sheet" data-testid="builder-sheet">
        <span className="bd-grab" aria-hidden="true" />
        <h3 className="bd-h is-sheet">
          <Fit>{b[title] as string}</Fit>
        </h3>
        <p className="bd-hint is-sheet">{b[hint] as string}</p>
        {changed && (
          <p className="bd-changed" role="status" data-testid="builder-changed">
            {changed}
          </p>
        )}
        {tabs && (
          <div className="bd-tabs" role="tablist">
            {(['crest', 'arch'] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={`bd-tab${tab === t ? ' is-on' : ''}`} onClick={() => setTab(t)} data-testid={`builder-tab-${t}`}>
                <Fit>{t === 'crest' ? b.tabCrest : b.tabArch}</Fit>
              </button>
            ))}
          </div>
        )}
        <div className="bd-opts" role="group" aria-label={b[title] as string}>
          {opts.map((o) => {
            const on = d[key] === o
            const ok = fits(key, o, d.base)
            const name = b.names[o] ?? o
            const base = ok ? d.base : d.base === 'paper' ? 'sky' : 'paper'
            const thumbD = key === 'crest' ? choose(DEFAULTS.paper, 'crest', o) : choose(DEFAULTS[base], key, o)
            return (
              <button key={o} type="button" className={`bd-opt${on ? ' is-on' : ''}${ok ? '' : ' is-off'}`} onClick={() => onPick(key, o)} aria-label={fillB(b.optionAria, { name, state: on ? b.selected : b.notSelected, n: num(step + 1), total: num(STEPS.length) }) + (ok ? '' : `، ${base === 'sky' ? b.withSky : b.withPaper}`)} data-testid={`builder-opt-${o}`} data-fits={ok ? '1' : '0'}>
                <span className="bd-opt-pic">
                  <Thumb def={defOf(thumbD)} section={key === 'crest' ? 'hero' : id} lang={lang} w={84} h={124} />
                  {on && <Tick />}
                </span>
                <span className="bd-opt-name">
                  <Fit>{name}</Fit>
                </span>
                {!ok && (
                  <span className="bd-opt-base">
                    <Fit>{base === 'sky' ? b.withSky : b.withPaper}</Fit>
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

/** The live preview (§2): the page at the board's 430, scaled into a rounded frame, scrolled to the section; a soft gold
 *  ring on the section and the rest dimmed (the header: the frame itself turns gold). A 200 ms fade at each choice,
 *  none with reduced motion. Announced once as «معاينة صفحتك»; its inside is inert. */
function Preview({ def, section, page, label }: { def: LookDef; section: string; page: (def: LookDef) => ReactNode; label: string }) {
  const frame = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [ring, setRing] = useState<{ top: number; height: number } | null>(null)
  const [k, setK] = useState(1)
  const [y, setY] = useState(0)
  const whole = section === 'hero'
  // the fade at each choice
  const skinsKey = Object.values(def.skins).join(' ')
  const seen = useRef(skinsKey)
  useEffect(() => {
    if (seen.current === skinsKey) return
    seen.current = skinsKey
    if (reducedMotion()) return
    inner.current?.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
  }, [skinsKey])
  useLayoutEffect(() => {
    const f = frame.current
    const el = inner.current
    if (!f || !el) return
    let raf = 0
    const place = () => {
      raf = 0
      const scale = f.clientWidth / 430
      setK(scale)
      const secs = [...el.querySelectorAll<HTMLElement>(`[data-bsec="${section}"]`)]
      // a card drawn only once seen (its box still empty below the frame) is scrolled to by its place, and ringed once drawn
      const all = secs.flatMap((s) => [...s.children].map((c) => c.getBoundingClientRect()))
      const rects = all.some((r) => r.height > 0) ? all.filter((r) => r.height > 0) : all
      if (!rects.length) return setRing(null)
      const base = el.getBoundingClientRect().top
      const top = (Math.min(...rects.map((r) => r.top)) - base) / scale
      const bottom = Math.max(top + 120, (Math.max(...rects.map((r) => r.bottom)) - base) / scale)
      const room = f.clientHeight / scale
      const want = whole ? 0 : Math.max(0, top - Math.max(16, (room - (bottom - top)) / 2))
      setY(want)
      setRing(whole ? null : { top: top - want, height: bottom - top })
    }
    const kick = () => (raf ||= requestAnimationFrame(place))
    kick()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(kick) : null
    ro?.observe(el)
    ro?.observe(f)
    return () => {
      ro?.disconnect()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [section, whole, skinsKey])
  return (
    <div ref={frame} className={`bd-preview${whole ? ' is-whole' : ''}`} role="img" aria-label={label} data-testid="builder-preview">
      <div className="bd-preview-in" style={{ transform: `scale(${k}) translateY(${-y}px)` }}>
        <div ref={inner} className="bd-page" inert aria-hidden="true">
          {page(def)}
        </div>
      </div>
      {ring && <div className="bd-ring" style={{ top: ring.top * k, height: ring.height * k }} data-testid="builder-ring" aria-hidden="true" />}
    </div>
  )
}

/** «صفحتك جاهزة» (§5, board screen 5): the page in a phone frame fading out, and a chip for each section's choice. */
function Ready({ b, d, def, page }: { b: BuilderText; d: Design; def: LookDef; page: (def: LookDef) => ReactNode }) {
  const frame = useRef<HTMLDivElement>(null)
  const [k, setK] = useState(260 / 430)
  useLayoutEffect(() => {
    const f = frame.current
    if (f) setK(f.clientWidth / 430)
  }, [])
  const chips = [d.base === 'paper' ? b.basePaper : b.baseSky, d.hero.startsWith('mihrab-') ? b.names[d.crest] : b.names[d.hero], ...(d.hero.startsWith('mihrab-') && d.hero !== 'mihrab-lobed' ? [b.names[d.hero]] : []), b.names[d.next], b.names[d.ask], b.names[d.tiles], b.names[d.name], b.names[d.cards]]
  return (
    <div className="bd-ready">
      <div ref={frame} className="bd-phone" role="img" aria-label={b.preview} data-testid="builder-ready-preview">
        <div className="bd-preview-in" style={{ transform: `scale(${k})` }}>
          <div className="bd-page" inert aria-hidden="true">
            {page(def)}
          </div>
        </div>
        <span className="bd-fade" aria-hidden="true" />
      </div>
      <ul className="bd-chips" data-testid="builder-chips">
        {chips.map((c, i) => (
          <li key={i} className="bd-chip">
            <Fit>{c}</Fit>
          </li>
        ))}
      </ul>
    </div>
  )
}
