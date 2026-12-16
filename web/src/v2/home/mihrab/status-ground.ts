// The status bar's area on the home of the section looks once the page moves (Talal, 16 December 11:36,
// relay/w1/topics/talal-1216-review.md §2): «المفترض إن هي سما ممسوحة أتحرك فيها، ما يكون في شريط فوق مؤثر».
// In place of add263's veil (lapis or paper, fixed, with its own edge): the look's own ground, the same image in its
// place, over the page under the clock, its foot faded over 24 pt so what passes under the clock fades into it.
// The ground is only the look's grounds, each painted once from its own computed background (no copy of the page): the
// page's paper or colour, the look's sky backdrop (its gradient), the hero box's ground (its lapis or colour). They sit
// in a band as high as the status area, moved with the scroll by one transform. The fade's line comes down with the page
// from the screen's top to the safe area's foot, so nothing changes at rest and nothing jumps at the first pixel.
// Nothing is drawn under the clock that is not the page's own (the 13 December rule, topics/header-safe-area.md).
// The room above the hero at rest is mihrab.css's (the hero reflected, talal-1216 §2).

const KEYS = ['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat'] as const

/** Under the status bar, over the scroll: the look's ground at the scroll's place, shown once the page moves. */
export function watchStatusGround(page: HTMLElement): () => void {
  const sc = page.closest('main')
  const col = sc?.parentElement
  if (!sc || !col) return () => {}
  const band = document.createElement('div')
  band.className = 'mh-ground'
  band.setAttribute('aria-hidden', 'true')
  band.dataset.decor = ''
  band.dataset.cover = ''
  band.hidden = true
  const inner = document.createElement('div')
  band.append(inner)
  col.insertBefore(band, sc.nextSibling)
  let top = 0
  let laid = false
  /** The grounds, from their sources' places in the scroll (read once, and again when the page is resized). */
  const lay = () => {
    const y0 = sc.scrollTop
    const srcs = [page, page.querySelector(':scope > .g1-backdrop, :scope > .g2-backdrop'), page.querySelector('[data-testid=mihrab-hero-box]')]
    inner.replaceChildren(
      ...srcs.flatMap((s) => {
        if (!(s instanceof HTMLElement)) return []
        const cs = getComputedStyle(s)
        if (cs.backgroundImage === 'none' && /rgba\(.*,\s*0\)|transparent/.test(cs.backgroundColor)) return []
        const r = s.getBoundingClientRect()
        const g = document.createElement('div')
        for (const k of KEYS) g.style[k] = cs[k]
        Object.assign(g.style, { left: `${r.left}px`, top: `${r.top + y0}px`, width: `${r.width}px`, height: `${r.height}px` })
        return [g]
      }),
    )
    laid = true
  }
  let shown = false
  let f = -1
  // on the compositor where the scroll can drive it (no style write a frame), else one transform a frame
  const Tl = (globalThis as { ScrollTimeline?: new (o: { source: Element; axis: string }) => AnimationTimeline }).ScrollTimeline
  let anim: Animation | null = null
  const drive = () => {
    anim?.cancel()
    const max = sc.scrollHeight - sc.clientHeight
    anim = Tl && max > 0 ? inner.animate([{ transform: 'none' }, { transform: `translateY(${-max}px)` }], { timeline: new Tl({ source: sc, axis: 'block' }), fill: 'both', easing: 'linear' }) : null
  }
  const move = () => {
    const y = sc.scrollTop
    const want = y > 0.5 && top > 0
    if (want && !laid) lay()
    if (want !== shown) band.hidden = !(shown = want)
    // read again at the next move from the top (the sky's gradient changes with the hour)
    if (!shown) return void (laid = false)
    if (!anim) inner.style.transform = `translateY(${-y}px)`
    // the fade's foot comes down with the page to the safe area's foot, then stays (written only while it moves)
    const g = Math.min(Math.round(y), top)
    if (g !== f) band.style.setProperty('--f', `${(f = g)}px`)
  }
  const resized = () => {
    band.hidden = false
    top = band.offsetHeight
    band.hidden = !shown
    laid = false
    f = -1
    drive()
    move()
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resized) : null
  ro?.observe(page)
  sc.addEventListener('scroll', move, { passive: true })
  resized()
  return () => {
    sc.removeEventListener('scroll', move)
    ro?.disconnect()
    anim?.cancel()
    band.remove()
  }
}
