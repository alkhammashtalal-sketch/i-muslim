// Talal's rule (2 December 18:55, add-on 0072-add273 §4 on the phone): «لما اجي احرك انا القوالب يمين او يسار، يتحرك
// الاسم اللي هو خلف القائمة … وهذا المفروض شيء ما يكون موجود». A sheet or a dialog open over a page that turns: no move
// of a finger reaches that page, whatever path the move takes (the native touch, a React event passed up through a
// portal, a pointer captured on the window). Every page that turns (usePageTurn.ts, swipe.js, «أذكار المواقف») asks
// this before it starts, and while it moves.

/** The open dialogs and sheets that lie over the page: every modal <dialog> open (showModal: everything outside it is
 *  blocked), and an overlay marked `data-sheet-open`. A dialog opened without showModal blocks nothing and is not one. */
const OVER = 'dialog[open], [data-sheet-open="true"]'
const modal = (d: Element) => {
  if (d.tagName !== 'DIALOG') return true
  try {
    return d.matches(':modal')
  } catch {
    return true
  }
}

/** Whether a sheet or a dialog is open over `el`: one that does not hold `el` (a page inside a sheet, as the ayah sheet's
 *  own ayat, still turns while no other sheet is over it). */
export function coveredBySheet(el: Element | null | undefined): boolean {
  if (typeof document === 'undefined') return false
  for (const d of document.querySelectorAll(OVER)) if (modal(d) && (!el || !d.contains(el))) return true
  return false
}

/** A move that came from outside `el` (a sheet portalled elsewhere whose React events still pass up through `el`'s
 *  handlers), or while a sheet is over `el`: not `el`'s to turn. */
export function notMine(el: Element, target: EventTarget | null): boolean {
  return !(target instanceof Node) || !el.contains(target) || coveredBySheet(el)
}
