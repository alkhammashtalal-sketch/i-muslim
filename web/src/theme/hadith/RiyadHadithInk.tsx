// A hadith of «رياض الصالحين» in «حبر» (the approved board all-pages-1224/screens/hadith.png; its night, ink-m2-riyad-night),
// read only in a build with VITE_THEME_INK=on and VITE_POLISH_EMPTY=on, and only when the reader's style is «حبر»: what the
// premium page shows (v2/polish/empty/RiyadHadithPremium.tsx), of the same book, cut in the same places (riyad-parts.ts: the
// parts joined are the edition's text letter for letter).
//   1 its place in the chapter at the head's end; the chapter's name in the text gold over a hairline;
//   2 the chain in the muted ink; the Prophet's words in the manuscript's frame, or in a warning line where HadeethEnc grades
//     the hadith weak (CLAUDE.md §3 rule 10); an-Nawawi's takhrij and his notes under them;
//   3 «متفق عليه» from the `sahihayn` field alone and the hadith's number; HadeethEnc's grade and takhrij where it has it;
//     outside Arabic its translation by people, out of the frame; the book's line, a link;
//   4 «شارك كبطاقة», HadeethEnc's page of it, the chapter it is in;
//   5 at the screen's foot the way back and the way on: the hadith comes in from the side the reading goes to, by its own
//     move, so before view transitions (iOS 15–17) too; with «تقليل الحركة» it fades.
// While the book is read, the page with its head and one quiet line.
import { useEffect, useRef, useState } from 'react'
import { langMeta, useI18n } from '../../i18n'
import { hadithPath, navigate } from '../../quran/route'
import { riyadDeck } from '../../v2/cards/decks'
import { CardsSheet } from '../../v2/cards/LazyCardsSheet'
import { MakeCardsButton } from '../../v2/cards/MakeCardsButton'
import type { Deck } from '../../v2/cards/model'
import { num } from '../../v2/daily/format'
import { openToday } from '../../v2/daily/Screen'
import { useTools } from '../../v2/daily/ToolParts'
import { GradeBadge } from '../../v2/hadith/GradeBadge'
import { adab } from '../../v2/hadith/adab'
import { contentDir } from '../../v2/lang/served'
import { EASE_ENTER, MOTION, reduced } from '../../v2/motion/tokens'
import { EMPTY_TEXT, fillE } from '../../v2/polish/empty/strings-empty'
import { riyadBabPath, riyadCredit, riyadHadithPath, rowFor, type RiyadArabic, type RiyadHadith, type RiyadLang } from '../../v2/riyad/riyad-model'
import { riyadParts } from '../../v2/riyad/riyad-parts'
import { fillR, RIYAD } from '../../v2/riyad/strings-riyad'
import { InkButton, InkChevron, InkFrame, InkLink, InkPage } from '../kit'
import { HADITH_FRAMES } from './frames'
import './riyad-ink.css'

type Props = { book: RiyadArabic | null; h: RiyadHadith | null; own: RiyadLang | null; en: RiyadLang | null }

export default function RiyadHadithInk({ book, h, own, en }: Props) {
  const { lang, content } = useI18n()
  const { s: t } = useTools()
  const s = RIYAD[lang]
  const E = EMPTY_TEXT[lang]
  const rtl = langMeta(lang).dir === 'rtl'
  const stage = useRef<HTMLElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const way = useRef<-1 | 1 | null>(null)
  const [cards, setCards] = useState<Promise<Deck | null> | null>(null)
  const at = h?.n
  // the hadith come by the way back or the way on: read from its first word, coming in from its side
  useEffect(() => {
    stage.current?.scrollTo(0, 0)
    const from = way.current
    way.current = null
    if (!from) return
    const dx = from === (rtl ? 1 : -1) ? -24 : 24
    text.current?.animate?.(reduced() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], { duration: reduced() ? MOTION.fast : MOTION.slow, easing: reduced() ? 'linear' : EASE_ENTER })
  }, [at, rtl])
  if (!book || !h)
    return (
      <InkPage title={s.title} testId="riyad-hadith-ink" className="ryi">
        <p className="ryi-wait" role="status" aria-busy="true" data-testid="riyad-wait">
          {t.loading}
        </p>
      </InkPage>
    )
  const bab = book.babs[h.bab - 1]
  const kitab = book.kitabs.find((k) => k.n === bab.kitab)
  const place = bab.hadiths.indexOf(h.n)
  const parts = riyadParts(h.text)
  const tr = content === 'ar' ? null : rowFor(h.n, own, en)
  const prev = book.hadiths[String(h.n - 1)]
  const next = book.hadiths[String(h.n + 1)]
  const go = (to: RiyadHadith, by: -1 | 1) => {
    way.current = by
    openToday(riyadHadithPath(to.bab, to.n))
  }
  const matn = <p className="ryi-matn">{adab(parts.matn)}</p>
  return (
    <InkPage
      title={s.title}
      testId="riyad-hadith-ink"
      className="ryi"
      frames={HADITH_FRAMES}
      stageRef={stage}
      end={place >= 0 && <span className="ryi-of">{fillE(E.ofN, { a: num(place + 1, lang), b: num(bab.hadiths.length, lang) })}</span>}
      foot={
        <nav className="ryi-way" aria-label={s.index}>
          {prev && (
            <InkButton kind="line" onClick={() => go(prev, -1)} testId="riyad-prev-hadith">
              <InkChevron size={15} />
              <span>{E.prev}</span>
            </InkButton>
          )}
          {next && (
            <InkButton onClick={() => go(next, 1)} testId="riyad-next-hadith">
              <span>{E.next}</span>
              <InkChevron size={15} />
            </InkButton>
          )}
        </nav>
      }
    >
      <div ref={text}>
        <div className="ryi-head">
          <p className="ryi-bab" lang="ar" dir="rtl" data-testid="riyad-bab-title">
            {bab.title}
          </p>
          {bab.sub?.length ? (
            <p className="ryi-sub" lang="ar" dir="rtl">
              {bab.sub.join(' ')}
            </p>
          ) : null}
        </div>
        <article data-riyad={h.n} data-testid="riyad-hadith" aria-label={fillR(s.hadithN, { n: num(h.n, lang) })}>
          <blockquote className="ryi-text" lang="ar" dir="rtl" data-testid="riyad-text">
            {parts.isnad && <p className="ryi-chain">{adab(parts.isnad)}</p>}
            {h.weak ? <div className="ryi-weak">{matn}</div> : <InkFrame>{matn}</InkFrame>}
            {parts.after && <p className="ryi-chain">{adab(parts.after)}</p>}
            {parts.notes.map((x, i) => (
              <p key={i} className="ryi-chain">
                {adab(x)}
              </p>
            ))}
          </blockquote>
          <p className="ryi-meta">
            {h.sahihayn === 'both' && (
              <>
                <b data-testid="riyad-agreed">{E.agreed}</b>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{fillR(s.hadithN, { n: num(h.n, lang) })}</span>
          </p>
          {(h.grade || h.attribution) && (
            <p className="ryi-meta" data-testid={`riyad-grade-${h.n}`} data-weak={h.weak ? '' : undefined}>
              {h.grade && <GradeBadge h={{ grade: h.grade, class: h.weak ? 'weak' : 'sahih' }} />}
              {h.attribution && (
                <span lang="ar" dir="rtl">
                  {h.attribution}
                </span>
              )}
            </p>
          )}
          {content !== 'ar' &&
            (tr ? (
              <div className="ryi-tr" data-testid={`riyad-tr-${h.n}`} data-fallback={tr.fallback ? '' : undefined}>
                <p className="ryi-tr-h">{tr.fallback ? s.english : <span data-human="">{s.humanTr}</span>}</p>
                <p className="ryi-tr-t" lang={tr.file.lang} dir={contentDir(tr.file.lang)}>
                  {tr.text}
                </p>
                <a className="ryi-tr-by" href={tr.file.source.url} target="_blank" rel="noopener noreferrer">
                  {riyadCredit(tr.file.source)}
                </a>
              </div>
            ) : (
              <p className="ryi-tr ryi-none">{s.noTr}</p>
            ))}
        </article>
        <a className="ryi-src" href={book.source.url} target="_blank" rel="noopener noreferrer" data-testid="riyad-source">
          <span>
            {s.title} {s.author}
            <span aria-hidden="true">{' · '}</span>
            {s.edition}
            <InkChevron size={13} />
          </span>
        </a>
        <div className="ryi-acts">
          {!h.weak && (
            <MakeCardsButton
              className="ik-btn is-line is-gold"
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
          {h.he?.map((id) => (
            <InkLink
              key={id}
              href={hadithPath(id)}
              onClick={(e) => {
                e.preventDefault()
                navigate(hadithPath(id))
              }}
            >
              {s.hadeethenc}
            </InkLink>
          ))}
          <InkLink
            href={riyadBabPath(bab.n)}
            onClick={(e) => {
              e.preventDefault()
              openToday(riyadBabPath(bab.n))
            }}
            testId="riyad-open-bab"
          >
            {fillR(s.babN, { n: num(bab.n, lang) })}
          </InkLink>
        </div>
      </div>
      <CardsSheet open={!!cards} onClose={() => setCards(null)} deck={cards} />
    </InkPage>
  )
}
