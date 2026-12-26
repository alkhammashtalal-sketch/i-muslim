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
// app is left out (main.tsx: its window is made shorter by the phone, and stays so), and a field in a sheet or
// anything fixed keeps the system's own lift (its box would otherwise stay under the keyboard).

/** How much shorter than the column the visual viewport must be to count as the keyboard (the toolbar is less). */
const KEYBOARD_PX = 120
/** More end room than this on a page is the floating bar's. */
const BAR_ROOM_PX = 60
/** Between the field and the keyboard. */
const EDGE_PX = 12
/** The same on iOS 26, whose keyboard's bar («تم») is a glass capsule over the page's last 24 pt (the 17 Pro Max: the page
 *  ends at 576.7, the capsule begins at 553.3); before it the bar was the keyboard's own, outside the page. */
const EDGE_GLASS_PX = 36
/** WebKit on the iPhone enlarges the whole page to a tapped field whose letters are under this (16/its size): the library's
 *  search (15px), and every field at the app's «صغير». The page is then wider than the screen and its edge is cut (the
 *  language button, a card, the field's own frame; cloud run 51630045008). Such a field's letters are this size while it
 *  is typed in, so the page keeps its scale; nothing changes in it at rest. */
const FIELD_PX = 16

export const typing = (el: Element | null): el is HTMLElement => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !/^(button|checkbox|radio|range|submit|reset|file|color|image|hidden)$/.test(el.type)) || (el instanceof HTMLElement && el.isContentEditable)

/** What WebKit enlarges the page for when it takes the focus: a field, and a list to choose from. */
const zooms = (el: Element | null): el is HTMLElement => typing(el) || el instanceof HTMLSelectElement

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
  // -webkit-touch-callout: WebKit on the iPhone and the iPad alone; no other engine enlarges the page by itself. Anchor
  // positioning came to it with iOS 26, as the glass did.
  const enlarges = typeof CSS !== 'undefined' && CSS.supports('-webkit-touch-callout', 'none')
  const edge = enlarges && CSS.supports('anchor-name', '--a') ? EDGE_GLASS_PX : EDGE_PX
  /** The column held, while the keyboard is up; null with it down. */
  let col: HTMLElement | null = null
  let h = -1
  /** The field's page while its end room is cut (below). */
  let page: HTMLElement | null = null
  /** The column's own height with the keyboard down (100dvh): the web view's window shrinks with the keyboard on the
   *  iPhone (innerHeight with it, measured in the simulator: 363 of the SE's 667, lifted by 304), the column does not. */
  let full = 0
  /** The page's end room for the floating bar (v2-shell.css, about 104 px) is empty over the keyboard, which covers the
   *  bar: cut to `edge` while typing, so a short screen keeps its field in sight (the reciters' search on the SE). */
  const cut = (el: HTMLElement) => {
    const p = el.closest<HTMLElement>('.scroll')
    if (p === page) return
    page?.style.removeProperty('padding-bottom')
    page = p && parseFloat(getComputedStyle(p).paddingBottom) > BAR_ROOM_PX ? p : null
    page?.style.setProperty('padding-bottom', `${edge}px`)
  }
  /** The field just over the keyboard, whole: at the end of its scroller, as a sticky head may cover the top. */
  const show = (el: HTMLElement) =>
    void win.requestAnimationFrame(() => {
      el.style.setProperty('scroll-margin-bottom', `${edge}px`)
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
    // measured at the page's own scale: a zoom, two fingers' or WebKit's own (FIELD_PX), shortens the visual viewport with
    // no keyboard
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
        // again at each new height: a zoom that comes after the keyboard leaves less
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
  let raised: HTMLElement | null = null
  const lower = () => {
    raised?.style.removeProperty('font-size')
    raised = null
  }
  // the field left, not the one pressed next (its press comes before this one's blur)
  const left = (e: Event) => void (e.target === raised && lower())
  // on the press, before the focus: WebKit reads the field's size as it takes the focus, after «focus» and before «focusin»
  // (a field the page itself focuses, the keyboard's arrows). A press on a label is its field's.
  const raise = (e: Event) => {
    const t = e.target instanceof HTMLElement ? e.target : null
    const el = (t?.closest('label') as HTMLLabelElement | null)?.control ?? t
    if (el === raised) return
    lower()
    if (!zooms(el) || el.style.fontSize || !(parseFloat(getComputedStyle(el).fontSize) < FIELD_PX)) return
    el.style.setProperty('font-size', `${FIELD_PX}px`)
    raised = el
  }
  if (enlarges) {
    win.document.addEventListener('mousedown', raise, true)
    win.document.addEventListener('focus', raise, true)
    win.document.addEventListener('focusout', left)
  }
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
    win.document.removeEventListener('mousedown', raise, true)
    win.document.removeEventListener('focus', raise, true)
    win.document.removeEventListener('focusout', left)
    lower()
  }
}
