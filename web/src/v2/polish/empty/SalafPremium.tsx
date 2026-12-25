// «من أقوال السلف» (/today/salaf, /today/salaf/<n>, …/share) in the premium design (B9 item 1; board v3-m1), behind
// VITE_POLISH_EMPTY: the banner, the cartouche «قول اليوم» (or the saying's topic when it is another day's), the framed
// saying with its topic, «قال فلان» or «يُروى عن فلان، ولا يثبت» as the review decided, its source line and the Shamela page,
// «شارك» and «اصنع كروت», the divider, the topics, and every saying of the list. Every word of a saying, its sayer and
// its source is data/salaf-daily.json's, letter for letter (SalafCard.tsx's own helpers); nothing is translated: outside
// Arabic, «النص بالعربية» above the card, which stays Arabic, as SalafPage.tsx.
import { useMemo, useState } from 'react'
import { langMeta, useI18n } from '../../../i18n'
import { BookLink } from '../../../library/BookLink'
import { bookIdOfShamela } from '../../../library/library-path'
import { navigate, useRoute } from '../../../quran/route'
import { CardsSheet } from '../../cards/LazyCardsSheet'
import { MakeCardsButton } from '../../cards/MakeCardsButton'
import { salafDeck } from '../../cards/decks'
import { arabicIndicIn, quoteNote, sepOf } from '../../daily/arabic-marks'
import { num } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { salafAttribution, salafDay, salafExplainPath, salafExplainQuote, salafParts, salafProofUrl, salafSource, type SalafCard } from '../../daily/salaf/salaf-model'
import { SALAF_TITLE, SalafShareSheet } from '../../daily/salaf/SalafShare'
import { IcShare } from '../../reading/icons'
import { Divider, Medal, PremiumPage } from './PremiumPage'
import { salafPageOf, salafTopics, salafUnder } from './salaf-premium'
import { EMPTY_TEXT } from './strings-empty'

const SHAMELA = 'المكتبة الشاملة'
const PROOF = 'ثبوت الإسناد'
const EXPLAIN = 'التوضيح'

const Chev = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d="M15 5l-7 7 7 7" />
  </svg>
)

function Saying({ card }: { card: SalafCard }) {
  return (
    <p className="pe-saying">
      {salafParts(card).map((p, i) =>
        p.gloss ? (
          <span key={i} className="sl-gloss">
            {p.text}
          </span>
        ) : (
          p.text
        ),
      )}
    </p>
  )
}

/** The proof and the explanation, as the card gives them (SalafCard.tsx SalafMore). */
function More({ card }: { card: SalafCard }) {
  const proof = salafProofUrl(card)
  const explain = salafExplainPath(card)
  const quote = salafExplainQuote(card)
  if (quote)
    return (
      <details className="sl-explain" data-testid="salaf-explain-quote">
        <summary className="sl-link">{EXPLAIN}</summary>
        <p className="sl-explain-text">
          {`قال ${quote.by}: «${quote.text}»`}{' '}
          <a className="sl-link" href={quote.url} target="_blank" rel="noopener noreferrer">
            {SHAMELA}
          </a>
        </p>
      </details>
    )
  if (!proof && !explain) return null
  return (
    <p className="pe-src" data-testid="salaf-more">
      {proof && (
        <a href={proof} target="_blank" rel="noopener noreferrer" data-testid="salaf-proof">
          {PROOF}
        </a>
      )}
      {proof && explain && (
        <span className="pe-dot" aria-hidden="true">
          ·
        </span>
      )}
      {explain && (
        <a href={explain} onClick={(e) => (e.preventDefault(), navigate(explain))} data-testid="salaf-explain">
          {EXPLAIN}
        </a>
      )}
    </p>
  )
}

export default function SalafPremium() {
  const { lang, t } = useI18n()
  const E = EMPTY_TEXT[lang]
  useRoute() // a saying of the list opens in place
  const path = location.pathname
  const [now] = useState(() => Date.now())
  const st = useMemo(() => salafPageOf(path, now), [path, now])
  const [sharing, setSharing] = useState(st.share)
  const [cards, setCards] = useState(false)
  const [topic, setTopic] = useState<string | null>(null)
  // in the Arabic interface the volume's and the page's numbers in Arabic digits (the council of 24 Dec 2026, item 12)
  const srcOf = (c: SalafCard) => (lang === 'ar' ? arabicIndicIn(salafSource(c)) : salafSource(c))
  const topics = useMemo(() => salafTopics(), [])
  const list = salafUnder(topic)
  const card = st.card
  const isDay = !!card && st.day?.n === card.n
  const note = quoteNote(lang)
  const deck = useMemo(() => (cards && card ? salafDeck(card, lang, SALAF_TITLE) : null), [cards, card, lang])
  const open = (n: number) => {
    openToday(`/today/salaf/${n}`)
    document.querySelector('.pe')?.scrollTo({ top: 0 })
  }
  const book = card && (
    <BookLink id={bookIdOfShamela(card.url)}>
      <span className="sl-source">{srcOf(card)}</span>
    </BookLink>
  )
  return (
    <PremiumPage title={SALAF_TITLE} titleLang="ar" testId="salaf-premium">
      {card && note ? (
        <p className="pe-note" lang={lang} dir={langMeta(lang).dir} data-testid="salaf-in-arabic">
          {note}
        </p>
      ) : null}
      {card && (
        <div data-testid="salaf-page" data-n={card.n} data-fallback={st.fallback ? '' : undefined}>
          {isDay ? (
            <p className="pe-cart">{E.dayQuote}</p>
          ) : (
            <p className="pe-cart" lang="ar" dir="rtl">
              {card.topic}
            </p>
          )}
          <section className="pe-frame pe-rise" lang="ar" dir="rtl" aria-label={SALAF_TITLE}>
            {isDay && <span className="pe-ttag">{card.topic}</span>}
            <blockquote cite={card.url} style={{ margin: 0 }}>
              <Saying card={card} />
            </blockquote>
            <p className="pe-by">{salafAttribution(card)}</p>
            <p className="pe-src">
              {sepOf(srcOf(card)) === ' · ' ? (
                <>
                  {book}
                  <span className="pe-dot" aria-hidden="true">
                    ·
                  </span>
                </>
              ) : (
                <span>
                  {book}
                  <span aria-hidden="true">،</span>
                </span>
              )}
              <a href={card.url} target="_blank" rel="noopener noreferrer">
                {SHAMELA}
              </a>
            </p>
            <More card={card} />
          </section>
          <div className="pe-acts">
            <button type="button" className="pe-btn" onClick={() => setSharing(true)} aria-haspopup="dialog" data-testid="salaf-share">
              <IcShare size={16} />
              {t.share}
            </button>
            <MakeCardsButton className="pe-btn" onClick={() => setCards(true)} testId="salaf-cards" />
          </div>
          <SalafShareSheet open={sharing} onClose={() => setSharing(false)} card={card} day={isDay ? salafDay(now) : null} />
          <CardsSheet open={cards} onClose={() => setCards(false)} deck={deck} />
        </div>
      )}
      <Divider />
      <h2 className="pe-h">
        <Medal />
        {E.byTopic}
      </h2>
      <div className="pe-chips" role="group" aria-label={E.byTopic}>
        <button type="button" className="pe-chip" aria-pressed={topic === null} onClick={() => setTopic(null)} data-testid="salaf-topic-all">
          {E.all}
        </button>
        {topics.map((x) => (
          <button key={x} type="button" className="pe-chip" lang="ar" aria-pressed={topic === x} onClick={() => setTopic(x)}>
            {x}
          </button>
        ))}
      </div>
      <h2 className="pe-h">
        <Medal />
        {E.allSayings} <span className="pe-cnt">{num(list.length, lang)}</span>
      </h2>
      <ul className="pe-table" data-testid="salaf-list" data-count={list.length}>
        {list.map((c) => (
          <li key={c.n}>
            <button type="button" className="pe-row" onClick={() => open(c.n)} aria-current={card?.n === c.n ? 'true' : undefined} data-testid={`salaf-row-${c.n}`}>
              <span className="pe-row-t" lang="ar" dir="rtl">
                <span className="pe-row-top">{c.topic}</span>
                <span className="pe-row-x">{c.text}</span>
                <span className="pe-row-by">{salafAttribution(c)}</span>
              </span>
              <Chev />
            </button>
          </li>
        ))}
      </ul>
    </PremiumPage>
  )
}

