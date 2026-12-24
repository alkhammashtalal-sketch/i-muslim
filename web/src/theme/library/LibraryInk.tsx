// «المكتبة» in «حبر» (the approved boards all-pages-1224/screens/library.png and shelves.png over library/ink/ink-1..5 and its
// addendum), read only in a build with VITE_THEME_INK=on and VITE_POLISH_LIBRARY=on, and only when the reader's style is «حبر»:
// the divider, «القرآن الكريم | الكتب», and under them
//   - the Quran's index (IndexInk.tsx), of the index's own state (quran/QuranIndex.tsx, handed here by v2/in-style.tsx InkDraw);
//   - the books on their shelves: the shelves' own component (library/premium/Shelves.tsx: every book of data/library.json once,
//     its title as the file has it, sized so that none is cut (spines.ts); a book's link opening on its spine; its sheet),
//     dressed by library-ink.css as the board: flat cloth in five quiet colours, two gold lines at each end, one line for the
//     shelf.
import { useI18n } from '../../i18n'
import { QuranIndex } from '../../quran/QuranIndex'
import { navigate } from '../../quran/route'
import { LIB } from '../../library/strings-library'
import { Shelves } from '../../library/premium/Shelves'
import { InkDraw } from '../../v2/in-style'
import { InkDivider, InkPage, InkTabs } from '../kit'
import { LIBRARY_FRAMES } from './frames'
import { IndexInk } from './IndexInk'
import { clothShelves } from './spines'
import './library-ink.css'

const DRAW = { suras: IndexInk, shelves: clothShelves }

export default function LibraryInk({ tab, entry }: { tab: 'quran' | 'books'; entry?: string }) {
  const { t, lang } = useI18n()
  return (
    <InkPage title={t.navLibrary} titleLang={lang} testId="library-ink" className="lbi" frames={LIBRARY_FRAMES}>
      <InkDivider />
      <InkTabs
        label={t.navLibrary}
        testId="lbi-tabs"
        tabs={[
          { href: '/quran', text: t.tabQuran, on: tab === 'quran', onGo: () => navigate('/quran'), testId: 'lbi-tab-quran' },
          { href: '/books', text: LIB[lang].tab, on: tab === 'books', onGo: () => navigate('/books'), testId: 'lbi-tab-books' },
        ]}
      />
      <InkDraw.Provider value={DRAW}>{tab === 'quran' ? <QuranIndex /> : <Shelves entry={entry} />}</InkDraw.Provider>
    </InkPage>
  )
}
