// «اسم الله لليوم» as one dome (add-on 0072-add265 §5; Talal, 30 November: «إما أنك تخلي التصميم كله الكرت كله مع القبة
// … أنا رجح أنها قبة فعيد التصميم بس مع المحافظة على ألوان ونجوم وتصميم والتوجه حق الكرت»). The card itself takes the
// mihrab's shape: its outline is an arch over straight sides and the card's rounded foot, and nothing stands behind it
// (no niche, no stack). Inside, the card as «يومك» draws it, unchanged: its sky with its stars and the gold shamsa with
// the Name, its line «… من ٩٩ ✦ هو الله», the gold band, «الشاهد» and the open mark; the sky only reaches up into the
// dome. The card's own frame (a gold line at its edge, the 1 px rule 6 px in) follows the arch.
// Two arches for Talal to choose from (registry.ts): 'pointed', two arcs meeting in a point (centres 62 % of the width
// apart from the sides, on the springing line), and 'four', the four-centred arch (a shoulder arc of 20 % of the width
// turning 60°, then a flat arc of the whole width up to the point). The shape is drawn for the card's measured size,
// so the lines keep their widths and the arch its proportions on every phone.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { G } from './geo'
import { Framed } from './MihrabHome'

export type DomeKind = 'pointed' | 'four'

/** The springing line's height (the arch's rise) for a card `w` wide. */
export function domeRise(kind: DomeKind, w: number) {
  if (kind === 'pointed') return w * Math.sqrt(0.62 - 0.25)
  const r1 = 0.2 * w
  const r2 = w
  const c = Math.cos(Math.PI / 3)
  const sn = Math.sin(Math.PI / 3)
  const c2x = r1 - r1 * c + r2 * c
  return Math.sqrt(r2 * r2 - (w / 2 - c2x) ** 2) - (r2 - r1) * sn
}

const f = (n: number) => (Math.round(n * 100) / 100).toString()

/** The closed outline of the dome `w` × `h`, `i` px inside its edge (the same centres, radii less `i`), the foot's
 *  corners at `foot` px (less `i`). */
export function domePath(kind: DomeKind, w: number, h: number, i: number, foot = 28) {
  const s = domeRise(kind, w)
  const r = Math.max(0, foot - i)
  const mid = w / 2
  let top: string
  if (kind === 'pointed') {
    const R = 0.62 * w
    const ri = R - i
    const apex = s - Math.sqrt(ri * ri - (mid - R) ** 2)
    top = `M${f(i)} ${f(s)}A${f(ri)} ${f(ri)} 0 0 1 ${f(mid)} ${f(apex)}A${f(ri)} ${f(ri)} 0 0 1 ${f(w - i)} ${f(s)}`
  } else {
    const r1 = 0.2 * w
    const r2 = w
    const c = Math.cos(Math.PI / 3)
    const sn = Math.sin(Math.PI / 3)
    // the shoulder's centre on the springing line, the flat arc's centre on the line through it and their meeting point
    const c1x = r1
    const jx = r1 - r1 * c
    const jy = s - r1 * sn
    const c2x = jx + r2 * c
    const c2y = jy + r2 * sn
    const a = r1 - i
    const b = r2 - i
    const ji = { x: c1x - a * c, y: s - a * sn }
    const apex = c2y - Math.sqrt(b * b - (mid - c2x) ** 2)
    top =
      `M${f(i)} ${f(s)}A${f(a)} ${f(a)} 0 0 1 ${f(ji.x)} ${f(ji.y)}A${f(b)} ${f(b)} 0 0 1 ${f(mid)} ${f(apex)}` +
      `A${f(b)} ${f(b)} 0 0 1 ${f(w - ji.x)} ${f(ji.y)}A${f(a)} ${f(a)} 0 0 1 ${f(w - i)} ${f(s)}`
  }
  return `${top}L${f(w - i)} ${f(h - i - r)}A${f(r)} ${f(r)} 0 0 1 ${f(w - i - r)} ${f(h - i)}L${f(i + r)} ${f(h - i)}A${f(r)} ${f(r)} 0 0 1 ${f(i)} ${f(h - i - r)}Z`
}

/** The Name's card as one dome. */
export function NameDome({ kind, children }: { kind: DomeKind; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => {
      // the layout size (a preview is scaled by a transform)
      const w = el.offsetWidth
      const h = el.offsetHeight
      if (w > 0 && h > 0) setSize((o) => (o && Math.abs(o.w - w) < 0.5 && Math.abs(o.h - h) < 0.5 ? o : { w, h }))
    }
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])
  const rise = size ? domeRise(kind, size.w) : 0
  const mask = size ? `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${f(size.w)}" height="${f(size.h)}" viewBox="0 0 ${f(size.w)} ${f(size.h)}"><path d="${domePath(kind, size.w, size.h, 0)}"/></svg>`)}") 0 0 / 100% 100% no-repeat` : undefined
  // the sky reaches up into the dome: the shamsa's top 30 % of the rise under the point
  const style = { ['--dome-pad' as string]: `${f(rise * 0.3)}px`, ...(mask ? { WebkitMask: mask, mask } : {}) } as CSSProperties
  return (
    <Framed className={`mh-dome is-${kind}`} testId="mihrab-name">
      <div ref={box} className="mh-dome-in" style={style}>
        {children}
      </div>
      {size && (
        <svg className="mh-dome-line" width={size.w} height={size.h} viewBox={`0 0 ${f(size.w)} ${f(size.h)}`} aria-hidden="true" focusable="false" data-decor="">
          <path d={domePath(kind, size.w, size.h, 0.9)} fill="none" stroke={G} strokeWidth="1.8" />
          <path d={domePath(kind, size.w, size.h, 6.5)} fill="none" stroke="rgba(167,127,51,.6)" strokeWidth="1" />
        </svg>
      )}
    </Framed>
  )
}
