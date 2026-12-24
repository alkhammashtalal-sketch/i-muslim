// «اصنع كروت»'s button under a text (add-on 0072-add30 §1), on its own so the pages that show it (the home's name and
// salaf cards among them) do not read the builder sheet's drawing code at start: the sheet loads when first opened
// (./LazyCardsSheet.tsx; add-on 0072-add160 §ب12, docs/PERFORMANCE.md).
import { useI18n } from '../../i18n'
import { cardsStrings } from './strings'
import './cards.css'

/** Two cards one behind the other. */
export const IcCards = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <rect x="7" y="3.5" width="13" height="15" rx="2.2" />
    <path d="M4 7.5v11a2 2 0 0 0 2 2h9" />
  </svg>
)

/** The button under a text: «اصنع كروت». `of`: the text it shares, said after its words to a screen reader. */
export function MakeCardsButton({ onClick, className = 'cd-make', testId = 'make-cards', of }: { onClick: () => void; className?: string; testId?: string; of?: string }) {
  const { lang } = useI18n()
  const s = cardsStrings(lang)
  return (
    <button type="button" className={className} onClick={onClick} aria-haspopup="dialog" {...(of ? { 'aria-label': `${s.make}: ${of}` } : {})} data-testid={testId}>
      <IcCards />
      <span>{s.make}</span>
    </button>
  )
}
