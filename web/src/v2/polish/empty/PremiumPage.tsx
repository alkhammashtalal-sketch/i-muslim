// The frame of the four screens in the premium design (relay/w1/topics/empty-screens-premium.md B9; the approved board
// relay/w1/0072-review-queue/design-audit/empty/premium/models_v3.html), read only in a build with VITE_POLISH_EMPTY=on:
//   - the head: the shared painted header (polish/header/PaintedHeader.tsx: banner2, nothing under the clock or the
//     island, header-safe-area.md) with the back button, an optional pill and the title;
//   - the page: the paper (art/paper2.webp) by day, the lapis sky by night, with «ضوء الوقت» (CLAUDE.md §8, add-on
//     0072-add283): SkyLight's layers over the banner and the paper's light of the time under the page, the widget's
//     own state (day-clock.ts useDaySky), as «هو الله» and the adhkar's reading mode (names/TimeLayers.tsx); by night the
//     widget's stars clear of every text and frame;
//   - every framed text and icon of the page centred by its ink with the app's own measure (ink-nudge.ts watchNudge;
//     CLAUDE.md §8, Talal 3 Dec 09:43), read lazily after the page is drawn;
//   - at the phone's larger text sizes no word broken inside itself (whole-words.ts), before the paint.
// The page scrolls as a daily screen does (.dt-screen), so the bar, the back gesture and the polish's room under the bar
// stay as they are.
// Motion (relay/w1/topics/motion-premium.md; motion-empty.ts): the page comes in the way the language reads, the header
// shrinks with the scroll (PaintedHeader.tsx), and a press sinks with the light tap; with «تقليل الحركة» a fade.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { PaintedHeader } from '../header/PaintedHeader'
import { langMeta, useI18n } from '../../../i18n'
import { useDaySky } from '../../daily/day-clock'
import { TimeLayer } from '../../daily/names/time-layers-lazy'
import { goBack } from '../../daily/Screen'
import { TODAY } from '../../daily/strings-today'
import { lightOf } from '../../home/wcard/wcard-model'
import { OfflineLine } from '../../../offline-line/OfflineLine'
import type { InkAxes } from '../../ink-centre'
import { useWholeWords } from '../../whole-words'
import { markBack, pressTap, slideFrom, takeWay } from './motion-empty'
import '../../motion/motion.css'
import './premium-empty.css'

/** The frames centred by their ink on these screens (ink-nudge.ts): the pills, buttons, chips, the cartouche's words,
 *  the steps' numbers, the words of the ayah and the tag on the banner. */
export const PE_FRAMES: Record<string, InkAxes> = {
  '.pe-cart': 'both',
  '.pe-pill': 'both',
  '.pe-tag': 'both',
  '.pe-btn': 'both',
  '.pe-cta': 'both',
  '.pe-cta2': 'both',
  '.pe-chip': 'both',
  '.pe-sn': 'both',
  '.pe-grade': 'both',
  '.pe-word': 'both',
  '.pe-offbar': 'both',
  '.ph-back': 'both',
}

/** What the night's stars keep clear of entire (TimeLayers.tsx PageStars `whole`). */
const WHOLE = '.pe-offbar, .pe-frame, .pe-cart, .pe-table, .pe-panel, .pe-rahl, .pe-div, .pe-acts, .pe-nav, .pe-chips'

export function PremiumPage({
  title,
  titleLang,
  pill,
  icon,
  className,
  whole,
  frames,
  children,
  testId,
  onBack,
}: {
  title: string
  titleLang?: string
  pill?: ReactNode
  /** The header's medallion above the title (PaintedHeader `icon`; B10's situation page). */
  icon?: ReactNode
  /** More classes on the page (B10's screens). */
  className?: string
  /** More boxes the night's stars keep clear of entire (B10's switch). */
  whole?: string
  /** More frames centred by their ink (B10's switch, its «الآن», the situations' circles). */
  frames?: Record<string, InkAxes>
  children: ReactNode
  testId: string
  /** Where «back» goes when this page was not opened from a daily screen (B22's reader pages: the reader, as before);
   *  none, the home as before. */
  onBack?: () => void
}) {
  const { lang } = useI18n()
  const rtl = langMeta(lang).dir === 'rtl'
  const light = lightOf(useDaySky().state)
  const root = useRef<HTMLDivElement>(null)
  // the way this page came: read once, when it mounts
  const [from] = useState(() => slideFrom(takeWay(), rtl))
  useWholeWords(root)
  useEffect(() => {
    const el = root.current
    if (!el) return
    let alive = true
    let stop: (() => void) | undefined
    void import('../../ink-nudge').then((m) => {
      if (alive) stop = m.watchNudge(el, frames ? { ...PE_FRAMES, ...frames } : PE_FRAMES)
    })
    return () => {
      alive = false
      stop?.()
    }
    // frames: the caller's module constant (polish/mawaqif/frames.ts), the same object at every render
  }, [frames])
  return (
    <div
      ref={root}
      className={`dt-screen pe pe-enter${className ? ` ${className}` : ''}`}
      data-light={light}
      data-testid={testId}
      style={{ '--pe-in': `${from}px` } as CSSProperties}
      onClick={(e) => pressTap(e.target)}
    >
      <TimeLayer part="paper" light={light} rtl={rtl} sticky />
      <PaintedHeader
        title={title}
        titleLang={titleLang}
        pill={pill}
        icon={icon}
        light={light}
        rtl={rtl}
        backLabel={TODAY[lang].back}
        onBack={() => {
          markBack()
          if (onBack) onBack()
          else goBack()
        }}
      />
      <main id="main" className="pe-main">
        {light === 'night' && <TimeLayer part="stars" whole={whole ? `${WHOLE}, ${whole}` : WHOLE} />}
        <OfflineLine className="pe-offbar" testId="pe-offbar" />
        {children}
      </main>
    </div>
  )
}

/** The gold medal before a section's name (art/medal.png), decoration only. */
export const Medal = () => <span className="pe-medal" aria-hidden="true" />

/** The quiet ornament between parts (art/divider.png), decoration only. */
export const Divider = () => <span className="pe-div" aria-hidden="true" />
