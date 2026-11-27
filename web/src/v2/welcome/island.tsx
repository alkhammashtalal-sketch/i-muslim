// The island's ornament on the welcome page (add-on 0072-add257 §4, Talal 27 November 17:12): a gold rim round the
// Dynamic Island and one leaf and one bead on each side, the geometry of the approved
// relay/w1/0072-review-queue/welcome-lamp/island-ornament.svg (an island 126 × 37 at x 37, y 11) scaled to the island
// as measured. iOS gives no frame for the island, so its frame is the measured one, by the screen's size and its top
// inset (relay/w1/0072-review-queue/welcome-lamp/islands.md: each Dynamic Island simulator of Xcode 26.2). A phone not in
// the table gets nothing: never a guessed rim that misses the island. Not on the notch phones, the SE, the iPad or
// Android. Not in the launch screen: it comes in with the pill and «ابدأ» (welcome.css), and stays in the brief welcome.
export type Rect = { x: number; y: number; w: number; h: number }
/** The table (islands.md): screen width × height and the top inset, in points, → the island's frame. */
export const ISLANDS: readonly { w: number; h: number; top: number; island: Rect; devices: string }[] = [
  // Measured 27 November 2026 on Xcode 26.2's simulators: the island as SpringBoard draws it into the screen (a plain
  // screenshot over a light ground; the alpha mask of `simctl io screenshot --mask=alpha` leaves it out on this Xcode),
  // the top inset read by the welcome page itself in the app (islands.md).
  { w: 393, h: 852, top: 59, island: { x: 133.95, y: 11.28, w: 125.11, h: 36.78 }, devices: 'iPhone 16 (iOS 18.5)' },
  { w: 430, h: 932, top: 59, island: { x: 152.28, y: 11.28, w: 125.44, h: 36.78 }, devices: 'iPhone 16 Plus (iOS 18.5)' },
  { w: 402, h: 874, top: 62, island: { x: 138.28, y: 13.94, w: 125.44, h: 36.78 }, devices: 'iPhone 16 Pro (iOS 18.5), 17 Pro and 17 (iOS 26.3)' },
  { w: 440, h: 956, top: 62, island: { x: 157.28, y: 13.94, w: 125.44, h: 36.78 }, devices: 'iPhone 16 Pro Max (iOS 18.1, 18.5), 17 Pro Max (iOS 26.3)' },
  { w: 420, h: 912, top: 68, island: { x: 147.28, y: 19.94, w: 125.45, h: 36.78 }, devices: 'iPhone Air (iOS 26.3)' },
]

/** The island's frame on this screen, or null where it was not measured. */
export function islandOf(w: number, h: number, top: number): Rect | null {
  const r = (n: number) => Math.round(n)
  return ISLANDS.find((i) => i.w === r(w) && i.h === r(h) && i.top === r(top))?.island ?? null
}

/** The rim: the island grown by 3.5 on every side, its corners half its height and 3.5; a stroke of 1.3. */
export const RIM = { grow: 3.5, stroke: 1.3 }
/** The leaf from 7 to 21 out from the island's edge, the bead at 24 (r 1.4), on the island's vertical centre. */
export const LEAF = { from: 7, to: 21, bead: 24, r: 1.4 }

/** The leaf on one side (s = -1 left, +1 right) from the island's edge e, at the height c: island-ornament.svg's path
 *  «M30 29.5 C25 25 19 26 16 29.5 C19 33 25 34 30 29.5 Z» (the edge at 37, the centre at 29.5), moved there. */
export function leafPath(e: number, c: number, s: -1 | 1): string {
  const x = (d: number) => +(e + s * d).toFixed(2)
  const y = (d: number) => +(c + d).toFixed(2)
  return `M${x(7)} ${y(0)} C${x(12)} ${y(-4.5)} ${x(18)} ${y(-3.5)} ${x(21)} ${y(0)} C${x(18)} ${y(3.5)} ${x(12)} ${y(4.5)} ${x(7)} ${y(0)} Z`
}

export function IslandOrnament({ island, w, h }: { island: Rect; w: number; h: number }) {
  const g = RIM.grow
  const c = island.y + island.h / 2
  return (
    <svg className="wl-isle" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false" data-testid="welcome-island">
      <defs>
        <linearGradient id="wl-isle-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff0c4" />
          <stop offset=".5" stopColor="#f0d58f" />
          <stop offset="1" stopColor="#8f6a26" />
        </linearGradient>
      </defs>
      <rect x={island.x - g} y={island.y - g} width={island.w + 2 * g} height={island.h + 2 * g} rx={island.h / 2 + g} fill="none" stroke="url(#wl-isle-g)" strokeWidth={RIM.stroke} />
      <path d={leafPath(island.x, c, -1)} fill="url(#wl-isle-g)" />
      <circle cx={island.x - LEAF.bead} cy={c} r={LEAF.r} fill="#f0d58f" />
      <path d={leafPath(island.x + island.w, c, 1)} fill="url(#wl-isle-g)" />
      <circle cx={island.x + island.w + LEAF.bead} cy={c} r={LEAF.r} fill="#f0d58f" />
    </svg>
  )
}
