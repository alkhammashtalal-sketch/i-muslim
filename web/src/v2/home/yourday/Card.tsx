// The compact card of «يومك» (add-on 0072-add161 §2, board H2): ivory, a lazward seal with a gold ring, one title, one
// line (and a quieter one), a calm arrow, and a small eight-point star in the corner. A section asks useCardView()
// whether it is drawn compact; outside «يومك» (or expanded) it draws itself as it always did.
import { createContext, useContext, type MouseEvent, type ReactNode } from 'react'
import { IcChevron } from '../../daily/icons'
import { openToday } from '../../daily/Screen'
import { navigate } from '../../../quran/route'
import type { CardId } from './model'

export type CardView = { id: CardId; compact: boolean; open: () => void; preview?: boolean }
export const CardViewCtx = createContext<CardView | null>(null)
/** null: not inside «يومك»'s cards (the section draws itself as before). */
export const useCardView = () => useContext(CardViewCtx)
export const isCompact = (v: CardView | null) => !!v?.compact

/** The small eight-point star (two squares), decorative. */
export const Star8 = ({ size = 12 }: { size?: number }) => (
  <svg className="yd-star" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false">
    <rect x="5" y="5" width="14" height="14" />
    <rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)" />
  </svg>
)

type Props = {
  seal: ReactNode
  title: string
  line?: ReactNode
  /** The line is Arabic text from the sources (Amiri, right to left in every interface language). */
  lineAr?: boolean
  sub?: ReactNode
  subAr?: boolean
  /** A tool card's page: the card is a link to it. Without it the card opens in place. */
  href?: string
  /** The page is one of the daily screens (openToday) rather than a route of the app (navigate). */
  daily?: boolean
  large?: boolean
  testId?: string
  /** A card with a link of its own inside (the weather's credit): an article, not a control. */
  still?: boolean
}

export function CompactCard({ seal, title, line, lineAr, sub, subAr, href, daily = true, large, testId, still }: Props) {
  const view = useCardView()
  const cls = `yd-kc${large ? ' is-large' : ''}`
  const body = (
    <>
      <span className="yd-seal" aria-hidden="true">
        {seal}
      </span>
      <span className="yd-tx">
        <span className="yd-k1">{title}</span>
        {line != null && line !== '' && (
          <span className={`yd-k2${lineAr ? ' is-ar' : ''}`} lang={lineAr ? 'ar' : undefined} dir={lineAr ? 'rtl' : undefined}>
            {line}
          </span>
        )}
        {sub != null && sub !== '' && (
          <span className="yd-k3" lang={subAr ? 'ar' : undefined} dir={subAr ? 'rtl' : undefined}>
            {sub}
          </span>
        )}
      </span>
      {!still && (
        <span className="yd-go" aria-hidden="true">
          <IcChevron size={18} />
        </span>
      )}
      <span className="yd-corner" aria-hidden="true">
        <Star8 />
      </span>
    </>
  )
  if (still)
    return (
      <div className={cls} data-testid={testId}>
        {body}
      </div>
    )
  if (href) {
    const go = (e: MouseEvent) => {
      e.preventDefault()
      if (view?.preview) return
      if (daily) openToday(href)
      else navigate(href)
    }
    return (
      <a className={cls} href={href} onClick={go} data-testid={testId}>
        {body}
      </a>
    )
  }
  return (
    <button type="button" className={cls} aria-expanded="false" onClick={() => view?.open()} data-testid={testId}>
      {body}
    </button>
  )
}

const Svg = ({ children }: { children: ReactNode }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)
/** The seals' drawings (no figures). */
export const SealBook = () => (
  <Svg>
    <path d="M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5Z" />
    <path d="M12 6.5V19" />
  </Svg>
)
export const SealQuote = () => (
  <Svg>
    <path d="M10 8.5c-2.6.6-4 2.4-4 5.2V17h4v-4H7.6c.2-1.5 1.1-2.4 2.4-2.8z" />
    <path d="M18 8.5c-2.6.6-4 2.4-4 5.2V17h4v-4h-2.4c.2-1.5 1.1-2.4 2.4-2.8z" />
  </Svg>
)
export const SealShamsa = () => (
  <Svg>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.1 2.1M15.9 15.9 18 18M6 18l2.1-2.1M15.9 8.1 18 6" />
  </Svg>
)
export const SealGrid = () => (
  <Svg>
    <rect x="4.5" y="4.5" width="6" height="6" rx="1.5" />
    <rect x="13.5" y="4.5" width="6" height="6" rx="1.5" />
    <rect x="4.5" y="13.5" width="6" height="6" rx="1.5" />
    <rect x="13.5" y="13.5" width="6" height="6" rx="1.5" />
  </Svg>
)
export const SealWeather = () => (
  <Svg>
    <circle cx="9" cy="9" r="3" />
    <path d="M9 3v1.2M3 9h1.2M4.8 4.8l.9.9M13.2 4.8l-.9.9" />
    <path d="M8.5 19h9a3 3 0 0 0 0-6 4.5 4.5 0 0 0-8.4 1.2A2.4 2.4 0 0 0 8.5 19Z" />
  </Svg>
)
export const SealMoon = () => (
  <Svg>
    <path d="M18.5 15.2A7.5 7.5 0 0 1 8.8 5.5 7.5 7.5 0 1 0 18.5 15.2Z" />
  </Svg>
)
