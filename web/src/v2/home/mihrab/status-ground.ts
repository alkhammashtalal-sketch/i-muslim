// The status bar's area on the home of the section looks once the page moves (Talal, 16 December 11:36,
// relay/w1/topics/talal-1216-review.md §2): «المفترض إن هي سما ممسوحة أتحرك فيها، ما يكون في شريط فوق مؤثر».
// In place of add263's veil (lapis or paper, fixed, with its own edge): the look's own ground, the same image in its
// place, over the page under the clock, its foot faded over 24 pt so what passes under the clock fades into it.
// The ground is only the look's grounds, each painted once from its own computed background (no copy of the page): the
// page's paper or colour and its margin rules, the sky backdrop (its gradient), the hero box's ground. They sit
// in a band as high as the status area, scrolled with the page (the band's own scroll offset, set once a frame). The
// fade's line comes down with the page from the screen's top to the safe area's foot, so nothing changes at rest and
// nothing jumps at the first pixel.
// Nothing is drawn under the clock that is not the page's own (the 13 December rule, topics/header-safe-area.md).
// The room above the hero at rest is mihrab.css's (the hero reflected, talal-1216 §2).
// And the clock's own ink, white over the lapis and the night, black over the paper and the day's sky (25 December): from
// the same grounds, at rest and as the page moves (under-clock.ts), said to the clock's one owner (native/status-bar.ts).
import { clockOver, OVER } from '../../../native/status-bar'
import { spanAt, spansOf, type Span } from './under-clock'

const KEYS = ['background-color', 'background-image', 'background-size', 'background-position', 'background-repeat']
const RULE = [...KEYS, 'box-sizing', 'border-left', 'border-right', 'box-shadow']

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
  /** The page's grounds, the lowest first. */
  const sources = () =>
    [page, page.querySelector(':scope > .g1-backdrop, :scope > .g2-backdrop'), page.querySelector('[data-testid=mihrab-hero-box]')].filter((s): s is HTMLElement => s instanceof HTMLElement)
  /** What the clock stands on down the page, read when the page is resized (and the whole again when the hour turns). */
  let spans: Span[] = []
  let said: Span | undefined
  let clock: ReturnType<typeof clockOver> | null = null
  const read = () => {
    const y0 = sc.scrollTop - sc.getBoundingClientRect().top
    const painted = sources().map((s) => {
      const cs = getComputedStyle(s)
      const r = s.getBoundingClientRect()
      return { top: r.top + y0, height: r.height, color: cs.backgroundColor, image: cs.backgroundImage }
    })
    spans = spansOf(painted.reverse(), sc.scrollHeight)
    said = undefined
  }
  const say = (y: number) => {
    // the middle of the clock's line in the status area (34 of 62 on an iPhone 17 Pro Max, 10 of 20 on an SE)
    const at = spanAt(spans, y + top * 0.55)
    if (!at || at === said) return
    said = at
    const ends = { top: at.colour, foot: spanAt(spans, y + sc.clientHeight - 12)?.ground }
    if (clock) clock.to(at.ground, ends)
    else clock = clockOver(at.ground, OVER.page, ends)
  }
  /** The grounds, from their sources' places in the scroll (read once, and again when the page is resized). */
  const lay = () => {
    const y0 = sc.scrollTop
    const P = page.getBoundingClientRect()
    /** One ground: `cs`'s background (and for a margin rule its lines) over the box at x, y (in the scroll), w × h. */
    const ground = (cs: CSSStyleDeclaration, x: number, y: number, w: number, h: number, keys: readonly string[]) => {
      const g = document.createElement('div')
      for (const k of keys) g.style.setProperty(k, cs.getPropertyValue(k))
      Object.assign(g.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` })
      return g
    }
    const out: HTMLElement[] = []
    for (const s of sources()) {
      const cs = getComputedStyle(s)
      if (cs.backgroundImage === 'none' && /rgba\(.*,\s*0\)|transparent/.test(cs.backgroundColor)) continue
      const r = s.getBoundingClientRect()
      out.push(ground(cs, r.left, r.top + y0, r.width, r.height, KEYS))
    }
    // the paper's margin rules (the page's ::before and ::after), over its ground as on the page
    for (const p of ['::before', '::after']) {
      const ps = getComputedStyle(page, p)
      if (ps.content === 'none' || ps.display === 'none' || ps.position !== 'absolute') continue
      out.push(ground(ps, P.left + parseFloat(ps.left), P.top + y0 + parseFloat(ps.top), parseFloat(ps.width), parseFloat(ps.height), RULE))
    }
    inner.replaceChildren(...out)
    laid = true
  }
  let shown = false
  let f = -1
  const move = () => {
    const y = sc.scrollTop
    say(y)
    const want = y > 0.5 && top > 0
    if (want && !laid) lay()
    if (want !== shown) band.hidden = !(shown = want)
    // read again at the next move from the top (the sky's gradient changes with the hour)
    if (!shown) return void (laid = false)
    // the band scrolled with the page: a scroll offset, not a style (a style written here made the next layout read
    // of the frame, the tiles' rAF, pass the styles a second time: review of 61e442068)
    band.scrollTop = y
    // the fade's foot comes down with the page to the safe area's foot, then stays (written only while it moves)
    const g = Math.min(Math.round(y), top)
    if (g !== f) band.style.setProperty('--f', `${(f = g)}px`)
  }
  // the band keeps its box while hidden (mihrab.css: hidden is invisible, not undisplayed), so the status area's height
  // is read from it whenever it changes: the safe area may come after the first frame (the web view sets it late)
  const resized = () => {
    top = band.offsetHeight
    laid = false
    f = -1
    read()
    move()
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resized) : null
  ro?.observe(page)
  ro?.observe(band)
  sc.addEventListener('scroll', move, { passive: true })
  resized()
  return () => {
    sc.removeEventListener('scroll', move)
    ro?.disconnect()
    band.remove()
    clock?.drop()
  }
}
