// The five pieces of illumination as «حبر» places them (all-pages-1224.md §1; v2/ornament, drawn there, never here): the
// one file of the kit that reads them, so a change of their shape is met here alone. Each is the drawing; its room is
// written in kit.css with the page's first drawing, so the words stand in their place before the picture comes, and stay
// there if it cannot. Decoration only: hidden from readers, no touch, gone in forced colours.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Divider, Headpiece, Ring, Star, TextFrame } from '../../v2/ornament'

/** (أ) The rose headpiece, right under the page's head, with the opening words in its clear middle; what is longer goes on
 *  under it. `clear`: the words of a page that writes several lines there, in any language and at any size: each line is as
 *  wide as the vines leave it at its height, 8 points off their leaves (kit.css .ik-vine). */
export const InkHeadpiece = ({ children, clear = false }: { children: ReactNode; clear?: boolean }) => (
  <div className={`ik-headpiece${clear ? ' is-clear' : ''}`}>
    <div className="ik-headpiece-art" aria-hidden="true">
      <Headpiece />
    </div>
    <div className="ik-headpiece-in">
      {clear && (
        <>
          <span className="ik-vine is-l" aria-hidden="true" />
          <span className="ik-vine is-r" aria-hidden="true" />
        </>
      )}
      {children}
    </div>
  </div>
)

/** (ب) The divider under a list page's title. */
export const InkDivider = () => (
  <div className="ik-divider" aria-hidden="true">
    <Divider />
  </div>
)

/** (ج) The manuscript's frame round a sacred text; `small` for a short one in a narrow place. It grows with its text. */
export const InkFrame = ({ children, small = false }: { children: ReactNode; small?: boolean }) => (
  <div className={`ik-frame${small ? ' is-small' : ''}`}>
    <TextFrame small={small} />
    <div className="ik-frame-in">{children}</div>
  </div>
)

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
 *  one of a list's. `root`: a box that is another's to draw (a sheet's body), looked under as it stands, with nothing round it. */
export function InkFramed({ of, full = false, className, root: given, children }: { of: string; full?: boolean; className?: string; root?: HTMLElement; children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [places, setPlaces] = useState<Element[]>([])
  useLayoutEffect(() => {
    const el = given ?? root.current
    if (!el) return
    const look = () => {
      const now = [...el.querySelectorAll(of)].map((b) => {
        // (also where the page writes the text's class again, as a hadith covered and shown: given back, and only when gone)
        for (const c of full ? ['ik-framed', 'is-full'] : ['ik-framed']) if (!b.classList.contains(c)) b.classList.add(c)
        const had = [...b.children].find((c) => c.classList.contains('ik-framed-art'))
        if (had) return had
        const place = document.createElement('span')
        place.className = 'ik-framed-art'
        b.prepend(place)
        return place
      })
      setPlaces((was) => (was.length === now.length && was.every((b, i) => b === now[i]) ? was : now))
    }
    look()
    const mo = new MutationObserver(look)
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [of, full, given])
  const frames = places.map((b, i) => createPortal(<TextFrame small={!full} />, b, String(i)))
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
