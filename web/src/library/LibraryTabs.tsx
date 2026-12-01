import { useI18n } from '../i18n'
import { ReaderLink } from '../quran/QuranIndex'
import { LIB } from './strings-library'

/** «القرآن الكريم | الكتب» (add-on 0072-add220 §2; the books since Talal 1 Dec 10:33, item 4) at the top of the library's two index pages. */
export function LibraryTabs({ current }: { current: 'quran' | 'books' }) {
  const { t, lang } = useI18n()
  return (
    <nav className="library-tabs" aria-label={t.navLibrary}>
      <ReaderLink to="/quran" current={current === 'quran'}>
        {t.tabQuran}
      </ReaderLink>
      <ReaderLink to="/books" current={current === 'books'}>
        {LIB[lang].tab}
      </ReaderLink>
    </nav>
  )
}
