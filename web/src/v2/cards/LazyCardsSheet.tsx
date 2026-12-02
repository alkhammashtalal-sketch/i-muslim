// «اصنع كروت»'s builder sheet (./CardsSheet.tsx), loaded when first opened (add-on 0072-add160 §ب12,
// docs/PERFORMANCE.md): its twenty designs, their kits and the drawing code (./draw.ts) leave the first screen. Mounted
// once `open` is first true, then kept mounted, so it opens, closes and keeps its choices as it did (lazy-screens.tsx).
//
// Put in the page's <body>, not where its button is (add-on 0072-add273 §4): on a name's page it sat inside the page the
// finger turns (paging/usePageTurn.ts on .nd-page, .pg-view's touch-action: pan-y). Every move across in the sheet went
// up to that page: the designs' row could not be scrolled (lockAcross cancelled the move), and a move along it turned
// the name behind the sheet, so its set, its count and its pictures changed under the person (1.3.1, Talal's recording
// of 2 December 15:37: 8, 16, 0, 100 cards, the designs' pictures empty). In the body the sheet's touches are its own.
import { lazy, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { OnceOpened, whenOnline } from '../../lazy-screens'

const Sheet = lazy(whenOnline(() => import('./CardsSheet').then((m) => ({ default: m.CardsSheet }))))

export function CardsSheet(props: ComponentProps<typeof Sheet>) {
  return createPortal(
    <OnceOpened open={props.open}>
      <Sheet {...props} />
    </OnceOpened>,
    document.body,
  )
}
