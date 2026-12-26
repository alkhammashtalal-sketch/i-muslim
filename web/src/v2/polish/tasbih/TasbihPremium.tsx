// The tasbih in the premium design (relay/w1/topics/tasbih-premium.md B11, Talal 13 Dec 21:04–21:30; the approved board
// relay/w1/0072-review-queue/design-audit/tasbih/models_final.html and its shots final-1-count, final-2-after-prayer,
// final-3-focus: layout (ب) with the small dots of (أ)), read only in a build with VITE_POLISH_TASBIH=on:
//   1 the words in one row that scrolls across, then «+ ذكر أكتبه»;
//   2 the current words in large Amiri over the ring, with the gold divider, no title plate;
//   3 the painted ring (art/tring.png) and inside it 33 small dots that fill gold in proportion to the count and its
//     limit, the current one glowing; with no limit they fill and start a new round (tasbih-premium-model.ts);
//   4 the number in the ring's middle by its ink (ink-centre.ts, the app's measure), «٠» drawn large, never a speck;
//   5 «بعد الصلاة» in its paper card with «ابدأ»; running, its four steps on top: done gold with a tick, the current
//     lapis with its count;
//   6 the focus mode: the whole screen the ring and the words, a tap anywhere counts, and under them the limit,
//     «إنهاء التركيز» and «صفّر»; opened from the small button on the header's bar;
//   7 the floating bar steps aside while «بعد الصلاة» stands in its place (useBarAutoHide.ts COVER_ALWAYS);
//   8 the words and steps exactly as the current screen cuts them from the hadiths at run time (tasbih-model.ts
//     tasbihWords, tasbihSteps), and the source hadith whole at the page's end.
// The count is the current screen's: the same saved state under the same key, the same tap (tasbih-model.ts tasbihTap)
// and the same vibration (native/haptics.ts buzz), so a reader's count and settings carry over both ways.
// Motion (motion-premium.md, within CLAUDE.md §11's 200 ms, v2/motion/tokens.ts): each tap flashes the next dot gold for
// 120 ms, and the end of a round lights the whole ring once with the longer vibration; with «تقليل الحركة» fades only.
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import data from '../../../../../data/tasbih-after-prayer.json'
import { langMeta } from '../../../i18n'
import { buzz as feel, canBuzz as canVibrate } from '../../../native/haptics'
import { platform } from '../../../native/platform'
import { OVER, useClockOver } from '../../../native/status-bar'
import { TasbihLockSession } from '../../../native/TasbihLockSession'
import { deviceStorage } from '../../../storage/device'
import { getToolHadith, type ToolHadith } from '../../daily/api'
import { useDaySky } from '../../daily/day-clock'
import { DhikrSay } from '../../daily/mawaqif/DhikrSay'
import { useSayFiles } from '../../daily/mawaqif/say-load'
import { sayLine } from '../../daily/mawaqif/say-model'
import { TimeLayer } from '../../daily/names/time-layers-lazy'
import { fill } from '../../daily/strings-tools'
import { isDotZero, loadTasbih, TASBIH_HADITHS, TASBIH_KEY, tasbihSteps, tasbihTap, tasbihWords, type Limit, type TasbihSaved } from '../../daily/tasbih/tasbih-model'
import { Failed, HadithBlock, Loading, useTools } from '../../daily/ToolParts'
import { lightOf, type Light } from '../../home/wcard/wcard-model'
import { InkDraw } from '../../in-style'
import type { InkAxes } from '../../ink-centre'
import { coverWatch } from '../../nav/useBarAutoHide'
import { adab } from '../../hadith/adab'
import { Divider, Medal, PremiumPage } from '../empty/PremiumPage'
import { TASBIH_PREMIUM_TEXT } from './strings-tasbih-premium'
import { countView, dotCurrent, dotPlaces, dotsFilled, focusCounts, nextLimit, roundDone, stepState } from './tasbih-premium-model'
import './tasbih-premium.css'

/** The frames of this screen centred by their ink with the app's padding measure (ink-nudge.ts); the chips, «ابدأ»'s and
 *  «صفّر»'s paper buttons and the back button are PremiumPage's own (PE_FRAMES). */
const TB_FRAMES: Record<string, InkAxes> = {
  '.tb-seg button': 'both',
  '.tb-rst': 'both',
  '.tb-sc': 'both',
  '.tb-go': 'both',
  '.tb-focus-open': 'both',
  '.tb-fbtn': 'both',
}

const PLACES = dotPlaces()
const LIMITS: Limit[] = [33, 100, 0]

const IconReset = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12a8 8 0 1 0 2.3-5.7" />
    <path d="M4 4v4.5h4.5" />
  </svg>
)
const IconFocus = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)
const IconTick = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

/** Keeps the frames of a root centred by their ink (ink-nudge.ts for the buttons, ring-ink.ts for the ring's number),
 *  read lazily after the screen is drawn, as everywhere in the app. */
function useInk(root: RefObject<HTMLElement | null>, on = true) {
  useEffect(() => {
    const el = root.current
    if (!el || !on) return
    let alive = true
    const stops: (() => void)[] = []
    void Promise.all([import('../../ink-nudge'), import('./ring-ink')]).then(([n, r]) => {
      if (!alive) return
      stops.push(n.watchNudge(el, TB_FRAMES), r.watchRing(el))
    })
    return () => {
      alive = false
      stops.forEach((s) => s())
    }
  }, [root, on])
}

type RingProps = { n: number; limit: number; flash: number; glow: number; shown: string; of: string | null; aria: string; onTap: () => void; big?: boolean }

/** The painted ring with its 33 dots and the count in its middle (items 3 and 4). */
function Ring({ n, limit, flash, glow, shown, of, aria, onTap, big }: RingProps) {
  const filled = dotsFilled(n, limit)
  const cur = dotCurrent(n, limit)
  return (
    <button
      type="button"
      className={`tb-med${big ? ' is-big' : ''}`}
      onClick={(e) => (e.stopPropagation(), onTap())}
      aria-label={aria}
      data-testid="tasbih-ring"
      data-filled={filled}
    >
      <span className="tb-disc" aria-hidden="true" />
      <span className="tb-ring" aria-hidden="true" />
      {/* the whole ring lit once at a round's end (the key starts the light again) */}
      {glow > 0 && <span key={`g${glow}`} className="tb-glow" aria-hidden="true" data-testid="tasbih-glow" />}
      {PLACES.map((p, i) => (
        <i
          // the current dot's key changes with each tap, so its 120 ms flash starts again
          key={i === cur ? `c${flash}` : i}
          className={`tb-dot${i < filled ? ' on' : ''}${i === cur ? ' cur' : ''}${i === cur && flash > 0 ? ' flash' : ''}`}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          aria-hidden="true"
        />
      ))}
      {/* the frame the number and «من ٣٣» are centred in by their ink */}
      <span className="tb-face" aria-hidden="true">
        <span className="tb-count">
          <span className={`tb-n${isDotZero(shown) ? ' is-zero' : ''}`} data-testid="tasbih-n">
            {shown}
          </span>
          {of && <span className="tb-of">{of}</span>}
        </span>
      </span>
    </button>
  )
}

/** What this screen is and does, for another drawing of it («حبر», theme/tasbih/TasbihInk.tsx): its state and its moves, every
 *  one the screen's own, and the places its measures work on. */
export type TasbihView = {
  st: TasbihSaved
  texts: Record<string, ToolHadith> | null
  error: boolean
  retry: () => void
  words: ReturnType<typeof tasbihWords>
  steps: ReturnType<typeof tasbihSteps>
  /** The count's limit (0: none), the words counted, and whether «بعد الصلاة» is done. */
  limit: number
  current: string | null
  afterDone: boolean
  /** Outside Arabic, how each word is said (add-on 0072-add266). */
  say: ReturnType<typeof useSayFiles>
  sayOf: (k: string) => { text: string; lang: string } | null
  currentKey: string | null
  /** One more at each tap; one more at each round's end. */
  flash: number
  glow: number
  tap: () => void
  change: (f: (v: TasbihSaved) => TasbihSaved) => void
  reset: () => void
  pickWord: (i: number) => void
  setLimit: (l: Limit) => void
  toggleAfter: () => void
  onPageTap: (e: MouseEvent) => void
  focus: boolean
  setFocus: (on: boolean) => void
  root: RefObject<HTMLDivElement | null>
  chips: RefObject<HTMLDivElement | null>
  focusOpen: RefObject<HTMLButtonElement | null>
}

export default function TasbihPremium() {
  const { lang, s, num } = useTools()
  const P = TASBIH_PREMIUM_TEXT[lang]
  const rtl = langMeta(lang).dir === 'rtl'
  const light: Light = lightOf(useDaySky().state)
  const [st, setSt] = useState<TasbihSaved>(loadTasbih)
  // the latest state, for taps faster than a render (each tap counts from the one before it)
  const stRef = useRef(st)
  useLayoutEffect(() => {
    stRef.current = st
  }, [st])
  const [texts, setTexts] = useState<Record<string, ToolHadith> | null>(null)
  const [error, setError] = useState(false)
  const [focus, setFocus] = useState(false)
  const [flash, setFlash] = useState(0)
  const [glow, setGlow] = useState(0)

  // Saved as the current screen saves it, and the widgets told (reply 0046).
  useEffect(() => {
    try {
      deviceStorage.setItem(TASBIH_KEY, JSON.stringify(st))
    } catch {}
    window.dispatchEvent(new Event('muslim:widgets'))
  }, [st])
  // Counted on the widget while this screen stayed open: the screen takes the widget's count (widget-data.ts).
  useEffect(() => {
    const reload = () => setSt(loadTasbih())
    window.addEventListener('muslim:tasbih', reload)
    return () => window.removeEventListener('muslim:tasbih', reload)
  }, [])

  const fetchAll = useCallback(() => {
    setError(false)
    Promise.all(TASBIH_HADITHS.map((id) => getToolHadith(id, lang))).then(
      (rows) => setTexts(Object.fromEntries(rows.map((r) => [r.id, r]))),
      () => setError(true),
    )
  }, [lang])
  useEffect(fetchAll, [fetchAll])

  // Item 8: the words and steps as the current screen cuts them, untouched.
  const words = useMemo(() => (texts ? tasbihWords(texts) : []), [texts])
  const steps = useMemo(() => (texts ? tasbihSteps(texts) : []), [texts])
  const { limit, current, afterDone } = countView(st, words, steps)

  // Add-on 0072-add266: outside Arabic, each word's reading (and the current one's meaning) under its Arabic.
  const say = useSayFiles()
  const sayOf = (k: string) => (say ? sayLine(k, say).say : null)
  const currentKey = st.after ? `tasbih:s${st.step}` : st.word < words.length ? `tasbih:w${st.word}` : null

  const tap = useCallback(() => {
    const v = stRef.current
    const r = tasbihTap(v, steps)
    if (r.v === v) return
    if (r.buzz && v.vibrate && canVibrate()) feel(r.buzz)
    stRef.current = r.v
    setSt(r.v)
    setFlash((f) => f + 1)
    if (roundDone(r.buzz)) setGlow((g) => g + 1)
  }, [steps])
  const change = (f: (v: TasbihSaved) => TasbihSaved) => setSt((v) => (stRef.current = f(v)))
  const reset = () => change((v) => ({ ...v, n: 0, step: 0 }))
  const pickWord = (i: number) => change((v) => ({ ...v, after: false, word: i, n: 0 }))
  const setLimit = (l: Limit) => change((v) => ({ ...v, limit: l, n: 0 }))
  const toggleAfter = () => change((v) => ({ ...v, after: !v.after, step: 0, n: 0 }))

  // A tap anywhere on the page counts, but on a control (as the current screen).
  const onPageTap = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input, [role="switch"], [role="tab"], dialog')) return
    tap()
  }

  const root = useRef<HTMLDivElement>(null)
  useInk(root, !!texts)
  // item 7: the floating bar looks again whether it stands over «بعد الصلاة» each time the page's size changes
  useEffect(() => coverWatch(root.current), [])
  // the chosen word's chip brought into the row's view
  const chips = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    chips.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [st.word, texts])

  const focusOpen = useRef<HTMLButtonElement>(null)
  // «حبر»: the same state and moves in its own drawing (in-style.tsx)
  const draw = import.meta.env.VITE_THEME_INK === 'on' ? useContext(InkDraw).tasbih : undefined
  if (import.meta.env.VITE_THEME_INK === 'on' && draw)
    return draw({ st, texts, error, retry: fetchAll, words, steps, limit, current, afterDone, say, sayOf, currentKey, flash, glow, tap, change, reset, pickWord, setLimit, toggleAfter, onPageTap, focus, setFocus, root, chips, focusOpen })
  const ringProps = {
    n: st.n,
    limit,
    flash,
    glow,
    shown: num(st.n),
    of: limit ? fill(s.ofN, { n: num(limit) }) : null,
    aria: limit ? fill(s.countAria, { n: num(st.n), of: num(limit) }) : num(st.n),
    onTap: tap,
  }

  const stepsRow = (mini: boolean) => (
    <div className={`tb-steps${mini ? ' mini' : ''}`} role="list">
      {steps.map((x, i) => {
        const state = stepState(st, i, afterDone)
        return (
          <div key={i} role="listitem" className={`tb-stp ${state}`} aria-current={state === 'cur' ? 'step' : undefined} data-testid="tasbih-step">
            <span className="tb-sc">{state === 'done' ? <IconTick /> : <span>{state === 'cur' ? num(st.n) : num(x.count)}</span>}</span>
            <span className="tb-sw" lang="ar" dir="rtl">
              {x.label ?? x.words}
            </span>
            {sayOf(`tasbih:s${i}`) && (
              <span className="tb-say" lang={sayOf(`tasbih:s${i}`)!.lang} dir="ltr">
                {sayOf(`tasbih:s${i}`)!.text}
              </span>
            )}
            <span className="tb-sn">{state === 'done' ? num(x.count) : ''}</span>
          </div>
        )
      })}
    </div>
  )

  return (
    <PremiumPage
      title={s.tasbihTitle}
      testId="tasbih-premium"
      pill={
        <button type="button" ref={focusOpen} className="tb-focus-open" aria-label={P.focus} title={P.focus} onClick={() => setFocus(true)} disabled={!texts} data-testid="tasbih-focus-open">
          <IconFocus />
        </button>
      }
    >
      <div ref={root} className="tb" onClick={onPageTap} dir={rtl ? 'rtl' : 'ltr'}>
        {error ? (
          <Failed onRetry={fetchAll} />
        ) : !texts ? (
          <Loading />
        ) : (
          <>
            {st.after ? (
              // 5, running: the four steps on top
              <section className="tb-after tb-head pe-table" aria-label={s.afterPrayer} data-testid="after-head">
                <h2 className="pe-h tb-h">
                  <Medal />
                  {s.afterPrayer}
                </h2>
                {stepsRow(false)}
              </section>
            ) : (
              // 1: the words in one row that scrolls across, then «+ ذكر أكتبه»
              <div ref={chips} role="group" aria-label={s.wordsGroup} className="tb-chips pe-chips">
                {words.map((w, i) => (
                  <button key={i} type="button" className={sayOf(`tasbih:w${i}`) ? 'pe-chip tb-chip has-say' : 'pe-chip tb-chip'} lang="ar" aria-pressed={st.word === i} onClick={() => pickWord(i)} data-testid="tasbih-chip">
                    <span className="tb-chip-w">{w}</span>
                    {sayOf(`tasbih:w${i}`) && (
                      <span className="tb-chip-say" lang={sayOf(`tasbih:w${i}`)!.lang} dir="ltr" data-testid="chip-say">
                        {sayOf(`tasbih:w${i}`)!.text}
                      </span>
                    )}
                  </button>
                ))}
                <button type="button" className="pe-chip tb-chip tb-add" aria-pressed={st.word === words.length} onClick={() => pickWord(words.length)}>
                  <span aria-hidden="true">+</span>
                  {s.customDhikr}
                </button>
              </div>
            )}
            {!st.after && st.word === words.length && (
              <input
                className="tb-field"
                value={st.custom}
                maxLength={80}
                placeholder={s.customPlaceholder}
                aria-label={s.customDhikr}
                onChange={(e) => change((v) => ({ ...v, custom: e.target.value }))}
              />
            )}

            {/* 2: the current words, large, with the gold divider */}
            <p className="tb-word" lang="ar" dir="rtl" data-testid="tasbih-word">
              {current ? adab(current) : ' '}
            </p>
            <Divider />

            {/* 3, 4: the ring, its dots and the number */}
            <Ring {...ringProps} />
            <p className="tb-hint">{st.after ? s.autoNext : s.tapHint}</p>

            {st.after ? (
              <div className="tb-ctl is-after">
                <button type="button" className="pe-cta2 tb-endafter" aria-pressed={st.after} onClick={toggleAfter} data-testid="after-prayer">
                  {afterDone ? s.done : s.reset}
                </button>
              </div>
            ) : (
              <div className="tb-ctl">
                <div role="tablist" aria-label={P.limit} className="tb-seg">
                  {LIMITS.map((l) => (
                    <button key={l} type="button" role="tab" aria-selected={st.limit === l} onClick={() => setLimit(l)}>
                      {l ? num(l) : s.limitNone}
                    </button>
                  ))}
                </div>
                <button type="button" className="tb-rst" aria-label={s.reset} title={s.reset} onClick={reset} data-testid="tasbih-reset">
                  <IconReset />
                </button>
              </div>
            )}

            {/* Add-on 0072-add266, outside Arabic: the current words' reading and meaning, under the controls so the ring
                keeps the board's place under the words (the chips and the steps already carry each reading) */}
            {currentKey && (
              <div className="tb-gloss">
                <DhikrSay files={say} k={currentKey} meaning={!st.after} />
              </div>
            )}

            {!st.after && (
              // 5: «بعد الصلاة» in its paper card with «ابدأ»
              <section className="tb-after pe-table" aria-label={s.afterPrayer} data-testid="after-card">
                <div className="tb-after-row">
                  <h2 className="pe-h tb-h">
                    <Medal />
                    {s.afterPrayer}
                  </h2>
                  <button type="button" className="tb-go" aria-pressed={false} onClick={toggleAfter} data-testid="after-prayer">
                    {P.start}
                  </button>
                </div>
                {stepsRow(true)}
                <p className="tb-note">{s.autoNext}</p>
              </section>
            )}

            {/* (nothing counted yet: nothing said of it; the council of 25 December 2026) */}
            {st.total > 0 && (
              <p className="tb-total">
                <Medal />
                <span>{s.todayTotal}</span>
                <b data-testid="tasbih-total">{fill(s.tasbihUnit, { n: num(st.total) })}</b>
              </p>
            )}

            {/* The session on the iPhone's Lock Screen and Dynamic Island (add-on 0072-add19 §3). */}
            {platform() === 'ios' && (
              <div className="tb-lock">
                <TasbihLockSession lang={lang} texts={texts} rtl={rtl} />
              </div>
            )}

            <div className="pe-table tb-vib">
              <div className="tool-switch-row">
                <span>
                  <span className="a">{s.vibrate}</span>
                  <span className="tool-muted">{canVibrate() ? s.vibrateSub : s.vibrateNone}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  className="tool-switch"
                  aria-checked={st.vibrate && canVibrate()}
                  aria-label={s.vibrate}
                  disabled={!canVibrate()}
                  onClick={() => change((v) => ({ ...v, vibrate: !v.vibrate }))}
                />
              </div>
            </div>

            {/* 8: the source hadith whole, its steps marked */}
            <section className="pe-table tb-hadith">
              <HadithBlock h={{ ...texts[data.id], highlights: data.steps.map((x) => x.phrase) }} />
            </section>
          </>
        )}
      </div>
      {focus &&
        texts &&
        createPortal(
          <Focus
            light={light}
            rtl={rtl}
            word={current || ' '}
            ring={{ ...ringProps, big: true }}
            hint={P.focusHint}
            limitLabel={limit ? num(limit) : s.limitNone}
            limitAria={fill(P.limitIs, { n: limit ? num(limit) : s.limitNone })}
            canLimit={!st.after}
            onLimit={() => setLimit(nextLimit(st.limit))}
            endLabel={P.endFocus}
            resetLabel={s.reset}
            onReset={reset}
            onTap={tap}
            onClose={() => {
              setFocus(false)
              requestAnimationFrame(() => focusOpen.current?.focus())
            }}
            label={P.focus}
          />,
          document.body,
        )}
    </PremiumPage>
  )
}

type FocusProps = {
  light: Light
  rtl: boolean
  word: string
  ring: RingProps
  hint: string
  limitLabel: string
  limitAria: string
  canLimit: boolean
  onLimit: () => void
  endLabel: string
  resetLabel: string
  onReset: () => void
  onTap: () => void
  onClose: () => void
  label: string
}

/** Item 6, the focus mode: the whole screen the words and the ring, a tap anywhere counts (tasbih-premium-model.ts
 *  focusCounts), and under them the limit, «إنهاء التركيز» and «صفّر». Over the floating bar and the header, a dialog
 *  that keeps the keyboard's focus inside and closes with Escape. By night the lapis of the board (final-3-focus), by
 *  day the paper, each with its time light (CLAUDE.md §8, add-on 0072-add283). */
function Focus(p: FocusProps) {
  useClockOver(p.light === 'night' ? 'night' : 'paper', OVER.layer)
  const ref = useRef<HTMLDivElement>(null)
  useInk(ref)
  // the dialog itself takes the focus (no ring drawn round the medallion after a finger's tap); Tab reaches the
  // medallion first, and Space or Enter on it counts
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      p.onClose()
      return
    }
    if (e.key !== 'Tab') return
    const all = [...(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])]
    if (!all.length) return
    const i = all.indexOf(document.activeElement as HTMLElement)
    const next = e.shiftKey ? (i <= 0 ? all.length - 1 : i - 1) : i === all.length - 1 ? 0 : i + 1
    e.preventDefault()
    all[next].focus()
  }
  return (
    <div
      ref={ref}
      className="tb-focus"
      data-back
      data-light={p.light}
      dir={p.rtl ? 'rtl' : 'ltr'}
      role="dialog"
      aria-modal="true"
      aria-label={p.label}
      tabIndex={-1}
      data-testid="tasbih-focus"
      onKeyDown={onKey}
      onClick={(e) => focusCounts(e.target as Element) && p.onTap()}
    >
      {p.light === 'night' ? <TimeLayer part="stars" whole=".tb-med, .tb-word, .pe-div, .tb-fbar, .tb-hint" /> : <TimeLayer part="paper" light={p.light} rtl={p.rtl} sticky />}
      <div className="tb-fm">
        <p className="tb-word" lang="ar" dir="rtl">
          {adab(p.word)}
        </p>
        <Divider />
        <Ring {...p.ring} />
        <p className="tb-hint">{p.hint}</p>
      </div>
      <div className="tb-fbar">
        <button type="button" className="tb-fbtn tb-flim" onClick={p.onLimit} disabled={!p.canLimit} aria-label={p.limitAria} data-testid="focus-limit">
          <span>{p.limitLabel}</span>
        </button>
        <button type="button" className="tb-fbtn tb-fend" onClick={p.onClose} data-testid="focus-end">
          <span>{p.endLabel}</span>
        </button>
        <button type="button" className="tb-fbtn tb-frst" onClick={p.onReset} aria-label={p.resetLabel} title={p.resetLabel} data-testid="focus-reset">
          <IconReset />
        </button>
      </div>
    </div>
  )
}
