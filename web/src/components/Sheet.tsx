import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type SyntheticEvent } from 'react'
import { useI18n } from '../i18n'
import { IconClose } from './Icons'
import { Tashjir } from './Ornaments'

type Props = { open: boolean; onClose: () => void; title: string; /** A small line under the title. */ sub?: string; children: ReactNode }

/** Stops a React event at the sheet: React passes a portal's and a dialog's events up its own tree, not the page's. */
export const stopUp = (e: SyntheticEvent) => e.stopPropagation()

export function Sheet({ open, onClose, title, sub, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { t } = useI18n()

  const openRef = useRef(open)

  const show = () => {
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
  }
  useEffect(show, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  // One that leaves the page with its owner while it is open (the ayah's panel) is closed first: the browser gives the
  // focus back to what had it as a dialog closes, and to nothing as an open one is removed. A page hidden while a late part
  // of it comes (Suspense) is undone so too, and then done again, its layout effects alone: the sheet is opened again here,
  // or it stayed closed for good and its owner still took it for open (a goal's first adhkar reminder, turned on in it).
  const undone = useRef(false)
  useLayoutEffect(() => {
    const d = ref.current
    if (undone.current) show()
    return () => {
      undone.current = true
      openRef.current = false
      if (d?.open) d.close()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <dialog
      ref={ref}
      className="sheet"
      tabIndex={-1}
      aria-labelledby={titleId}
      onClose={(e) => {
        // only user-initiated closes (Esc) should report back; programmatic closes already updated state. A sheet opened
        // from inside this one closes alone (React passes a nested dialog's close event up the tree). The browser tells of
        // a close a moment after it: told of a dialog that has been opened again since, it is nobody's (the development
        // server's StrictMode closes and opens a sheet that comes to the page already open, the clean-up above).
        if (e.target === ref.current && openRef.current && !ref.current.open) onClose()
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
          <div className="sheet-body">{children}</div>
        </>
      )}
    </dialog>
  )
}
