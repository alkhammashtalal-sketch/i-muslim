// The lessons' step bar («السابق», where you are, «التالي») on a narrow screen, with a long label or a large text size
// (the language review of add-on 0072-add156: «Sebelumnya» and «Berikutnya» at 320, any language at the largest text):
// the bar is one row as approved while its two buttons and the step's count fit side by side; otherwise the count goes
// above and the two buttons share the row under it ('stack'); and when even half the row cannot hold a button's label,
// each button takes the full width, one under the other ('column'). Measured from the labels themselves, so it holds
// for every language and text size; the buttons keep their 44 px height in every layout (lesson-app.css).
const px = (v) => parseFloat(v) || 0

/** Sets the bar's layout class from its labels' widths and its own width. */
export function fitStepper(nav) {
  if (!nav || !nav.isConnected) return
  const btns = [...nav.children].filter((el) => el.classList.contains('btn'))
  const count = nav.querySelector('.progress .count')
  if (btns.length !== 2 || !count) return
  // measured in the approved one-row layout, where the labels and the count keep to one line each
  nav.classList.remove('stack', 'column')
  const width = nav.clientWidth
  if (!width) return
  const gap = px(getComputedStyle(nav).columnGap) || 10
  // a button's content: its label, and its icon with the gap beside it
  const inner = btns.map((b) => {
    const label = b.querySelector('span')
    const icon = b.querySelector('svg')
    const cs = getComputedStyle(b)
    return (label ? label.getBoundingClientRect().width : 0) + (icon ? icon.getBoundingClientRect().width + px(cs.columnGap) : 0) + px(cs.borderLeftWidth) + px(cs.borderRightWidth)
  })
  const ROW_PAD = 36 // the approved padding, 18 px each side
  const STACK_PAD = 24 // 12 px each side once the buttons share a row of their own
  const row = inner[0] + inner[1] + 2 * ROW_PAD + count.getBoundingClientRect().width + 2 * gap
  const stack = 2 * (Math.max(inner[0], inner[1]) + STACK_PAD) + gap
  const mode = row <= width ? 'row' : stack <= width ? 'stack' : 'column'
  nav.classList.toggle('stack', mode === 'stack')
  nav.classList.toggle('column', mode === 'column')
  nav.dataset.fit = mode
}

/** Keeps the bar fitted inside `root` as its width or the fonts change; returns the function that stops it. */
export function watchStepper(root) {
  const fit = () => fitStepper(root.querySelector('nav.stepper'))
  // refitted in the next frame, never inside the observer's own callback (its layout change would loop it)
  let frame = 0
  const later = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      fit()
    })
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(later) : null
  ro?.observe(root)
  document.fonts?.ready?.then(later, () => {})
  return { fit, stop: () => { ro?.disconnect(); cancelAnimationFrame(frame) } }
}
