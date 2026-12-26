// «محفوظاتي» in «حبر» (all-pages-1224.md §5: a list page with the divider under its title; the tabs by words of the answer's
// board, the rows of the approved library), read only in a build with VITE_THEME_INK=on and VITE_POLISH_ASK=on, and only when
// the reader's style is «حبر»: what the page has (v2/polish/ask/SavedWithAnswers.tsx, SavedAnswers.tsx), from the same store on
// this device: the bookmarks, each back to its ayah; the notes; the answers kept, and the recent questions whose answers the
// device keeps, each opened in «اسأل». A row's «✕» is its own button, never inside the row's press.
import { useEffect, useState, type MouseEvent } from 'react'
import { useI18n } from '../../i18n'
import { countSepOf } from '../../i18n/digits'
import { arabicDigits, fmt, numFmt, suraAya } from '../../quran/format'
import { openAyahPlace } from '../../quran/read/open-place'
import { navigate, quranPath } from '../../quran/route'
import { waqfTied } from '../../quran/waqf'
import * as S from '../../v2/polish/ask/ask-store'
import { ASK_PREMIUM_TEXT } from '../../v2/polish/ask/strings-ask-premium'
import { whenOf } from '../../v2/polish/ask/when'
import { pageOf } from '../../v2/reading/meta'
import { useOpenings } from '../../v2/reading/openings'
import { putBookmark, removeBookmark, useReading } from '../../v2/reading/store'
import { useReadingStrings, whenLabel } from '../../v2/reading/ui'
import { isolate, useSuras } from '../../v2/reading/useSuraNames'
import { InkCross, InkDivider, InkIconButton, InkList, InkPage, InkPrivacy, InkRow, InkSection, InkSub, InkTabList, inkUndo, useWholeShell } from '../kit'
import './saved-ink.css'

type Tab = 'bookmarks' | 'notes' | 'answers'

/** The answers and the recent questions this device keeps, read again when they change. */
function useKept() {
  const read = () => ({ saved: S.loadSaved(), recent: S.loadRecent().filter((k) => k.raw) })
  const [v, setV] = useState(read)
  useEffect(() => {
    const on = () => setV(read())
    window.addEventListener(S.ASK_STORE_EVENT, on)
    return () => window.removeEventListener(S.ASK_STORE_EVENT, on)
  }, [])
  return v
}

/** A tab's name without its number («（{n}）» in Chinese and Japanese), for its list. */
const listName = (tab: string) => tab.replace(/\s*[(（]\{n\}[)）]/, '')

/** An ayah's first words as they were kept, and that they go on; nothing where the words kept were cut (openings.ts). */
const First = ({ x }: { x: { first: string; more?: boolean } }) =>
  x.first ? (
    <span className="svi-first" lang="ar" dir="rtl" role="text">
      {waqfTied(x.first)}
      {x.more ? ' …' : ''}
    </span>
  ) : null

export default function SavedInk() {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const s = ASK_PREMIUM_TEXT[lang]
  const num = lang === 'ar' ? arabicDigits : numFmt(lang)
  const { bookmarks, notes } = useReading()
  useOpenings()
  const kept = useKept()
  // the offline card's «إجاباتك المحفوظة» opens this page on the answers (ask-store.ts wantSavedAnswers)
  const [tab, setTab] = useState<Tab>(() => (S.takeSavedAnswers() ? 'answers' : 'bookmarks'))
  const suras = useSuras()
  useWholeShell()
  const name = (n: number) => isolate(suras?.find((x) => x.n === n)?.name ?? num(n))
  const now = Date.now()
  const to = (path: string | (() => void)) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    if (typeof path === 'string') navigate(path)
    else path()
  }
  /** Off at once, with no question before, and for five seconds «تراجع» puts it back in its place. */
  const takeOff = (b: (typeof bookmarks)[number], at: number) => {
    removeBookmark(b.sura, b.aya)
    inkUndo(r.bookmarkRemoved, () => putBookmark(b, at), lang)
  }
  const answer = (k: S.Kept, remove: boolean) => (
    <InkRow
      key={k.id}
      title={<span dir="auto">{k.q}</span>}
      sub={<InkSub>{whenOf(k.at, now, lang, s)}</InkSub>}
      onClick={() => S.openInAsk(k, navigate)}
      testId="ak-saved-open"
      end={
        remove && (
          <InkIconButton className="svi-x" label={`${s.removeAnswer}: ${k.q}`} onClick={() => S.removeSaved(k.id)} testId="ak-saved-remove">
            <InkCross />
          </InkIconButton>
        )
      }
    />
  )
  return (
    <InkPage title={r.savedTitle} testId="saved-ink" className="svi" inMain onBack={() => navigate('/quran')}>
      <InkDivider />
      <InkTabList
        label={r.savedTitle}
        value={tab}
        onChange={setTab}
        choices={[
          { id: 'bookmarks', text: fmt(r.tabBookmarks, { n: num(bookmarks.length) }) },
          { id: 'notes', text: fmt(r.tabNotes, { n: num(notes.length) }) },
          { id: 'answers', text: fmt(s.tabAnswers, { n: numFmt(lang)(kept.saved.length) }) },
        ]}
      />
      {tab === 'bookmarks' &&
        (bookmarks.length ? (
          <section className="svi-list" aria-label={listName(r.tabBookmarks)}>
            {bookmarks.map((b, at) => (
              <div key={`${b.sura}:${b.aya}`} className="ik-row has-end">
                <a className="ik-row-go" href={quranPath(b.sura, b.aya)} onClick={to(() => openAyahPlace(lang, b.sura, b.aya))}>
                  <span className="ik-row-text">
                    <span className="ik-row-t">{[suraAya(name(b.sura), num(b.aya), lang), fmt(r.page, { n: num(pageOf(b.sura, b.aya)) })].join(countSepOf(lang))}</span>
                    <First x={b} />
                    <InkSub>{whenLabel(b.at, r, num, lang)}</InkSub>
                  </span>
                </a>
                <InkIconButton className="svi-x" label={`${r.removeBookmark}: ${name(b.sura)} ${num(b.aya)}`} onClick={() => takeOff(b, at)}>
                  <InkCross />
                </InkIconButton>
              </div>
            ))}
          </section>
        ) : (
          <p className="svi-none">{r.emptyBookmarks}</p>
        ))}
      {tab === 'notes' &&
        (notes.length ? (
          <section className="svi-list" aria-label={listName(r.tabNotes)}>
            {notes.map((n) => (
              <div key={`${n.sura}:${n.aya}`} className="svi-note">
                <p dir="auto">{n.text}</p>
                <a href={quranPath(n.sura, n.aya)} aria-label={`${r.openAyah}: ${name(n.sura)} ${num(n.aya)}`} onClick={to(quranPath(n.sura, n.aya))}>
                  <span>{suraAya(name(n.sura), num(n.aya), lang)}</span>
                  <First x={n} />
                </a>
              </div>
            ))}
          </section>
        ) : (
          <p className="svi-none">{r.emptyNotes}</p>
        ))}
      {tab === 'answers' && (
        <>
          {kept.saved.length ? (
            <section className="svi-list" aria-label={s.savedLink} data-testid="ak-saved-tab">
              {kept.saved.map((k) => answer(k, true))}
            </section>
          ) : (
            <p className="svi-none" data-testid="ak-saved-tab">
              {s.emptyAnswers}
            </p>
          )}
          {kept.recent.length > 0 && (
            <section aria-label={s.recentTitle} data-testid="ak-saved-recent">
              <InkSection as="h3">{s.recentTitle}</InkSection>
              <InkList>{kept.recent.map((k) => answer(k, false))}</InkList>
            </section>
          )}
        </>
      )}
      {tab === 'answers' ? <p className="svi-foot">{s.answersNote}</p> : <InkPrivacy>{r.savedPrivacy}</InkPrivacy>}
    </InkPage>
  )
}
