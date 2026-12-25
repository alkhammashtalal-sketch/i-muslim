// /today/salaf/<n>/share: the widget «من أقوال السلف»'s «شارك» (imuslim://today/salaf/<n>/share, add-on 0072-add10 §2):
// the saying's card with its share image already open. /today/salaf/<n>: the same card without it (a «قصة وفائدة»
// notification's tap, add-on 0072-add246 §4.3). The card is Arabic, as on the home page; the widget that links
// here says «بالعربية» in its gallery. A number not in the list (one since taken out of it) shows the day's saying,
// never a lone link on an empty page (final-review-1224 أ4.5), and does not open the share image: it was asked for
// another saying.
import { lazy, Suspense, useMemo, useState } from 'react'
import { langMeta, useI18n } from '../../../i18n'
import { quoteNote } from '../arabic-marks'
import { Screen } from '../Screen'
import { SALAF_CARDS, salafDay, salafOfDay } from './salaf-model'
import { SalafCardView } from './SalafCard'
import { SALAF_TITLE, SalafShareSheet } from './SalafShare'
import { CardsSheet } from '../../cards/LazyCardsSheet'
import { salafDeck } from '../../cards/decks'
import { InStyle } from '../../in-style'

// The premium design (relay/w1/topics/empty-screens-premium.md B9 item 1), in a build with VITE_POLISH_EMPTY=on only:
// the day's saying and the whole list, also where the path names no saying (polish/empty/SalafPremium.tsx). Off, the
// branch is dead code and its chunk is not in the build (as VITE_POLISH_G1, polish/flag.ts).
const Premium = import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../polish/empty/SalafPremium')) : null
// The same page in «حبر» (theme/salaf/SalafInk.tsx, the approved board all-pages-1224/screens/salaf.png), beside it in a build
// with VITE_THEME_INK=on as well; in any other it is null (v2/in-style.tsx).
const SalafInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../../theme/salaf/SalafInk')) : null

export const salafOfPath = (path: string) => {
  const m = path.match(/^\/today\/salaf\/(\d{1,3})(?:\/share)?\/?$/)
  return m ? (SALAF_CARDS.find((c) => c.n === Number(m[1])) ?? null) : null
}

export function SalafPage() {
  if (import.meta.env.VITE_POLISH_EMPTY === 'on' && Premium) {
    const page = (
      <Suspense fallback={null}>
        <Premium />
      </Suspense>
    )
    return SalafInk ? <InStyle ink={<SalafInk />} ornate={page} /> : page
  }
  return <SalafPageBefore />
}

function SalafPageBefore() {
  const [named] = useState(() => salafOfPath(location.pathname))
  const [card] = useState(() => named ?? salafOfDay())
  // The date goes on the image only when it is this Riyadh day's saying.
  const [day] = useState(() => (card && salafOfDay()?.n === card.n ? salafDay() : null))
  const [sharing, setSharing] = useState(() => !!named && /\/share\/?$/.test(location.pathname))
  const [cards, setCards] = useState(false)
  const { lang } = useI18n()
  // Outside Arabic (the widget's «شارك» from any interface): «النص بالعربية» above the card, which stays Arabic, never
  // translated (add-on 0072-add23 §4.7–§4.8).
  const note = quoteNote(lang)
  const deck = useMemo(() => (cards && card ? salafDeck(card, lang, SALAF_TITLE) : null), [cards, card, lang])
  return (
    <Screen title={SALAF_TITLE}>
      {card && note ? (
        <p className="tool-note" lang={lang} dir={langMeta(lang).dir} data-testid="salaf-in-arabic">
          {note}
        </p>
      ) : null}
      {card ? (
        <div lang="ar" dir="rtl" data-testid="salaf-page">
          <SalafCardView page card={card} onShare={() => setSharing(true)} onCards={() => setCards(true)} />
          <SalafShareSheet open={sharing} onClose={() => setSharing(false)} card={card} day={day} />
          <CardsSheet open={cards} onClose={() => setCards(false)} deck={deck} />
        </div>
      ) : (
        <p className="tool-note">
          <a className="text-link" href="/">
            {SALAF_TITLE}
          </a>
        </p>
      )}
    </Screen>
  )
}
