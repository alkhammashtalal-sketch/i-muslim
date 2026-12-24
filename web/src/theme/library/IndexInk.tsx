// The Quran's index in «حبر» (all-pages-1224/screens/library.png), drawn from the index's own state (quran/QuranIndex.tsx):
//   1 «أكمل القراءة» first on the page where there is a place to go on from (all-pages-1224.md §5), then the ward's reminder;
//   2 the reader's four, each in the eight-pointed star; «دروس التجويد»;
//   3 the search, and «السور | الأجزاء والأرباع»;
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
import { navigate, quranPath } from '../../quran/route'
import { openToday } from '../../v2/daily/Screen'
import { DISPLAY } from '../../v2/reading/display-strings'
import { IcBook, IcBookmark, IcMic } from '../../v2/reading/icons'
import { JuzIndex } from '../../v2/reading/JuzIndex'
import { juzOf, pageOf } from '../../v2/reading/meta'
import { IcTextSize } from '../../v2/reading/ReaderDisplay'
import { useReadingStrings } from '../../v2/reading/ui'
import { WardReminderLine } from '../../v2/reading/Ward'
import { InkChevron, InkList, InkSearch, InkSegments, InkStar } from '../kit'

/** The star of the boards: 54 for an icon, 42 for a sura's number. */
const STAR = 54
const STAR_N = 42

/** A row that is a link (the kit's InkRow with `href`, once it has one: the same names). */
function LinkRow({ href, lead, title, onClick, testId }: { href: string; lead: ReactNode; title: ReactNode; onClick: () => void; testId?: string }) {
  return (
    <a
      className="ik-row is-link li-row"
      href={href}
      onClick={(e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        onClick()
      }}
      data-testid={testId}
    >
      {lead}
      <span className="ik-row-text">{title}</span>
      <InkChevron />
    </a>
  )
}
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
    <div className="li-index">
      {v.badLink && (
        <p className="li-say" role="status">
          {t.readerNotFound}
        </p>
      )}
      {last && (
        <InkList testId="li-last" style={{ marginTop: 18 }}>
          <LinkRow
            href={quranPath(last.sura, last.aya)}
            onClick={() => navigate(quranPath(last.sura, last.aya))}
            lead={
              <span className="li-lead">
                <IcBook size={22} />
              </span>
            }
            title={
              <>
                <span className="li-last-k">{r.continueFrom}</span>
                <span className="li-last-v">
                  {v.lastSura && (
                    <span lang="ar" dir="rtl">
                      {v.lastSura.name}
                    </span>
                  )}
                  {' · '}
                  {lang === 'ar' ? arabicDigits(last.aya) : fmt(t.ayahButton, { n: num(last.aya) })}
                  {' · '}
                  {fmt(r.page, { n: digits(pageOf(last.sura, last.aya)) })}
                </span>
              </>
            }
          />
        </InkList>
      )}
      <WardReminderLine />
      <nav className="li-four" aria-label={r.myReading}>
        {four.map(([to, icon, name]) => (
          <a key={to} href={to} className="li-tile ik-tap" onClick={go(to)}>
            <InkStar size={STAR}>{icon}</InkStar>
            <span>{name}</span>
          </a>
        ))}
      </nav>
      {TAJWEED_LESSONS && (
        <InkList>
          <LinkRow
            href={lessonPath('tajweed')}
            onClick={() => openToday(lessonPath('tajweed'))}
            testId="tajweed-lessons-link"
            lead={
              <span className="li-lead">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                  <path d="M4 18l8-7 8 7M7 15.5l5 4 5-4M12 11V5.5M9.5 7.5L12 5l2.5 2.5" />
                </svg>
              </span>
            }
            title={<span className="ik-row-t">{TAJWEED_META.title[lang] ?? TAJWEED_META.title.en}</span>}
          />
        </InkList>
      )}
      <form
        className="li-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          v.submit()
        }}
      >
        <InkSearch label={t.suraSearchLabel} value={v.q} onChange={v.setQ} placeholder={v.by === 'juz' ? r.searchSuraJuz : t.suraSearchPlaceholder} enterKeyHint="go" testId="li-q" />
      </form>
      <InkSegments
        label={t.quranIndexTitle}
        value={v.by}
        onChange={v.setBy}
        choices={[
          { id: 'suras', text: r.tabSuras, testId: 'li-by-suras' },
          { id: 'juz', text: r.tabJuz, testId: 'li-by-juz' },
        ]}
      />
      {v.jump && (
        <InkList style={{ marginTop: 11 }}>
          <LinkRow
            href={quranPath(v.jump.sura.n, v.jump.aya)}
            onClick={() => navigate(quranPath(v.jump!.sura.n, v.jump!.aya))}
            testId="li-jump"
            lead={null}
            title={<span className="ik-row-t">{fmt(t.goToAyah, { ref: `${v.jump.sura.name}: ${digits(v.jump.aya)}` })}</span>}
          />
        </InkList>
      )}
      {v.by === 'juz' ? (
        <div className="li-juz">
          <JuzIndex query={v.q} initialOpen={last ? juzOf(last.sura, last.aya) : 1} />
        </div>
      ) : (
        <>
          {v.failed && (
            <p className="li-say" role="alert">
              {t.errConnection}
            </p>
          )}
          {!v.suras && !v.failed && (
            <p className="li-say" role="status">
              {t.readerLoading}
            </p>
          )}
          {v.suras && v.shown.length === 0 && <p className="li-say">{t.suraNoResults}</p>}
          <h2 className="sr-only">{t.quranIndexTitle}</h2>
          {v.shown.length > 0 && (
            <ol className="li-suras">
              {v.shown.map((s) => (
                <li key={s.n}>
                  <a href={quranPath(s.n)} className="ik-row is-link li-sura" onClick={go(quranPath(s.n))}>
                    <InkStar size={STAR_N}>
                      <span className="li-n">{num(s.n)}</span>
                    </InkStar>
                    <span className="ik-row-text">
                      <span className="li-name" lang="ar">
                        {s.name}
                      </span>
                      {lang !== 'ar' && <span className="ik-row-s">{fmt(t.suraNum, { n: num(s.n) })}</span>}
                    </span>
                    <span className="li-ayat">{fmt(t.ayatCount, { n: num(s.ayat) })}</span>
                  </a>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <p className="li-note">{t.readerSourceNote}</p>
    </div>
  )
}
