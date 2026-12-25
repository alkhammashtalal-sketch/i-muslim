// The island's setting on the flower-arch welcome (relay/w1/topics/welcome-island.md; Talal 15 December 10:45 and 10:48,
// option A): the clear sky round the cutout and the gold frame round a measured Dynamic Island. Their geometry is in
// ./flower.ts (SKY, skyOf, FRAME, frameOf); Welcome.tsx chooses which to draw.
import { FRAME, SKY, SKY_SRC, type Frame } from './flower'

/** The clear sky round the cutout (./flower.ts SKY): one piece of the painting's own lapis at the painting's scale, from
 *  the patch's top left corner (its mirror images beyond it, on a patch larger than the piece); its sides and foot fading
 *  out over 9 pt. In the painting's box, over the painting and under the chain. It comes in with the frame (.wl-isle),
 *  not in the launch screen. */
export function SkyPatch({ sky, box }: { sky: { x: number; y: number; w: number; h: number }; box: { left: number; top: number; width: number } }) {
  const s = box.width / 1320
  const tw = SKY.w * s
  const th = SKY.h * s
  const x = sky.x - box.left
  const y = sky.y - box.top
  const f = SKY.feather
  const n = (v: number) => +v.toFixed(3)
  return (
    <svg className="wl-isle wl-sky" width={n(sky.w)} height={n(sky.h)} viewBox={`0 0 ${n(sky.w)} ${n(sky.h)}`} style={{ left: n(x), top: n(y) }} aria-hidden="true" focusable="false" data-testid="welcome-sky">
      <defs>
        <pattern id="wl-sky-p" patternUnits="userSpaceOnUse" x="0" y="0" width={n(2 * tw)} height={n(2 * th)}>
          <image href={SKY_SRC} width={n(tw)} height={n(th)} preserveAspectRatio="none" />
          <image href={SKY_SRC} width={n(tw)} height={n(th)} preserveAspectRatio="none" transform={`translate(${n(2 * tw)} 0) scale(-1 1)`} />
          <image href={SKY_SRC} width={n(tw)} height={n(th)} preserveAspectRatio="none" transform={`translate(0 ${n(2 * th)}) scale(1 -1)`} />
          <image href={SKY_SRC} width={n(tw)} height={n(th)} preserveAspectRatio="none" transform={`translate(${n(2 * tw)} ${n(2 * th)}) scale(-1 -1)`} />
        </pattern>
        <linearGradient id="wl-sky-x" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={n(sky.w)} y2="0">
          <stop offset="0" stopColor="#000" />
          <stop offset={n(f / sky.w)} stopColor="#fff" />
          <stop offset={n(1 - f / sky.w)} stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <linearGradient id="wl-sky-y" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={n(sky.h)}>
          <stop offset={n(1 - f / sky.h)} stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="wl-sky-mx" maskUnits="userSpaceOnUse" x="0" y="0" width={n(sky.w)} height={n(sky.h)}>
          <rect width={n(sky.w)} height={n(sky.h)} fill="url(#wl-sky-x)" />
        </mask>
        <mask id="wl-sky-my" maskUnits="userSpaceOnUse" x="0" y="0" width={n(sky.w)} height={n(sky.h)}>
          <rect width={n(sky.w)} height={n(sky.h)} fill="url(#wl-sky-y)" />
        </mask>
      </defs>
      <g mask="url(#wl-sky-my)">
        <rect width={n(sky.w)} height={n(sky.h)} fill="url(#wl-sky-p)" mask="url(#wl-sky-mx)" />
      </g>
    </svg>
  )
}

/** The gold frame of option A round a measured Dynamic Island (./flower.ts FRAME, frameOf): the bezel, the inner line,
 *  the hairline, and a dot with its two short lines on each side; in the screen's own points, nothing to touch. The
 *  chain is shown from the frame's foot (chainClip: the island's foot + CAP.clip, the hairline's line). It comes in with
 *  the pill and «ابدأ» (.wl-isle), not in the launch screen, and stays while the page is shown (item 5: no signal). */
export function IslandFrame({ frame, w, h }: { frame: Frame; w: number; h: number }) {
  const n = (v: number) => +v.toFixed(3)
  const cap = (c: Frame['inner']) => ({ x: n(c.x), y: n(c.y), width: n(c.w), height: n(c.h), rx: n(c.r) })
  return (
    <svg className="wl-isle wl-frame" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false" data-testid="welcome-island-frame">
      <rect {...cap(frame.outer)} fill={FRAME.fill} />
      <rect {...cap(frame.outer)} fill="none" stroke={FRAME.gold} strokeOpacity={FRAME.hairOpacity} strokeWidth={FRAME.hair} />
      <rect {...cap(frame.inner)} fill="none" stroke={FRAME.gold} strokeWidth={FRAME.stroke} />
      {frame.dashes.map((d, i) => (
        <line key={i} x1={n(d.x1)} y1={n(d.y)} x2={n(d.x2)} y2={n(d.y)} stroke={FRAME.gold} strokeWidth={FRAME.dashStroke} />
      ))}
      {frame.dots.map((d, i) => (
        <circle key={i} cx={n(d.x)} cy={n(d.y)} r={FRAME.dot / 2} fill={FRAME.gold} />
      ))}
    </svg>
  )
}
