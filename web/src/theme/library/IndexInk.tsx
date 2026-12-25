// The Quran's index in «حبر» (all-pages-1224/screens/library.png), drawn from the index's own state (quran/QuranIndex.tsx):
//   1 «أكمل القراءة» first on the page where there is a place to go on from (all-pages-1224.md §5), then the ward's reminder;
//   2 the reader's four, each in the eight-pointed star; «دروس التجويد»;
//   3 the search, and «السور | الأجزاء والأرباع» as two words over a hairline, the gold line under the one shown: with the page's
//     own switch and the search over them, a pill would be the third in a row;
//   4 the suras, each number in its star, the name in the display face, its ayat at the row's end; or the thirty juz with their
//     quarters (v2/reading/JuzIndex.tsx, dressed by library-ink.css); and what each of them says while it comes, when it cannot,
//     and when the search finds nothing.
// Every word is the index's; the ayat's opening words are the server's, in their own face.
import type { MouseEvent, ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { lessonPath } from '../../lessons/registry'
import { TAJWEED_META } from '../../lessons/tajweed/info'
import { TAJWEED_LESSONS } from '../../lessons/tajweed-flag'
import { arabicDigits, fmt, numFmt } from '../../quran/format'
import type { QuranIndexView } from '../../quran/QuranIndex'
import { openPlace } from '../../quran/read/open-place'
import { navigate, quranPath } from '../../quran/route'
import { openToday } from '../../v2/daily/Screen'
import { DISPLAY } from '../../v2/reading/display-strings'
import { IcBook, IcBookmark, IcMic } from '../../v2/reading/icons'
import { JuzIndex } from '../../v2/reading/JuzIndex'
import { juzOf, pageOf } from '../../v2/reading/meta'
import { IcTextSize } from '../../v2/reading/ReaderDisplay'
import { useReadingStrings } from '../../v2/reading/ui'
import { WardReminderLine } from '../../v2/reading/Ward'
import { InkList, InkRow, InkSearch, InkStar, InkSub, InkTabList } from '../kit'
import { countSepOf } from '../../i18n/digits'

/** The star of the boards: 54 for an icon, 42 for a sura's number. */
const STAR = 54
const STAR_N = 42

const go = (to: string) => (e: MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
  e.preventDefault()
  navigate(to)
}

export function IndexInk(v: QuranIndexView) {
  return <Index v={v} />
}

function Index({ v }: { v: QuranIndexView }) {
  const { t, lang } = useI18n()
  const r = useReadingStrings()
  const num = numFmt(lang)
  const digits = lang === 'ar' ? arabicDigits : num
  const { last } = v
  const four: [string, ReactNode, string][] = [
    ['/quran/saved', <IcBookmark key="i" size={21} />, r.savedTitle],
    ['/quran/ward', <IcBook key="i" size={21} />, r.wardTitle],
    ['/quran/reciters', <IcMic key="i" size={21} />, r.recitersTitle],
    ['/quran/display', <IcTextSize key="i" size={22} />, DISPLAY[lang].open],
  ]
  return (
    <div className="lbi-index">
      {v.badLink && (
        <p className="lbi-say" role="status">
          {t.readerNotFound}
        </p>
      )}
      {last && (
        <InkList testId="lbi-last" style={{ marginTop: 18 }}>
          <InkRow
            href={quranPath(last.sura, last.aya)}
            onClick={() => openPlace(lang, last.sura, last.aya)}
            lead={
              <span className="lbi-lead">
                <IcBook size={22} />
              </span>
            }
            title={
              <>
                <span className="lbi-last-k">{r.continueFrom}</span>
                <span className="lbi-last-v">
                  {v.lastSura && (
                    <span lang="ar" dir="rtl">
                      {v.lastSura.name}
                    </span>
                  )}
                  {countSepOf(lang)}
                  {lang === 'ar' ? arabicDigits(last.aya) : fmt(t.ayahButton, { n: num(last.aya) })}
                  {countSepOf(lang)}
                  {fmt(r.page, { n: digits(pageOf(last.sura, last.aya)) })}
                </span>
              </>
            }
          />
        </InkList>
      )}
      <WardReminderLine />
      <nav className="lbi-four" aria-label={r.myReading}>
        {four.map(([to, icon, name]) => (
          <a key={to} href={to} className="lbi-tile ik-tap" onClick={go(to)}>
            <InkStar size={STAR}>{icon}</InkStar>
            <span>{name}</span>
          </a>
        ))}
      </nav>
      {TAJWEED_LESSONS && (
        <InkList>
          <InkRow
            href={lessonPath('tajweed')}
            onClick={() => openToday(lessonPath('tajweed'))}
            testId="tajweed-lessons-link"
            lead={
              <span className="lbi-lead">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                  <path d="M4 18l8-7 8 7M7 15.5l5 4 5-4M12 11V5.5M9.5 7.5L12 5l2.5 2.5" />
                </svg>
              </span>
            }
            title={TAJWEED_META.title[lang] ?? TAJWEED_META.title.en}
          />
        </InkList>
      )}
      <form
        className="lbi-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          v.submit()
        }}
      >
        <InkSearch label={t.suraSearchLabel} value={v.q} onChange={v.setQ} placeholder={v.by === 'juz' ? r.searchSuraJuz : t.suraSearchPlaceholder} enterKeyHint="go" testId="lbi-q" />
      </form>
      <InkTabList
        label={t.quranIndexTitle}
        value={v.by}
        onChange={v.setBy}
        choices={[
          { id: 'suras', text: r.tabSuras, testId: 'lbi-by-suras' },
          { id: 'juz', text: r.tabJuz, testId: 'lbi-by-juz' },
        ]}
      />
      {v.jump && (
        <InkList style={{ marginTop: 11 }}>
          <InkRow href={quranPath(v.jump.sura.n, v.jump.aya)} onClick={() => navigate(quranPath(v.jump!.sura.n, v.jump!.aya))} testId="lbi-jump" title={fmt(t.goToAyah, { ref: `${v.jump.sura.name}: ${digits(v.jump.aya)}` })} />
        </InkList>
      )}
      {v.by === 'juz' ? (
        <div className="lbi-juz">
          <JuzIndex query={v.q} initialOpen={last ? juzOf(last.sura, last.aya) : 1} />
        </div>
      ) : (
        <>
          {v.failed && (
            <p className="lbi-say" role="alert">
              {t.errConnection}
            </p>
          )}
          {!v.suras && !v.failed && (
            <p className="lbi-say" role="status">
              {t.readerLoading}
            </p>
          )}
          {v.suras && v.shown.length === 0 && <p className="lbi-say">{t.suraNoResults}</p>}
          <h2 className="sr-only">{t.quranIndexTitle}</h2>
          {v.shown.length > 0 && (
            <ol className="lbi-suras">
              {v.shown.map((s) => (
                <li key={s.n}>
                  <InkRow
                    href={quranPath(s.n)}
                    onClick={() => navigate(quranPath(s.n))}
                    chevron={false}
                    lead={
                      <InkStar size={STAR_N}>
                        <span className="lbi-n">{num(s.n)}</span>
                      </InkStar>
                    }
                    title={
                      <span className="lbi-name" lang="ar">
                        {s.name}
                      </span>
                    }
                    sub={lang !== 'ar' && <InkSub>{fmt(t.suraNum, { n: num(s.n) })}</InkSub>}
                    value={<span className="lbi-ayat">{fmt(t.ayatCount, { n: num(s.ayat) })}</span>}
                  />
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <p className="lbi-note">{t.readerSourceNote}</p>
    </div>
  )
}
