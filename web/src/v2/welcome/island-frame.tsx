// The island's setting on the flower-arch welcome (relay/w1/topics/welcome-island.md; Talal 15 December 10:45 and 10:48,
// option A): the clear sky round the cutout and the gold frame round a measured Dynamic Island. Their geometry is in
// ./flower.ts (CLEAR, clearOf, FRAME, frameOf); Welcome.tsx chooses which to draw.
import { CLEAR, FRAME, SKY_SRC, type ClearPiece, type Frame } from './flower'

/** The clear sky round the cutout (./flower.ts CLEAR, clearOf): the pieces the cutout asks for, each over its own element
 *  of the painting, from the one sheet. In the painting's box, over the painting and under the chain. It comes in with the
 *  frame (.wl-isle), not in the launch screen. */
export function ClearSky({ pieces, width }: { pieces: readonly ClearPiece[]; width: number }) {
  const s = width / 1320
  const n = (v: number) => +v.toFixed(3)
  return (
    <div className="wl-isle wl-sky" aria-hidden="true" data-testid="welcome-sky">
      {pieces.map((p) => (
        <svg key={`${p.x}-${p.y}`} width={n(p.w * s)} height={n(p.h * s)} viewBox={`${p.sx} ${p.sy} ${p.w} ${p.h}`} style={{ position: 'absolute', left: n(p.x * s), top: n(p.y * s), overflow: 'hidden' }} focusable="false" data-of={p.of}>
          <image href={SKY_SRC} width={CLEAR.w} height={CLEAR.h} />
        </svg>
      ))}
    </div>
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
