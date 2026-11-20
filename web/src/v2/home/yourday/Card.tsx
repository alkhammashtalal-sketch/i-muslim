// The compact card of «يومك» (add-on 0072-add161 §2, board H2): ivory, a lazward seal with a gold ring, one title, one
// line (and a quieter one), a calm arrow, and a small eight-point star in the corner. A section asks useCardView()
// whether it is drawn compact; outside «يومك» (or expanded) it draws itself as it always did.
// Add-on 0072-add177 §0 (Talal, 15 November 20:44): a card that opens in place is one line, its title and a short
// glimpse of what it shows (glimpse.ts), and it is the card's header: a button with aria-expanded (the screen reader
// says the state in its own voice) and aria-controls on the card's body; a tap opens the card under it, a second folds
// it, the focus staying on it.
import { createContext, useContext, type MouseEvent, type ReactNode } from 'react'
import { langDir, langTag } from '../../../../../shared/langs'
import { IcChevron } from '../../daily/icons'
import { openToday } from '../../daily/Screen'
import { IcUp } from '../../daily/shortcuts/icons'
import { navigate } from '../../../quran/route'
import type { CardId } from './model'
import { glimpse, glimpseRoom } from './glimpse'

/** `open`: a tap on the compact card (opens it in place, or folds it when `expanded`); `expanded`: the header of a card
 *  opened in place (its body drawn under it). */
export type CardView = { id: CardId; compact: boolean; open: () => void; preview?: boolean; expanded?: boolean; controls?: string }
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
  /** What a screen reader says in place of the line (the ayah's reference: the ayah's words are not read by the
   *  machine voice, CLAUDE.md §11); the line is then hidden from it. */
  lineSay?: string
  /** The text whose first words are the line of a folded card that opens in place (glimpse.ts), as many as fit beside
   *  the title on one line. */
  glimpseOf?: string
  /** The line's language when it is neither the interface's nor Arabic (HadeethEnc's translation of the hadith). */
  lineLang?: string
  /** A row of its own under the line of a card that opens in place (the qudsi card's count, grade and takhrij,
   *  add-on 0072-add225 §1); `sub` stays the link cards' quieter line. */
  under?: ReactNode
  /** A seal of another shape than the one disc (the three overlapping discs of «شاركهم الأجر», add-on 0072-add179 §2). */
  sealClass?: string
}

export function CompactCard({ seal, title, line, lineAr, sub, subAr, href, daily = true, large, testId, still, lineSay, glimpseOf, lineLang, sealClass, under }: Props) {
  const view = useCardView()
  // A card that opens in place (not a link, not still): one line, the header of the card (add-on 0072-add177 §0).
  if (!href && !still)
    return <HeaderCard seal={seal} title={title} line={glimpseOf ? glimpse(glimpseOf, glimpseRoom(title)) : line} lineAr={lineAr} lineLang={lineLang} lineSay={lineSay} under={under} large={large} testId={testId} view={view} sealClass={sealClass} />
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
  const go = (e: MouseEvent) => {
    e.preventDefault()
    if (view?.preview || !href) return
    if (daily) openToday(href)
    else navigate(href)
  }
  return (
    <a className={cls} href={href} onClick={go} data-testid={testId}>
      {body}
    </a>
  )
}



/** The one-line header of a card that opens in place: the title and the glimpse on one line (wrapping only when the
 *  reader's text size needs it), and the arrow that turns. */
function HeaderCard({ seal, title, line, lineAr, lineLang, lineSay, under, large, testId, view, sealClass }: Pick<Props, 'seal' | 'title' | 'line' | 'lineAr' | 'lineLang' | 'lineSay' | 'under' | 'large' | 'testId' | 'sealClass'> & { view: CardView | null }) {
  const expanded = !!view?.expanded
  const lg = lineAr ? 'ar' : lineLang
  return (
    <button
      type="button"
      className={`yd-kc is-line${large ? ' is-large' : ''}`}
      aria-expanded={expanded}
      aria-controls={view?.controls}
      data-state={expanded ? 'open' : 'folded'}
      onClick={() => view?.open()}
      data-testid={testId}
      data-yd-head=""
    >
      <span className={sealClass ? `yd-seal ${sealClass}` : 'yd-seal'} aria-hidden="true">
        {seal}
      </span>
      <span className="yd-tx">
        <span className="yd-k1">{title}</span>
        {line != null && line !== '' && (
          <span className={`yd-k2${lineAr ? ' is-ar' : ''}`} lang={lg ? langTag(lg) : undefined} dir={lg ? langDir(lg) : undefined} aria-hidden={lineSay ? true : undefined}>
            {line}
          </span>
        )}
        {lineSay && <span className="sr-only">{lineSay}</span>}
        {/* a row of its own under the line (the qudsi card's count, grade and takhrij, add-on 0072-add225 §1) */}
        {under != null && under !== '' && <span className="yd-k3 yd-k3-row">{under}</span>}
      </span>
      <span className="yd-go yd-turn" aria-hidden="true">
        <IcUp />
      </span>
      <span className="yd-corner" aria-hidden="true">
        <Star8 />
      </span>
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
