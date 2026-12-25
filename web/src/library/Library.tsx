// «المكتبة»: every book the app quotes (Talal 1 Dec 10:33, item 4), grouped, from data/library.json
// (scripts/library/library-build.mjs). Each book shows its title, author and link; «اقرأ» where the app holds its text
// (its reader in the app), else «افتح المصدر» (its official page or file); and the edition in the reader's language
// where one exists, the other languages folded under it. A source line anywhere in the app opens this page at its book
// (/books/<id>, BookLink.tsx). The sites, services and thanks stay on «المصادر والشكر», one row away.
import { useEffect, useRef } from 'react'
import type { Lang } from '../../../shared/api'
import data from '../../../data/library.json'
import { useI18n } from '../i18n'
import { numFmt } from '../quran/format'
import { navigate } from '../quran/route'
import { IconChevronEnd, IconExternalV2 } from '../v2/answer/icons'
import { openToday } from '../v2/daily/Screen'
import { SOURCES_PATH } from '../v2/sources/paths'
import { langName } from '../v2/sources/registry'
import { LatinRuns } from '../v2/sources/latin-runs'
import { useInk } from '../v2/use-ink'
import { LIB_INK } from '../v2/ink-frames-rules8'
import '../v2/sources/sources.css'
import './library-books.css'
import { LibraryTabs } from './LibraryTabs'
import { LIB, type LibStrings } from './strings-library'
import { ArtDivider, ArtStar } from '../v2/ornament/ArtKit'

export type Edition = { lang: string; title: string; by?: string; url: string; file?: string }
export type Book = { id: string; group: keyof LibStrings['groups']; lang?: string; title: string; titleEn?: string; author?: string; authorEn?: string; publisher?: string; publisherEn?: string; url: string; reader?: string; editions: Edition[]; uses?: string[] }
export const BOOKS = data.books as unknown as Book[]
export const GROUPS = data.groups as (keyof LibStrings['groups'])[]

const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'ku', 'ug', 'sd'])
const dirOf = (l: string) => (RTL.has(l) ? 'rtl' : 'ltr')
/** The book's own words (Arabic, or its one language) in the Arabic interface or where there is no English form;
 *  else the English form the book or its site gives (a name in Latin letters, the same in every language). */
function pick(own: string | undefined, en: string | undefined, bookLang: string, lang: Lang): { text: string; lang: string } | null {
  if (!own) return null
  return lang === 'ar' || !en ? { text: own, lang: bookLang } : { text: en, lang: 'en' }
}
const host = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return url
  }
}
function openReader(path: string) {
  if (path.startsWith('/today/')) openToday(path)
  else navigate(path)
}

function BookCard({ b, focus }: { b: Book; focus: boolean }) {
  const { lang, content } = useI18n()
  const s = LIB[lang]
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!focus || !ref.current) return
    ref.current.scrollIntoView({ block: 'center' })
    ref.current.focus({ preventScroll: true })
  }, [focus])
  const bl = b.lang ?? 'ar'
  const own = { text: b.title, lang: bl }
  const second = lang !== 'ar' && b.titleEn ? { text: b.titleEn, lang: 'en' } : null
  const author = pick(b.author, b.authorEn, bl, lang)
  const publisher = pick(b.publisher, b.publisherEn, bl, lang)
  const mine = b.editions.filter((e) => e.lang === content && content !== 'ar')
  const others = b.editions.filter((e) => e.lang !== content)
  return (
    <article ref={ref} className={`lib-book${focus ? ' is-focus' : ''}`} id={`book-${b.id}`} tabIndex={-1} data-testid="library-book" data-book={b.id} aria-labelledby={`book-${b.id}-t`}>
      <h3 id={`book-${b.id}-t`} className="lib-title">
        <span lang={own.lang} dir={dirOf(own.lang)}>
          {own.text}
        </span>
        {second && second.text !== own.text && (
          <span className="lib-title-2" lang={second.lang} dir={dirOf(second.lang)}>
            {second.text}
          </span>
        )}
      </h3>
      {author && (
        <p className="lib-by" lang={author.lang} dir={dirOf(author.lang)}>
          <LatinRuns text={author.text} />
        </p>
      )}
      {publisher && (
        <p className="lib-pub" lang={publisher.lang} dir={dirOf(publisher.lang)}>
          <LatinRuns text={publisher.text} />
        </p>
      )}
      <p className="lib-pub">
        <a className="sr-inline-link" href={b.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
          <bdi dir="ltr">{host(b.url)}</bdi>
        </a>
      </p>
      {mine.length > 0 && (
        <div className={`lib-mine${mine.length > 1 ? ' is-many' : ''}`} data-testid="library-edition">
          <span className="lib-k">{s.yourEdition}</span>
          {mine.map((e) => (
            <a key={e.url} href={e.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" lang={e.lang} dir={dirOf(e.lang)}>
              {e.title}
              {e.by ? ` · ${e.by}` : ''}
            </a>
          ))}
        </div>
      )}
      <div className="lib-actions">
        {b.reader ? (
          <a
            className="sr-btn sr-btn-primary"
            href={b.reader}
            data-testid="library-read"
            onClick={(e) => {
              e.preventDefault()
              openReader(b.reader!)
            }}
          >
            {s.read}
            <IconChevronEnd />
          </a>
        ) : (
          <a className="sr-btn" href={b.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" data-testid="library-open">
            {s.openSource}
            <IconExternalV2 />
          </a>
        )}
      </div>
      {others.length > 0 && (
        <details className="lib-others">
          <summary>
            {s.otherLangs} <span className="lib-n">({numFmt(lang)(others.length)})</span>
          </summary>
          <ul>
            {others.map((e) => (
              <li key={`${e.lang}${e.url}`}>
                <span className="lib-k">{langName(e.lang, lang)}</span>{' '}
                <a href={e.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" lang={e.lang} dir={dirOf(e.lang)}>
                  {e.title}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  )
}

export function Library({ entry }: { entry?: string }) {
  const { lang } = useI18n()
  const s = LIB[lang]
  // «اقرأ» and «افتح المصدر» centred by their ink (CLAUDE.md §8; ink-frames-rules8.ts)
  const ink = useInk(false, LIB_INK)
  return (
    <div className="reader-index lib" data-testid="library" ref={ink}>
      {import.meta.env.VITE_ART_KIT === 'on' && <ArtDivider />}
      <LibraryTabs current="books" />
      <h1 className="lib-h1">{s.title}</h1>
      <p className="sr-intro">{s.intro}</p>
      {GROUPS.map((g) => {
        const list = BOOKS.filter((b) => b.group === g)
        if (!list.length) return null
        return (
          <section key={g} className="sr-group" aria-labelledby={`lib-g-${g}`} data-group={g}>
            <div className="sr-group-h">
              <h2 id={`lib-g-${g}`}>
                {import.meta.env.VITE_ART_KIT === 'on' && <ArtStar />}
                {s.groups[g]}
              </h2>
            </div>
            <div className="sr-card lib-list">
              {list.map((b) => (
                <BookCard key={b.id} b={b} focus={b.id === entry} />
              ))}
            </div>
          </section>
        )
      })}
      <div className="sr-card sr-list">
        <a
          className="sr-row"
          href={SOURCES_PATH}
          data-testid="library-sources"
          onClick={(e) => {
            e.preventDefault()
            openToday(SOURCES_PATH)
          }}
        >
          <span className="sr-row-in">
            <span className="sr-row-text">
              <span className="sr-row-name">{s.sitesThanks}</span>
            </span>
            <span className="sr-row-chev">
              <IconChevronEnd />
            </span>
          </span>
        </a>
      </div>
    </div>
  )
}
