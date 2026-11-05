// «دروس التجويد» (add-ons 0072-add122 §3, 0072-add127 §3-§4, 0072-add147 §4): the poem «تحفة الأطفال» with al-Dabbaa's
// commentary, from shamela.ws book 9632, section by section as the book's own table of contents divides it; and,
// outside Arabic, the IslamHouse tajweed books in the reader's language (human translations only, add127 §4).
// A lazy chunk, loaded on its route only; left out of a build whose switch is off (../tajweed-flag.ts).
//
// Every text on the page is a field of public/tajweed/tuhfa.json, built by scripts/ingest/tajweed-build.mjs from the
// fetched pages, shown as it is: each element that holds one carries data-ref (its id) and its textContent is the
// source's text byte for byte (web/e2e/tajweed-lessons-0072.spec.ts). A verse's two halves are laid side by side by
// CSS; the « ... » between them stays in the text, hidden. The page's own words are labels (strings.ts).
// No recitation, no synthesized voice (CLAUDE.md §11): the page has no audio.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Lang } from '../../../../shared/api'
import { numberLocale } from '../../i18n'
import { gregorianText } from '../../v2/daily/format'
import { LESSON_CARD } from '../strings'
import { fill, TAJWEED_STRINGS } from './strings'
import '../lesson-app.css'
import './tajweed.css'

type Ref = { book: number; page_id: number; page: string; anchor: string | null; url: string }
type Item = { id: string; kind: 'title' | 'heading' | 'verse' | 'note'; text: string; ref: Ref; marker?: string; of?: string }
type Section = { id: string; toc_title: string; items: Item[] }
type IHLine = { label: string; names: string[]; kind: 'contributor' | 'sources' }
type IHBook = { lang: string; id: number; kind: 'book' | 'chapter'; url: string; title: string; lines: IHLine[] }
export type TuhfaData = {
  book: { url: string; card: string[]; title_page: Item[]; pages: { page_id: number; url: string; fetched: string }[] }
  sections: Section[]
  islamhouse: IHBook[]
}

/** The two halves of a verse, as the source separates them (scripts/ingest/tajweed-build.mjs HALVES). */
const HALVES = ' ... '

/** The lesson's data, once per visit. */
let loaded: Promise<TuhfaData | null> | null = null
function loadData(): Promise<TuhfaData | null> {
  loaded ??= fetch(`${import.meta.env.BASE_URL}tajweed/tuhfa.json`)
    .then((r) => (r.ok ? (r.json() as Promise<TuhfaData>) : null))
    .then((d) => (d && Array.isArray(d.sections) && d.sections.length ? d : null))
    .catch(() => null)
  return loaded
}

/** The step in the address: 0 the list of sections, 1… a section. */
const stepOf = (total: number) => {
  const n = Number(new URLSearchParams(location.search).get('step'))
  return Number.isInteger(n) && n >= 1 && n <= total ? n : 0
}

/** A text with its brackets marked: «(١)» a note's marker, «(يَرْمَلُونَ)» a word the source sets apart (shamela's
 *  c2). The characters are the text's own, in order: only spans are added around them. */
function marked(text: string): ReactNode[] {
  return text.split(/(\([^()]*\))/).map((part, i) =>
    !part ? null : /^\([^()]*\)$/.test(part) ? (
      <span key={i} className={/^\([٠-٩]+\)$/.test(part) ? 'tj-mk' : 'tj-key'}>
        {part}
      </span>
    ) : (
      part
    ),
  )
}

function Verse({ item }: { item: Item }) {
  const [a, b] = item.text.split(HALVES)
  return (
    <p className="tj-bait ar" lang="ar" dir="rtl" data-ref={item.id} data-kind="verse">
      <span className="tj-sh">{marked(a)}</span>
      <span className="tj-sep" aria-hidden="true">
        {HALVES}
      </span>
      <span className="tj-sh">{marked(b ?? '')}</span>
    </p>
  )
}

function Note({ item, label }: { item: Item; label: string }) {
  return (
    <div className="tj-note">
      <p className="tj-note-h">{label}</p>
      <p className="tj-note-t ar" lang="ar" dir="rtl" data-ref={item.id} data-kind="note">
        {marked(item.text)}
      </p>
    </div>
  )
}

/** The reference under the texts of one page: the printed page and its link on the source's site. */
function PageRef({ r, label }: { r: Ref; label: string }) {
  return (
    <p className="tj-src" data-page={r.page_id}>
      <a href={r.url} target="_blank" rel="noopener">
        {label}
      </a>
    </p>
  )
}

/** A section's items in runs of one page each, every run followed by its page's reference. */
function runsOf(items: Item[]): Item[][] {
  const runs: Item[][] = []
  for (const it of items) {
    const last = runs.at(-1)
    if (last && last[0].ref.page_id === it.ref.page_id) last.push(it)
    else runs.push([it])
  }
  return runs
}

export default function TajweedLesson({ lang }: { lang: Lang }) {
  const s = TAJWEED_STRINGS[lang] ?? TAJWEED_STRINGS.en
  const [data, setData] = useState<TuhfaData | null | undefined>(undefined)
  const [step, setStep] = useState(0)
  const num = useMemo(() => new Intl.NumberFormat(numberLocale(lang), { useGrouping: false }), [lang])
  const digits = useCallback((x: string | number) => (/^\d+$/.test(String(x)) ? num.format(Number(x)) : String(x)), [num])

  useEffect(() => {
    let alive = true
    void loadData().then((d) => {
      if (!alive) return
      setData(d)
      if (d) setStep(stepOf(d.sections.length))
    })
    return () => {
      alive = false
    }
  }, [])

  const go = useCallback((n: number) => {
    setStep(n)
    const p = new URLSearchParams(location.search)
    if (n) p.set('step', String(n))
    else p.delete('step')
    const q = p.toString()
    history.replaceState(history.state, '', location.pathname + (q ? `?${q}` : ''))
    window.scrollTo?.(0, 0)
    document.querySelector('.dt-screen')?.scrollTo?.(0, 0)
  }, [])

  if (data === undefined)
    return (
      <div className="lsn-frame">
        <div id="lsn-tajweed" className="lsn tj" dir={s.dir} data-ready="0">
          <p className="tj-wait">{(LESSON_CARD[lang] ?? LESSON_CARD.en).loading}</p>
        </div>
      </div>
    )
  if (data === null)
    return (
      <div className="lsn-frame">
        <div id="lsn-tajweed" className="lsn tj" dir={s.dir} data-ready="1" data-missing="1">
          <p className="tj-wait" role="status">
            {s.missing}
          </p>
        </div>
      </div>
    )

  const total = data.sections.length
  const sec = step ? data.sections[step - 1] : null
  const books = lang === 'ar' ? [] : data.islamhouse.filter((b) => b.lang === lang)
  const read = data.book.pages.map((p) => p.fetched.slice(0, 10)).sort().at(-1)

  return (
    <div className="lsn-frame">
      <div id="lsn-tajweed" className="lsn tj" dir={s.dir} lang={lang} data-ready="1" data-step={step}>
        {s.mt && <p className="tj-mt">{s.mt}</p>}
        {lang !== 'ar' && <p className="tj-lead">{s.arabicOnly}</p>}

        {!sec && (
          <>
            {/* the book's title page, as printed */}
            <section className="tj-card tj-title" aria-label={data.book.title_page[0]?.text}>
              <div className="ar" lang="ar" dir="rtl">
                {data.book.title_page.map((t, i) => (
                  <p key={t.id} className={i === 0 ? 'tj-title-1' : 'tj-title-l'} data-ref={t.id} data-kind="title">
                    {t.text}
                  </p>
                ))}
              </div>
              {data.book.title_page[0] && <PageRef r={data.book.title_page[0].ref} label={s.openBook} />}
            </section>

            {/* the sections, by the book's table of contents */}
            <section className="tj-card">
              <h2 className="tj-h">{s.sectionsH}</h2>
              <ol className="tj-map">
                {data.sections.map((x, i) => (
                  <li key={x.id}>
                    <span className="tj-n" aria-hidden="true">
                      {digits(i + 1)}
                    </span>
                    <button type="button" onClick={() => go(i + 1)} lang="ar" dir="rtl" data-ref={`toc:${i}`} data-kind="toc">
                      {x.toc_title}
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}

        {sec && (
          <>
            <nav className="tj-stepper" aria-label={s.sectionsH}>
              <button type="button" className="tj-btn" onClick={() => go(step - 1)} disabled={step <= 1}>
                {s.prev}
              </button>
              <span className="tj-count" aria-live="polite">
                {fill(s.count, { n: digits(step), total: digits(total) })}
              </span>
              <button type="button" className="tj-btn tj-primary" onClick={() => go(step + 1)} disabled={step >= total}>
                {s.next}
              </button>
            </nav>
            <article className="tj-card tj-section" data-section={sec.id}>
              {runsOf(sec.items).map((run) => (
                <div key={run[0].id} className="tj-run">
                  {run.map((it) =>
                    it.kind === 'heading' ? (
                      <h2 key={it.id} className="tj-head ar" lang="ar" dir="rtl" data-ref={it.id} data-kind="heading">
                        {marked(it.text)}
                      </h2>
                    ) : it.kind === 'verse' ? (
                      <Verse key={it.id} item={it} />
                    ) : (
                      <Note key={it.id} item={it} label={s.noteH} />
                    ),
                  )}
                  <PageRef r={run[0].ref} label={fill(s.pageRef, { p: digits(run[0].ref.page) })} />
                </div>
              ))}
            </article>
            <p className="tj-back">
              <button type="button" className="tj-btn" onClick={() => go(0)}>
                {s.toList}
              </button>
            </p>
          </>
        )}

        {/* the source, its card as the book's page writes it */}
        <footer>
          <section className="tj-card">
            <h2 className="tj-h">{s.sourceH}</h2>
            <div className="tj-card-lines" lang="ar" dir="rtl">
              {data.book.card.map((l, i) => (
                <p key={i} data-ref={`card:${i}`} data-kind="card">
                  {l}
                </p>
              ))}
            </div>
            <p className="tj-src">
              <a href={data.book.url} target="_blank" rel="noopener">
                {s.openBook}
              </a>
            </p>
            {read && <p className="tj-read">{fill(s.readOn, { d: gregorianText(new Date(`${read}T12:00:00Z`), lang, { day: 'numeric', month: 'long', year: 'numeric' }, 'UTC') })}</p>}
          </section>

          {books.length > 0 && (
            <section className="tj-card" data-testid="tajweed-books">
              <h2 className="tj-h">{s.booksH}</h2>
              <p className="tj-note-line">{s.booksNote}</p>
              <ul className="tj-books">
                {books.map((b) => (
                  <li key={b.id} data-book={b.id}>
                    <p className="tj-book-title" lang={b.lang} dir="auto" data-ref={`ih:${b.lang}:${b.id}:title`} data-kind="ih">
                      {b.title}
                    </p>
                    {b.kind === 'chapter' && <p className="tj-kind">{s.chapterKind}</p>}
                    {b.lines.map((l, i) =>
                      l.kind !== 'contributor' ? null : (
                        <p key={i} className="tj-contrib" lang={b.lang} dir="auto">
                          <span data-ref={`ih:${b.lang}:${b.id}:l${i}`} data-kind="ih">
                            {l.label}
                          </span>{' '}
                          {l.names.map((n, j) => (
                            <span key={j} className="tj-name" data-ref={`ih:${b.lang}:${b.id}:l${i}:${j}`} data-kind="ih">
                              {n}
                            </span>
                          ))}
                        </p>
                      ),
                    )}
                    <p className="tj-src">
                      <a href={b.url} target="_blank" rel="noopener">
                        {s.openIH}
                      </a>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </footer>
      </div>
    </div>
  )
}
