// The reading screen drawn in the present look (approved by Talal 24 December 11:36; board
// design-audit/final-review-1224/reader-ink): the bar at the top (back, the sura with its juz and page, search, «…»), the
// player at the foot, the options' sheet and «عن هذه الطبعة والتلاوة». The state and the words are useReader.ts's and
// model.ts's: another look draws the same over them. The bars stand in App.tsx's places before and after the page's
// column, so they are first and last for a screen reader and the keyboard, and the column alone fades under them.
import { lazy, Suspense, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Sheet } from '../../components/Sheet'
import { IconChevronBack } from '../../components/Icons'
import { langMeta, useI18n } from '../../i18n'
import { countSepOf, dotZero } from '../../i18n/digits'
import { useClockOver } from '../../native/status-bar'
import { useDaySky } from '../../v2/daily/day-clock'
import { TimeLayer } from '../../v2/daily/names/time-layers-lazy'
import { lightOf } from '../../v2/home/wcard/wcard-model'
import { DISPLAY } from '../../v2/reading/display-strings'
import { SuraDownload } from '../../v2/reading/Downloads'
import { IcBookmark, IcPause, IcPlay, IcSearch, IcStop } from '../../v2/reading/icons'
import { PLAYER } from '../../v2/reading/player-strings'
import { IcTextSize } from '../../v2/reading/ReaderDisplay'
import { useReadingStrings } from '../../v2/reading/ui'
import type { InkAxes } from '../../v2/ink-centre'
import { useInkLight } from '../../v2/ink-parts'
import { useInk } from '../../v2/use-ink'
import { fmt } from '../format'
import { RecitationCredit } from '../Listen'
import { MUSHAF } from '../mushaf/strings'
import type { ReadMode } from '../prefs'
import { useOnline } from '../recitation'
import { RECITATION } from '../recitation-strings'
import { navigate } from '../route'
import type { MushafKey } from '../uthmani'
import { WORD } from '../word-strings'
import type { OptionId, OptionRow } from './model'
import { READ } from './strings'
import { useLive, usePlayer, useReadingTitle, type ReadingPlace } from './useReader'
import './read.css'

/** The light of the time on the reading (CLAUDE.md §8 «ضوء الوقت»): the home's own state; the plain paper where no place
 *  is known, for there are no times to follow. */
export function useReadingLight() {
  const { state } = useDaySky()
  // in «حبر» the paper or its night, as the style has it (theme/reader/read-ink.css)
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const ink = import.meta.env.VITE_THEME_INK === 'on' ? useInkLight() : null
  if (import.meta.env.VITE_THEME_INK === 'on' && ink) return ink
  return state ? lightOf(state) : 'dhuhr'
}
export type ReadingLight = ReturnType<typeof useReadingLight>

/** What is centred by its ink (CLAUDE.md §8; ink-nudge.ts), for the letters of every language: a row's words together; a
 *  row with a switch, its words alone (the switch is in the middle already); the bar's two lines, by where the lower one's
 *  letters end (the ي of a riwaya's name) and as each engine draws them; the player's two; the line of «no connection». */
const READ_INK: Record<string, InkAxes> = { '.rdr-row:not(.switch-row)': 'y', '.switch-row > .rdr-row-main': 'y', '.rdr-title': 'y', '.rdr-who': 'y', '.banner': 'y' }

const FrameInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/reader/FrameInk')) : null

/** App.tsx's places for the ground and the two bars. */
function useSlot(id: string) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => setEl(document.getElementById(id)), [id])
  return el
}

/** The paper by day with the time's light on it, the night's sky by night, behind the whole screen and still, so nothing
 *  changes behind the clock as the text passes. */
export function ReadingGround({ light }: { light: ReadingLight }) {
  const { lang } = useI18n()
  const slot = useSlot('reading-ground')
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const ink = import.meta.env.VITE_THEME_INK === 'on' ? useInkLight() : null
  const night = import.meta.env.VITE_THEME_INK === 'on' && ink ? false : light === 'night'
  // the phone's clock in the paper's colour over the night's sky, and over the paper dark; over «حبر»'s own ground its own word stands
  // (theme/ink-runtime.ts)
  useClockOver(import.meta.env.VITE_THEME_INK === 'on' && ink ? null : night ? 'night' : 'paper')
  if (!slot) return null
  // «حبر»'s ground and its light are the app's own, behind every page; only a page that stays on the paper by night brings its own
  // (./FrameInk.tsx: the gold line round the reading, behind the ayat)
  if (import.meta.env.VITE_THEME_INK === 'on' && FrameInk && ink)
    return createPortal(
      <>
        {ink !== light && <PaperByNight />}
        <Suspense fallback={null}>
          <FrameInk />
        </Suspense>
      </>,
      slot,
    )
  return createPortal(
    <div className="rdr-ground" data-light={light}>
      <TimeLayer part="paper" light={light} rtl={langMeta(lang).dir === 'rtl'} ground={night} />
      {night && (
        <div className="rdr-stars">
          <TimeLayer part="stars" />
        </div>
      )}
    </div>,
    slot,
  )
}

/** The paper of «حبر» under a page coloured by the tajweed, whose colours are made for it (SuraView.tsx), and the clock with it. */
function PaperByNight() {
  useClockOver('paper')
  return <div className="rdr-ground" data-light="dhuhr" />
}

/** A bar's height, for the column's room under it (read.css): it grows with the phone's text size, and the top bar with
 *  the line of «no connection» (`moved`: by how much, px). */
function useRoom<T extends HTMLElement>(name: '--rdr-bar' | '--rdr-foot', slot: HTMLElement | null, moved?: (by: number) => void) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const col = document.getElementById('main')
    if (!slot || !el || !col) return
    const put = () => {
      const was = parseFloat(col.style.getPropertyValue(name))
      const h = Math.round(el.offsetHeight)
      if (was === h) return
      col.style.setProperty(name, `${h}px`)
      if (was) moved?.(h - was)
    }
    put()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(put) : null
    ro?.observe(el)
    return () => {
      ro?.disconnect()
      col.style.removeProperty(name)
    }
  }, [moved, name, slot])
  return ref
}

const IcMore = () => (
  <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
    <circle cx="5.5" cy="12" r="1.7" />
    <circle cx="12" cy="12" r="1.7" />
    <circle cx="18.5" cy="12" r="1.7" />
  </svg>
)

/** `num`: «سورة ٣٦», for a sura that did not come, whose name came with it. */
export function ReadingTop({ sura, name, num, place, riwaya, light, onOptions }: { sura: number; name: string; num?: string; place: ReadingPlace; riwaya: MushafKey | null; light: ReadingLight; onOptions?: () => void }) {
  const { t, lang } = useI18n()
  const r = useReadingStrings()
  const m = MUSHAF[lang]
  const online = useOnline()
  const ink = useInk(true, READ_INK)
  const slot = useSlot('reading-top')
  const { hidden } = useLive(place.live)
  const at = useReadingTitle({ sura, live: place.live, riwaya })
  const bar = useRoom<HTMLElement>('--rdr-bar', slot, place.shift)
  if (!slot) return null
  return createPortal(
    <header ref={bar} className={`rdr-top${hidden ? ' is-hidden' : ''}`} data-light={light} data-testid="reading-top" onFocus={() => place.bars.step({ kind: 'focus' })}>
      <button type="button" className="rdr-btn" onClick={() => navigate('/quran')} aria-label={m.back} data-testid="reading-back">
        <IconChevronBack size={22} />
      </button>
      <div className="rdr-title" ref={ink}>
        {/* one box, which is moved to the middle by its ink: the bar keeps its height, and the ayat their place */}
        <div>
          {num ? (
            <h1 className="is-num">{num}</h1>
          ) : (
            <h1 lang="ar" dir="rtl">
              {name || '\u00a0' /* its line kept until the sura comes, so the line under it does not move */}
            </h1>
          )}
          <p data-testid="reading-at">
            {at.riwaya ? (
              <bdi lang={lang === 'ar' || lang === 'ur' ? 'ar' : 'en-Latn'}>{at.riwaya}</bdi>
            ) : dotZero(lang) ? (
              // (where the numerals are ٠١٢ a dot beside one reads as its zero, «الجزء ١٠»: the comma)
              <span>
                {at.juz}
                {countSepOf(lang)}
                {at.page}
              </span>
            ) : (
              <>
                <span>{at.juz}</span>
                <i className="rdr-dot" aria-hidden="true" />
                <span>{at.page}</span>
              </>
            )}
          </p>
        </div>
      </div>
      <div className="rdr-acts">
        <button type="button" className="rdr-btn" onClick={() => navigate('/quran/search')} aria-label={m.search} data-testid="reading-search">
          <IcSearch size={22} />
        </button>
        <button type="button" className="rdr-btn" onClick={onOptions} disabled={!onOptions} aria-label={r.options} aria-haspopup="dialog" data-testid="reading-options">
          <IcMore />
        </button>
      </div>
      {/* the app's own line, under this bar as it is under the app's header, never behind the clock */}
      {!online && (
        <p className="banner banner-offline" role="status">
          {t.offline}
        </p>
      )}
    </header>,
    slot,
  )
}

export function ReadingPlayer({ sura, ayat, place, light, onDisplay }: { sura: number; ayat: { aya: number; text: string }[]; place: ReadingPlace; light: ReadingLight; onDisplay: () => void }) {
  const { lang } = useI18n()
  const slot = useSlot('reading-foot')
  const { hidden } = useLive(place.live)
  const p = usePlayer({ sura, ayat, live: place.live })
  const bar = useRoom<HTMLElement>('--rdr-foot', slot)
  const ink = useInk(false, READ_INK)
  if (!slot) return null
  return createPortal(
    <section ref={bar} className={`rdr-foot listen-bar${hidden ? ' is-hidden' : ''}`} data-light={light} data-testid="reading-player" aria-label={PLAYER[lang].title} onFocus={() => place.bars.step({ kind: 'focus' })}>
      {/* For screen readers only (add-on 0072-add150 §3): the Quran's words are not read by the machine voice (CLAUDE.md
          §11), so the way to hear them, the human recitation, is named first; nothing changes on the screen. */}
      <p className="sr-only" data-testid="listen-hint">
        {fmt(WORD[lang].listenHint, { listen: RECITATION[lang].listen })}
      </p>
      <div className={`rdr-pill${p.on ? ' is-on' : ''}`} ref={ink}>
        <button type="button" className="rdr-play listen-main" onClick={p.press} disabled={p.disabled} aria-busy={p.busy} aria-label={p.label} aria-describedby="reading-line">
          {p.action === 'pause' ? <IcPause size={20} /> : <IcPlay size={20} />}
        </button>
        <div className="rdr-who">
          <b>{p.reciter}</b>
          {/* said by the play button; on its own only when it says why nothing plays */}
          <span id="reading-line" className="listen-now" aria-hidden={p.alert ? undefined : true} role={p.alert ? 'status' : undefined} data-testid={p.line.kind === 'whole' ? 'listen-whole' : 'reading-line'}>
            {p.text}
          </span>
        </div>
        {p.on && (
          <button type="button" className="rdr-btn listen-stop" onClick={p.stop} aria-label={p.stopLabel}>
            <IcStop size={20} />
          </button>
        )}
        <button type="button" className="rdr-btn" onClick={p.mark} aria-pressed={p.marked} aria-label={p.markLabel} data-testid="reading-bookmark">
          <IcBookmark size={22} filled={p.marked} />
        </button>
        <button type="button" className="rdr-btn" onClick={onDisplay} aria-label={DISPLAY[lang].open} aria-haspopup="dialog" data-testid="reading-font">
          <IcTextSize size={22} />
        </button>
      </div>
      <p className="sr-only" role="status">
        {p.said}
      </p>
    </section>,
    slot,
  )
}

/** «…»: a row to an option, its name at the start and its present value at the end. */
export function OptionsSheet({ open, onClose, sura, rows, onPick, onSwitch }: { open: boolean; onClose: () => void; sura: number; rows: OptionRow[]; onPick: (id: OptionId) => void; onSwitch: (id: OptionId, on: boolean) => void }) {
  const r = useReadingStrings()
  const ink = useInk(false, READ_INK)
  const words = (x: OptionRow) => (
    <span className="rdr-row-main">
      <span className="rdr-row-label">{x.label}</span>
      {x.sub && <span className="rdr-row-sub">{x.sub}</span>}
    </span>
  )
  return (
    <Sheet open={open} onClose={onClose} title={r.options}>
      <div className="rdr-rows" ref={ink} data-testid="reading-options-sheet">
        {rows.map((x) =>
          x.kind === 'switch' ? (
            <label key={x.id} className="rdr-row switch-row">
              {words(x)}
              <input type="checkbox" checked={!!x.on} onChange={(e) => onSwitch(x.id, e.target.checked)} data-testid={`${x.id}-toggle`} />
            </label>
          ) : x.kind === 'own' ? (
            <div key={x.id} className="rdr-row" data-testid={`row-${x.id}`}>
              {words(x)}
              <div className="rdr-row-own">
                <SuraDownload sura={sura} />
              </div>
            </div>
          ) : (
            <button key={x.id} type="button" className={x.value ? 'rdr-row has-value' : 'rdr-row'} onClick={() => onPick(x.id)} aria-haspopup={x.kind === 'open' ? 'dialog' : undefined} data-testid={`open-${x.id}`}>
              {words(x)}
              {x.value && <span className="rdr-row-value">{x.value}</span>}
            </button>
          ),
        )}
      </div>
    </Sheet>
  )
}

/** «طريقة القراءة»: the page, or the ayat. */
export function ModeSheet({ open, onClose, mode, onChoose }: { open: boolean; onClose: () => void; mode: ReadMode; onChoose: (m: ReadMode) => void }) {
  const { t } = useI18n()
  const ink = useInk(false, READ_INK)
  return (
    <Sheet open={open} onClose={onClose} title={t.modeLabel}>
      <div className="rdr-rows" ref={ink} role="radiogroup" aria-label={t.modeLabel}>
        {(
          [
            ['mushaf', t.modeMushaf],
            ['ayah', t.modeAyah],
          ] as const
        ).map(([v, label]) => (
          <button key={v} type="button" role="radio" aria-checked={mode === v} className="rdr-row" onClick={() => onChoose(v)} data-testid={`mode-${v}`}>
            <span className="rdr-row-main">
              <span className="rdr-row-label">{label}</span>
            </span>
            <span className="rdr-row-check" aria-hidden="true">
              {mode === v ? '✓' : ''}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

/** «عن هذه الطبعة والتلاوة»: the lines of the text on the page (the same as at its end), then the recitation's. */
export function AboutReadingSheet({ open, onClose, recitation, children }: { open: boolean; onClose: () => void; recitation: boolean; children?: ReactNode }) {
  const { lang } = useI18n()
  return (
    <Sheet open={open} onClose={onClose} title={READ[lang].about}>
      <div className="rdr-about" data-testid="about-reading">
        {children}
        {recitation && (
          <p className="listen-credit">
            <RecitationCredit />
          </p>
        )}
      </div>
    </Sheet>
  )
}
