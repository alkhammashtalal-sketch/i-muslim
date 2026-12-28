// «الإعدادات» in «حبر» (the approved board all-pages-1224/screens/settings.png; settings/ink/addendum.md), read only in a build
// with VITE_THEME_INK=on and VITE_POLISH_SETTINGS=on, and only while the reader's style is «حبر». The page is the ornate one's
// own (v2/polish/settings/SettingsPremium.tsx): its search first, every section, row, sheet and key in its place, each choice
// kept where it was. It stays one page as the style is changed inside it, so what is here is its dress alone: the head, the
// frames centred by their ink, how its words melt at the head's foot, and its sheet (settings-ink.css, all under .sp-inked).
import { IconChevronBack } from '../../components/Icons'
import type { InkAxes } from '../../v2/ink-centre'
import { coverHome } from '../ink-runtime'
import { placeInitials } from '../kit/initials'
import '../kit/kit.css'
import './settings-ink.css'

/** The page's framed words in this dress, centred by their ink (ink-nudge.ts). */
export const SETTINGS_FRAMES: Record<string, InkAxes> = {
  '.sp-inked .sp-seg button': 'both',
  '.sp-inked .segmented button': 'both',
  '.sp-inked .sp-clear': 'both',
  '.sp-inked .sp-ck': 'both',
  '.sp-inked .ik-ib': 'both',
  '.sp-inked .btn': 'both',
  // the rows, each between two hairlines, as the sources' (ink-frames-rules8.ts SOURCES_INK): «المظهر» stood 2.3 px low in Arabic, a few of
  // the others 1.3 to 1.8 px high or low in English, Urdu and French (the Mac's fonts, 52367211338)
  '.sp-inked .sts-look-row': 'y',
  '.sp-inked .sp-main .sp-row': 'y',
}

/** The kit's head (kit/Page.tsx), whose «back» closes the page. */
export const Head = ({ title, backLabel, onBack }: { title: string; backLabel: string; onBack: () => void }) => (
  <header className="ik-head" data-testid="ik-head">
    <button type="button" className="ik-ib ik-back sp-press" onClick={onBack} aria-label={backLabel}>
      <IconChevronBack size={22} />
    </button>
    <h1 className="ik-title">{title}</h1>
    <div className="ik-end" />
  </header>
)

/** While the page is open: the root is a page's of the style, over the home as over any other (ink-runtime.ts coverHome); and
 *  its scroller here is its main, under the head, so the words melt at the head's foot while it is scrolled, as on every page
 *  of the kit (kit.css .ik-scroll). Put back as the page closes or its dress is taken off. */
export function follow(main: HTMLElement): () => void {
  const look = () => main.toggleAttribute('data-scrolled', main.scrollTop > 1)
  coverHome(true)
  placeInitials(main)
  main.classList.add('ik-scroll')
  look()
  main.addEventListener('scroll', look, { passive: true })
  return () => {
    coverHome(false)
    main.removeEventListener('scroll', look)
    main.classList.remove('ik-scroll')
    main.removeAttribute('data-scrolled')
  }
}
