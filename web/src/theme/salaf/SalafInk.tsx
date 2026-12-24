// «من أقوال السلف» in «حبر» (the approved board all-pages-1224/screens/salaf.png), read only in a build with VITE_THEME_INK=on
// and VITE_POLISH_EMPTY=on, and only when the reader's style is «حبر»: what the premium page shows (v2/polish/empty/SalafPremium.tsx),
// by the same rules (salaf-premium.ts: the path's saying, else the day's; the topics; the list). Every word of a saying, who
// said it and where it is written is data/salaf-daily.json's, by the card's own helpers (salaf-model.ts); nothing is
// translated: outside Arabic «النص بالعربية» stands over it.
//   1 «قول اليوم» and its topic, or another day's topic alone; the saying in the manuscript's frame, the narrator's gloss in the
//     muted ink; «قال فلان», or «يُروى عن فلان، ولا يثبت», as the review decided; its book and page, the Shamela page; its proof
//     and its explanation where it has them;
//   2 «شارك كبطاقة»; «شارك», its image, at the head's end;
//   3 the topics; every saying, whole, each opened in this place.
import { useMemo, useRef, useState } from 'react'
import { digitsIn } from '../../i18n/digits'
import { langMeta, useI18n } from '../../i18n'
import { BookLink } from '../../library/BookLink'
import { bookIdOfShamela } from '../../library/library-path'
import { navigate, useRoute } from '../../quran/route'
import { salafDeck } from '../../v2/cards/decks'
import { CardsSheet } from '../../v2/cards/LazyCardsSheet'
import { MakeCardsButton } from '../../v2/cards/MakeCardsButton'
import { quoteNote } from '../../v2/daily/arabic-marks'
import { num } from '../../v2/daily/format'
import { openToday } from '../../v2/daily/Screen'
import { salafAttribution, salafDay, salafExplainPath, salafExplainQuote, salafParts, salafProofUrl, salafSource, type SalafCard } from '../../v2/daily/salaf/salaf-model'
import { SALAF_TITLE, SalafShareSheet } from '../../v2/daily/salaf/SalafShare'
import { salafPageOf, salafTopics, salafUnder } from '../../v2/polish/empty/salaf-premium'
import { EMPTY_TEXT } from '../../v2/polish/empty/strings-empty'
import { IcShare } from '../../v2/reading/icons'
import { InkChevron, InkChip, InkChips, InkFrame, InkIconButton, InkList, InkPage, InkSection } from '../kit'
import './salaf-ink.css'

const SHAMELA = 'المكتبة الشاملة'
const PROOF = 'ثبوت الإسناد'
const EXPLAIN = 'التوضيح'

/** The proof and the explanation, as the card gives them (SalafCard.tsx SalafMore). */
function More({ card }: { card: SalafCard }) {
  const proof = salafProofUrl(card)
  const explain = salafExplainPath(card)
  const quote = salafExplainQuote(card)
  if (quote)
    return (
      <details className="sli-explain" data-testid="salaf-explain-quote">
        <summary>{EXPLAIN}</summary>
        <p>
          {`قال ${quote.by}: «${quote.text}»`}{' '}
          <a href={quote.url} target="_blank" rel="noopener noreferrer">
            {SHAMELA}
          </a>
        </p>
      </details>
    )
  if (!proof && !explain) return null
  return (
    <p className="sli-src" data-testid="salaf-more">
      {proof && (
        <a href={proof} target="_blank" rel="noopener noreferrer" data-testid="salaf-proof">
          {PROOF}
        </a>
      )}
      {proof && explain && <span aria-hidden="true">·</span>}
      {explain && (
        <a href={explain} onClick={(e) => (e.preventDefault(), navigate(explain))} data-testid="salaf-explain">
          {EXPLAIN}
        </a>
      )}
    </p>
  )
}

export default function SalafInk() {
  const { lang, t } = useI18n()
  const E = EMPTY_TEXT[lang]
  useRoute() // a saying of the list opens in place
  const path = location.pathname
  const stage = useRef<HTMLElement>(null)
  const [now] = useState(() => Date.now())
  const st = useMemo(() => salafPageOf(path, now), [path, now])
  const [sharing, setSharing] = useState(st.share)
  const [cards, setCards] = useState(false)
  const [topic, setTopic] = useState<string | null>(null)
  const topics = useMemo(() => salafTopics(), [])
  const list = salafUnder(topic)
  const card = st.card
  const isDay = !!card && st.day?.n === card.n
  const note = quoteNote(lang)
  const deck = useMemo(() => (cards && card ? salafDeck(card, lang, SALAF_TITLE) : null), [cards, card, lang])
  const open = (n: number) => {
    openToday(`/today/salaf/${n}`)
    stage.current?.scrollTo(0, 0)
  }
  return (
    <InkPage
      title={SALAF_TITLE}
      titleLang="ar"
      testId="salaf-ink"
      className="sli"
      stageRef={stage}
      end={
        card && (
          <InkIconButton label={t.share} onClick={() => setSharing(true)} aria-haspopup="dialog" testId="salaf-share">
            <IcShare size={20} />
          </InkIconButton>
        )
      }
    >
      {card && note ? (
        <p className="sli-note" lang={lang} dir={langMeta(lang).dir} data-testid="salaf-in-arabic">
          {note}
        </p>
      ) : null}
      {card && (
        <div data-testid="salaf-page" data-n={card.n} data-fallback={st.fallback ? '' : undefined}>
          <p className="sli-k">
            {isDay && (
              <>
                <span>{E.dayQuote}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span lang="ar" dir="rtl">
              {card.topic}
            </span>
          </p>
          <section lang="ar" dir="rtl" aria-label={SALAF_TITLE}>
            <blockquote className="sli-say" cite={card.url}>
              <InkFrame>
                <p>
                  {salafParts(card).map((p, i) =>
                    p.gloss ? (
                      <span key={i} className="sli-gloss">
                        {p.text}
                      </span>
                    ) : (
                      p.text
                    ),
                  )}
                </p>
              </InkFrame>
            </blockquote>
            <p className="sli-by">{salafAttribution(card)}</p>
            <p className="sli-src">
              <BookLink id={bookIdOfShamela(card.url)}>{digitsIn(salafSource(card), 'ar')}</BookLink>
              <span aria-hidden="true">·</span>
              <a href={card.url} target="_blank" rel="noopener noreferrer">
                {SHAMELA}
              </a>
            </p>
            <More card={card} />
          </section>
          <div className="sli-acts">
            <MakeCardsButton className="ik-btn is-line is-gold" onClick={() => setCards(true)} testId="salaf-cards" />
          </div>
        </div>
      )}
      <InkSection>{E.byTopic}</InkSection>
      <InkChips label={E.byTopic}>
        <InkChip on={topic === null} onClick={() => setTopic(null)} testId="salaf-topic-all">
          {E.all}
        </InkChip>
        {topics.map((x) => (
          <InkChip key={x} lang="ar" on={topic === x} onClick={() => setTopic(x)}>
            {x}
          </InkChip>
        ))}
      </InkChips>
      <InkSection count={num(list.length, lang)}>{E.allSayings}</InkSection>
      <div data-testid="salaf-list" data-count={list.length}>
        <InkList>
          {list.map((c) => (
            <button key={c.n} type="button" className="ik-row is-link" onClick={() => open(c.n)} aria-current={card?.n === c.n ? 'true' : undefined} data-testid={`salaf-row-${c.n}`}>
              <span className="ik-row-text" lang="ar" dir="rtl">
                <span className="sli-row-k">{c.topic}</span>
                <span className="sli-row-t">{c.text}</span>
                <span className="ik-row-s">{salafAttribution(c)}</span>
              </span>
              <InkChevron />
            </button>
          ))}
        </InkList>
      </div>
      {card && <SalafShareSheet open={sharing} onClose={() => setSharing(false)} card={card} day={isDay ? salafDay(now) : null} />}
      {card && <CardsSheet open={cards} onClose={() => setCards(false)} deck={deck} />}
    </InkPage>
  )
}
