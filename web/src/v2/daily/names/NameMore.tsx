// «اقرأ المزيد» under «اسم من أسماء الله» (Talal 1 Dec 10:33, item 2(3)): the card stays short, and this opens a sheet
// with the full paragraph and its source. In the reader's language, the sections of the Names books people wrote or
// translated that explain this Name (IslamHouse: data/processed/names-books/web, add-on 0072-add177 §3د, and
// data/processed/names-more, scripts/library/names-more-build.mjs, matched by the Name letter for letter), each with its
// book, author, translator and link, as the book prints them; then, in every language, the Arabic paragraphs the card
// quotes, whole, from al-Saʿdi's «تفسير أسماء الله الحسنى» and Ibn ʿUthaymin's «القواعد المثلى», with their page and
// link, and the book's entry in «المكتبة». Nothing here is translated by us. Each language is its own chunk, read when
// the sheet opens.
import { useEffect, useState } from 'react'
import { useI18n } from '../../../i18n'
import { BookLink } from '../../../library/BookLink'
import { LIB } from '../../../library/strings-library'
import { V2Sheet } from '../../answer/SourceSheets'
import type { NamesBooksFile } from './name-books'
import { bookSectionsOf, loadNamesBooks } from './name-books'
import './name-more.css'

type MoreFile = {
  lang: string
  books: { item: number; title: string; author: string[]; translator: string[]; publisher: string[]; url: string }[]
  sections: Record<string, { book: number; heading: string; url?: string; headingIsText?: boolean; paras: { t: string }[] }>
  cards: Record<string, string[]>
}
const FILES = import.meta.glob<MoreFile>('../../../../../data/processed/names-more/[a-z][a-z].json', { import: 'default' })
const LOADED = new Map<string, MoreFile | null>()
function loadMore(lang: string): Promise<MoreFile | null> {
  if (LOADED.has(lang)) return Promise.resolve(LOADED.get(lang)!)
  const f = FILES[`../../../../../data/processed/names-more/${lang}.json`]
  if (!f) return Promise.resolve(null)
  return f().then(
    (v) => (LOADED.set(lang, v), v),
    () => null,
  )
}
/** Whether a language has anything for the sheet (the file exists in this build). */
export const hasNamesMore = (lang: string) => !!FILES[`../../../../../data/processed/names-more/${lang}.json`]

const RTL = new Set(['ur', 'fa', 'ps', 'ku', 'ar'])
const dirOf = (l: string) => (RTL.has(l) ? 'rtl' : 'ltr')
const LIB_ID: Record<number, string> = { 10090: 'asma-saadi', 8874: 'qawaid-muthla', 2830219: 'asma-saadi', 51273: 'asma-saadi', 255829: 'names-qahtani', 2816969: 'names-tuwaijri-ja', 736004: 'names-tuwaijri-si', 2817067: 'names-tl', 2838142: 'names-es' }

type Section = { id: string; heading: string; headingIsText?: boolean; url?: string; paras: { t: string }[]; book: MoreFile['books'][number] }
function sectionsOf(file: MoreFile | null, n: number): Section[] {
  if (!file) return []
  return (file.cards[String(n)] ?? []).flatMap((id) => {
    const s = file.sections[id]
    const book = s ? file.books[s.book] : undefined
    return s && book ? [{ id, heading: s.heading, headingIsText: s.headingIsText, paras: s.paras, book, url: s.url }] : []
  })
}
const fromBooks = (f: NamesBooksFile | null, n: number): Section[] =>
  bookSectionsOf(f, n).map((s) => ({ id: s.id, heading: s.heading, paras: s.paras.flatMap((p) => ('t' in p ? [{ t: p.t }] : [])), book: { ...s.book } }))

function BookHead({ b }: { b: Section['book'] }) {
  const by = [...b.author, ...b.translator.filter((t) => !b.author.includes(t))].join(' · ')
  return (
    <p className="nm-book">
      <BookLink id={LIB_ID[b.item]}>
        <span className="nm-book-t">{b.title}</span>
      </BookLink>
      {by && <span className="nm-book-by">{by}</span>}
      <a className="nm-src" href={b.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
        <bdi dir="ltr">{new URL(b.url).host.replace(/^www\./, '')}</bdi> ↗
      </a>
    </p>
  )
}

function Group({ list, lang }: { list: Section[]; lang: string }) {
  const byBook = new Map<number, Section[]>()
  for (const s of list) byBook.set(s.book.item, [...(byBook.get(s.book.item) ?? []), s])
  return (
    <>
      {[...byBook.values()].map((secs) => (
        <section key={secs[0].book.item} className="nm-sec" lang={lang} dir={dirOf(lang)} data-testid="name-more-book" data-item={secs[0].book.item}>
          <BookHead b={secs[0].book} />
          {secs.map((s) => (
            <div key={s.id} className="nm-part">
              {!s.headingIsText && s.heading && <p className="nm-h">{s.heading}</p>}
              {s.paras.map((p, i) => (
                <p key={i}>{p.t}</p>
              ))}
            </div>
          ))}
        </section>
      ))}
    </>
  )
}

function Arabic({ list }: { list: Section[] }) {
  const byBook = new Map<number, Section[]>()
  for (const s of list) byBook.set(s.book.item, [...(byBook.get(s.book.item) ?? []), s])
  return (
    <>
      {[...byBook.values()].map((secs) => (
        <section key={secs[0].book.item} className="nm-sec nm-ar" lang="ar" dir="rtl" data-testid="name-more-ar" data-item={secs[0].book.item}>
          <p className="nm-book">
            <BookLink id={LIB_ID[secs[0].book.item]}>
              <span className="nm-book-t">{secs[0].book.title}</span>
            </BookLink>
            <span className="nm-book-by">{secs[0].book.author.join(' · ')}</span>
          </p>
          {secs.map((s) => (
            <blockquote key={s.id} className="nm-q">
              <p>{s.paras[0]?.t}</p>
              <a className="nm-src" href={s.url ?? s.book.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                {s.heading} ↗
              </a>
            </blockquote>
          ))}
        </section>
      ))}
    </>
  )
}

export function NameMore({ n, name }: { n: number; name: string }) {
  const { lang, content } = useI18n()
  const s = LIB[lang]
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<{ ar: MoreFile | null; mine: MoreFile | null; books: NamesBooksFile | null } | null>(null)
  useEffect(() => {
    if (!open || files) return
    let alive = true
    Promise.all([loadMore('ar'), content === 'ar' ? null : loadMore(content), content === 'ar' ? null : loadNamesBooks(content)]).then(([ar, mine, books]) => alive && setFiles({ ar, mine, books }))
    return () => {
      alive = false
    }
  }, [open, files, content])
  if (!hasNamesMore('ar') && !hasNamesMore(content)) return null
  const ar = sectionsOf(files?.ar ?? null, n)
  const mine = content === 'ar' ? [] : [...fromBooks(files?.books ?? null, n), ...sectionsOf(files?.mine ?? null, n)]
  return (
    <>
      <p className="nm-wrap">
        <button type="button" className="nm-more" aria-haspopup="dialog" onClick={() => setOpen(true)} data-testid="name-more-read">
          {s.more}
        </button>
      </p>
      <V2Sheet open={open} onClose={() => setOpen(false)} title={s.moreTitle} label={`${s.moreTitle}: ${name}`}>
        <div className="nm-body" data-testid="name-more-sheet">
          <p className="nm-name" lang="ar" dir="rtl">
            {name}
          </p>
          {files && content !== 'ar' && (mine.length ? <Group list={mine} lang={content} /> : <p className="nm-note">{s.noBook}</p>)}
          {files && ar.length > 0 && (
            <>
              {content !== 'ar' && <p className="nm-k">{s.arabicFrom}</p>}
              <Arabic list={ar} />
            </>
          )}
        </div>
      </V2Sheet>
    </>
  )
}
