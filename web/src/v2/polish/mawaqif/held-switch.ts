// The switch of two of the adhkar's home and the mosques' page (mawaqif-premium.css .mq-segwrap): its band is drawn by night only while
// it is held under the header, where rows pass behind it; a solid band over the lapis would show as a seam where nothing does.

/** A ref for the switch's wrap: `data-stuck` on it while the page's scroller holds it at its place. */
export function heldSwitch(el: HTMLElement | null): (() => void) | undefined {
  const sc = el?.closest('.pe')
  if (!el || !sc) return
  let raf = 0
  const look = () => {
    raf = 0
    const stuck = el.getBoundingClientRect().top - sc.getBoundingClientRect().top <= parseFloat(getComputedStyle(el).top) + 1
    if (stuck !== el.hasAttribute('data-stuck')) el.toggleAttribute('data-stuck', stuck)
  }
  const on = () => void (raf ||= requestAnimationFrame(look))
  look()
  sc.addEventListener('scroll', on, { passive: true })
  return () => {
    sc.removeEventListener('scroll', on)
    cancelAnimationFrame(raf)
  }
}
