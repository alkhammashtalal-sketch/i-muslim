// The five pieces of illumination as «حبر» places them (all-pages-1224.md §1; v2/ornament, drawn there; its headpiece and its divider in
// the kit's own cuts of them, ./art): the
// one file of the kit that reads them, so a change of their shape is met here alone. Each is the drawing; its room is
// written in kit.css with the page's first drawing, so the words stand in their place before the picture comes, and stay
// there if it cannot. Decoration only: hidden from readers, no touch, gone in forced colours.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { afterFonts } from '../../v2/ink-centre'
import { Ring, Star, TextFrame } from '../../v2/ornament'
import { usePicture } from '../../v2/ornament/picture'
import dividerArt from './art/divider-five.webp'
import headArt from './art/headpiece-five.webp'
import { isShort } from './lines'
import './frame-2x.css'

/** (أ) The rose headpiece, right under the page's head, with the opening words in its clear middle; what is longer goes on
 *  under it. The words of a page that writes several lines there stand in a box of their own, `ik-opening`: a block of even
 *  lines, as wide as the vines leave it at its height, in any language and at any size (kit.css). The picture is the kit's own cut, as the
 *  divider's under it and for the same reason: at each side one white flower had six petals. As v2/ornament/Headpiece.tsx in all else. */
export function InkHeadpiece({ children }: { children: ReactNode }) {
  const pic = usePicture()
  return (
    <div className="ik-headpiece">
      <div className="ik-headpiece-art" aria-hidden="true">
        {!pic.gone && <img className={`ilm ilm-head-art${pic.seen}`} src={headArt} width={430} height={205} alt="" decoding="async" draggable={false} {...pic.on} />}
      </div>
      <div className="ik-headpiece-in">{children}</div>
    </div>
  )
}

/** (ب) The divider under a list page's title, in the kit's own cut of it: the four flowers beside its rosette have five petals, as the others at
 *  the ends of its branches. The picture's own had six, and white and pointed by night they read as six-pointed stars
 *  (scripts/art/divider-cuts.py; the council's third round, item 32). As v2/ornament/Divider.tsx in all else. */
export function InkDivider() {
  const pic = usePicture()
  return (
    <div className="ik-divider" aria-hidden="true">
      {!pic.gone && <img className={`ilm ilm-divider${pic.seen}`} src={dividerArt} width={228} height={49} alt="" decoding="async" draggable={false} {...pic.on} />}
    </div>
  )
}

/** (ج) The manuscript's frame round a sacred text, as tall as its text: the small one round two lines or fewer (as they are laid out,
 *  before the page is painted), or as `small` says. */
export function InkFrame({ children, small }: { children: ReactNode; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [short, setShort] = useState(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el || small !== undefined) return
    const look = () => {
      const was = el.classList.contains('is-small')
      setShort(isShort(el, (on) => el.classList.toggle('is-small', on || was)))
    }
    look()
    // (its words too: their lines change with their face or the letters' size where the frame's own height does not)
    const ro = new ResizeObserver(look)
    for (const x of [el, ...(el.lastElementChild?.children ?? [])]) ro.observe(x)
    return () => ro.disconnect()
  })
  const is = small ?? short
  return (
    <div ref={box} className={`ik-frame${is ? ' is-small' : ''}`}>
      <TextFrame small={is} />
      <div className="ik-frame-in">{children}</div>
    </div>
  )
}

/** (هـ) The small star before a section's name. */
export const InkMark = () => (
  <span className="ik-mark" aria-hidden="true">
    <Star />
  </span>
)

/** (هـ) The eight-pointed star round an icon or a number; `now`: filled, for what is current. */
export const InkStar = ({ children, size = 52, now = false }: { children: ReactNode; size?: number; now?: boolean }) => (
  <span className={`ik-star${now ? ' is-now' : ''}`} style={{ width: size, height: size }}>
    <Star size={size} now={now} />
    <span className="ik-star-in">{children}</span>
  </span>
)

/** (د) The lapis ring round what stands in its room (the tasbih's count, a reciter's photo), which keeps its own touches: the
 *  drawing takes none. `size`: any CSS length, its width (296 points at most by itself, the picture's own); the room is as
 *  tall as the picture's ratio from the first drawing, so what is in it stands in the ring's middle before it comes. */
export const InkRing = ({ children, size }: { children: ReactNode; size?: string }) => (
  <div className="ik-ring" style={size ? ({ '--ik-ring': size } as CSSProperties) : undefined}>
    <div className="ik-ring-in">{children}</div>
    <Ring />
  </div>
)

/** (ج) The manuscript's frame laid round texts that a part of the page draws by itself (the tools' hadith whole, a day's
 *  evidence): into every `of` under this box, whenever it comes, and into nothing else, so a translation beside it stays
 *  outside. The frame has a place of its own in the text's box (a span React does not know, put back if the text is written
 *  again), and the text's room is written in kit.css (`.ik-framed`), before the page is painted, so its words stand where
 *  they are with or without the picture. `full`: the page's one text, in the frame and the room of <InkFrame>, not the small
 *  one of a list's, unless it takes two lines or fewer. `root`: a box that is another's to draw (a sheet's body), looked under as it
 *  stands, with nothing round it, its room its own. */
export function InkFramed({ of, full = false, className, root: given, children }: { of: string; full?: boolean; className?: string; root?: HTMLElement; children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [places, setPlaces] = useState<{ at: Element; small: boolean }[]>([])
  useLayoutEffect(() => {
    const el = given ?? root.current
    if (!el) return
    // the texts measured, and what each said: again only when it says another thing, or its room or its face has changed
    const known = new Map<Element, { says: string | null; short: boolean }>()
    const shortOf = (b: Element) => {
      const was = known.get(b)
      if (was?.says === b.textContent) return was.short
      const short = isShort(b, (on) => b.classList.toggle('is-full', !on))
      known.set(b, { says: b.textContent, short })
      if (!was) ro.observe(b)
      return short
    }
    const look = () => {
      const now = [...el.querySelectorAll(of)].map((b) => {
        // (also where the page writes the text's class again, as a hadith covered and shown: given back, and only when gone)
        if (!b.classList.contains('ik-framed')) b.classList.add('ik-framed')
        let at = [...b.children].find((c) => c.classList.contains('ik-framed-art'))
        if (!at) {
          at = document.createElement('span')
          at.className = 'ik-framed-art'
          b.prepend(at)
        }
        const small = !full || (!given && shortOf(b))
        if (b.classList.contains('is-full') === small) b.classList.toggle('is-full', !small)
        return { at, small }
      })
      // (what this wrote itself is not a change to answer)
      mo.takeRecords()
      setPlaces((was) => (was.length === now.length && was.every((b, i) => b.at === now[i].at && b.small === now[i].small) ? was : now))
    }
    const again = () => {
      if (!alive) return
      for (const x of known.values()) x.says = null
      look()
    }
    let alive = true
    const mo = new MutationObserver(look)
    const ro = new ResizeObserver(again)
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
    look()
    if (full && !given) afterFonts(again)
    return () => {
      alive = false
      mo.disconnect()
      ro.disconnect()
    }
  }, [of, full, given])
  const frames = places.map((b, i) => createPortal(<TextFrame small={b.small} />, b.at, String(i)))
  if (given) return <>{frames}</>
  return (
    <div ref={root} className={className}>
      {children}
      {frames}
    </div>
  )
}

/** (هـ) The small star before the names of sections a page draws by itself (`of`, under this box), as <InkSection> has it: a
 *  place of its own at each name's start (a span React does not know, put back if the name is written again). */
export function InkMarks({ of, className, children }: { of: string; className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [places, setPlaces] = useState<Element[]>([])
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const look = () => {
      const now = [...el.querySelectorAll(of)].map((name) => {
        const had = [...name.children].find((c) => c.classList.contains('ik-mark-at'))
        if (had) return had
        const place = document.createElement('span')
        place.className = 'ik-mark-at'
        name.prepend(place)
        return place
      })
      setPlaces((was) => (was.length === now.length && was.every((x, i) => x === now[i]) ? was : now))
    }
    look()
    const mo = new MutationObserver(look)
    mo.observe(el, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [of])
  return (
    <div ref={root} className={className}>
      {children}
      {places.map((x, i) => createPortal(<InkMark />, x, String(i)))}
    </div>
  )
}
