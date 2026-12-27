// The gilded cloud with the ayah, live (relay/w1/topics/welcome-premium.md): the shape, the gold, the paper and the
// shadow of the reference (welcome-garden/build/ov_P.html) as SVG, and the ayah over it as text in Amiri, from
// ring-ayah.ts letter for letter, in three lines split at its two pause marks. Not a picture: it follows the phone's text
// size (the root's font size, 100%–200%) as far as the cloud's cream holds it, never under the design size, never cut
// and never wrapped. The cloud does not grow: it already fills the free space between the crescent, the sun and the
// pill above and «سورة الرعد» and the medallion below (the coordinator, 11 December 2026). Its styles are inline here,
// not in welcome.css, to keep the first screen's style sheet within its budget (budget-0072-add160).
// Its ink is centred on the cream by measure (Talal's rule, CLAUDE.md §8): the drawn letters, their marks with them,
// read from the font (canvas metrics) against each line's baseline, the block moved by the difference.
// B8 (relay/w1/topics/welcome-flower-arch.md item 4; Talal 13 December 16:41 «ابغى الالوان متطابقة مع مسلم… كخلفية وكلون
// الخط»): on the flower-arch welcome the cream is the «مسلم» medallion's own (its tile, ./flower.ts CREAM_SRC, at the
// painting's scale), without the white glow or the paper noise, and the ayah is «مسلم»'s lapis #1b3466; the gold, the
// shadow, the hairline and every number of B7 as they are. The premium welcome keeps its own cream and ink.
// «سورة الرعد» under the foot by its ink, in every engine (B8, the coordinator's ruling of 13 December 18:15 and its
// follow-up: ≥ 2 painting px under the foot's gold rim and ≥ 4 over the «مسلم» ring, in WebKit and in Chromium alike):
// set at LABEL_GAP under the foot, then its drawn letters (read from a canvas as drawn, as «ابدأ»'s: ./ink.ts, on its
// own laid-out baseline) moved into that band (its spare shared 0.55 to the rim's side), by half device pixels.
// Chromium sets the label's alef and lam about 3 painting px higher than WebKit in the same line box, so a fixed gap
// touched the rim there (−0.44 / −0.85 CSS px at 440 / 393) while WebKit cleared it.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react'
import {
  AYAH_END,
  AYAH_SIZE,
  CLOUD,
  CLOUD_UNIT,
  LABEL_GAP,
  LABEL_SIZE,
  RIM,
  ayahLines,
  ayahScale,
  cloudBox,
  cloudShape,
  creamCentre,
  lineParts,
  type CloudShape,
} from './cloud'
import { AYAH_FOR_SCREEN_READER } from './design'
import { CREAM_SRC, CREAM_TILE } from './flower'
import { drawnInkY } from './ink'
import { ringEmpty } from '../../quran/whole-number'

/** The cloud's look: the premium welcome's (its gradient cream, glow and paper, ink #1b3563), or the flower arch's
 *  (the medallion's cream, ink #1b3466 as «مسلم»). */
export type CloudLook = 'premium' | 'flower'
export const AYAH_INK: Record<CloudLook, string> = { premium: '#1b3563', flower: '#1b3466' }
/** The top of the «مسلم» ring's gold over «سورة الرعد» (painting px of 2857; its columns x 500–819, r − b > 40 and
 *  r > 90): 917 in welcome-premium.webp, 916 in the flower-arch paintings (design/welcome-flower/measure.py). */
export const RING_TOP: Record<CloudLook, number> = { premium: 917, flower: 916 }
/** The label's least room under the foot's gold rim and over the ring (painting px; the ruling's 2 and 4), and the share
 *  of the band's spare given to the rim's side (where the two engines' drawn alef and lam vary most: measured up to
 *  2.1 painting px higher than the canvas reads them, the descenders over the ring's scallops 0.6 at most). */
export const LABEL_ROOM = { rim: 2, ring: 4, rimShare: 0.55 } as const

/** Where «سورة الرعد»'s ink top goes, in cloud-local px (`pp`: px per painting px; `inkH`: its drawn height in px): in
 *  the band between the foot's gold rim (its lowest, under the label's middle) + LABEL_ROOM.rim and the ring's top −
 *  LABEL_ROOM.ring, the band's spare shared LABEL_ROOM.rimShare to the rim's side. */
export function labelInkTop(look: CloudLook, pp: number, inkH: number, c: CloudShape = SHAPE): number {
  const top = (c.bottom + RIM) * CLOUD_UNIT + LABEL_ROOM.rim
  const bottom = RING_TOP[look] - CLOUD.y * 2857 - LABEL_ROOM.ring
  return top * pp + LABEL_ROOM.rimShare * ((bottom - top) * pp - inkH)
}

/** The pause mark lowered under its space (the spec: Amiri raises it ~1.4em above the space, onto the line above):
 *  `top: .8em` of its own size, .9 of the line's. */
const MARK_DROP = 0.8 * 0.9
const LINES = ayahLines().map(lineParts)
/** The one cloud, at its design size. */
const SHAPE = cloudShape()

type Layout = { s: number; dx: number; dy: number }
const START: Layout = { s: 1, dx: 0, dy: 0 }

/** The styles (inline: see above). The cloud: a point at its centre, (659.6, 757.8) of the painting (B7: 12 px lower). */
const S_CLOUD: CSSProperties = { position: 'absolute', left: '49.97%', top: '26.524%', width: 0, height: 0, pointerEvents: 'none' }
/** A 1rem probe: the phone's text size changing is seen by its size. */
const S_REM: CSSProperties = { position: 'absolute', width: '1rem', height: 0, visibility: 'hidden' }
/** The ayah: Amiri 700, 42.6 of the painting (14.2 of 440) times its scale, lines 1.5 apart (63.9), lapis #1B3563,
 *  centred, one line each. */
const S_AYAH: CSSProperties = {
  position: 'absolute',
  left: 0,
  top: 0,
  margin: 0,
  fontFamily: 'var(--font-text)',
  fontWeight: 700,
  lineHeight: 1.5,
  color: '#1b3563',
  textAlign: 'center',
  whiteSpace: 'nowrap',
  userSelect: 'none',
  WebkitUserSelect: 'none',
}
/** The pause marks: the space before them kept (a no-break space), the mark lowered under it in gold-brown (the spec:
 *  Amiri raises it ~1.4em above the space, onto the line above). */
const S_MARK: CSSProperties = { position: 'relative', top: '0.8em', fontSize: '0.9em', color: '#8a6a2a' }
/** The end of the ayah: U+06DD with «١٧», Amiri's round frame round the number, in gold, 400. */
const S_END: CSSProperties = { color: '#9a7428', fontWeight: 400 }
/** Its digits on an old web view that leaves them beside an empty ring (quran/whole-number.ts ringEmpty): laid over the ring, in its
 *  middle whichever side of it the engine would have put them and however small it lets a letter be, on the ring's own baseline (a line
 *  of the face's own height from the top of the ring's box), at the size and the height Amiri gives them there (.55 em, .04 up). */
const S_END_RING: CSSProperties = { ...S_END, position: 'relative' }
const S_END_OVER: CSSProperties = { position: 'absolute', top: 0, left: 0, right: 0, textAlign: 'center', lineHeight: 'normal' }
const S_END_IN: CSSProperties = { fontSize: '0.55em', position: 'relative', bottom: '0.077em' }
/** The lines' baselines, read by blockInk: no size. */
const S_BASE: CSSProperties = { display: 'inline-block', width: 0, height: 0, verticalAlign: 'baseline' }

/** The phone's text size: the root's font size over the browser's 16 px (src/text-size.ts sets it), 1 to 2. */
const textScale = () => {
  const px = parseFloat(getComputedStyle(document.documentElement).fontSize)
  return Number.isFinite(px) ? Math.min(2, Math.max(1, Math.round((px / 16) * 1000) / 1000)) : 1
}

/** The ink of the block, in the page's px, from the font's own metrics against the lines' baselines (probes). */
function blockInk(block: HTMLElement, end: string) {
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return null
  const cs = getComputedStyle(block)
  const F = parseFloat(cs.fontSize)
  const fam = cs.fontFamily
  ctx.direction = 'rtl'
  ctx.textAlign = 'right'
  const measure = (weight: number, size: number, s: string) => {
    ctx.font = `${weight} ${size}px ${fam}`
    return ctx.measureText(s)
  }
  let top = Infinity
  let bottom = -Infinity
  let left = Infinity
  let right = -Infinity
  const lines = Array.from(block.querySelectorAll<HTMLElement>('.wl-ayah-line'))
  lines.forEach((line, i) => {
    const { words, mark } = LINES[i]
    const b0 = line.querySelector('.wl-bs')!.getBoundingClientRect().top
    const b1 = line.querySelector('.wl-be')!.getBoundingClientRect().top
    const m = measure(700, F, words)
    if (!(m.actualBoundingBoxAscent > 0)) return
    top = Math.min(top, b0 - m.actualBoundingBoxAscent)
    bottom = Math.max(bottom, b1 + m.actualBoundingBoxDescent)
    if (mark) {
      const k = measure(700, 0.9 * F, mark)
      const base = b1 + MARK_DROP * F
      top = Math.min(top, base - k.actualBoundingBoxAscent)
      bottom = Math.max(bottom, base + k.actualBoundingBoxDescent)
    }
    if (i === LINES.length - 1) {
      const e = measure(400, F, end)
      top = Math.min(top, b1 - e.actualBoundingBoxAscent)
      bottom = Math.max(bottom, b1 + e.actualBoundingBoxDescent)
    }
    const r = line.querySelector('.wl-ayah-text')!.getBoundingClientRect()
    const c = (r.left + r.right) / 2
    const full = measure(700, F, words + (mark ? `\u00A0${mark}` : `\u00A0${end}`))
    left = Math.min(left, c - full.actualBoundingBoxLeft + full.width / 2)
    right = Math.max(right, c + full.actualBoundingBoxRight + full.width / 2)
  })
  if (!Number.isFinite(top)) return null
  return { top, bottom, left, right }
}

/** The flower cloud's cream drawn: its tile loaded in the cloud's own SVG pattern (WebKit loads a pattern's <image> on
 *  its own, after a separate Image of the same file has decoded: the iPhone showed the gold under it for 0.85 s after
 *  the launch screen, B8's simulator run). The welcome waits for it before it is shown (./Welcome.tsx). */
let creamLoaded: () => void = () => undefined
export const creamDrawn = new Promise<void>((r) => {
  creamLoaded = r
})
/** The tile's mean (#dac8a5, its spread under 6 a channel), under the tile: never the gold rim's fill while it loads. */
export const CREAM_MEAN = '#dac8a5'

function CloudSvg({ c, cu, look }: { c: CloudShape; cu: number; look: CloudLook }) {
  const flower = look === 'flower'
  // the medallion's tile at the painting's scale: 400 painting px, in cloud units
  const tile = CREAM_TILE / CLOUD_UNIT
  const box = cloudBox(c)
  const shape = (
    <>
      <rect x={c.rect.x} y={c.rect.y} width={c.rect.w} height={c.rect.h} />
      {c.circles.map((k, i) => (
        <circle key={i} cx={k.x.toFixed(1)} cy={k.y.toFixed(1)} r={k.r.toFixed(1)} />
      ))}
      <path d={c.foot} />
    </>
  )
  const band = { x: box.x, y: c.top - 10, width: box.w, height: c.bottom - c.top + 20 }
  return (
    <svg
      className="wl-cloud-svg"
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      style={{ position: 'absolute', overflow: 'visible', left: box.x * cu, top: box.y * cu, width: box.w * cu, height: box.h * cu }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {flower && (
          <pattern id="wlc-cream" patternUnits="userSpaceOnUse" x={-tile / 2} y={c.top} width={tile} height={tile}>
            <rect x="0" y="0" width={tile} height={tile} fill={CREAM_MEAN} />
            <image href={CREAM_SRC} x="0" y="0" width={tile} height={tile} preserveAspectRatio="none" onLoad={() => creamLoaded()} onError={() => creamLoaded()} />
          </pattern>
        )}
        <linearGradient id="wlc-fill" gradientUnits="userSpaceOnUse" x1="0" y1={c.top} x2="0" y2={c.bottom}>
          <stop offset="0" stopColor="#fffbf1" />
          <stop offset=".55" stopColor="#f5ead0" />
          <stop offset="1" stopColor="#e7d3a7" />
        </linearGradient>
        <radialGradient id="wlc-glow" gradientUnits="userSpaceOnUse" cx="0" cy="-30" r={c.w * 0.5}>
          <stop offset="0" stopColor="#fffdf6" stopOpacity=".9" />
          <stop offset="1" stopColor="#fffdf6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wlc-gold" gradientUnits="userSpaceOnUse" x1={-c.w / 2} y1={c.top} x2={c.w / 2} y2={c.bottom}>
          <stop offset="0" stopColor="#f7e3a3" />
          <stop offset=".25" stopColor="#c99a3e" />
          <stop offset=".5" stopColor="#f3d78e" />
          <stop offset=".75" stopColor="#b0832e" />
          <stop offset="1" stopColor="#ecca7a" />
        </linearGradient>
        <clipPath id="wlc-clip">{shape}</clipPath>
        <filter id="wlc-shadow" x="-10%" y="-20%" width="120%" height="150%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="11" />
          <feOffset dy="7" />
          <feComponentTransfer>
            <feFuncA type="linear" slope=".45" />
          </feComponentTransfer>
        </filter>
        <filter id="wlc-hair" x="-5%" y="-10%" width="110%" height="120%">
          <feMorphology in="SourceAlpha" operator="erode" radius="9" result="a" />
          <feMorphology in="SourceAlpha" operator="erode" radius="10.6" result="b" />
          <feComposite in="a" in2="b" operator="out" result="ring" />
          <feFlood floodColor="#b88d38" />
          <feComposite in2="ring" operator="in" />
        </filter>
        <filter id="wlc-paper">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={3} seed={4} />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0.09" />
          </feComponentTransfer>
        </filter>
      </defs>
      <g filter="url(#wlc-shadow)" fill="#000">
        {shape}
      </g>
      <g fill="url(#wlc-gold)" stroke="url(#wlc-gold)" strokeWidth={RIM * 2}>
        {shape}
      </g>
      <g fill="#7a5a1e" stroke="#7a5a1e" strokeWidth="3" opacity=".35">
        {shape}
      </g>
      <g fill={flower ? 'url(#wlc-cream)' : 'url(#wlc-fill)'}>{shape}</g>
      {!flower && <rect {...band} fill="url(#wlc-glow)" clipPath="url(#wlc-clip)" />}
      {!flower && <rect {...band} filter="url(#wlc-paper)" clipPath="url(#wlc-clip)" />}
      <g filter="url(#wlc-hair)" fill="#000">
        {shape}
      </g>
    </svg>
  )
}

/** The cloud and the reference under it, in the painting's box (`u`: one of 440 in px; `fonts`: measured again when
 *  the fonts come). `a11y`: the cloud's name for the screen reader, its reference alone (the ayah's text is hidden from
 *  it: no automated reading of the Quran, CLAUDE.md §11). */
export function AyahCloud({ u, fonts, label, labelLang, labelRef, labelFit, a11y, look = 'premium' }: { u: number; fonts: number; label: string; labelLang: string; labelRef: Ref<HTMLParagraphElement>; labelFit: number; a11y: string; look?: CloudLook }) {
  // px per cloud unit
  const cu = (u * CLOUD_UNIT) / 3
  const [lay, setLay] = useState<Layout>(START)
  const [apart, setApart] = useState(false)
  const block = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  // measured again when the phone's text size changes (a 1rem probe), when the app comes back, and when the fonts come
  const [again, setAgain] = useState(0)
  useEffect(() => {
    const bump = () => setAgain((n) => n + 1)
    const seen = typeof ResizeObserver === 'function' && probe.current ? new ResizeObserver(bump) : null
    if (probe.current) seen?.observe(probe.current)
    document.addEventListener('visibilitychange', bump)
    return () => {
      seen?.disconnect()
      document.removeEventListener('visibilitychange', bump)
    }
  }, [])
  useLayoutEffect(() => {
    const el = block.current
    if (!el || !(cu > 0)) return
    // Measured from the block as it would be drawn: at the design size first, centred, unmoved; then at its size.
    // React's two values put back through the CSSOM, never as a style="" attribute: the app's Content-Security-Policy
    // (style-src 'self': index.html in the native build, _headers on the web) refuses an attribute set again by
    // setAttribute, and the block then stayed where it was measured, its ink 3–6.5 pt under the cream's centre, each
    // time a later measure came out the same and React had nothing new to set (the iPhone's launch jump, 13 December
    // 2026, relay/w1/0072-review-queue/welcome/ink-fix).
    const beside = ringEmpty(getComputedStyle(el).fontFamily, AYAH_END)
    setApart(beside)
    const end = beside ? AYAH_END[0] : AYAH_END
    const transform = el.style.transform
    const fontSize = el.style.fontSize
    el.style.transform = 'translate(-50%, -50%)'
    el.style.fontSize = `${u * AYAH_SIZE}px`
    const widest = Math.max(...Array.from(el.querySelectorAll('.wl-ayah-text')).map((t) => t.getBoundingClientRect().width)) / cu
    const ink1 = blockInk(el, end)
    let ink = ink1
    let s = 1
    if (ink1) {
      s = ayahScale(textScale(), widest, (ink1.bottom - ink1.top) / cu, SHAPE)
      if (s !== 1) {
        el.style.fontSize = `${u * AYAH_SIZE * s}px`
        ink = blockInk(el, end)
      }
    }
    const r = el.getBoundingClientRect()
    const centre = { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }
    el.style.transform = transform
    el.style.fontSize = fontSize
    if (!ink) return
    // The block's line box is centred on the cloud's centre; its ink then moved onto the cream's centre.
    const cream = creamCentre(SHAPE)
    const dx = cream.x * cu - ((ink.left + ink.right) / 2 - centre.x)
    const dy = cream.y * cu - ((ink.top + ink.bottom) / 2 - centre.y)
    setLay((o) => (o.s === s && Math.abs(o.dx - dx) < 0.01 && Math.abs(o.dy - dy) < 0.01 ? o : { s, dx, dy }))
  }, [u, cu, fonts, again, apart])
  const labelTop = (SHAPE.bottom + LABEL_GAP) * cu
  // «سورة الرعد» by its ink (see the head of this file): measured unmoved, then its ink top put on labelInkTop.
  const labelEl = useRef<HTMLParagraphElement | null>(null)
  const setLabel = useCallback(
    (el: HTMLParagraphElement | null) => {
      labelEl.current = el
      if (typeof labelRef === 'function') labelRef(el)
      else if (labelRef) (labelRef as { current: HTMLParagraphElement | null }).current = el
    },
    [labelRef],
  )
  const [labelDy, setLabelDy] = useState(0)
  useLayoutEffect(() => {
    const el = labelEl.current
    const node = el?.lastChild
    const base = el?.querySelector<HTMLElement>('.wl-bs')
    if (!el || !base || !(node instanceof Text) || !(u > 0)) return
    const transform = el.style.transform
    el.style.transform = 'translate(-50%, -50%)'
    const ink = drawnInkY(node, base.getBoundingClientRect().top)
    const origin = (el.offsetParent ?? el.parentElement)!.getBoundingClientRect().top
    el.style.transform = transform
    if (!ink) return
    // a half device pixel is as fine as the screen draws (as «ابدأ», Welcome.tsx)
    const step = 1 / (2 * (window.devicePixelRatio || 1))
    const dy = Math.round((labelInkTop(look, u / 3, ink.bottom - ink.top) - (ink.top - origin)) / step) * step
    setLabelDy((o) => (Math.abs(o - dy) < 0.01 ? o : dy))
  }, [u, fonts, again, label, labelFit, look, cu])
  return (
    <div className="wl-cloud" data-testid="welcome-cloud" style={S_CLOUD} role="img" lang={labelLang} aria-label={a11y}>
      <span className="wl-rem" ref={probe} aria-hidden="true" style={S_REM} />
      <CloudSvg c={SHAPE} cu={cu} look={look} />
      <div
        className="wl-ayah"
        ref={block}
        lang="ar"
        dir="rtl"
        aria-hidden={AYAH_FOR_SCREEN_READER ? undefined : 'true'}
        data-testid="welcome-ayah"
        data-scale={lay.s}
        style={{ ...S_AYAH, color: AYAH_INK[look], fontSize: u * AYAH_SIZE * lay.s, transform: `translate(calc(-50% + ${lay.dx}px), calc(-50% + ${lay.dy}px))` }}
      >
        {LINES.map(({ words, mark }, i) => (
          <div className="wl-ayah-line" key={i}>
            <span className="wl-ayah-text">
              <span className="wl-bs" style={S_BASE} />
              {words}
              {mark ? (
                <span className="wl-pm" style={S_MARK}>{`\u00A0${mark}`}</span>
              ) : (
                <>
                  {'\u00A0'}
                  {apart ? (
                    <span className="wl-end" style={S_END_RING}>
                      {AYAH_END[0]}
                      <span style={S_END_OVER}>
                        <span style={S_END_IN}>{AYAH_END.slice(1)}</span>
                      </span>
                    </span>
                  ) : (
                    <span className="wl-end" style={S_END}>
                      {AYAH_END}
                    </span>
                  )}
                </>
              )}
              <span className="wl-be" style={S_BASE} />
            </span>
          </div>
        ))}
      </div>
      <p
        className="wl-ref wl-ref-cloud"
        lang={labelLang}
        ref={setLabel}
        aria-hidden="true"
        data-testid="welcome-ref"
        data-dy={labelDy.toFixed(2)}
        style={{
          top: labelTop,
          left: 0,
          transform: `translate(-50%, calc(-50% + ${labelDy}px))`,
          maxWidth: 'none',
          fontFamily: 'var(--font-text)',
          fontWeight: 400,
          fontSize: `calc(var(--u) * ${LABEL_SIZE} * ${labelFit})`,
          lineHeight: 1.5,
          color: '#ecd9a6',
          textShadow: '0 1px 2px rgba(0, 0, 0, 0.5)',
          ['--fit' as string]: String(labelFit),
        }}
      >
        <span className="wl-bs" style={S_BASE} />
        {label}
      </p>
    </div>
  )
}
