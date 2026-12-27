import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type SyntheticEvent } from 'react'
import { useI18n } from '../i18n'
import { InSheet } from '../v2/in-style'
import { IconClose } from './Icons'
import { Tashjir } from './Ornaments'

type Props = { open: boolean; onClose: () => void; title: string; /** A small line under the title. */ sub?: string; children: ReactNode }

/** Stops a React event at the sheet: React passes a portal's and a dialog's events up its own tree, not the page's. */
export const stopUp = (e: SyntheticEvent) => e.stopPropagation()

/** The focus came by a key, as the browser rings it. An engine without `:focus-visible` (Chrome before 86: Android 10's own web view;
 *  WebKit before 15.4) throws at the selector: no ring there, and no key. */
export function ringed(el: Element): boolean {
  try {
    return el.matches(':focus-visible')
  } catch {
    return false
  }
}

/** What a sheet is opened from, where it has the focus with no ring: a finger's press, not a key's. */
function pressed(): HTMLElement | null {
  const el = document.activeElement as HTMLElement | null
  try {
    return el && (el.style.outlineStyle === 'none' || !el.matches(':focus-visible')) ? el : null
  } catch {
    return null // (an engine without `:focus-visible` draws no ring)
  }
}
/** The browser gives it the focus back as the sheet closes, and WebKit then rings it as if a key had: on the iPhone a ring stayed round
 *  the ayah's end pressed in a page of the mushaf. It has none until the focus leaves it. */
function unringed(el: HTMLElement | null) {
  if (!el || document.activeElement !== el) return
  el.style.outlineStyle = 'none'
  el.addEventListener('blur', () => (el.style.outlineStyle = ''), { once: true })
}

export function Sheet({ open, onClose, title, sub, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { t } = useI18n()

  const openRef = useRef(open)
  const from = useRef<HTMLElement | null>(null)

  const show = () => {
    openRef.current = open
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      from.current = pressed()
      d.showModal()
      // The sheet itself takes the focus, not its first button (0058 §2): WebKit draws a focus-visible ring around a
      // button focused on opening, even after a tap. The modal dialog keeps the focus inside it, and Tab reaches «×»,
      // whose ring then shows; a screen reader reads the sheet by its title.
      d.focus({ preventScroll: true })
    }
    if (!open && d.open) d.close()
    if (!open) unringed(from.current)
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
      unringed(from.current)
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
          {/* the same element, which in «حبر» centres its framed words by their ink and frames its ayah */}
          {import.meta.env.VITE_THEME_INK === 'on' ? <InSheet>{children}</InSheet> : <div className="sheet-body">{children}</div>}
        </>
      )}
    </dialog>
  )
}
