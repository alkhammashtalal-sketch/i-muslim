// «اسأل» in the premium design (relay/w1/topics/ask-premium.md B19; its addendum 19:05 for saving, and 19:15 for the start
// screen with no image and no table frame over it; the board design-audit/ask/models_ask.html version 'd',
// final-start-D-clean.png and ask-board-v2.jpg), read only in a build with VITE_POLISH_ASK=on (App.tsx loads it lazily
// behind the switch; off, «اسأل» is as it was). The page is the client's alone: the question goes to /api/ask exactly as
// before, and the answer's card, its order, its levels, the referral and the apology are the app's own cards
// (components/Cards.tsx, App.tsx renderRes), drawn here inside the premium frame. What this page adds:
//   - the head: the shared painted header (header-safe-area.md: nothing under the clock or the island) titled «اسأل»,
//     the language's pill at its start, «محادثة جديدة» and the settings at its end; the paper by day and the lapis sky
//     by night with «ضوء الوقت» (CLAUDE.md §8, add-on 0072-add283), as every premium page (polish/empty/PremiumPage.tsx);
//   - the start screen (19:15): a small gold rose between two fading lines, welcomeTitle in Amiri on one line, welcomeSub,
//     «أسئلة مقترحة» (SUGGESTIONS as they are) in two columns, «أسئلتك الأخيرة» with «امسحها» and its line, the box;
//   - the question in a lapis bubble with a gold rim under «سؤالك»; a gold rose and «مسلم» before each reply;
//   - the search in its two honest steps from the server's own stage (the line moves to the second only when the
//     server says the texts are in review), a still star that turns 45° in 160 ms at that step, and the card's outline;
//   - «احفظ / حُفظت» on an answer of level أ or ب (ask-store.ts keepable; never a referral: CLAUDE.md §3.8);
//   - with no connection: the calm paper line, then under the connection's card «أعد السؤال تلقائيًا» (on by default; App
//     asks again once, on the browser's «online» while the app is open) and «إجاباتك المحفوظة».
// Nothing of the recent list or the saved answers is sent anywhere (ask-store.ts).
import { lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type Context, type CSSProperties, type ReactNode } from 'react'
import type { AskResponse } from '../../../../../shared/api'
import { IconChevronBack, IconPen, IconSliders } from '../../../components/Icons'
import { ListenAyah, type AskCardCtx, type AskCardHost } from '../../../listen/Listen'
import { SUGGESTIONS } from '../../../config/suggestions'
import { langMeta, useI18n } from '../../../i18n'
import { fmt, numFmt } from '../../../quran/format'
import { navigate } from '../../../quran/route'
import { inRem } from '../../../text-size'
import { reduced } from '../../motion/tokens'
import { useDaySky } from '../../daily/day-clock'
import { TimeLayer } from '../../daily/names/time-layers-lazy'
import { TODAY } from '../../daily/strings-today'
import { lightOf } from '../../home/wcard/wcard-model'
import { InStyle } from '../../in-style'
import { IcGlobeSmall } from '../../lang/icons'
import type { InkAxes } from '../../ink-centre'
import { useWholeWords } from '../../whole-words'
import { PaintedHeader } from '../header/PaintedHeader'
import { markBack, pressTap, slideFrom, takeWay } from '../empty/motion-empty'
import { Medal, PE_FRAMES } from '../empty/PremiumPage'
import * as S from './ask-store'
import { ASK_PREMIUM_TEXT } from './strings-ask-premium'
import { whenOf } from './when'
import '../../motion/motion.css'
import '../empty/premium-empty.css'
import './ask-premium.css'

// «حبر» (relay/w1/topics/design-system-ink.md; the board answer.png of all-pages-1224): the conversation in the reader's other
// style, in a build with VITE_THEME_INK=on (this file is itself behind VITE_POLISH_ASK, App.tsx). Off, the literal null.
const AskInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../../theme/ask/AskInk')) : null

export type AskTurn = {
  id: number
  q: string
  demo?: unknown
  status: 'loading' | 'done' | 'network' | 'offline'
  stage?: 'search' | 'review'
  res?: AskResponse
  /** A reply opened from the device (ask-store.ts): its JSON as received, kept for «احفظ». */
  raw?: string
  restored?: boolean
}

/** The answer card's premium context (listen/Listen.tsx): made in this build, as this module is read only with the switch on. */
const AskPremiumCard = (ListenAyah as AskCardHost).askCard as Context<AskCardCtx | null>

/** The frames centred by their ink here (ink-nudge.ts; CLAUDE.md §8): the premium pages' own, and this page's buttons. */
const AK_FRAMES: Record<string, InkAxes> = {
  ...PE_FRAMES,
  '.ak-pill': 'both',
  '.ak-hbtn': 'both',
  '.ak-clr': 'both',
  '.ak-save': 'both',
  '.ak .v2-act': 'both',
  '.ak .how-found-link': 'both',
  '.ak .cd-make': 'both',
  '.ak .v2-ayat-seg [role="tab"]': 'both',
  '.ak .v2-chip': 'both',
  '.ak .send': 'both',
  '.ak-ql': 'y',
  '.ak-who': 'y',
  '.ak-offbar': 'both',
}
/** What the night's stars keep clear of entire (TimeLayers.tsx PageStars `whole`). */
const AK_WHOLE = '.pe-frame, .ak-qb, .ak-sg, .ak-rcs, .ak .card, .ak-auto, .ak-svd, .ak-lod, .ak-offbar, .ak .composer, .ak-hero, .ak-who, .pe-h, .ak-priv, .disclaimer'

// ---- icons (decoration; every button has its own words) ----
const sv = (d: ReactNode, size = 18, fill = 'none') => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {d}
  </svg>
)
const IcClock = () => sv(<><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>, 16)
const IcChev = () => sv(<path d="M15 5l-7 7 7 7" />, 16)
const IcLock = () => sv(<><rect x="5.5" y="10.5" width="13" height="9" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>, 15)
const IcCloudOff = () => sv(<><path d="M7 18h10.5a3.5 3.5 0 0 0 .6-6.95A6 6 0 0 0 7.2 9.1 4.5 4.5 0 0 0 7 18z" /><path d="M4 4l16 16" /></>, 18)
const IcUp = () => sv(<path d="M12 19V6M6 11.5L12 5.5l6 6" />, 17)
const IcBookmark = ({ on }: { on: boolean }) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M6.5 4h11v16l-5.5-4-5.5 4z" />
  </svg>
)
/** The gold rose of the board (models_ask.py `rose`). */
export const AkRose = ({ size = 22 }: { size?: number }) => (
  <svg className="ak-rose" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <g fill="none" stroke="#c9a24a" strokeWidth="1.3">
      <path d="M12 2.8l2.3 4.3 4.6-.9-1.6 4.4L21 13l-4.4 1.6.9 4.6-4.3-2.3L12 21.2l-1.2-4.3-4.3 2.3.9-4.6L3 13l3.7-2.4-1.6-4.4 4.6.9z" />
      <circle cx="12" cy="12" r="3.2" />
    </g>
    <circle cx="12" cy="12" r="1.3" fill="#c9a24a" />
  </svg>
)
/** The search's star (models_ask.py STARS): two squares and the lapis dot; it stands still, and turns 45° once (160 ms)
 *  when the server moves from the search to the review (ask-premium.css; CLAUDE.md §11: no motion past 200 ms). */
const AkStar = () => (
  <svg className="ak-star" width="44" height="44" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <g fill="none" stroke="#c9a24a" strokeWidth="1.1">
      <rect x="6" y="6" width="12" height="12" />
      <rect x="6" y="6" width="12" height="12" transform="rotate(45 12 12)" />
    </g>
    <circle cx="12" cy="12" r="2.6" fill="#1e3a6b" />
  </svg>
)

/** A value of the device's store, read again at each change (ask-store.ts ASK_STORE_EVENT). */
export function useKept<T>(read: () => T, key: string): T {
  const [v, setV] = useState(read)
  useEffect(() => {
    const on = () => setV(read())
    on()
    window.addEventListener(S.ASK_STORE_EVENT, on)
    return () => window.removeEventListener(S.ASK_STORE_EVENT, on)
    // `read` is rebuilt each render; `key` names what it reads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return v
}

/** «احفظ / حُفظت» (item 9): keeps the answer as it was received (its JSON string), or takes it out of the saved ones. */
function SaveButton({ q, raw }: { q: string; raw: string }) {
  const { lang } = useI18n()
  const s = ASK_PREMIUM_TEXT[lang]
  const kept = useKept(() => S.savedOf(q, raw), `${q}\u0000${raw.length}`)
  return (
    <button
      type="button"
      className={`ak-save${kept ? ' is-on' : ''}`}
      aria-pressed={!!kept}
      aria-label={s.saveAria}
      onClick={() => (kept ? S.removeSaved(kept.id) : S.saveAnswer(q, lang, raw))}
      data-testid="ak-save"
    >
      <IcBookmark on={!!kept} />
      <span>{kept ? s.saved : s.save}</span>
    </button>
  )
}

/** The search in two honest steps (item ج): the server's own stage, never a timer. */
export function AskLoading({ stage }: { stage: 'search' | 'review' }) {
  const { t } = useI18n()
  return (
    <div className="pe-frame ak-lod" data-testid="ak-loading" data-stage={stage}>
      <span className="ak-spin">
        <AkStar />
      </span>
      <p className="sr-only" role="status" aria-live="polite">
        {stage === 'search' ? t.askSearching : t.askReviewing}
      </p>
      <ol className="ak-steps" aria-hidden="true">
        <li className={stage === 'search' ? 'is-on' : 'is-done'}>
          <i />
          <span>{t.askSearching}</span>
        </li>
        <li className="ak-stl" />
        <li className={stage === 'review' ? 'is-on' : ''}>
          <i />
          <span>{t.askReviewing}</span>
        </li>
      </ol>
      <div className="ak-skel" aria-hidden="true">
        <span className="ak-skc" />
        <span className="ak-skl w80" />
        <span className="ak-skl w60" />
        <span className="ak-skl w90" />
        <span className="ak-skl w50" />
      </div>
    </div>
  )
}

/** Under the connection's card while offline (item د): «أعد السؤال تلقائيًا» and «إجاباتك المحفوظة». */
function OfflineExtras() {
  const { lang } = useI18n()
  const s = ASK_PREMIUM_TEXT[lang]
  const id = useId()
  const prefs = useKept(() => S.loadAskPrefs(), 'prefs')
  const count = useKept(() => {
    const raws = new Set<string>()
    for (const k of [...S.loadSaved(), ...S.loadRecent()]) if (k.raw) raws.add(k.raw)
    return raws.size
  }, 'count')
  return (
    <div className="ak-offx" data-testid="ak-offline-extras">
      <div className="ak-auto">
        <span className="ak-bi">
          <IcUp />
        </span>
        <span className="ak-autt">
          <b id={`${id}-l`}>{s.autoRetry}</b>
          <i id={`${id}-d`}>{s.autoRetryNote}</i>
        </span>
        <button
          type="button"
          role="switch"
          className="ak-sw"
          aria-checked={prefs.autoRetry}
          aria-labelledby={`${id}-l`}
          aria-describedby={`${id}-d`}
          onClick={() => S.saveAskPrefs({ ...prefs, autoRetry: !prefs.autoRetry })}
          data-testid="ak-auto-retry"
        >
          <i />
        </button>
      </div>
      {count > 0 && (
        <button
          type="button"
          className="ak-svd"
          onClick={() => {
            S.wantSavedAnswers()
            navigate('/quran/saved')
          }}
          data-testid="ak-saved-link"
        >
          <span className="ak-rci">
            <IcClock />
          </span>
          <span className="ak-rct">
            <b>{s.savedLink}</b>
            <i>{fmt(s.savedCount, { n: numFmt(lang)(count) })}</i>
          </span>
          <span className="ak-chev">
            <IcChev />
          </span>
        </button>
      )}
    </div>
  )
}

/** welcomeTitle on one line (19:15): the largest size up to Amiri 27 that fits, down to 15 px; a longer title (a language
 *  whose words run longer than the screen at 15 px) wraps, balanced. At a larger text of the phone the 15 grows with it, so
 *  the title is never smaller than the lines under it. */
function useOneLine() {
  const ref = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      el.style.removeProperty('font-size')
      el.classList.remove('is-wrap')
      const max = parseFloat(getComputedStyle(el).fontSize) || 27
      const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const min = Math.min(max, 15 * Math.max(1, root / 16))
      let size = max
      while (el.scrollWidth > el.clientWidth + 0.5 && size > min) {
        size -= 0.5
        el.style.fontSize = inRem(size, root)
      }
      if (el.scrollWidth > el.clientWidth + 0.5) el.classList.add('is-wrap')
    }
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    void document.fonts?.ready.then(fit)
    return () => ro?.disconnect()
  }, [])
  return ref
}

function StartScreen({ onAsk, onOpen, busy }: { onAsk: (q: string) => void; onOpen: (q: string, raw: string) => void; busy: boolean }) {
  const { t, lang } = useI18n()
  const s = ASK_PREMIUM_TEXT[lang]
  const title = useOneLine()
  const prefs = useKept(() => S.loadAskPrefs(), 'prefs')
  const recent = useKept(() => S.loadRecent(), 'recent')
  const [cleared, setCleared] = useState(false)
  const now = Date.now()
  return (
    <section className="ak-start" data-testid="ak-start">
      <div className="ak-hero">
        <div className="ak-orn" aria-hidden="true">
          <i />
          <AkRose size={30} />
          <i />
        </div>
        <h2 className="ak-wt" ref={title}>
          {t.welcomeTitle}
        </h2>
        <p className="ak-ws">{t.welcomeSub}</p>
      </div>
      <h3 className="pe-h ak-h">
        <Medal />
        {t.suggestionsTitle}
      </h3>
      <div className="ak-sgs">
        {SUGGESTIONS[lang].map((q) => (
          <button key={q} type="button" className="ak-sg" onClick={() => onAsk(q)} disabled={busy}>
            <AkRose />
            <span>{q}</span>
          </button>
        ))}
      </div>
      {prefs.keepRecent && recent.length > 0 && (
        <>
          <div className="ak-rch">
            <h3 className="pe-h ak-h" id="ak-recent-h">
              <Medal />
              {s.recentTitle}
            </h3>
            <button
              type="button"
              className="ak-clr"
              onClick={() => {
                S.clearRecent()
                setCleared(true)
              }}
              data-testid="ak-clear"
            >
              {s.clearRecent}
            </button>
          </div>
          <ul className="pe-frame ak-rcs" aria-labelledby="ak-recent-h" data-testid="ak-recent">
            {recent.map((r) => (
              <li key={r.id}>
                <button type="button" className="ak-rc" onClick={() => (r.raw ? onOpen(r.q, r.raw) : onAsk(r.q))} disabled={!r.raw && busy}>
                  <span className="ak-rci">
                    <IcClock />
                  </span>
                  <span className="ak-rct">
                    <b dir="auto">{r.q}</b>
                    <i>
                      {whenOf(r.at, now, lang, s)} · {r.raw ? s.answerKept : s.askAgain}
                    </i>
                  </span>
                  <span className="ak-chev">
                    <IcChev />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {cleared && (
        <p className="sr-only" role="status">
          {s.clearedRecent}
        </p>
      )}
    </section>
  )
}

/** The privacy line over the box on the start screen: in the page's flow just before the box (AskPremium's .ak-composer),
 *  so it scrolls with the page, passes under the held box (never under the bar) and stands over the box at the page's
 *  end (e2e/ask-tabbar-140.spec.ts). */
function PrivLine() {
  const { lang } = useI18n()
  const prefs = useKept(() => S.loadAskPrefs(), 'prefs')
  if (!prefs.keepRecent) return null
  return (
    <p className="ak-priv">
      <IcLock />
      <span>{ASK_PREMIUM_TEXT[lang].recentNote}</span>
    </p>
  )
}

type Props = {
  turns: AskTurn[]
  renderRes: (turn: AskTurn) => ReactNode
  online: boolean
  busy: boolean
  onAsk: (q: string) => void
  /** A kept reply opened (the start screen's list, «محفوظاتي»): its question, its JSON as received, and the reply read
   *  back from it with the «إجابة محفوظة» badge. */
  onOpen: (q: string, raw: string, res: AskResponse) => void
  /** Ask a question left without a reply again (item د), once, when the connection is back. */
  onRetry: (turn: AskTurn) => void
  onNewChat: () => void
  onSettings: () => void
  onLang: () => void
  langLabel: ReactNode
  langAria: string
  /** The app's own box (components/Composer.tsx), the conversation's. */
  composer: ReactNode
}

/** What this page shows and does, for another drawing of it («حبر», theme/ask/AskInk.tsx): a conversation's questions, each one's
 *  reply in the app's own cards as they are here (with «احفظ» in its row, the search's steps while it waits, and what stands under
 *  the connection's card), the page's own ways out; and with no question yet, what the start screen asks and opens (its lists are
 *  the device's own, ask-store.ts). */
export type AskPage = Pick<Props, 'turns' | 'online' | 'busy' | 'onAsk' | 'onSettings' | 'onLang' | 'langLabel' | 'langAria' | 'composer'> & {
  /** A kept reply of the recent list opened with no request. */
  open: (q: string, raw: string) => void
  reply: (turn: AskTurn) => ReactNode
  newChat: () => void
}

/** The turns asked again by themselves since the app opened (item د: once each; App's ids are unique while it runs). */
const RETRIED = new Set<number>()

export default function AskPremium({ turns, renderRes, online, busy, onAsk, onOpen, onRetry, onNewChat, onSettings, onLang, langLabel, langAria, composer }: Props) {
  const { t, lang } = useI18n()
  const rtl = langMeta(lang).dir === 'rtl'
  const light = lightOf(useDaySky().state)
  const root = useRef<HTMLDivElement>(null)
  const [from] = useState(() => slideFrom(takeWay(), rtl))
  useWholeWords(root)
  const start = turns.length === 0
  const open = useCallback(
    (q: string, raw: string) => {
      const res = S.openKept(raw)
      if (res) onOpen(q, raw, res)
      else onAsk(q) // nothing of it may be shown any more (ask-store.ts withoutIncomplete): asked again
    },
    [onOpen, onAsk],
  )
  // a kept answer opened from «محفوظاتي» (ask-store.ts openInAsk): once, as the page mounts
  useEffect(() => {
    const p = S.takeOpen()
    if (p) open(p.q, p.raw)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // «أعد السؤال تلقائيًا» (item د, on by default): on the browser's «online», while the app is open, each question left
  // without a reply is asked again, once
  const latest = useRef({ turns, onRetry })
  latest.current = { turns, onRetry }
  useEffect(() => {
    const on = () => {
      if (!S.loadAskPrefs().autoRetry) return
      const { turns: now, onRetry: retry } = latest.current
      for (const id of S.retryIds(now, RETRIED)) {
        const x = now.find((y) => y.id === id)
        if (x) retry(x)
      }
    }
    window.addEventListener('online', on)
    return () => window.removeEventListener('online', on)
  }, [])
  useEffect(() => {
    const el = root.current
    if (!el) return
    let alive = true
    let stop: (() => void) | undefined
    void import('../../ink-nudge').then((m) => {
      if (alive) stop = m.watchNudge(el, AK_FRAMES)
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [])
  // The start screen's box with the keyboard up: where the keyboard shortens the page (Android, Chrome), the box held at
  // the screen's foot (ask-premium.css .ak-composer.is-inline) can stay lower, still in the page's flow under the tall
  // header; then the page is scrolled until it reaches the foot, where the room under it keeps it clear of the bar
  // (e2e/ask-tabbar-140.spec.ts). Where the keyboard lies over the page and its size stays (iOS), nothing moves.
  useEffect(() => {
    const el = root.current
    if (!start || !el) return
    let raf = 0
    const fit = (n: number) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const box = el.querySelector('.ak-composer')
        if (!box || !box.contains(document.activeElement)) return
        const over = box.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom
        if (over > 0.5 && n < 4) {
          el.scrollTop += Math.ceil(over)
          fit(n + 1)
        }
      })
    }
    const on = () => fit(0)
    el.addEventListener('focusin', on)
    window.addEventListener('resize', on)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('focusin', on)
      window.removeEventListener('resize', on)
    }
  }, [start])
  // The page under the start screen's held box (ask-premium.css .ak-under): the page's screen-high paper and light, its
  // foot kept on the screen's foot (--ak-d: how far the box's foot stands above it, 0 while held, more at the page's
  // end) and its height the page's (--ak-h), set on the box itself, never through React (one rAF per frame of scroll).
  // With the keyboard up the box stands over the start screen's head: its ornament, half under the box's edge, goes whole
  // (.is-under); the words there are covered whole, or read whole over the box.
  useEffect(() => {
    const el = root.current
    const box = el?.querySelector<HTMLElement>('.ak-composer')
    if (!start || !el || !box) return
    let raf = 0
    const set = () => {
      raf = 0
      const d = Math.max(0, el.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom)
      box.style.setProperty('--ak-d', `${Math.round(d * 100) / 100}px`)
      box.style.setProperty('--ak-h', `${el.clientHeight}px`)
      const orn = el.querySelector('.ak-orn')
      if (orn) {
        const o = orn.getBoundingClientRect()
        const b = box.getBoundingClientRect()
        orn.classList.toggle('is-under', o.bottom > b.top && o.top < b.bottom)
      }
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(set)
    }
    set()
    el.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(on) : null
    ro?.observe(el)
    ro?.observe(box)
    // what stands over the box settles after the first frame (the page's fonts, the ink's own points): the box moves then with
    // no change of its own size, and its ground stood 17 px off the page's until the first touch
    const main = box.parentElement
    if (main) ro?.observe(main)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
      ro?.disconnect()
      box.style.removeProperty('--ak-d')
      box.style.removeProperty('--ak-h')
    }
  }, [start])
  // a new question: its turn at the top, under the small header (no glide with «تقليل الحركة»)
  useEffect(() => {
    if (!turns.length) {
      root.current?.scrollTo({ top: 0 })
      return
    }
    const last = root.current?.querySelector('.ak-turn:last-child')
    last?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' })
  }, [turns.length])
  const save = useCallback((turn: AskTurn) => {
    if (turn.status !== 'done' || !S.keepable(turn.res)) return null
    return <SaveButton q={turn.q} raw={turn.raw ?? JSON.stringify(turn.res)} />
  }, [])
  const page = (
    <div
      ref={root}
      className={`dt-screen pe ak pe-enter${start ? ' is-start' : ''}`}
      data-light={light}
      data-testid="ask-premium"
      style={{ '--pe-in': `${from}px` } as CSSProperties}
      onClick={(e) => pressTap(e.target)}
    >
      <TimeLayer part="paper" light={light} rtl={rtl} sticky />
      <PaintedHeader
        title={t.navAsk}
        light={light}
        rtl={rtl}
        lead={
          <span className="ak-hacts">
            {/* from a reply, the way back to the start of «اسأل», where every page has its own, and goes where the pen does (the council of 25 December
                2026, item 22, as «حبر» has it) */}
            {!start && (
              <button
                type="button"
                className="ak-hbtn"
                onClick={() => {
                  markBack()
                  onNewChat()
                }}
                aria-label={TODAY[lang].back}
                data-testid="ak-back"
              >
                <IconChevronBack size={20} />
              </button>
            )}
            <button type="button" className="ak-pill" onClick={onLang} aria-label={langAria} data-testid="ak-lang">
              <IcGlobeSmall />
              {langLabel}
            </button>
          </span>
        }
        pill={
          <span className="ak-hacts">
            {!start && (
              <button
                type="button"
                className="ak-hbtn"
                onClick={() => {
                  markBack()
                  onNewChat()
                }}
                aria-label={t.newChat}
                data-testid="ak-new"
              >
                <IconPen />
              </button>
            )}
            <button type="button" className="ak-hbtn" onClick={onSettings} aria-label={t.settings} aria-haspopup="dialog" data-testid="ak-settings">
              <IconSliders />
            </button>
          </span>
        }
      />
      <main id="main" className="pe-main ak-main">
        {light === 'night' && <TimeLayer part="stars" whole={AK_WHOLE} />}
        {!online && (
          <p className="ak-offbar" role="status" data-testid="ak-offbar">
            <IcCloudOff />
            <span>{t.offline}</span>
          </p>
        )}
        {start ? (
          <StartScreen onAsk={onAsk} onOpen={open} busy={busy} />
        ) : (
          <div className="turns ak-turns" role="log" aria-live="polite" aria-relevant="additions">
            {turns.map((turn) => (
              <div key={turn.id} className="turn ak-turn" data-testid="ak-turn">
                <div className="ak-q">
                  <p className="ak-qb" dir="auto">
                    <span className="ak-ql">{t.inputLabel}</span>
                    <span className="sr-only">{t.you}: </span>
                    <span className="ak-qt">{turn.q}</span>
                  </p>
                </div>
                <p className="ak-who" aria-hidden="true">
                  <AkRose />
                  <b>{t.assistant}</b>
                </p>
                <AskPremiumCard.Provider value={{ save: save(turn), listenAyah: true }}>
                  {turn.status === 'loading' ? <AskLoading stage={turn.stage ?? 'search'} /> : <Suspense fallback={<AskLoading stage={turn.stage ?? 'search'} />}>{renderRes(turn)}</Suspense>}
                </AskPremiumCard.Provider>
                {(turn.status === 'network' || turn.status === 'offline') && !online && <OfflineExtras />}
              </div>
            ))}
          </div>
        )}
        {start && <PrivLine />}
        <div className={`ak-composer${start ? ' is-inline' : ''}`} data-testid="ak-composer">
          {start && (
            <span className="ak-under" aria-hidden="true">
              <span className="ak-under-light">
                <TimeLayer part="paper" light={light} rtl={rtl} />
              </span>
            </span>
          )}
          {composer}
        </div>
        {start && (
          <p className="ak-foot" data-testid="ak-foot">
            {t.footer}
          </p>
        )}
      </main>
    </div>
  )
  // «حبر»: the same page in the reader's other style (in-style.tsx)
  if (import.meta.env.VITE_THEME_INK === 'on' && AskInk) {
    const p: AskPage = {
      turns,
      online,
      busy,
      onAsk,
      open,
      onSettings,
      onLang,
      langLabel,
      langAria,
      composer,
      newChat: () => {
        markBack()
        onNewChat()
      },
      reply: (turn) => (
        <>
          <AskPremiumCard.Provider value={{ save: save(turn), listenAyah: true }}>
            {turn.status === 'loading' ? <AskLoading stage={turn.stage ?? 'search'} /> : <Suspense fallback={<AskLoading stage={turn.stage ?? 'search'} />}>{renderRes(turn)}</Suspense>}
          </AskPremiumCard.Provider>
          {(turn.status === 'network' || turn.status === 'offline') && !online && <OfflineExtras />}
        </>
      ),
    }
    return <InStyle ink={<AskInk p={p} />} ornate={page} />
  }
  return page
}
