// The status bar's area on the home of the section looks (Talal, 16 December 11:36, relay/w1/topics/talal-1216-review.md
// §2): «فوق في شريط كذا مؤثر مشوه المنظر، حتى لما أجي أنزل يصير أوسع بلون ثاني، المفترض إن هي سما ممسوحة أتحرك فيها».
// No strip at rest and none when the page moves: behind the clock is the page's own ground (the sky or the paper), the
// same image in its place, with no edge and no change of colour or texture.
// - At rest: the hero is drawn under the safe area from --mh-extra down; the room above it showed the hero box's own
//   flat background (the strip). That room now holds the hero's ground continued across its top edge: the ground layers
//   of the hero (marked data-ground: its sky, its lapis and lattice, its ridges; never a text, a button or an ornament)
//   mirrored at the edge, so colour and texture run on with no seam (fillHeroTop).
// - Moving: the page passes under the clock and fades there with a soft mask (24 pt, the scroll's own, mihrab.css
//   .mh-fade), never under a solid band. What shows through the mask is the page's ground at that place: a copy of the
//   page's ground layers (its paper, the look's sky backdrop, the hero's ground, all data-ground) held under the scroll
//   at the scroll's position (watchStatusGround). Texts, cards and ornaments are not in it, so they fade out.
// Nothing is drawn under the clock that was not the page's own (the 13 December rule, topics/header-safe-area.md).

/** A copy of `el` with only its ground: the subtrees marked data-ground, and the boxes that hold them (their own box
 *  and background kept, their other children dropped). Nothing else, no ids or test ids (the copy's url(#…) fills
 *  are the page's own), no motion (each moving layer held where it is now). Null when `el` holds no ground. */
export function groundCopy(el: Element): Element | null {
  const copy = el.cloneNode(true) as Element
  const keep = prune(el, copy)
  if (!keep) return null
  for (const x of [copy, ...copy.querySelectorAll('*')]) {
    x.removeAttribute('id')
    x.removeAttribute('data-testid')
  }
  copy.setAttribute('aria-hidden', 'true')
  return copy
}

function prune(orig: Element, copy: Element): boolean {
  if (orig.hasAttribute('data-ground')) {
    hold(orig, copy)
    return true
  }
  const oc = [...orig.children]
  const cc = [...copy.children]
  let keep = false
  oc.forEach((o, i) => {
    const c = cc[i]
    if (!c) return
    if (prune(o, c)) keep = true
    else c.remove()
  })
  if (keep) for (const n of [...copy.childNodes]) if (n.nodeType === Node.TEXT_NODE) n.remove()
  return keep
}

/** The copy of a ground layer stands still where the original is now (its drifting clouds, its glow). */
function hold(orig: Element, copy: Element) {
  const o = [orig, ...orig.querySelectorAll('*')]
  const c = [copy, ...copy.querySelectorAll('*')]
  o.forEach((x, i) => {
    const y = c[i] as HTMLElement | SVGElement | undefined
    if (!y?.style) return
    const st = getComputedStyle(x)
    if (st.animationName && st.animationName !== 'none') {
      y.style.animation = 'none'
      y.style.transform = st.transform === 'none' ? '' : st.transform
      y.style.opacity = st.opacity
    }
    y.style.transition = 'none'
  })
}

/** The room above the hero (its first child, `slot`, --mh-extra high): the hero's ground mirrored at its top edge. */
export function fillHeroTop(slot: HTMLElement) {
  const box = slot.parentElement
  const src = box && [...box.children].find((c) => c !== slot)
  const copy = src ? groundCopy(src) : null
  if (!copy) return slot.replaceChildren()
  const flip = document.createElement('div')
  flip.className = 'mh-hero-flip'
  flip.append(copy)
  slot.replaceChildren(flip)
}

/** Keeps `slot` filled while the hero changes (its sky by the hour, its chunk arriving). */
export function watchHeroTop(slot: HTMLElement): () => void {
  const box = slot.parentElement
  if (!box) return () => {}
  let raf = 0
  const again = () => {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      fillHeroTop(slot)
    })
  }
  again()
  const mo = typeof MutationObserver === 'function' ? new MutationObserver((l) => l.some((m) => !slot.contains(m.target)) && again()) : null
  mo?.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'data-sky', 'data-phase', 'd', 'fill', 'href'] })
  return () => {
    cancelAnimationFrame(raf)
    mo?.disconnect()
  }
}

/** Under the scroll, at the status bar's height: the page's ground at the scroll's place, shown once the page moves
 *  (the scroll then fades its top, mihrab.css .mh-fade). Returns the cleanup. */
export function watchStatusGround(page: HTMLElement): () => void {
  const sc = page.closest('main')
  const col = sc?.parentElement
  if (!sc || !col) return () => {}
  const ground = document.createElement('div')
  ground.className = 'mh-ground'
  ground.setAttribute('aria-hidden', 'true')
  ground.dataset.decor = ''
  ground.hidden = true
  // before the scroll: painted under it (the scroll, masked, is a stacking context after it), and never the first match
  // of a query for the page's own layers
  col.insertBefore(ground, sc)
  let gp: HTMLElement | null = null
  let on = false
  const build = () => {
    const r = page.getBoundingClientRect()
    const cs = getComputedStyle(page)
    const g = document.createElement('div')
    g.className = 'mh-gpage'
    g.dataset.look = page.dataset.look ?? ''
    Object.assign(g.style, {
      left: `${r.left}px`,
      top: `${r.top + sc.scrollTop}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      backgroundColor: cs.backgroundColor,
      backgroundImage: cs.backgroundImage,
      backgroundSize: cs.backgroundSize,
      backgroundPosition: cs.backgroundPosition,
      backgroundRepeat: cs.backgroundRepeat,
    })
    g.style.setProperty('--s', page.style.getPropertyValue('--s') || '1')
    for (const c of page.children) {
      const x = groundCopy(c)
      if (x) g.append(x)
    }
    ground.replaceChildren(g)
    gp = g
    move()
  }
  const move = () => {
    if (gp) gp.style.transform = `translateY(${-sc.scrollTop}px)`
  }
  const push = () => {
    const want = sc.scrollTop > 0.5
    if (want !== on) {
      on = want
      if (on) build()
      ground.hidden = !on
      sc.classList.toggle('mh-fade', on)
    }
    move()
  }
  // the ground is measured while shown (hidden, its height reads 0): shown for the measure, at once hidden again
  const measured = () => {
    ground.hidden = false
    const h = ground.offsetHeight
    ground.hidden = !on
    return h
  }
  let tall = measured()
  const onScroll = () => {
    if (!tall) return
    push()
  }
  const onResize = () => {
    tall = measured()
    if (on) build()
    push()
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => on && build()) : null
  ro?.observe(page)
  // the sky by the hour and the clouds' places: taken again now and then while it shows
  const tick = window.setInterval(() => on && build(), 30_000)
  sc.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize)
  if (tall) push()
  return () => {
    sc.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
    ro?.disconnect()
    window.clearInterval(tick)
    sc.classList.remove('mh-fade')
    ground.remove()
  }
}
