// The status area while the keyboard is up (CLAUDE.md §8 «حتى لا يتكرر» 4; found on «اسأل», ask-tabbar-fix-140,
// relay/w1/0072-review-queue/ask-tabbar-fix-140/base-ramadan-148-dc4b5647c/kb-se-en-day-largest-typed-sim.png).
// The app's shell is a column as high as the screen (app.css .column, 100dvh) whose pages scroll inside it, so nothing
// of a page ever passes under the clock: the column's top room (the safe area) keeps the page's paper or sky. On the
// iPhone the keyboard does not shorten that column (100dvh stays the screen's height while the web view's window and its
// visual viewport shrink to what the keyboard leaves), so to show the field WKWebView scrolls the whole document up
// (304 px on the SE), the column's top room with it, and the page's text ran under the clock with no fade.
// Here, while a field in the column's flow is being typed in and the keyboard has shortened the visual viewport, the
// column is made as high as what is left (its own style; html[data-kb] marks it) and the document is held at its top: the
// page scrolls in its own scroller, as with the keyboard down, and the status area stays the page's own. Nothing else
// changes: with the keyboard down the attribute is never set (the first screen and every layout as before), Android's
// web view (which resizes itself) never shortens the visual viewport under the window, and a field in a sheet or
// anything fixed keeps the system's own lift (its box would otherwise stay under the keyboard).

/** How much shorter than the column the visual viewport must be to count as the keyboard (the toolbar is less). */
const KEYBOARD_PX = 120
/** More end room than this on a page is the floating bar's. */
const BAR_ROOM_PX = 60
/** Between the field and the keyboard. */
const EDGE_PX = 12

const typing = (el: Element | null): el is HTMLElement => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !/^(button|checkbox|radio|range|submit|reset|file|color|image|hidden)$/.test(el.type)) || (el instanceof HTMLElement && el.isContentEditable)

/** In the column's flow: inside .column, with no fixed ancestor (a sheet, a dialog, a bar) on the way. */
export function inColumnFlow(el: HTMLElement): boolean {
  if (!el.closest('.column')) return false
  for (let e: HTMLElement | null = el; e && !e.classList.contains('column'); e = e.parentElement) if (getComputedStyle(e).position === 'fixed') return false
  return true
}

export function watchKeyboardViewport(win: Window = window): () => void {
  const vv = win.visualViewport
  if (!vv) return () => {}
  const root = win.document.documentElement
  /** The column held, while the keyboard is up; null with it down. */
  let col: HTMLElement | null = null
  let h = -1
  /** The field's page while its end room is cut (below). */
  let page: HTMLElement | null = null
  /** The column's own height with the keyboard down (100dvh): the web view's window shrinks with the keyboard on the
   *  iPhone (innerHeight with it, measured in the simulator: 363 of the SE's 667, lifted by 304), the column does not. */
  let full = 0
  /** The page's end room for the floating bar (v2-shell.css, about 104 px) is empty over the keyboard, which covers the
   *  bar: cut to EDGE_PX while typing, so a short screen keeps its field in sight (the reciters' search on the SE). */
  const cut = (el: HTMLElement) => {
    const p = el.closest<HTMLElement>('.scroll')
    if (p === page) return
    page?.style.removeProperty('padding-bottom')
    page = p && parseFloat(getComputedStyle(p).paddingBottom) > BAR_ROOM_PX ? p : null
    page?.style.setProperty('padding-bottom', `${EDGE_PX}px`)
  }
  /** The field just over the keyboard, whole: at the end of its scroller, as a sticky head may cover the top. */
  const show = (el: HTMLElement) =>
    void win.requestAnimationFrame(() => {
      el.style.setProperty('scroll-margin-bottom', `${EDGE_PX}px`)
      el.scrollIntoView?.({ block: 'end' })
      el.style.removeProperty('scroll-margin-bottom')
    })
  const update = () => {
    const el = win.document.activeElement
    if (!typing(el)) {
      if (col) off()
      return
    }
    const c = el.closest<HTMLElement>('.column')
    if (!col) full = c?.offsetHeight ?? win.innerHeight
    // measured at the page's own scale: WebKit zooms in by itself on a focused field under 16px (16/its size), and a zoom,
    // its own or two fingers', shortens the visual viewport with no keyboard
    if (c && full - vv.height * (vv.scale || 1) > KEYBOARD_PX && inColumnFlow(el)) {
      const nh = Math.round(vv.height)
      if (col !== c) {
        if (col) off()
        col = c
        root.setAttribute('data-kb', '')
        // its foot on the keyboard (the home indicator's room is under it); set here, not in a style sheet, so the
        // first screen's CSS stays as it was (budget-0072-add160)
        c.style.setProperty('padding-bottom', 'var(--folio)')
        c.style.setProperty('height', `${(h = nh)}px`)
        cut(el)
        // the field in sight in its own scroller, once the column is its new height
        show(el)
      } else if (nh !== h) {
        // again at each new height: WebKit's own zoom on a small field comes after the keyboard and leaves less
        c.style.setProperty('height', `${(h = nh)}px`)
        cut(el)
        show(el)
      }
      if (win.scrollY !== 0 || vv.offsetTop !== 0) win.scrollTo(0, 0)
    } else if (col) off()
  }
  const off = () => {
    col?.style.removeProperty('height')
    col?.style.removeProperty('padding-bottom')
    page?.style.removeProperty('padding-bottom')
    page = null
    col = null
    h = -1
    root.removeAttribute('data-kb')
    if (win.scrollY !== 0) win.scrollTo(0, 0)
  }
  const later = () => win.setTimeout(update, 60)
  vv.addEventListener('resize', update)
  vv.addEventListener('scroll', update)
  win.addEventListener('scroll', update, { passive: true })
  win.document.addEventListener('focusin', later)
  win.document.addEventListener('focusout', later)
  return () => {
    vv.removeEventListener('resize', update)
    vv.removeEventListener('scroll', update)
    win.removeEventListener('scroll', update)
    win.document.removeEventListener('focusin', later)
    win.document.removeEventListener('focusout', later)
  }
}
