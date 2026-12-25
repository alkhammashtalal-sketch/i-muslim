// «المسبحة» in «حبر» (the approved board all-pages-1224/screens/tasbih.png over tasbih/ink/ink-1..4 and its addendum), read only
// in a build with VITE_THEME_INK=on and VITE_POLISH_TASBIH=on, and only when the reader's style is «حبر». The count is the
// screen's own (TasbihPremium.tsx keeps its state and hands it here, v2/in-style.tsx InkDraw): the same tap, the same saved
// state, the same vibration, the same words cut from their hadiths; nothing here counts, adds a number or writes a dhikr.
//   1 the words as chips on one row, then «+ ذكر أكتبه» and its field;
//   2 the current words, large, in Amiri;
//   3 the lapis ring (د), and in it a thin dial: two hairline circles and between them the 33 dots, gold as they are counted
//     from the top with the clock, the current one in its halo; the number in the middle by its ink, «من ٣٣» under it; the
//     whole ring is the button, and a press anywhere on the page counts;
//   4 the limit's three choices and «صفّر» in a hairline's circle; outside Arabic, how the words are said and what they mean;
//   5 «بعد الصلاة» under them with its four steps and «ابدأ» (the board leaves it out; the app has it, so it stands in the
//     board's empty part, as ink-1-count-day.png has it), and while it runs, its steps over the words, as ink-2;
//   6 today's total, the session on the iPhone's Lock Screen, the vibration's switch, and the hadith whole;
//   7 the focus mode (ink-3): the words, the ring and three quiet buttons on the style's own ground.
// Motion: the dot just counted flashes (120 ms) and the dial's two circles light once at a round's end (200 ms); none with
// «تقليل الحركة» or a low battery (useStill).
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import data from '../../../../data/tasbih-after-prayer.json'
import { langMeta } from '../../i18n'
import { canBuzz } from '../../native/haptics'
import { platform } from '../../native/platform'
import { TasbihLockSession } from '../../native/TasbihLockSession'
import { DhikrSay } from '../../v2/daily/mawaqif/DhikrSay'
import { fill } from '../../v2/daily/strings-tools'
import type { Limit } from '../../v2/daily/tasbih/tasbih-model'
import { Failed, HadithBlock, Loading, useTools } from '../../v2/daily/ToolParts'
import { adab } from '../../v2/hadith/adab'
import { useStill } from '../../v2/home/sky/full/states'
import { hideLookToast } from '../../v2/home/sky/look-toast'
import { InkDraw } from '../../v2/in-style'
import { TASBIH_PREMIUM_TEXT } from '../../v2/polish/tasbih/strings-tasbih-premium'
import TasbihPremium, { type TasbihView } from '../../v2/polish/tasbih/TasbihPremium'
import { DOTS, dotCurrent, dotsFilled, focusCounts, nextLimit, stepState } from '../../v2/polish/tasbih/tasbih-premium-model'
import { InkButton, InkChip, InkChips, InkFramed, InkIconButton, InkList, InkNum, InkPage, InkRing, InkRow, InkSection, InkSegments, InkSub, InkSwitch, inkUndo, KIT_FRAMES } from '../kit'
import { INK_TEXT } from '../strings-ink'
import { TASBIH_FRAMES } from './frames'
import '../../v2/daily/tools.css'
import './tasbih-ink.css'

const DRAW = { tasbih: (v: TasbihView) => <Drawn v={v} /> }

export default function TasbihInk() {
  return (
    <InkDraw.Provider value={DRAW}>
      <TasbihPremium />
    </InkDraw.Provider>
  )
}

const LIMITS: Limit[] = [33, 100, 0]
/** The dial of the board (models_tbi.py `ring`): 258 across, its circles at 123 and 81, the dots between them at 103. */
const DOT_AT = Array.from({ length: DOTS }, (_, i) => {
  const a = (i / DOTS) * 2 * Math.PI
  return { x: (103 * Math.sin(a)).toFixed(2), y: (-103 * Math.cos(a)).toFixed(2) }
})

const Icon = ({ size = 20, children }: { size?: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)
const ResetIcon = () => (
  <Icon>
    <path d="M5 12a7 7 0 1 0 2.1-5" />
    <path d="M5 4.5V8h3.5" />
  </Icon>
)
const FocusIcon = () => (
  <Icon>
    <path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" />
  </Icon>
)

/** «صفّر» at once, with no question before; where something was counted, «تراجع» puts the count back for five seconds, or until the next
 *  press begins the new one. The day's total is as it was: nothing counted is taken from it. */
function useReset(v: TasbihView, over?: string) {
  const { lang } = useTools()
  const { n } = v.st
  useEffect(() => {
    if (n) hideLookToast()
  }, [n])
  return (reset = v.reset) => {
    const { after, word, limit, n, step } = v.st
    reset()
    if (n || step) inkUndo(INK_TEXT[lang].countReset, () => v.change((x) => ({ ...x, after, word, limit, n, step })), lang, over)
  }
}

/** The ring, its dial and the count. `still`: no flash and no light at a round's end. */
function Dial({ v, still }: { v: TasbihView; still: boolean }) {
  const { s, num } = useTools()
  const { st, limit } = v
  const filled = dotsFilled(st.n, limit)
  const cur = dotCurrent(st.n, limit)
  const shown = num(st.n)
  return (
    <div className="sb-ring">
      <InkRing size="var(--sb-w)">
        <button
          type="button"
          className="sb-dial"
          onClick={(e) => (e.stopPropagation(), v.tap())}
          aria-label={limit ? fill(s.countAria, { n: num(st.n), of: num(limit) }) : num(st.n)}
          data-testid="tasbih-ring"
          data-filled={filled}
        >
          <svg className="sb-dots" viewBox="-129 -129 258 258" aria-hidden="true" focusable="false">
            <circle r="123" className="sb-line" />
            <circle r="81" className="sb-line" />
            {/* the round's end: the dial's circles lit once (the key starts the light again) */}
            {v.glow > 0 && !still && (
              <g key={`g${v.glow}`} className="sb-round">
                <circle r="123" />
                <circle r="81" />
              </g>
            )}
            {cur >= 0 && <circle cx={DOT_AT[cur].x} cy={DOT_AT[cur].y} r="11" className="sb-halo" />}
            {DOT_AT.map((p, i) => (
              <circle
                key={i === cur ? `c${v.flash}` : i}
                cx={p.x}
                cy={p.y}
                r={i === cur ? 5.2 : i < filled ? 3.6 : 3.2}
                className={`sb-dot${i < filled ? ' is-on' : ''}${i === cur && v.flash > 0 && !still ? ' is-new' : ''}`}
              />
            ))}
          </svg>
          {/* the number's frame (tb-face, tb-count: the names its measure works on, ring-ink.ts) */}
          <span className="tb-face sb-face" aria-hidden="true">
            <span className="tb-count">
              <span className="sb-n" data-len={Math.min(5, shown.length)} data-testid="tasbih-n">
                {shown}
              </span>
            </span>
          </span>
          {limit ? (
            <span className="sb-of" aria-hidden="true">
              {fill(s.ofN, { n: num(limit) })}
            </span>
          ) : null}
        </button>
      </InkRing>
    </div>
  )
}

/** The four steps after the prayer: done in the ink with a tick, the current in a gold ring with its count, to come in a
 *  hairline. Two and two, so large words take two rows of two and never three and one. */
function Steps({ v, mini = false }: { v: TasbihView; mini?: boolean }) {
  const { num } = useTools()
  const step = (i: number) => {
    const x = v.steps[i]
    if (!x) return null
    const state = stepState(v.st, i, v.afterDone)
    const say = v.sayOf(`tasbih:s${i}`)
    return (
      <div key={i} role="listitem" className={`sb-step is-${state}`} aria-current={state === 'cur' ? 'step' : undefined} data-testid="tasbih-step">
        <span className="sb-sc">
          {state === 'done' ? (
            <Icon size={16}>
              <path d="M5.5 12.5l4 4 9-9" strokeWidth="2" />
            </Icon>
          ) : (
            <InkNum>{num(state === 'cur' ? v.st.n : x.count)}</InkNum>
          )}
        </span>
        <span className="sb-sw" lang="ar" dir="rtl">
          {x.label ?? x.words}
        </span>
        {say && (
          <span className="sb-say" lang={say.lang} dir="ltr">
            {say.text}
          </span>
        )}
        {!mini && <span className="sb-sn">{state === 'done' ? num(x.count) : ''}</span>}
      </div>
    )
  }
  return (
    <div className={`sb-steps${mini ? ' is-mini' : ''}`} role="list">
      {[0, 2].map((k) => (
        <div key={k} role="presentation" className="sb-pair">
          {step(k)}
          {step(k + 1)}
        </div>
      ))}
    </div>
  )
}

/** The page, of the screen's own state. */
export function Drawn({ v }: { v: TasbihView }) {
  const { lang, s, num } = useTools()
  const P = TASBIH_PREMIUM_TEXT[lang]
  const still = useStill()
  const { st, texts, words } = v
  const reset = useReset(v)
  const rtl = langMeta(lang).dir === 'rtl'
  const end = (
    <InkIconButton ref={v.focusOpen} label={P.focus} title={P.focus} onClick={() => v.setFocus(true)} disabled={!texts} testId="tasbih-focus-open">
      <FocusIcon />
    </InkIconButton>
  )
  return (
    <>
      <InkPage title={s.tasbihTitle} testId="tasbih-ink" className="sb" frames={TASBIH_FRAMES} end={end} stage={{ onClick: v.onPageTap }}>
        <div ref={v.root}>
          {v.error ? (
            <Failed onRetry={v.retry} />
          ) : !texts ? (
            <Loading />
          ) : (
            <>
              {st.after ? (
                <section className="sb-head" aria-label={s.afterPrayer} data-testid="after-head">
                  <InkSection>{s.afterPrayer}</InkSection>
                  <Steps v={v} />
                </section>
              ) : (
                <div ref={v.chips} className="sb-chips">
                  <InkChips label={s.wordsGroup}>
                    {words.map((w, i) => {
                      const say = v.sayOf(`tasbih:w${i}`)
                      return (
                        <InkChip key={i} on={st.word === i} className="sb-chip" lang="ar" onClick={() => v.pickWord(i)} testId="tasbih-chip">
                          <span className="sb-chip-w">{w}</span>
                          {say && (
                            <span className="sb-chip-say" lang={say.lang} dir="ltr" data-testid="chip-say">
                              {say.text}
                            </span>
                          )}
                        </InkChip>
                      )
                    })}
                    <InkChip on={st.word === words.length} className="sb-add" onClick={() => v.pickWord(words.length)}>
                      <span aria-hidden="true">+ </span>
                      {s.customDhikr}
                    </InkChip>
                  </InkChips>
                </div>
              )}
              {!st.after && st.word === words.length && (
                <input className="sb-field" value={st.custom} maxLength={80} placeholder={s.customPlaceholder} aria-label={s.customDhikr} onChange={(e) => v.change((x) => ({ ...x, custom: e.target.value }))} />
              )}
              <p className="sb-word" lang="ar" dir="rtl" data-testid="tasbih-word">
                {v.current ? adab(v.current) : '\u00a0'}
              </p>
              <Dial v={v} still={still} />
              <p className="sb-hint">{st.after ? s.autoNext : s.tapHint}</p>
              {st.after ? (
                <div className="sb-ctl">
                  <InkButton kind="line" aria-pressed={st.after} onClick={() => (v.afterDone ? v.toggleAfter() : reset(v.toggleAfter))} testId="after-prayer">
                    {v.afterDone ? s.done : s.reset}
                  </InkButton>
                </div>
              ) : (
                <div className="sb-ctl">
                  <InkSegments label={P.limit} choices={LIMITS.map((l) => ({ id: String(l), text: l ? num(l) : s.limitNone }))} value={String(st.limit)} onChange={(l) => v.setLimit(Number(l) as Limit)} />
                  <InkIconButton ring label={s.reset} title={s.reset} onClick={() => reset()} testId="tasbih-reset">
                    <ResetIcon />
                  </InkIconButton>
                </div>
              )}
              {/* outside Arabic: how the current words are said and what they mean (add-on 0072-add266) */}
              {v.currentKey && (
                <div className="sb-gloss">
                  <DhikrSay files={v.say} k={v.currentKey} meaning={!st.after} />
                </div>
              )}
              {!st.after && (
                <section className="sb-after" aria-label={s.afterPrayer} data-testid="after-card">
                  {/* tasbih-after: the bar steps aside while this stands in its place (nav/useBarAutoHide.ts COVER_ALWAYS); on a phone
                      of the board's size it ends above the bar */}
                  <div className="tasbih-after">
                    <div className="sb-after-row">
                      <InkSection>{s.afterPrayer}</InkSection>
                      <InkButton kind="line" aria-pressed={false} onClick={v.toggleAfter} testId="after-prayer">
                        {P.start}
                      </InkButton>
                    </div>
                    <Steps v={v} mini />
                  </div>
                  <p className="sb-note">{s.autoNext}</p>
                </section>
              )}
              {/* (nothing counted yet: nothing said of it; the council of 25 December 2026) */}
              {st.total > 0 && (
                <p className="sb-total">
                  <span>{s.todayTotal}</span> <b data-testid="tasbih-total">{fill(s.tasbihUnit, { n: num(st.total) })}</b>
                </p>
              )}
              {platform() === 'ios' && (
                <div className="sb-lock">
                  <TasbihLockSession lang={lang} texts={texts} rtl={rtl} />
                </div>
              )}
              <InkList>
                <InkRow
                  title={s.vibrate}
                  titleId="sb-vib"
                  sub={<InkSub>{canBuzz() ? s.vibrateSub : s.vibrateNone}</InkSub>}
                  end={<InkSwitch labelledBy="sb-vib" on={st.vibrate && canBuzz()} disabled={!canBuzz()} onChange={() => v.change((x) => ({ ...x, vibrate: !x.vibrate }))} />}
                />
              </InkList>
              <InkFramed of=".tool-text" className="sb-hadith ik-hadith">
                <HadithBlock h={{ ...texts[data.id], highlights: data.steps.map((x) => x.phrase) }} />
              </InkFramed>
            </>
          )}
        </div>
      </InkPage>
      {/* beside the page, not in it: through React a press in the focus mode would reach the page's own «anywhere counts» too, and
          be counted twice */}
      {v.focus && texts && createPortal(<Focus v={v} still={still} rtl={rtl} />, document.body)}
    </>
  )
}

/** The focus mode: the words and the ring, a press anywhere counts, and under them the limit, «إنهاء التركيز» and «صفّر». The page
 *  and the bar are out of sight under it, so the ground is the style's own, the paper by day and the night with its stars.
 *  A dialog: the keyboard stays in it, Escape closes it, and the focus goes back to the button that opened it. */
function Focus({ v, still, rtl }: { v: TasbihView; still: boolean; rtl: boolean }) {
  const { lang, s, num } = useTools()
  const P = TASBIH_PREMIUM_TEXT[lang]
  const ref = useRef<HTMLDivElement>(null)
  const reset = useReset(v, '.sb-fbar')
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const under = [...document.querySelectorAll<HTMLElement>('.ik-page, .v2-nav, .polish-fade')]
    const was = under.map((e) => e.style.visibility)
    for (const e of under) e.style.visibility = 'hidden'
    el.focus({ preventScroll: true })
    let alive = true
    const stops: (() => void)[] = []
    void Promise.all([import('../../v2/ink-nudge'), import('../../v2/polish/tasbih/ring-ink')]).then(([n, r]) => {
      if (alive) stops.push(n.watchNudge(el, KIT_FRAMES), r.watchRing(el))
    })
    return () => {
      alive = false
      stops.forEach((x) => x())
      under.forEach((e, i) => (e.style.visibility = was[i]))
    }
  }, [])
  const close = () => {
    v.setFocus(false)
    requestAnimationFrame(() => v.focusOpen.current?.focus())
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
      return
    }
    if (e.key !== 'Tab') return
    const all = [...(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])]
    if (!all.length) return
    const i = all.indexOf(document.activeElement as HTMLElement)
    e.preventDefault()
    all[e.shiftKey ? (i <= 0 ? all.length - 1 : i - 1) : i === all.length - 1 ? 0 : i + 1].focus()
  }
  const limit = v.limit ? num(v.limit) : s.limitNone
  return (
    <div ref={ref} className="sb sb-focus" data-back dir={rtl ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-label={P.focus} tabIndex={-1} data-testid="tasbih-focus" onKeyDown={onKey} onClick={(e) => focusCounts(e.target as Element) && v.tap()}>
      <div className="sb-fm">
        <p className="sb-word" lang="ar" dir="rtl">
          {v.current ? adab(v.current) : '\u00a0'}
        </p>
        <Dial v={v} still={still} />
        <p className="sb-hint">{P.focusHint}</p>
      </div>
      <div className="sb-fbar">
        <InkButton kind="line" disabled={v.st.after} aria-label={fill(P.limitIs, { n: limit })} onClick={() => v.setLimit(nextLimit(v.st.limit))} testId="focus-limit">
          {limit}
        </InkButton>
        <InkButton kind="line" onClick={close} testId="focus-end">
          {P.endFocus}
        </InkButton>
        <InkIconButton ring label={s.reset} title={s.reset} onClick={() => reset()} testId="focus-reset">
          <ResetIcon />
        </InkIconButton>
      </div>
    </div>
  )
}
