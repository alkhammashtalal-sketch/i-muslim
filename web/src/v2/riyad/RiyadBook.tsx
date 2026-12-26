// «رياض الصالحين» in the library (Talal 1 Dec 10:33, decision 420): the book read by its chapters, at /today/riyad
// (its books and chapters), /today/riyad/<bab> (a chapter: its title, its opening ayat and an-Nawawi's words, its
// hadiths) and /today/riyad/<bab>/<n> (that chapter at hadith n). Every religious text is the book's own, letter for
// letter, from its files (./riyad-model.ts): the Arabic from IslamHouse's Arabic edition, an-Nawawi's text alone, each
// hadith with HadeethEnc's grade and attribution where HadeethEnc has it (never the editor's footnotes); under it, outside Arabic, the same hadith from the reader's language's book on
// IslamHouse, a human translation, with its credit and link; with none in the language, the English book's, so marked
// (Talal 1 Dec 02:37). A hadith HadeethEnc grades weak carries the weak badge (CLAUDE.md §3.10) and has no cards.
// «اصنع كروت» makes the hadith's set with its chapter (../cards/decks.ts riyadDeck). The day's hadith from the book
// sits at the top of the index behind RIYAD_DAY (off; decision 420 §4).
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import { riyadhDayOf } from '../../native/offline-data'
import { navigate, useRoute, hadithPath } from '../../quran/route'
import { CardsSheet } from '../cards/LazyCardsSheet'
import { MakeCardsButton } from '../cards/MakeCardsButton'
import { riyadDeck } from '../cards/decks'
import type { Deck } from '../cards/model'
import { num } from '../daily/format'
import { openToday, Screen } from '../daily/Screen'
import { InStyle } from '../in-style'
import { contentDir } from '../lang/served'
import { GradeBadge } from '../hadith/GradeBadge'
import { useRiyad } from './riyad-data'
import { riyadPremiumView } from './riyad-parts'
import {
  firstPara,
  riyadBabPath,
  riyadCredit,
  riyadDayPick,
  riyadHadithPath,
  riyadOfPath,
  rowFor,
  riyadDayOn,
  type RiyadArabic,
  type RiyadBab,
  type RiyadHadith,
  type RiyadLang,
} from './riyad-model'
import { fillR, RIYAD } from './strings-riyad'
import '../daily/tools.css'
import './riyad.css'

// One hadith in the premium design (relay/w1/topics/empty-screens-premium.md B9 item 2), in a build with
// VITE_POLISH_EMPTY=on only (polish/empty/RiyadHadithPremium.tsx); off, the branch is dead code and not in the build.
const HadithPremium = import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../polish/empty/RiyadHadithPremium')) : null
// The book in «حبر» (theme/hadith/): a hadith (the approved board all-pages-1224/screens/hadith.png) beside the premium one, its
// index and its chapters beside the screen below; in a build with VITE_THEME_INK=on only, in any other each is null
// (v2/in-style.tsx).
const HadithInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../theme/hadith/RiyadHadithInk')) : null
const RiyadInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/hadith/RiyadInk')) : null

function go(path: string) {
  openToday(path)
  window.scrollTo(0, 0)
}

function Hadith({ h, book, own, en, focus }: { h: RiyadHadith; book: RiyadArabic; own: RiyadLang | null; en: RiyadLang | null; focus: boolean }) {
  const { lang, content } = useI18n()
  const s = RIYAD[lang]
  const [cards, setCards] = useState<Promise<Deck | null> | null>(null)
  const bab = book.babs[h.bab - 1]
  const kitab = book.kitabs.find((k) => k.n === bab.kitab)
  const tr = content === 'ar' ? null : rowFor(h.n, own, en)
  return (
    <li className={`ry-hadith${focus ? ' is-focus' : ''}`} id={`h${h.n}`} data-riyad={h.n}>
      <p className="ry-num">{fillR(s.hadithN, { n: num(h.n, lang) })}</p>
      <blockquote className="dt-hadith-text ry-text" lang="ar" dir="rtl" data-weak={h.weak ? '' : undefined}>
        {h.text}
      </blockquote>
      {/* The takhrij: HadeethEnc's grade and attribution of the same hadith, letter for letter (Talal 1 Dec 15:32; the
          editor's footnotes are not in the book); a weak grade in its badge (rule 10). None where HadeethEnc has it not. */}
      {(h.grade || h.attribution) && (
        <p className="ry-takhrij" data-testid={`riyad-grade-${h.n}`} data-weak={h.weak ? '' : undefined}>
          {h.grade && <GradeBadge h={{ grade: h.grade, class: h.weak ? 'weak' : 'sahih' }} />}
          {h.attribution && (
            <span className="ry-attr" lang="ar" dir="rtl">
              {h.attribution}
            </span>
          )}
        </p>
      )}
      {content !== 'ar' &&
        (tr ? (
          <div className="dhikr-hisn ry-tr" data-testid={`riyad-tr-${h.n}`} data-fallback={tr.fallback ? '' : undefined}>
            {tr.fallback ? <p className="none">{s.english}</p> : (
              <p className="lbl">
                <span data-human="">{s.humanTr}</span>
              </p>
            )}
            <p className="txt" lang={tr.file.lang} dir={contentDir(tr.file.lang)}>
              {tr.text}
            </p>
            <p className="src">
              <a href={tr.file.source.url} target="_blank" rel="noopener noreferrer">
                {riyadCredit(tr.file.source)}
              </a>
            </p>
          </div>
        ) : (
          <p className="dhikr-hisn ry-none">
            <span className="none">{s.noTr}</span>
          </p>
        ))}
      <div className="ry-actions">
        {h.he?.map((id) => (
          <a
            key={id}
            className="dt-source"
            href={hadithPath(id)}
            onClick={(e) => {
              e.preventDefault()
              navigate(hadithPath(id))
            }}
          >
            <span className="dt-source-text">{s.hadeethenc}</span>
          </a>
        ))}
        {!h.weak && (
          <MakeCardsButton
            testId={`riyad-cards-${h.n}`}
            onClick={() =>
              setCards(
                Promise.resolve(
                  riyadDeck(h, { kitab: kitab?.title ?? null, bab: bab.title, babN: bab.n }, lang, {
                    title: s.title,
                    hadithN: fillR(s.hadithN, { n: num(h.n, lang) }),
                    tr: tr ? { text: tr.text, lang: tr.file.lang, credit: riyadCredit(tr.file.source), label: tr.fallback ? s.english : s.humanTr } : null,
                    href: riyadHadithPath(bab.n, h.n),
                  }),
                ),
              )
            }
          />
        )}
      </div>
      <CardsSheet open={!!cards} onClose={() => setCards(null)} deck={cards} />
    </li>
  )
}

function Chapter({ book, bab, focus, own, en }: { book: RiyadArabic; bab: RiyadBab; focus: number | null; own: RiyadLang | null; en: RiyadLang | null }) {
  const { lang } = useI18n()
  const s = RIYAD[lang]
  const kitab = book.kitabs.find((k) => k.n === bab.kitab)
  useEffect(() => {
    if (focus) document.getElementById(`h${focus}`)?.scrollIntoView({ block: 'start' })
  }, [focus, bab.n])
  return (
    <div className="ry-chapter" data-testid="riyad-chapter" data-bab={bab.n}>
      <section className="tool-card pad ry-head">
        {kitab?.title && (
          <p className="ry-kitab" lang="ar" dir="rtl">
            {kitab.title}
          </p>
        )}
        <p className="ry-babn">{fillR(s.babN, { n: num(bab.n, lang) })}</p>
        <h2 className="ry-bab" lang="ar" dir="rtl">
          {bab.title}
          {bab.sub?.map((x, i) => (
            <span key={i} className="ry-sub">
              {' '}
              {x}
            </span>
          ))}
        </h2>
        {bab.intro?.map((x, i) => (
          <p key={i} className="ry-intro" lang="ar" dir="rtl">
            {x}
          </p>
        ))}
      </section>
      {bab.hadiths.length > 0 && (
        <ol className="ry-list">
          {bab.hadiths.map((n) => (
            <Hadith key={n} h={book.hadiths[String(n)]} book={book} own={own} en={en} focus={focus === n} />
          ))}
        </ol>
      )}
      <nav className="ry-nav" aria-label={s.index}>
        {bab.n > 1 && (
          <button type="button" className="dt-btn" onClick={() => go(riyadBabPath(bab.n - 1))}>
            {s.prev}
          </button>
        )}
        <button type="button" className="dt-btn" onClick={() => go('/today/riyad')} data-testid="riyad-index-link">
          {s.index}
        </button>
        {bab.n < book.babs.length && (
          <button type="button" className="dt-btn" onClick={() => go(riyadBabPath(bab.n + 1))} data-testid="riyad-next">
            {s.next}
          </button>
        )}
      </nav>
    </div>
  )
}

function DayCard({ book, own, en }: { book: RiyadArabic; own: RiyadLang | null; en: RiyadLang | null }) {
  const { lang } = useI18n()
  const s = RIYAD[lang]
  const h = useMemo(() => riyadDayPick(book, riyadhDayOf(Date.now())), [book])
  if (!h) return null
  return (
    <section className="tool-card pad ry-day" data-testid="riyad-day">
      <h2>{s.dayTitle}</h2>
      <ol className="ry-list">
        <Hadith h={{ ...h, text: firstPara(h) }} book={book} own={own} en={en} focus={false} />
      </ol>
      <button type="button" className="dt-btn" onClick={() => go(riyadHadithPath(h.bab, h.n))}>
        {fillR(s.babN, { n: num(h.bab, lang) })}
      </button>
    </section>
  )
}

function Index({ book, own, en }: { book: RiyadArabic; own: RiyadLang | null; en: RiyadLang | null }) {
  const { lang, content } = useI18n()
  const s = RIYAD[lang]
  const [intro, setIntro] = useState(false)
  return (
    <div className="ry-index" data-testid="riyad-index">
      <section className="tool-card pad ry-about">
        <p className="ry-by">{s.author}</p>
        <p className="dt-intro">{s.intro}</p>
        <p className="ry-credit">
          {s.edition}
          {': '}
          <a href={book.source.url} target="_blank" rel="noopener noreferrer" lang="ar" dir="rtl" data-testid="riyad-credit-ar">
            {[book.source.title, book.source.author, book.source.editor && `تحقيق ${book.source.editor}`].filter(Boolean).join(' · ')}
          </a>
        </p>
        {content !== 'ar' && own && (
          <p className="ry-credit" data-testid="riyad-credit-tr">
            <span data-human="">{s.humanTr}</span>
            {': '}
            <a href={own.source.url} target="_blank" rel="noopener noreferrer">
              {riyadCredit(own.source)}
            </a>
          </p>
        )}
      </section>
      {riyadDayOn(location.search) && <DayCard book={book} own={own} en={en} />}
      <section className="tool-card pad">
        <button type="button" className="ry-fold" aria-expanded={intro} onClick={() => setIntro(!intro)}>
          {s.authorIntro}
        </button>
        {intro &&
          book.intro.map((x, i) => (
            <p key={i} className="ry-intro" lang="ar" dir="rtl">
              {x}
            </p>
          ))}
      </section>
      {book.kitabs.map((k) => (
        <section key={k.n} className="tool-card pad ry-kitab-card" aria-label={k.title ?? s.firstPart}>
          <h2 lang={k.title ? 'ar' : undefined} dir={k.title ? 'rtl' : undefined}>
            {k.title ?? s.firstPart}
          </h2>
          <ol className="ry-babs">
            {k.babs.map((n) => {
              const b = book.babs[n - 1]
              return (
                <li key={n}>
                  <a
                    href={riyadBabPath(n)}
                    data-testid={`riyad-bab-${n}`}
                    onClick={(e) => {
                      e.preventDefault()
                      go(riyadBabPath(n))
                    }}
                  >
                    <span className="ry-babs-n">{num(n, lang)}</span>
                    <span className="ry-babs-t" lang="ar" dir="rtl">
                      {b.title}
                    </span>
                    {b.hadiths.length > 0 && <span className="ry-babs-c">{fillR(s.countN, { n: num(b.hadiths.length, lang) })}</span>}
                  </a>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}

export function RiyadBook() {
  const { lang, content } = useI18n()
  const s = RIYAD[lang]
  useRoute() // re-render when the path changes inside the book
  const { bab, n } = riyadOfPath(location.pathname)
  const { ar, own, en, ready } = useRiyad(content)
  const chapter = ar && bab ? ar.babs[bab - 1] : null
  // the premium hadith page (B9 item 2): drawn at once, waiting for the book with its banner, never an empty screen
  if (import.meta.env.VITE_POLISH_EMPTY === 'on' && HadithPremium) {
    const one = ar && chapter && n ? (ar.hadiths[String(n)] ?? null) : null
    const view = riyadPremiumView(bab, n, ready, !!one)
    if (view) {
      const page = (
        <Suspense fallback={null}>
          <HadithPremium book={view === 'hadith' ? ar : null} h={view === 'hadith' ? one : null} own={own} en={en} />
        </Suspense>
      )
      return HadithInk ? <InStyle ink={<HadithInk book={view === 'hadith' ? ar : null} h={view === 'hadith' ? one : null} own={own} en={en} />} ornate={page} /> : page
    }
  }
  const page = (
    <Screen title={s.title}>
      <div className="tool ry-screen" data-testid="riyad">
        {ready && !ar && <p className="dt-intro">{s.missing}</p>}
        {ar && (chapter ? <Chapter book={ar} bab={chapter} focus={n} own={own} en={en} /> : <Index book={ar} own={own} en={en} />)}
      </div>
    </Screen>
  )
  return RiyadInk ? (
    <InStyle
      ink={
        <RiyadInk title={s.title} bab={chapter ? bab : null}>
          {page.props.children}
        </RiyadInk>
      }
      ornate={page}
    />
  ) : (
    page
  )
}
