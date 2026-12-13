// A hadith of «رياض الصالحين» (/today/riyad/<bab>/<n>) in the premium design (B9 item 2; board v3-m2), behind
// VITE_POLISH_EMPTY: its place in the chapter on the banner, the chapter's name in the cartouche, the hadith in the frame
// (the chain and an-Nawawi's takhrij in the text face at 1.9, the Prophet's words larger in the lapis; riyad-parts.ts cuts,
// never changes: the parts joined are the edition's text letter for letter), «متفق عليه» from the `sahihayn` field alone
// (an-Nawawi's own words or HadeethEnc's attribution, never the editor's), HadeethEnc's grade and attribution where it
// has the hadith (its weak badge, CLAUDE.md §3.10), the human translation under it outside Arabic as RiyadBook.tsx shows
// it, the book's line and link, HadeethEnc's explanation and «اصنع كروت», and the previous and next hadith.
// While the book loads (book null: riyad-parts.ts riyadPremiumView, the root cause of the empty page), the page with its
// banner and a quiet «يُحمَّل…», never an empty screen. Motion (motion-premium.md): previous and next slide the hadith the
// way the reading goes (motion-empty.ts slideTo; the CSS entrance .pe-slide where the browser has no view transition).
import { useState, type CSSProperties } from 'react'
import { langMeta, useI18n } from '../../../i18n'
import { hadithPath, navigate } from '../../../quran/route'
import { CardsSheet } from '../../cards/LazyCardsSheet'
import { MakeCardsButton } from '../../cards/MakeCardsButton'
import { riyadDeck } from '../../cards/decks'
import type { Deck } from '../../cards/model'
import { num } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { GradeBadge } from '../../hadith/GradeBadge'
import { contentDir } from '../../lang/served'
import { riyadParts } from '../../riyad/riyad-parts'
import { riyadBabPath, riyadCredit, riyadHadithPath, rowFor, type RiyadArabic, type RiyadHadith, type RiyadLang } from '../../riyad/riyad-model'
import { fillR, RIYAD } from '../../riyad/strings-riyad'
import { useTools } from '../../daily/ToolParts'
import { slideFrom, slideTo, type Way } from './motion-empty'
import { PremiumPage } from './PremiumPage'
import { EMPTY_TEXT, fillE } from './strings-empty'

const Chev = ({ back }: { back?: boolean }) => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d={back ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} />
  </svg>
)

function go(path: string) {
  openToday(path)
  document.querySelector('.pe')?.scrollTo({ top: 0 })
}

type Props = { book: RiyadArabic | null; h: RiyadHadith | null; own: RiyadLang | null; en: RiyadLang | null }

export default function RiyadHadithPremium(p: Props) {
  const { lang } = useI18n()
  const { s: t } = useTools()
  if (!p.book || !p.h)
    return (
      <PremiumPage title={RIYAD[lang].title} testId="riyad-premium">
        <p className="pe-wait" role="status" aria-busy="true" data-testid="riyad-wait">
          {t.loading}
        </p>
      </PremiumPage>
    )
  return <Hadith {...p} book={p.book} h={p.h} />
}

function Hadith({ book, h, own, en }: { book: RiyadArabic; h: RiyadHadith; own: RiyadLang | null; en: RiyadLang | null }) {
  const { lang, content } = useI18n()
  const s = RIYAD[lang]
  const E = EMPTY_TEXT[lang]
  const rtl = langMeta(lang).dir === 'rtl'
  const [cards, setCards] = useState<Promise<Deck | null> | null>(null)
  // the CSS slide of the hadith come by previous or next, where the browser has no view transition
  const [slid, setSlid] = useState<Way | null>(null)
  const move = (way: Way, path: string) => {
    const vt = slideTo(way, rtl, () => go(path))
    setSlid(vt ? null : way)
  }
  const bab = book.babs[h.bab - 1]
  const kitab = book.kitabs.find((k) => k.n === bab.kitab)
  const at = bab.hadiths.indexOf(h.n)
  const parts = riyadParts(h.text)
  const tr = content === 'ar' ? null : rowFor(h.n, own, en)
  const prev = book.hadiths[String(h.n - 1)]
  const next = book.hadiths[String(h.n + 1)]
  return (
    <PremiumPage
      title={s.title}
      testId="riyad-premium"
      pill={at >= 0 ? <span className="pe-pill">{fillE(E.ofN, { a: num(at + 1, lang), b: num(bab.hadiths.length, lang) })}</span> : undefined}
    >
      <p className="pe-cart" lang="ar" dir="rtl" data-testid="riyad-bab-title">
        {bab.title}
      </p>
      {bab.sub?.length ? (
        <p className="pe-sub" lang="ar" dir="rtl">
          {bab.sub.join(' ')}
        </p>
      ) : null}
      <article className="pe-frame" data-riyad={h.n} data-testid="riyad-hadith" aria-label={fillR(s.hadithN, { n: num(h.n, lang) })}>
        <blockquote
          key={h.n}
          lang="ar"
          dir="rtl"
          className={slid ? 'pe-hadith-vt pe-slide' : 'pe-hadith-vt'}
          style={{ margin: 0, ...(slid ? { '--pe-dx': `${slideFrom(slid, rtl)}px` } : {}) } as CSSProperties}
          data-testid="riyad-text"
        >
          {parts.isnad && <p className="pe-isnad">{parts.isnad}</p>}
          <p className={parts.isnad || parts.after ? 'pe-matn' : 'pe-matn is-whole'}>{parts.matn}</p>
          {parts.after && <p className="pe-isnad">{parts.after}</p>}
          {parts.notes.map((x, i) => (
            <p key={i} className="pe-isnad">
              {x}
            </p>
          ))}
        </blockquote>
        <div className="pe-meta">
          {h.sahihayn === 'both' && (
            <span className="pe-grade" data-testid="riyad-agreed">
              {E.agreed}
            </span>
          )}
          <span className="pe-narr">{fillR(s.hadithN, { n: num(h.n, lang) })}</span>
        </div>
        {(h.grade || h.attribution) && (
          <p className="ry-takhrij" data-testid={`riyad-grade-${h.n}`} data-weak={h.weak ? '' : undefined}>
            {h.grade && <GradeBadge h={{ grade: h.grade, class: h.weak ? 'weak' : 'sahih' }} />}
            {h.attribution && (
              <span className="pe-attr" lang="ar" dir="rtl">
                {h.attribution}
              </span>
            )}
          </p>
        )}
        {content !== 'ar' &&
          (tr ? (
            <div className="dhikr-hisn ry-tr" data-testid={`riyad-tr-${h.n}`} data-fallback={tr.fallback ? '' : undefined}>
              {tr.fallback ? (
                <p className="none">{s.english}</p>
              ) : (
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
      </article>
      <p className="pe-src pe-src-out">
        <a href={book.source.url} target="_blank" rel="noopener noreferrer" data-testid="riyad-source">
          {s.title} {s.author}
          <span className="pe-dot" aria-hidden="true">
            {' · '}
          </span>
          {s.edition}
          <Chev />
        </a>
      </p>
      <div className="pe-acts">
        {h.he?.map((id) => (
          <a
            key={id}
            className="pe-btn"
            href={hadithPath(id)}
            onClick={(e) => {
              e.preventDefault()
              navigate(hadithPath(id))
            }}
          >
            {s.hadeethenc}
          </a>
        ))}
        {!h.weak && (
          <MakeCardsButton
            className="pe-btn"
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
      <nav className="pe-nav" aria-label={s.index}>
        {prev && (
          <button type="button" className="pe-btn" onClick={() => move('back', riyadHadithPath(prev.bab, prev.n))} data-testid="riyad-prev-hadith">
            <Chev back />
            {E.prev}
          </button>
        )}
        {next && (
          <button type="button" className="pe-btn pe-next" onClick={() => move('fwd', riyadHadithPath(next.bab, next.n))} data-testid="riyad-next-hadith">
            {E.next}
            <Chev />
          </button>
        )}
      </nav>
      <a
        className="pe-link"
        href={riyadBabPath(bab.n)}
        onClick={(e) => {
          e.preventDefault()
          go(riyadBabPath(bab.n))
        }}
        data-testid="riyad-open-bab"
      >
        {fillR(s.babN, { n: num(bab.n, lang) })}
      </a>
    </PremiumPage>
  )
}
