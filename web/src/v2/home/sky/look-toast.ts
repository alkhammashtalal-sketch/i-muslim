// «تغيّر المظهر، وتراجع بلمسة» (add-on 0072-add222 §2, add223 «Undo»): right after a change of look, a toast reads
// «تغيّر المظهر إلى «…»» with «تراجع». It stays about 8 seconds, is announced to screen readers (a polite status), and
// its button is at least 44 px high. Drawn outside React on purpose: the settings sheet that made the change may close
// at once, and the toast must outlive it. One toast at a time; a new change replaces it.
export const TOAST_MS = 8000

let current: { el: HTMLElement; timer: ReturnType<typeof setTimeout> } | null = null

export function hideLookToast() {
  if (!current) return
  clearTimeout(current.timer)
  current.el.remove()
  current = null
}

/** Shows the toast; `onUndo` runs once, on its button, and the toast leaves. `dir` the interface's direction. `className`: a
 *  page's own drawing of it, by its own sheet, in place of the settings'. */
export function showLookToast(o: { text: string; undo: string; onUndo: () => void; dir: 'rtl' | 'ltr'; lang: string; ms?: number; className?: string }) {
  hideLookToast()
  if (typeof document === 'undefined') return
  const el = document.createElement('div')
  el.className = o.className ?? 'look-toast'
  el.dir = o.dir
  el.lang = o.lang
  el.dataset.testid = 'look-toast'
  // the status region is the text alone, so the screen reader says the change, and the button is found by its name
  const msg = document.createElement('p')
  msg.className = 'look-toast-text'
  msg.setAttribute('role', 'status')
  msg.setAttribute('aria-live', 'polite')
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'look-toast-undo'
  btn.dataset.testid = 'look-toast-undo'
  btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>'
  btn.append(document.createTextNode(o.undo))
  btn.addEventListener('click', () => {
    hideLookToast()
    o.onUndo()
  })
  el.append(msg, btn)
  // over the open settings sheet (a modal dialog makes the rest of the page inert), and on the page once it closes
  const dlg = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop()
  if (dlg) {
    dlg.append(el)
    dlg.addEventListener('close', () => el.isConnected && document.body.append(el), { once: true })
  } else document.body.append(el)
  // the text is set after the region is in the page, so it is announced as a change
  requestAnimationFrame(() => (msg.textContent = o.text))
  current = { el, timer: setTimeout(hideLookToast, o.ms ?? TOAST_MS) }
}
