// «شاركهم الأجر» (add-on 0072-add179 §2, Talal 17 November 10:42): a card of «يومك», shown after the day's texts.
// - Three overlapping discs, lapis with a gold ring like the seal of every card of «يومك», each holding one of the
//   daily boards' own drawings as they are (no figures): the mushaf on its stand, the mosque and the misbaha.
// - «شاركهم الأجر», and under it «شارك الخير مع من تحب».
// - «شارك تطبيق مسلم»: the invitation and the store's link through the system's share sheet (native/share.ts
//   shareApp), copied where a browser has none. «شارك العلم»: the builder of share cards (../../cards/CardsSheet.tsx)
//   with the day's ayah, the first of «يومك»'s texts, as its panel in the reader makes it (decks.ts ayahDeck).
// - Folded like every card (add-on 0072-add177 §0): its header is the discs, the title and the line under it; opened
//   (or expanded by the reader) the discs slide into their places, 180 ms, none with reduced motion (share-ajr.css).
import { useId, useMemo, useState } from 'react'
import { useI18n } from '../../../i18n'
import { shareApp } from '../../../native/share'
import { getAyah } from '../../../quran/api'
import { CardsSheet } from '../../cards/LazyCardsSheet'
import { IcCards } from '../../cards/MakeCardsButton'
import type { Deck } from '../../cards/model'
import { cardsStrings } from '../../cards/strings'
import { IcMosque, IcTasbih } from '../../daily/icons'
import { IcMushafStand } from '../../daily/shortcuts/icons'
import { dailyAyah } from '../daily-ayah'
import { CompactCard, isCompact, useCardView } from './Card'
import { HOME_CARDS } from './strings'
import './share-ajr.css'

/** The three discs (decorative: the words beside them say what the card is). */
const Discs = () => (
  <>
    <span className="sa-disc">
      <IcMushafStand />
    </span>
    <span className="sa-disc">
      <IcMosque />
    </span>
    <span className="sa-disc">
      <IcTasbih />
    </span>
  </>
)

/** The share sheet's arrow out of a tray, as on the hadith page. */
const IcShare = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 3v12" />
    <path d="m7.5 7.5 4.5-4.5 4.5 4.5" />
    <path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
  </svg>
)

/** The day's ayah as the builder's set: the same ayah, in the same language, as «آية اليوم» above (getAyah keeps it
 *  once read); the deck's code is read only now. null when the ayah cannot be read (no connection): nothing to make. */
async function dayAyahDeck(lang: string, content: string): Promise<Deck | null> {
  const day = dailyAyah()
  if (!day) return null
  try {
    const [p, { ayahDeck }] = await Promise.all([getAyah(day.sura, day.aya, content), import('../../cards/decks')])
    return p ? ayahDeck(p, lang) : null
  } catch {
    return null
  }
}

export function ShareAjrCard() {
  const { lang, content } = useI18n()
  const H = HOME_CARDS[lang]
  const view = useCardView()
  const titleId = useId()
  const [cards, setCards] = useState(false)
  const [said, setSaid] = useState('')
  const deck = useMemo(() => (cards ? dayAyahDeck(lang, content) : null), [cards, lang, content])
  if (isCompact(view)) return <CompactCard seal={<Discs />} sealClass="sa-discs" title={H.shareTitle} line={H.shareSub} testId="yd-shareAjr" />
  const onApp = async () => {
    const { shared, text } = await shareApp(H.shareApp, H.shareInvite)
    if (shared === 'shared') return
    try {
      await navigator.clipboard.writeText(text)
      setSaid(H.copied)
      setTimeout(() => setSaid(''), 2500)
    } catch {
      // the clipboard refused: nothing more to do
    }
  }
  return (
    <article className="sa-card" aria-labelledby={titleId} data-testid="share-ajr">
      <span className="sa-discs" aria-hidden="true">
        <Discs />
      </span>
      <div className="sa-head">
        <h2 className="sa-title" id={titleId}>
          {H.shareTitle}
        </h2>
        <p className="sa-sub">{H.shareSub}</p>
      </div>
      <div className="sa-actions">
        <button type="button" className="yd-btn is-primary" onClick={() => void onApp()} data-testid="share-app">
          <IcShare />
          <span>{H.shareApp}</span>
        </button>
        <button type="button" className="yd-btn" onClick={() => setCards(true)} aria-haspopup="dialog" data-testid="share-knowledge">
          <IcCards />
          <span>{cardsStrings(lang).make}</span>
        </button>
      </div>
      <p className="sa-said" aria-live="polite" data-testid="share-app-said">
        {said}
      </p>
      <CardsSheet open={cards} onClose={() => setCards(false)} deck={deck} />
    </article>
  )
}
