// «حبر»'s quiet controls (design-system-ink.md §4 «الرابط النصي: خط رفيع تحته»; the approved boards): a text link or a text
// button with a hairline under its words, the round check of a list's row, and the privacy line that ends a page. Each is
// 44 to the finger; none holds a word of its own.
import type { MouseEvent, ReactNode } from 'react'
import { InkLock, InkTick } from './icons'
import './kit.css'

type LinkProps = { children: ReactNode; /** Before the words: a line icon. */ icon?: ReactNode; href?: string; onClick?: (e: MouseEvent) => void; testId?: string; pressed?: boolean; label?: string; external?: boolean; hrefLang?: string; rel?: string; busy?: boolean; expanded?: boolean; popup?: 'dialog' }
/** A link where it has an `href`, else a button. */
export function InkLink({ children, icon, href, onClick, testId, pressed, label, external, hrefLang, rel, busy, expanded, popup }: LinkProps) {
  const body = (
    <>
      {icon}
      <span className="ik-link-t">{children}</span>
    </>
  )
  return href ? (
    <a className="ik-link ik-tap" href={href} hrefLang={hrefLang} onClick={onClick} aria-label={label} data-testid={testId} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : { rel })}>
      {body}
    </a>
  ) : (
    <button type="button" className="ik-link ik-tap" onClick={onClick} aria-pressed={pressed} aria-busy={busy} aria-expanded={expanded} aria-haspopup={popup} aria-label={label} data-testid={testId}>
      {body}
    </button>
  )
}

/** Done, or not yet: the ink's disc with its tick, or an empty ring. */
export const InkCheck = ({ on, label, onClick, testId }: { on: boolean; label: string; onClick: () => void; testId?: string }) => (
  <button type="button" role="checkbox" aria-checked={on} aria-label={label} className={`ik-check ik-tap${on ? ' is-on' : ''}`} onClick={onClick} data-testid={testId}>
    <span className="ik-check-o">{on && <InkTick size={13} w={2.2} />}</span>
  </button>
)

/** The privacy line at a page's end, its lock before it. */
export const InkPrivacy = ({ children }: { children: ReactNode }) => (
  <p className="ik-priv">
    <InkLock />
    <span>{children}</span>
  </p>
)
