// The frame of a daily screen (boards PrayerTimes, Qibla, Calendar, Goals, Mosques): a back button and the title,
// then the cards; and the privacy line that ends each screen. With `light` (the prayer times, item rules8-1224), the
// screen carries «ضوء الوقت» (CLAUDE.md §8, Talal 4 Dec 11:06): the layers of «هو الله» and the adhkar's reading mode
// (names/TimeLayers.tsx, read lazily) on a backdrop held to the whole phone screen, its status area too, under the
// header and the cards: by day the paper warmed by the hour, by night the lapis with SkyLight's night and the widget's
// stars, the words off the cards in the paper's colour (times-light.css). Nothing moves: a new time is simply there.
// The backdrop stands behind the page's scroller, not in it: what passes under the phone's clock melts at the page's top
// edge (soft-top.ts) into the shell's sky or this light, and the app's offline line keeps its place above the page.
import type { ReactNode } from 'react'
import type { Light } from './names/time-light'
import { TimeLayer } from './names/time-layers-lazy'
import { langDir } from '../../../../shared/langs'
import { useInk } from '../use-ink'
import { DAILY_INK } from '../ink-frames-rules8'
import { IconChevronBack } from '../../components/Icons'
import { isNative } from '../../native/platform'
import { navigate } from '../../quran/route'
import { useI18n } from '../../i18n'
import { ArtDivider } from '../ornament/ArtKit'
import { IcLock } from './icons'
import { softTop } from './soft-top'
import { wholeWords } from '../longest-word'
import { TODAY } from './strings-today'
import './today.css'
import './page-edges.css'

/** Back to where the user came from inside the app, else home. */
export function goBack() {
  if (history.state?.muslimToday) return history.back()
  // Opened from outside the app (a title, a widget): home without this page's own ?step= or ?i=, which navigate would
  // carry to the next page. In the apps alone: a browser's address may hold ?lang=.
  if (isNative() && location.search) history.replaceState(history.state, '', location.pathname)
  navigate('/')
}

/** The list pages in this frame, by their address (their own files stay as they are): the illuminated divider stands
 *  under their title in a build with VITE_ART_KIT=on (ornament/ArtKit.tsx). */
const LIST_PAGE = /^\/today\/(?:calendar|goals|mosques)\/?$/

/** What the night's stars keep clear of entire, beside every text and control (TimeLayers.tsx PageStars). */
const STARS_CLEAR = '.dt-card, .dt-head, .dt-placerow, .dt-note, .dt-privacy, dialog'

/** `still`: the language picker, a locked first screen (CLAUDE.md §8, web/e2e/first-screen-lock.json): at rest it is as it
 *  was approved, to the pixel, its foot too. Its top edge melts as every page's does, which is nothing until the page has
 *  moved (the coordinator's word, 25 Dec 2026, 09:50 §3). */
export function Screen({ title, children, light, still = false }: { title: string; children: ReactNode; light?: Light; still?: boolean }) {
  const { lang } = useI18n()
  const rtl = langDir(lang) === 'rtl'
  // every button, «الآن» and the sources' lines centred by their ink (CLAUDE.md §8; ink-frames-rules8.ts; the measure
  // read lazily, use-ink.ts): the header's parent, the whole screen, watched
  const ink = useInk(true, DAILY_INK)
  return (
    <>
      {light && (
        <div className="dt-light" data-light={light} aria-hidden="true" data-testid="screen-light">
          <TimeLayer part="paper" light={light} rtl={rtl} ground />
        </div>
      )}
      <div ref={softTop} className={`dt-screen${still ? '' : ' dt-page'}${light ? ' dt-lit' : ''}`} data-light={light}>
        <header className="dt-head" ref={ink}>
          <button type="button" className="v2-icon-btn" onClick={goBack} aria-label={TODAY[lang].back}>
            <IconChevronBack />
          </button>
          <h1 key={title} ref={wholeWords}>{title}</h1>
        </header>
        {import.meta.env.VITE_ART_KIT === 'on' && LIST_PAGE.test(location.pathname) && <ArtDivider />}
        <main id="main" className="dt-main">
          {light === 'night' && <TimeLayer part="stars" whole={STARS_CLEAR} />}
          {children}
        </main>
      </div>
    </>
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
