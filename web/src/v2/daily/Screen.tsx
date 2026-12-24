// The frame of a daily screen (boards PrayerTimes, Qibla, Calendar, Goals, Mosques): a back button and the title,
// then the cards; and the privacy line that ends each screen. With `light` (the prayer times, item rules8-1224), the
// screen carries «ضوء الوقت» (CLAUDE.md §8, Talal 4 Dec 11:06): the layers of «هو الله» and the adhkar's reading mode
// (names/TimeLayers.tsx, read lazily) on a backdrop held to the whole phone screen, its status area too, under the
// header and the cards: by day the paper warmed by the hour, by night the lapis with SkyLight's night and the widget's
// stars, the words off the cards in the paper's colour (times-light.css). Nothing moves: a new time is simply there.
import type { ReactNode } from 'react'
import type { Light } from './names/time-light'
import { TimeLayer } from './names/time-layers-lazy'
import { langDir } from '../../../../shared/langs'
import { useInk } from '../use-ink'
import { DAILY_INK } from '../ink-frames-rules8'
import { IconChevronBack } from '../../components/Icons'
import { navigate } from '../../quran/route'
import { useI18n } from '../../i18n'
import { ArtDivider } from '../ornament/ArtKit'
import { IcLock } from './icons'
import { TODAY } from './strings-today'
import './today.css'

/** Back to where the user came from inside the app, else home. */
export function goBack() {
  if (history.state?.muslimToday) history.back()
  else navigate('/')
}

/** The list pages in this frame, by their address (their own files stay as they are): the illuminated divider stands
 *  under their title in a build with VITE_ART_KIT=on (ornament/ArtKit.tsx). */
const LIST_PAGE = /^\/today\/(?:calendar|goals|mosques)\/?$/

/** What the night's stars keep clear of entire, beside every text and control (TimeLayers.tsx PageStars). */
const STARS_CLEAR = '.dt-card, .dt-head, .dt-placerow, .dt-note, .dt-privacy, dialog'

export function Screen({ title, children, light }: { title: string; children: ReactNode; light?: Light }) {
  const { lang } = useI18n()
  const rtl = langDir(lang) === 'rtl'
  // every button, «الآن» and the sources' lines centred by their ink (CLAUDE.md §8; ink-frames-rules8.ts; the measure
  // read lazily, use-ink.ts): the header's parent, the whole screen, watched
  const ink = useInk(true, DAILY_INK)
  return (
    <div className={light ? 'dt-screen dt-lit' : 'dt-screen'} data-light={light}>
      {light && (
        <div className="dt-light" aria-hidden="true" data-testid="screen-light">
          <TimeLayer part="paper" light={light} rtl={rtl} ground />
        </div>
      )}
      <header className="dt-head" ref={ink}>
        <button type="button" className="v2-icon-btn" onClick={goBack} aria-label={TODAY[lang].back}>
          <IconChevronBack />
        </button>
        <h1>{title}</h1>
      </header>
      {import.meta.env.VITE_ART_KIT === 'on' && LIST_PAGE.test(location.pathname) && <ArtDivider />}
      <main id="main" className="dt-main">
        {light === 'night' && <TimeLayer part="stars" whole={STARS_CLEAR} />}
        {children}
      </main>
    </div>
  )
}

export const Privacy = ({ children }: { children: ReactNode }) => (
  <div className="dt-privacy">
    <span aria-hidden="true">
      <IcLock />
    </span>
    <p>{children}</p>
  </div>
)

/** Open a daily screen and mark the history entry, so «back» returns here rather than leaving the app. */
export function openToday(path: string) {
  navigate(path)
  history.replaceState({ ...(history.state ?? {}), muslimToday: true }, '', location.href)
}
