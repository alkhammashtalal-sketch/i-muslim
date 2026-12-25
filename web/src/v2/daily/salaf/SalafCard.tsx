// «من أقوال السلف» on the home page, under «يومك» after «اسم من أسماء الله» (reply 0072 item 11; add-on 0072-add4),
// in the look Talal approved (relay/w1/0072-salaf/review.html): the topic in two words, the saying in the text face
// and the page's text ink (the narrator's gloss lighter), «قال فلان» or «يُروى عن فلان» as the review decided, then
// the book with its author, its volume and page (add-on 0072-add7 §3.4: «الزهد» للإمام أحمد بن حنبل، ج…، ص…), and
// the Shamela page, which opens outside the app. Every word of the card is from
// data/salaf-daily.json: no text without its source, no model's text, no translation. Arabic interface only: in any
// other the card renders nothing (§5 أ). One date per visit of the page, as the other day cards.
// Add-on 0072-add10 §3: «شارك» under it opens the saying as an image (SalafShare.tsx).
// Add-on 0072-add163 §ب (CLAUDE.md §1, the first rule): in each language whose method 2 rows are reviewed
// (data/method2/web), the card shows too, in that language's words, with the Arabic saying always and its meaning
// under it: HadeethEnc's own human words where it has the saying (card 35, attributed), else our translation marked
// «ترجمة آلية». The Arabic card is unchanged, letter for letter.
import { BookLink } from '../../../library/BookLink'
import { bookIdOfShamela } from '../../../library/library-path'
import { lazy, useMemo, useState } from 'react'
import { useI18n } from '../../../i18n'
import { arabicIndicIn, sepOf } from '../arabic-marks'
import { IcShare } from '../../reading/icons'
import { salafAttribution, salafDay, salafExplainPath, salafExplainQuote, salafOfDay, salafOfDayIn, salafParts, salafProofUrl, salafShown, salafSource, type SalafCard as Card } from './salaf-model'
import { hadithPath, navigate } from '../../../quran/route'
import { contentDir } from '../../lang/served'
import { HADITH } from '../../hadith/strings'
import { SALAF_LANGS, salafIn, useMethod2 } from '../../method2/m2-load'
import type { Method2Salaf, Method2SalafCard } from '../../method2/m2-model'
import { M2Mark } from '../../method2/M2Mark'
import { AnyText } from '../../../anylang/AnyText'
import { CardsSheet } from '../../cards/LazyCardsSheet'
import { MakeCardsButton } from '../../cards/MakeCardsButton'
import { salafDeck } from '../../cards/decks'
import { useCardView } from '../../home/yourday/Card'
import { CardButton, OpenMark, wModeOf } from '../../home/wcard/WCard'
import './salaf.css'
import { OnceOpened, whenOnline } from '../../../lazy-screens'
import { ArtFrame, UNBOXED } from '../../ornament/ArtKit'

// «شارك» as an image loads when first opened (its drawing code; add-on 0072-add160 §ب12).
const SalafShareSheet = lazy(whenOnline(() => import('./SalafShare').then((m) => ({ default: m.SalafShareSheet }))))

const TITLE = 'من أقوال السلف'
const SHAMELA = 'المكتبة الشاملة'
const SHARE = 'شارك'
/** add-on 0072-add157 §5: the proof of the chain (Sahih Muslim, a collection of authentic reports, the author's own
 *  grading, or «تقريب التهذيب») and the explanation from our sources, under the source line, when the card has them. */
const PROOF = 'ثبوت الإسناد'
const EXPLAIN = 'التوضيح'

/** The card in the reader's language (method 2): the labels, and this card's lines it has. */
type CardTr = { lang: string; labels: Method2Salaf['labels']; card: Method2SalafCard | null; share: string; sourceName: string }

/** The card itself, for the home page and for the widget's share link (SalafPage.tsx). `tr`: the reader's language
 *  (add-on 0072-add163 §ب); without it, the Arabic card as it always was. `page`: on the saying's own page, where the
 *  illuminated frame stands round it in a build with VITE_ART_KIT=on (ornament/ArtKit.tsx). */
export function SalafCardView({ card, onShare, onCards, tr, page = false }: { card: Card; onShare?: () => void; onCards?: () => void; tr?: CardTr | null; page?: boolean }) {
  const { lang } = useI18n()
  if (tr) return <SalafCardTr card={card} onShare={onShare} onCards={onCards} tr={tr} />
  // in the Arabic interface the volume's and the page's numbers in Arabic digits (the council of 24 Dec 2026, item 12)
  const src = lang === 'ar' ? arabicIndicIn(salafSource(card)) : salafSource(card)
  const saying = (
    <blockquote className="sl-quote" style={import.meta.env.VITE_ART_KIT === 'on' && page ? UNBOXED : undefined} cite={card.url}>
      <p className="sl-text">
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
    </blockquote>
  )
  return (
    <section className="sl-card" aria-labelledby="sl-title" data-testid="salaf-day" data-n={card.n} lang="ar" dir="rtl">
      <h2 id="sl-title" className="sl-title">
        {TITLE}
      </h2>
      <h3 className="sl-topic">{card.topic}</h3>
      {import.meta.env.VITE_ART_KIT === 'on' && page ? <ArtFrame>{saying}</ArtFrame> : saying}
      <p className="sl-sayer">{salafAttribution(card)}</p>
      <p className="sl-ref">
        {/* The book in «المكتبة» (Talal 1 Dec 10:33, item 4). */}
        <BookLink id={bookIdOfShamela(card.url)}>
          <span className="sl-source">{src}</span>
        </BookLink>
        <span aria-hidden="true">{sepOf(src)}</span>
        <a className="sl-link" href={card.url} target="_blank" rel="noopener noreferrer">
          {SHAMELA}
        </a>
      </p>
      <SalafMore card={card} />
      {onShare && (
        <p className={`sl-share${onCards ? ' has-two' : ''}`}>
          <button type="button" className="sl-share-btn" onClick={onShare} aria-haspopup="dialog" data-testid="salaf-share">
            <IcShare size={17} />
            {SHARE}
          </button>
          {/* «اصنع كروت» (add-on 0072-add30 §1). */}
          {onCards && <MakeCardsButton className="sl-share-btn" onClick={onCards} testId="salaf-cards" />}
        </p>
      )}
    </section>
  )
}

function SalafMore({ card }: { card: Card }) {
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
    <p className="sl-ref sl-more" data-testid="salaf-more">
      {proof && (
        <a className="sl-link" href={proof} target="_blank" rel="noopener noreferrer" data-testid="salaf-proof">
          {PROOF}
        </a>
      )}
      {proof && explain && <span aria-hidden="true"> · </span>}
      {explain && (
        <a className="sl-link" href={explain} onClick={(e) => (e.preventDefault(), navigate(explain))} data-testid="salaf-explain">
          {EXPLAIN}
        </a>
      )}
    </p>
  )
}

/** The card in the reader's language: its title, topic, «قال …» and source line in that language; the Arabic saying
 *  in its frame as on the Arabic card, then its meaning (HadeethEnc's human words with their source, or ours marked);
 *  a line not reviewed yet stays Arabic. */
function SalafCardTr({ card, onShare, onCards, tr }: { card: Card; onShare?: () => void; onCards?: () => void; tr: CardTr }) {
  const dir = contentDir(tr.lang)
  const c = tr.card
  const proof = salafProofUrl(card)
  const explain = salafExplainPath(card)
  const quote = salafExplainQuote(card)
  return (
    <section className="sl-card is-tr" aria-labelledby="sl-title" data-testid="salaf-day" data-n={card.n} lang={tr.lang} dir={dir}>
      <h2 id="sl-title" className="sl-title">
        {tr.labels.title}
      </h2>
      {c?.topic ? (
        <h3 className="sl-topic">{c.topic}</h3>
      ) : (
        <h3 className="sl-topic" lang="ar" dir="rtl">
          {card.topic}
        </h3>
      )}
      <blockquote className="sl-quote" cite={card.url} lang="ar" dir="rtl">
        <p className="sl-text">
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
      </blockquote>
      {c && (
        <p className="sl-tr" data-testid="salaf-tr" {...(c.human ? { 'data-human': c.human.hadith } : { 'data-machine': '' })}>
          {c.text}
          {c.human ? (
            <>
              {' '}
              <a className="sl-link sl-tr-src" href={hadithPath(c.human.hadith)} onClick={(e) => (e.preventDefault(), navigate(hadithPath(c.human!.hadith)))} data-testid="salaf-tr-source">
                {tr.sourceName}
              </a>
            </>
          ) : (
            <M2Mark />
          )}
        </p>
      )}
      {c?.sayer ? (
        <p className="sl-sayer">{c.sayer}</p>
      ) : (
        <p className="sl-sayer" lang="ar" dir="rtl">
          {salafAttribution(card)}
        </p>
      )}
      <p className="sl-ref">
        {c?.source ? (
          <span className="sl-source">{c.source}</span>
        ) : (
          <span className="sl-source" lang="ar" dir="rtl">
            {salafSource(card)}
          </span>
        )}
        <span aria-hidden="true">{sepOf(c?.source ?? '')}</span>
        <a className="sl-link" href={card.url} target="_blank" rel="noopener noreferrer">
          {tr.labels.shamela}
        </a>
      </p>
      {quote ? (
        <details className="sl-explain" data-testid="salaf-explain-quote">
          <summary className="sl-link">{tr.labels.explain}</summary>
          <p className="sl-explain-text" lang="ar" dir="rtl">
            {`قال ${quote.by}: «${quote.text}»`}{' '}
            <a className="sl-link" href={quote.url} target="_blank" rel="noopener noreferrer">
              {tr.labels.shamela}
            </a>
          </p>
          {c?.explain && (
            <p className="sl-explain-text sl-tr" data-machine="">
              {c.explain}
              <M2Mark />
            </p>
          )}
        </details>
      ) : (
        // the proof link only with its label reviewed in the language (add-on 0072-add181 §5)
        ((proof && tr.labels.proof) || explain) && (
          <p className="sl-ref sl-more" data-testid="salaf-more">
            {proof && tr.labels.proof && (
              <a className="sl-link" href={proof} target="_blank" rel="noopener noreferrer" data-testid="salaf-proof">
                {tr.labels.proof}
              </a>
            )}
            {proof && tr.labels.proof && explain && <span aria-hidden="true"> · </span>}
            {explain && (
              <a className="sl-link" href={explain} onClick={(e) => (e.preventDefault(), navigate(explain))} data-testid="salaf-explain">
                {tr.labels.explain}
              </a>
            )}
          </p>
        )
      )}
      {onShare && (
        <p className={`sl-share${onCards ? ' has-two' : ''}`}>
          <button type="button" className="sl-share-btn" onClick={onShare} aria-haspopup="dialog" data-testid="salaf-share">
            <IcShare size={17} />
            {tr.share}
          </button>
          {onCards && <MakeCardsButton className="sl-share-btn" onClick={onCards} testId="salaf-cards" />}
        </p>
      )}
    </section>
  )
}

export function SalafCard() {
  const { lang, content, t, world } = useI18n()
  const view = useCardView()
  // One date per visit of the page, as the other day cards.
  const [now] = useState(() => Date.now())
  const [day] = useState(() => salafDay(now))
  const [sharing, setSharing] = useState(false)
  const [cards, setCards] = useState(false)
  // outside Arabic, the card shows in a language whose rows are reviewed (add-on 0072-add163 §ب), in its words once read
  // in a world language (add-on 0072-add179 §1) the card of its support language, or English's where that has none, so it
  // never vanishes, with the saying in the world language under it (AnyText)
  const trLang = lang !== 'ar' && SALAF_LANGS.has(content) ? content : world && SALAF_LANGS.has('en') ? 'en' : null
  const m2 = useMethod2(trLang ?? 'ar')
  // outside Arabic, the day's card only among those whose saying has its meaning in the language (add-on 0072-add177 §2)
  const card = useMemo(
    () => (trLang ? (m2 ? salafOfDayIn((c) => !!salafIn(m2, trLang, c.n)?.card?.text?.trim(), now) : null) : salafOfDay(now)),
    [trLang, m2, now],
  )
  const inLang = trLang && card ? salafIn(m2, trLang, card.n) : null
  const deck = useMemo(() => (cards && card ? salafDeck(card, lang, TITLE) : null), [cards, card, lang])
  if (!card || !(salafShown(lang) || inLang)) return null
  // «يومك» (add-on 0072-add220 §3): the paper card folded, «من أقوال السلف · <who said it>» and its topic line, in the
  // reader's words where reviewed, else the card's Arabic; open, its top over the card as it always was.
  const mode = wModeOf(view)
  if (mode === 'folded' || mode === 'preview' || mode === 'head') {
    const topic = inLang?.card?.topic
    const sayer = inLang?.card?.sayer
    return (
      <CardButton mode={mode} className="wc-text wc-salafcard" testId="wc-salaf" part={mode === 'head' ? 'top' : 'whole'}>
        <span className="wc-row">
          <span className="wc-headrow" style={{ flex: 1, minWidth: 0, justifyContent: 'flex-start', display: 'block' }}>
            <span className="wc-h">{inLang ? inLang.labels.title : TITLE}</span>
            <span className="wc-h" aria-hidden="true">{' · '}</span>
            <span className="wc-meta" lang={sayer ? trLang! : 'ar'} dir={sayer ? undefined : 'rtl'}>
              {sayer ?? card.sayer}
            </span>
            {mode !== 'head' && (
              <span className="wc-topic" lang={topic ? trLang! : 'ar'} dir={topic ? undefined : 'rtl'} data-testid="wc-salaf-topic">
                {topic ?? card.topic}
              </span>
            )}
          </span>
          <OpenMark up={mode === 'head'} />
        </span>
      </CardButton>
    )
  }
  const tr: CardTr | null = inLang ? { lang: trLang!, labels: inLang.labels, card: inLang.card, share: t.share, sourceName: HADITH[lang].sourceName } : null
  return (
    <>
      <SalafCardView card={card} onShare={() => setSharing(true)} onCards={() => setCards(true)} tr={tr} />
      {/* the scholar's words in the world language, by method 2, marked, the Arabic above (add-on 0072-add179 §1) */}
      {world && <AnyText kind="salaf" id={String(card.n)} />}
      <OnceOpened open={sharing}>
        <SalafShareSheet open={sharing} onClose={() => setSharing(false)} card={card} day={day} />
      </OnceOpened>
      <CardsSheet open={cards} onClose={() => setCards(false)} deck={deck} />
    </>
  )
}
