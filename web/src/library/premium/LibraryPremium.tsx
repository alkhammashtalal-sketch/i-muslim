// «المكتبة» in the premium design (relay/w1/topics/library-premium.md B13; the boards design-audit/library/models_final.html
// for the Quran and models_shelves.html for the books), read only in a build with VITE_POLISH_LIBRARY=on (App.tsx):
//   - the frame of the premium screens (polish/empty/PremiumPage.tsx): the painted header «المكتبة» clear of the clock
//     and the island (header-safe-area.md), the paper by day and the lapis sky with its stars by night (CLAUDE.md §8,
//     «ضوء الوقت»), every framed word centred by its ink, the page coming in the way the language reads;
//   - item 1: «القرآن الكريم | الكتب» one gilded switch, its lapis pill sliding between the two (motion-premium.md §4),
//     the page under it fading in;
//   - item 2: the Quran's index (QuranIndex.tsx inside premium-index.ts's context: the four shortcuts in lapis and gold circles, «دروس
//     التجويد» a lapis card with the lectern's circle, the search and the switch with a gold edge, each sura by its gilded
//     medallion and its name in Amiri), its behaviour unchanged;
//   - item 3 (add-ons 23:00 and 23:25): the books on leather shelves (Shelves.tsx).
// Off, none of this is in the build: App.tsx imports this module lazily behind the switch, and the old pages stay.
import { lazy, type MouseEvent } from 'react'
import { useI18n } from '../../i18n'
import { navigate } from '../../quran/route'
import { QuranIndex } from '../../quran/QuranIndex'
import { PremiumPage } from '../../v2/polish/empty/PremiumPage'
import type { InkAxes } from '../../v2/ink-centre'
import { feel } from '../../v2/daily/adhkar/focus/haptics'
import { InStyle } from '../../v2/in-style'
import { LIB } from '../strings-library'
import { Shelves } from './Shelves'
import { PremiumIndex } from './premium-index'
import './library-premium.css'

// «حبر» (relay/w1/topics/design-system-ink.md; the boards library.png and shelves.png of all-pages-1224): the same two pages in
// the reader's other style, in a build with VITE_THEME_INK=on; off, the literal null.
const LibraryInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/library/LibraryInk')) : null

/** The frames centred by their ink (ink-nudge.ts), beside the premium frame's own: the switch's two words, the sheet's
 *  two buttons, the brass plates, the shortcuts' circles and the index's own switch. */
export const LBP_FRAMES: Record<string, InkAxes> = {
  '.lbp-tab': 'both',
  '.lbp-plate-in': 'both',
  '.lbp-rd': 'both',
  '.lbp .rd-tabs > button': 'both',
  '.lbp-tjw-chev': 'both',
  '.lbp-tjw-t': 'y',
  '.lbp-cta': 'both',
  '.lbp-cta2': 'both',
  '.lbp-close': 'both',
  '.lbp-link': 'y',
}
/** What the night's stars keep clear of entire (TimeLayers.tsx PageStars `whole`). */
export const LBP_WHOLE = '.lbp-tabs, .rd-shortcuts, .lbp-tjw, .reader-search, .rd-tabs, .sura-list, .rd-card, .rd-reminder, .lbp-shelf, .lbp-lgd, .lbp-link, .juz-index'

export function LibraryTabsPremium({ current }: { current: 'quran' | 'books' }) {
  const { t, lang } = useI18n()
  const go = (to: string) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    feel('tap')
    navigate(to)
  }
  return (
    <nav className={`lbp-tabs${current === 'books' ? ' is-second' : ''}`} aria-label={t.navLibrary} data-testid="lbp-tabs">
      <span className="lbp-tabs-pill" aria-hidden="true" />
      <a href="/quran" className="lbp-tab" aria-current={current === 'quran' ? 'page' : undefined} onClick={go('/quran')} data-testid="lbp-tab-quran">
        {t.tabQuran}
      </a>
      <a href="/books" className="lbp-tab" aria-current={current === 'books' ? 'page' : undefined} onClick={go('/books')} data-testid="lbp-tab-books">
        {LIB[lang].tab}
      </a>
    </nav>
  )
}

export function LibraryPremium({ tab, entry }: { tab: 'quran' | 'books'; entry?: string }) {
  const { t, lang } = useI18n()
  const ornate = (
    <PremiumPage title={t.navLibrary} titleLang={lang} testId="library-premium" className="lbp" frames={LBP_FRAMES} whole={LBP_WHOLE}>
      <LibraryTabsPremium current={tab} />
      <div key={tab} className="lbp-pane" data-testid={`lbp-pane-${tab}`}>
        {tab === 'quran' ? (
          <PremiumIndex.Provider value>
            <QuranIndex />
          </PremiumIndex.Provider>
        ) : (
          <Shelves entry={entry} />
        )}
      </div>
    </PremiumPage>
  )
  return LibraryInk ? <InStyle ink={<LibraryInk tab={tab} entry={entry} />} ornate={ornate} /> : ornate
}
