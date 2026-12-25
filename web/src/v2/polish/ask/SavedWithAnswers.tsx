import { useState } from 'react'
import { useI18n } from '../../../i18n'
import { arabicDigits, fmt, numFmt } from '../../../quran/format'
import { ReaderLink } from '../../../quran/QuranIndex'
import { navigate, quranPath } from '../../../quran/route'
import { IcBookmark, IcLock } from '../../reading/icons'
import { pageOf } from '../../reading/meta'
import { useOpenings } from '../../reading/openings'
import { removeBookmark, useReading } from '../../reading/store'
import { PageHead, Tabs, useReadingStrings, whenLabel } from '../../reading/ui'
import { isolate, useSuras } from '../../reading/useSuraNames'
import SavedAnswers, { useAnswersLabel } from './SavedAnswers'
import { takeSavedAnswers } from './ask-store'
import { countSepOf } from '../../../i18n/digits'

// «محفوظاتي» with a third tab «الإجابات» (relay/w1/topics/ask-premium.md B19 item أ), read only in a build with
// VITE_POLISH_ASK=on (quran/Quran.tsx loads it lazily behind the switch; off, v2/reading/Saved.tsx as it was). The page is
// v2/reading/Saved.tsx's own, line for line, with the tab added: the answers kept with «احفظ» (SavedAnswers.tsx).

/** «محفوظاتي» (reply 0032 C-2 and C-3, boards SavedAfter and NotesAfter): bookmarks and notes, on this device only;
 *  pressing one returns to its ayah; and the answers kept on the device, each opened in «اسأل». */
export default function SavedWithAnswers() {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const num = lang === 'ar' ? arabicDigits : numFmt(lang)
  const { bookmarks, notes } = useReading()
  useOpenings()
  // the offline card's «إجاباتك المحفوظة» opens this page on the answers (ask-store.ts wantSavedAnswers)
  const [tab, setTab] = useState<'bookmarks' | 'notes' | 'answers'>(() => (takeSavedAnswers() ? 'answers' : 'bookmarks'))
  const answersLabel = useAnswersLabel()
  const suras = useSuras()
  const name = (n: number) => isolate(suras?.find((s) => s.n === n)?.name ?? num(n))
  const head = (sura: number, aya: number) => [name(sura), num(aya), fmt(r.page, { n: num(pageOf(sura, aya)) })].join(countSepOf(lang))

  return (
    <div className="rd-page">
      <PageHead title={r.savedTitle} onBack={() => navigate('/quran')} />
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'bookmarks', label: fmt(r.tabBookmarks, { n: num(bookmarks.length) }) },
          { value: 'notes', label: fmt(r.tabNotes, { n: num(notes.length) }) },
          { value: 'answers', label: answersLabel },
        ]}
      />
      {tab === 'answers' ? (
        <SavedAnswers />
      ) : tab === 'bookmarks' ? (
        <section className="rd-card rd-saved" aria-label={r.tabBookmarks.replace(' ({n})', '')}>
          {bookmarks.length === 0 && <p className="rd-empty">{r.emptyBookmarks}</p>}
          {bookmarks.map((b) => (
            <div key={`${b.sura}:${b.aya}`} className="rd-saved-row">
              <span className="rd-mark">
                <IcBookmark filled />
              </span>
              <ReaderLink to={quranPath(b.sura, b.aya)} place={[b.sura, b.aya]}>
                <span className="rd-row-title">{head(b.sura, b.aya)}</span>
                {b.first && (
                  <span className="rd-first">
                    <span lang="ar" dir="rtl">
                      {b.first}
                      {b.more ? ' …' : ''}
                    </span>
                  </span>
                )}
              </ReaderLink>
              <span className="rd-saved-when">{whenLabel(b.at, r, num, lang)}</span>
              <button type="button" className="rd-star" aria-label={`${r.removeBookmark}: ${name(b.sura)} ${num(b.aya)}`} onClick={() => removeBookmark(b.sura, b.aya)}>
                ✕
              </button>
            </div>
          ))}
        </section>
      ) : (
        <section className="rd-card rd-notes" aria-label={r.tabNotes.replace(' ({n})', '')}>
          {notes.length === 0 && <p className="rd-empty">{r.emptyNotes}</p>}
          {notes.map((n) => (
            <div key={`${n.sura}:${n.aya}`} className="rd-note-item">
              <p dir="auto">{n.text}</p>
              <ReaderLink to={quranPath(n.sura, n.aya)} label={`${r.openAyah}: ${name(n.sura)} ${num(n.aya)}`}>
                <span>
                  {name(n.sura)}
                  {countSepOf(lang)}
                  {num(n.aya)}
                  {n.first && (
                    <>
                      {countSepOf(lang)}
                      <span lang="ar" dir="rtl">
                        {n.first}
                        {n.more ? ' …' : ''}
                      </span>
                    </>
                  )}
                </span>
              </ReaderLink>
            </div>
          ))}
        </section>
      )}
      {tab !== 'answers' && (
        <p className="rd-privacy">
          <IcLock />
          {r.savedPrivacy}
        </p>
      )}
    </div>
  )
}
