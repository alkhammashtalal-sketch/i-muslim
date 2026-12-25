import { useEffect, useId, useRef, type ReactNode, type SyntheticEvent } from 'react'
import { useI18n } from '../i18n'
import { useInkSheet } from '../v2/in-style'
import { IconClose } from './Icons'
import { Tashjir } from './Ornaments'

type Props = { open: boolean; onClose: () => void; title: string; /** A small line under the title. */ sub?: string; children: ReactNode }

/** Stops a React event at the sheet: React passes a portal's and a dialog's events up its own tree, not the page's. */
export const stopUp = (e: SyntheticEvent) => e.stopPropagation()

export function Sheet({ open, onClose, title, sub, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { t } = useI18n()

  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const inked = import.meta.env.VITE_THEME_INK === 'on' ? useInkSheet() : undefined

  const openRef = useRef(open)

  useEffect(() => {
    openRef.current = open
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      // The sheet itself takes the focus, not its first button (0058 §2): WebKit draws a focus-visible ring around a
      // button focused on opening, even after a tap. The modal dialog keeps the focus inside it, and Tab reaches «×»,
      // whose ring then shows; a screen reader reads the sheet by its title.
      d.focus({ preventScroll: true })
    }
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="sheet"
      tabIndex={-1}
      aria-labelledby={titleId}
      onClose={(e) => {
        // only user-initiated closes (Esc) should report back; programmatic closes already updated state. A sheet opened
        // from inside this one closes alone (React passes a nested dialog's close event up the tree).
        if (e.target === ref.current && openRef.current) onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      // Its touches are its own (Talal 2 December 18:55, add-on 0072-add273 §4): a sheet's moves never pass up React's tree
      // to a page that turns under it (a page's own touch handlers, as «أذكار المواقف»'s), the sheet a portal or not.
      onTouchStart={stopUp}
      onTouchMove={stopUp}
      onTouchEnd={stopUp}
      onPointerDown={stopUp}
      onPointerMove={stopUp}
      onPointerUp={stopUp}
    >
      {open && (
        <>
          <Tashjir />
          <div className="sheet-head">
            <div className="sheet-title">
              <h2 id={titleId}>{title}</h2>
              {sub && <p className="sheet-sub">{sub}</p>}
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label={t.close}>
              <IconClose />
            </button>
          </div>
          {import.meta.env.VITE_THEME_INK === 'on' ? (
            <div className="sheet-body" ref={inked}>
              {children}
            </div>
          ) : (
            <div className="sheet-body">{children}</div>
          )}
        </>
      )}
    </dialog>
  )
}
