// The gilded cloud with the ayah, live (relay/w1/topics/welcome-premium.md): the shape, the gold, the paper and the
// shadow of the reference (welcome-garden/build/ov_P.html) as SVG, and the ayah over it as text in Amiri, from
// ring-ayah.ts letter for letter, in three lines split at its two pause marks. Not a picture: it follows the phone's text
// size (the root's font size, 100%–200%), the cloud growing with it (across; then upward, its foot kept, as far as the
// pill allows; then down) so no word is ever cut.
// Its ink is centred on the cream by measure (Talal's rule, CLAUDE.md §8): the drawn letters, their marks with them,
// read from the font (canvas metrics) against each line's baseline, the block moved by the difference.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import {
  AYAH_END,
  CLOUD,
  CLOUD_UNIT,
  LABEL_GAP,
  RIM,
  ayahLines,
  cloudBox,
  cloudGrowth,
  cloudShape,
  creamCentre,
  lineParts,
  scrollPath,
  tailStarts,
  type CloudShape,
} from './cloud'
import { AYAH_FOR_SCREEN_READER } from './design'

/** The pause mark lowered under its space (the spec: Amiri raises it ~1.4em above the space, onto the line above):
 *  `top: .8em` of its own size, .9 of the line's. */
const MARK_DROP = 0.8 * 0.9
const LINES = ayahLines().map(lineParts)
/** The pill's foot in the painting (welcome.css: its centre at 16.49%, 34 of 440 high) and the room kept under it. */
const PILL_FOOT = 0.1649 * 2857 + 17 * 3
const UNDER_PILL = 12

type Layout = { w: number; h: number; wrap: number | null; ts: number; dx: number; dy: number; push: number }
const START: Layout = { w: CLOUD.w, h: CLOUD.h, wrap: null, ts: 1, dx: 0, dy: 0, push: 0 }

/** The phone's text size: the root's font size over the browser's 16 px (src/text-size.ts sets it), 1 to 2. */
const textScale = () => {
  const px = parseFloat(getComputedStyle(document.documentElement).fontSize)
  return Number.isFinite(px) ? Math.min(2, Math.max(1, Math.round((px / 16) * 1000) / 1000)) : 1
}

/** The ink of the block, in the page's px, from the font's own metrics against the lines' baselines (probes). */
function blockInk(block: HTMLElement, wrapped: boolean) {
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
      const e = measure(400, F, AYAH_END)
      top = Math.min(top, b1 - e.actualBoundingBoxAscent)
      bottom = Math.max(bottom, b1 + e.actualBoundingBoxDescent)
    }
    if (!wrapped) {
      const r = line.querySelector('.wl-ayah-text')!.getBoundingClientRect()
      const c = (r.left + r.right) / 2
      const full = measure(700, F, words + (mark ? `\u00A0${mark}` : `\u00A0${AYAH_END}`))
      left = Math.min(left, c - full.actualBoundingBoxLeft + full.width / 2)
      right = Math.max(right, c + full.actualBoundingBoxRight + full.width / 2)
    } else
      // wrapped (a very large text size): each visual line's own box, from the text's fragments
      for (const r of Array.from(line.querySelector('.wl-ayah-text')!.getClientRects())) {
        left = Math.min(left, r.left)
        right = Math.max(right, r.right)
      }
  })
  if (!Number.isFinite(top)) return null
  return { top, bottom, left, right }
}

function CloudSvg({ c, cu }: { c: CloudShape; cu: number }) {
  const box = cloudBox(c)
  const shape = (
    <>
      <rect x={c.rect.x} y={c.rect.y} width={c.rect.w} height={c.rect.h} />
      {c.circles.map((k, i) => (
        <circle key={i} cx={k.x.toFixed(1)} cy={k.y.toFixed(1)} r={k.r.toFixed(1)} />
      ))}
    </>
  )
  const band = { x: box.x, y: c.top - 10, width: box.w, height: c.bottom - c.top + 20 }
  return (
    <svg
      className="wl-cloud-svg"
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      style={{ left: box.x * cu, top: box.y * cu, width: box.w * cu, height: box.h * cu }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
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
      <g fill="url(#wlc-fill)">{shape}</g>
      <rect {...band} fill="url(#wlc-glow)" clipPath="url(#wlc-clip)" />
      <rect {...band} filter="url(#wlc-paper)" clipPath="url(#wlc-clip)" />
      <g filter="url(#wlc-hair)" fill="#000">
        {shape}
      </g>
      {tailStarts(c).map((t) => (
        <g key={t.s}>
          <path d={scrollPath(t.x, t.y, t.s)} fill="none" stroke="url(#wlc-gold)" strokeWidth="6.5" strokeLinecap="round" />
          <path d={scrollPath(t.x, t.y, t.s)} fill="none" stroke="#fff4cf" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
        </g>
      ))}
    </svg>
  )
}

/** The cloud and the reference under it, in the painting's box (`u`: one of 440 in px; `fonts`: measured again when
 *  the fonts come). */
export function AyahCloud({ u, fonts, label, labelLang, labelRef, labelFit }: { u: number; fonts: number; label: string; labelLang: string; labelRef: Ref<HTMLParagraphElement>; labelFit: number }) {
  // px per cloud unit
  const cu = (u * CLOUD_UNIT) / 3
  const [lay, setLay] = useState<Layout>(START)
  const shape = useMemo(() => cloudShape(lay.w, lay.h), [lay.w, lay.h])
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
    const ts = textScale()
    // Measured from the block as it would be drawn at this size: unwrapped first, centred, unmoved.
    const before = { style: el.getAttribute('style'), cls: el.className }
    el.style.setProperty('--ts', String(ts))
    el.style.maxWidth = 'none'
    el.style.transform = 'translate(-50%, -50%)'
    el.classList.remove('wl-ayah-wrap')
    const widest = Math.max(...Array.from(el.querySelectorAll('.wl-ayah-text')).map((s) => s.getBoundingClientRect().width)) / cu
    const g0 = cloudGrowth(widest, 0)
    let wrap: number | null = null
    if (widest > g0.roomW) {
      wrap = g0.roomW
      el.style.maxWidth = `${wrap * cu}px`
      el.classList.add('wl-ayah-wrap')
    }
    const ink = blockInk(el, wrap !== null)
    const r = el.getBoundingClientRect()
    const centre = { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }
    if (before.style === null) el.removeAttribute('style')
    else el.setAttribute('style', before.style)
    el.className = before.cls
    if (!ink) return
    const g = cloudGrowth(widest, (ink.bottom - ink.top) / cu)
    const c = cloudShape(g.w, g.h)
    const cream = creamCentre(c)
    // A larger cloud grows upward first, its foot where it was (so «سورة الرعد» and the medallion under it stay as they
    // are), up to 12 px under the pill's foot; only then down (cloud units; painting px for the pill).
    const up = cloudShape().bottom - c.bottom
    const rimTop = CLOUD.y * 2857 + (c.top + up - RIM) * CLOUD_UNIT
    const push = up + Math.max(0, (PILL_FOOT + UNDER_PILL - rimTop) / CLOUD_UNIT)
    // The block's line box is centred on the cloud's centre; its ink then moved onto the cream's centre.
    const inkX = (ink.left + ink.right) / 2
    const dx = cream.x * cu - (inkX - centre.x)
    const dy = cream.y * cu - ((ink.top + ink.bottom) / 2 - centre.y)
    const n: Layout = { w: g.w, h: g.h, wrap, ts, dx, dy, push }
    setLay((o) =>
      o.w === n.w && o.h === n.h && o.wrap === n.wrap && o.ts === n.ts && Math.abs(o.dx - n.dx) < 0.01 && Math.abs(o.dy - n.dy) < 0.01 && Math.abs(o.push - n.push) < 0.01 ? o : n,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cu, fonts, again])
  const labelTop = (shape.bottom + LABEL_GAP) * cu
  return (
    <div className="wl-cloud" data-testid="welcome-cloud" style={{ transform: lay.push ? `translateY(${lay.push * cu}px)` : undefined }}>
      <span className="wl-rem" ref={probe} aria-hidden="true" />
      <CloudSvg c={shape} cu={cu} />
      <div
        className={`wl-ayah${lay.wrap !== null ? ' wl-ayah-wrap' : ''}`}
        ref={block}
        lang="ar"
        dir="rtl"
        aria-hidden={AYAH_FOR_SCREEN_READER ? undefined : 'true'}
        data-testid="welcome-ayah"
        style={{
          ['--ts' as string]: String(lay.ts),
          maxWidth: lay.wrap !== null ? lay.wrap * cu : undefined,
          transform: `translate(calc(-50% + ${lay.dx}px), calc(-50% + ${lay.dy}px))`,
        }}
      >
        {LINES.map(({ words, mark }, i) => (
          <div className="wl-ayah-line" key={i}>
            <span className="wl-ayah-text">
              <span className="wl-bs" />
              {words}
              {mark ? (
                <span className="wl-pm">{` ${mark}`}</span>
              ) : (
                <>
                  {' '}
                  <span className="wl-end">{AYAH_END}</span>
                </>
              )}
              <span className="wl-be" />
            </span>
          </div>
        ))}
      </div>
      <p className="wl-ref wl-ref-cloud" lang={labelLang} ref={labelRef} aria-hidden="true" data-testid="welcome-ref" style={{ top: labelTop, ['--fit' as string]: String(labelFit) }}>
        {label}
      </p>
    </div>
  )
}
