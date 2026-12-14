// A book's sheet on «الكتب»'s shelves (relay/w1/topics/library-premium.md B13, add-on 23:00; the look 23:25: «بطاقة
// الكتاب: كعبه نفسه كبيرًا بلونه بدل الغلاف العام»): the book's own spine drawn big in its leather, its group, its title
// (with the English form under it outside Arabic, as its card showed it), its author, its publisher and its site; «اقرأ»
// where the app holds its text (`reader`) and «افتح المصدر» always; the edition in the reader's language and the count of
// its editions in other languages, folded open on a press. Every word of the book is data/library.json's.
// No publisher's cover is drawn (23:00: their permission is not given yet; design-audit/library/impl/covers-permission.md).
// A modal dialog: the page and the bar behind it take no touch; the bar steps away while it is open (html
// [data-lbp-sheet], library-premium.css); Esc, the close button and a press outside close it.
import { useEffect, useId, useRef } from 'react'
import type { Lang } from '../../../../shared/api'
import { IconClose } from '../../components/Icons'
import { useI18n } from '../../i18n'
import { numFmt } from '../../quran/format'
import { navigate } from '../../quran/route'
import { IconChevronEnd, IconExternalV2 } from '../../v2/answer/icons'
import { openToday } from '../../v2/daily/Screen'
import { langName } from '../../v2/sources/registry'
import { LIB } from '../strings-library'
import { type Group, type ShelfBook, type Spine } from './shelf-model'
import { dirOf, SpineArt, spineStyle } from './Spine'

export type Edition = { lang: string; title: string; by?: string; url: string }
export type SheetBook = ShelfBook & { author?: string; authorEn?: string; publisher?: string; publisherEn?: string; url: string; editions: Edition[] }

/** The book's own words in the Arabic interface or where there is no English form; else the English form (Library.tsx). */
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
/** The big spine's scale in the sheet: the board's 54 × 236 for a short title, never taller than 236. */
export const bigScale = (s: Spine) => Math.min(1.3, 236 / s.h)

export function BookSheet({ book: b, spine, group, onClose }: { book: SheetBook; spine: Spine; group: Group; onClose: () => void }) {
  const { lang, content, t } = useI18n()
  const s = LIB[lang]
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const closing = useRef(onClose)
  closing.current = onClose
  useEffect(() => {
    const d = ref.current
    const html = document.documentElement
    if (!d) return
    if (!d.open) {
      try {
        d.showModal()
      } catch {
        d.setAttribute('open', '')
      }
    }
    d.focus({ preventScroll: true })
    html.dataset.lbpSheet = ''
    return () => {
      delete html.dataset.lbpSheet
      if (d.open) d.close()
    }
  }, [])
  const bl = b.lang ?? 'ar'
  const second = lang !== 'ar' && b.titleEn && b.titleEn !== b.title ? b.titleEn : null
  const author = pick(b.author, b.authorEn, bl, lang)
  const publisher = pick(b.publisher, b.publisherEn, bl, lang)
  const mine = b.editions.filter((e) => e.lang === content && content !== 'ar')
  const others = b.editions.filter((e) => e.lang !== content)
  const k = bigScale(spine)
  return (
    <dialog
      ref={ref}
      className="lbp-sheet"
      tabIndex={-1}
      aria-labelledby={titleId}
      data-testid="library-sheet"
      data-book={b.id}
      onClose={(e) => {
        if (e.target === ref.current) closing.current()
      }}
      onCancel={(e) => {
        e.preventDefault()
        closing.current()
      }}
      onClick={(e) => {
        if (e.target === ref.current) closing.current()
      }}
    >
      <div className="lbp-sh-in">
        <span className="lbp-grab" aria-hidden="true" />
        <button type="button" className="lbp-close" onClick={() => closing.current()} aria-label={t.close} data-testid="library-sheet-close">
          <IconClose size={18} />
        </button>
        <div className="lbp-sh-head">
          <span className="lbp-sp is-big" style={spineStyle(spine, k)} data-leather={spine.leather} aria-hidden="true">
            <SpineArt s={spine} />
          </span>
          <div className="lbp-sh-meta">
            <p className="lbp-sh-k">{s.groups[group]}</p>
            <h2 id={titleId} className="lbp-sh-title">
              <span lang={bl} dir={dirOf(bl)}>
                {b.title}
              </span>
              {second && (
                <span className="lbp-sh-title2" lang="en" dir="ltr">
                  {second}
                </span>
              )}
            </h2>
            {author && (
              <p className="lbp-sh-by" lang={author.lang} dir={dirOf(author.lang)}>
                {author.text}
              </p>
            )}
            {publisher && (
              <p className="lbp-sh-pub" lang={publisher.lang} dir={dirOf(publisher.lang)}>
                {publisher.text}
              </p>
            )}
            <p className="lbp-sh-pub">
              <bdi dir="ltr">{host(b.url)}</bdi>
            </p>
          </div>
        </div>
        {mine.length > 0 && (
          <div className="lbp-sh-mine" data-testid="library-edition">
            <span className="lbp-sh-k">{s.yourEdition}</span>
            {mine.map((e) => (
              <a key={e.url} href={e.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" lang={e.lang} dir={dirOf(e.lang)}>
                {e.title}
                {e.by ? ` · ${e.by}` : ''}
              </a>
            ))}
          </div>
        )}
        {b.reader && (
          <a
            className="lbp-cta"
            href={b.reader}
            data-testid="library-sheet-read"
            onClick={(e) => {
              e.preventDefault()
              const to = b.reader!
              closing.current()
              openReader(to)
            }}
          >
            <span>{s.read}</span>
            <IconChevronEnd />
          </a>
        )}
        <a className="lbp-cta2" href={b.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" data-testid="library-sheet-open">
          <span>{s.openSource}</span>
          <IconExternalV2 />
        </a>
        {others.length > 0 && (
          <details className="lbp-sh-eds" data-testid="library-sheet-editions">
            <summary>
              {s.otherLangs}: {numFmt(lang)(others.length)}
            </summary>
            <ul>
              {others.map((e) => (
                <li key={`${e.lang}${e.url}`}>
                  <span className="lbp-sh-k">{langName(e.lang, lang)}</span>{' '}
                  <a href={e.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" lang={e.lang} dir={dirOf(e.lang)}>
                    {e.title}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </dialog>
  )
}
