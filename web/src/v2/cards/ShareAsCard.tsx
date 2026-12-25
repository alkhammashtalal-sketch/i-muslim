// «شارك كبطاقة» for the pages that show a text of ours and had no cards (all-pages-1224 §3): the one button
// (./MakeCardsButton.tsx) and the builder's sheet, loaded when first opened (./LazyCardsSheet.tsx). The set is made at
// the tap, its code (./decks.ts) read only then, so a page carries the button alone. A set that cannot be made (a text
// that did not arrive) closes the sheet and says so in one line.
import { useCallback, useState, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { TOOLS } from '../daily/strings-tools'
import { CardsSheet } from './LazyCardsSheet'
import { MakeCardsButton } from './MakeCardsButton'
import type { Deck } from './model'

/** The sheet apart from its button, for a page whose text turns under the finger (the sheet stands outside it). */
export function useShareCards(): { share: (make: () => Promise<Deck | null>) => void; open: boolean; failed: boolean; sheet: ReactNode } {
  const [deck, setDeck] = useState<Promise<Deck | null> | null>(null)
  const [seen, setSeen] = useState(false)
  const [failed, setFailed] = useState(false)
  const share = useCallback((make: () => Promise<Deck | null>) => {
    setFailed(false)
    setSeen(true)
    const p = make().catch(() => null)
    setDeck(p)
    void p.then((d) => {
      if (d) return
      setDeck((cur) => (cur === p ? null : cur))
      setFailed(true)
    })
  }, [])
  // mounted once first asked for, then kept (as LazyCardsSheet's own OnceOpened): a page of many adhkar draws its buttons
  // alone, with no portal for each
  return { share, open: !!deck, failed, sheet: seen ? <CardsSheet open={!!deck} onClose={() => setDeck(null)} deck={deck} /> : null }
}

/** The line when the set's text did not arrive. */
export function ShareFailed({ show }: { show: boolean }) {
  const { lang } = useI18n()
  return show ? (
    <p className="small" role="status">
      {TOOLS[lang].failed}
    </p>
  ) : null
}

/** The button in its row, and its sheet. `of`: what it shares, for a screen reader (MakeCardsButton.tsx). */
export function ShareAsCard({ make, testId = 'share-card', className, of }: { make: () => Promise<Deck | null>; testId?: string; className?: string; of?: string }) {
  const { share, failed, sheet } = useShareCards()
  return (
    <>
      <div className="cd-make-row">
        <MakeCardsButton onClick={() => share(make)} testId={testId} {...(className ? { className } : {})} {...(of ? { of } : {})} />
        <ShareFailed show={failed} />
      </div>
      {sheet}
    </>
  )
}
