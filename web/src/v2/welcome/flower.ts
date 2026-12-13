// B8, «القوس من الورد» (relay/w1/topics/welcome-flower-arch.md item 3; Talal 13 December 16:41 «لازم تجهز تصاميم
// للايلاند» and 16:58 «الجوالات اللي بيكون فيها ايلاند المفروض يكون التصميم متوافق مع الايلاند حقتها»). Two tops for the
// one painting, by what sits in the middle of the screen's top edge:
//   - a Dynamic Island, a notch or a punch hole in the middle: the chain painting with its chain above the lantern's hook
//     taken out (design/welcome-flower/make-art.py), and the chain hung again from under the cutout to the hook: the
//     painting's own chain pixels (welcome-flower-chain.webp, x 644–675, rows 0–285 of 1320 × 2857), shown from just under
//     the cutout down, so below it the page is the chain painting to the pixel; a small gold cap at the cutout's foot
//     (mock-island.png, mock-notch.png) and, round an island or a hole, a soft darkening above and beside it
//     (mock-island.png: about 7% at its edge, gone some 45 pt out; none under it);
//   - nothing there (the SE, the iPad, Android with no cutout or one at a corner, and the browser): the rosette painting
//     as it is, the status bar hidden on the welcome page (the clock falls on the rosette), shown again as it goes.
// The cutout: on the iPhone known by the top inset (44 or more: an island or a notch, add257 §3) and its frame by the
// screen's size and inset (the islands of ./island.tsx, the notches below, measured on Xcode's simulators); on Android
// from the system's DisplayCutout (web/src/native/android/bars.ts, AndroidBarsPlugin.java). A cutout with no measured
// frame keeps the chain whole to the top edge, under the cutout, with no cap: never a cap guessed beside it.
import type { Rect } from './island'

export type FlowerTop = 'chain' | 'rosette'
/** What sits in the middle of the top edge, in the screen's own points (CSS px): its kind and its frame. */
export type Cutout = { kind: 'island' | 'notch' | 'hole'; rect: Rect | null }

/** The chain painting's own chain, shown from under the cutout (painting px of 1320 × 2857): the sprite's box. The links
 *  above the hook's ring (rows 270–284) were x 652–667 in rows 0–269; the sprite is wider so its edges lie on lapis. */
export const CHAIN = { src: '/art/welcome-flower-chain.webp', x: 644, y: 0, w: 32, h: 286 } as const
/** The chain's axis in the painting (px of 1320), and the hook's ring (its top). */
export const CHAIN_X = 659.5
export const HOOK_TOP = 270
/** The rosette painting, as it is (1320 × 2857, lossless). */
export const ROSETTE_SRC = '/art/welcome-flower-rosette.webp'
/** The cream of the «مسلم» medallion (flower-arch/cream_tile.png, 400 × 400 at the painting's 1320 scale, its four
 *  quarters mirrored so it tiles with no seam), for the cloud's ground (item 4). */
export const CREAM_SRC = '/art/welcome-flower-cream.webp'
export const CREAM_TILE = 400
/** The painting's own edge colour row by row (2 × 2857: its left and right columns, smoothed over 25 rows;
 *  design/welcome-flower/make-art.py step 5), laid behind the painting over its rows where the screen is wider than the
 *  painting (the SE, 320 × 568, the iPad): the lapis, the river and the meadow go on to the screen's edge instead of
 *  ending at the painting's side over one flat lapis (B8, the coordinator's 18:15 ruling on 320/375). The painting is
 *  not stretched, cropped or touched. */
export const EDGE_SRC = '/art/welcome-flower-edge.webp'

/** The cap at the cutout's foot (points): a gold bowl 19 wide and 6.8 deep, its top on the cutout's foot, and a ring of
 *  2.2 under it; the chain shown from CLIP under the foot (its cut link behind the ring). */
export const CAP = { w: 19, h: 6.8, ring: 2.2, ringY: 8.6, stroke: 1.1, clip: 7.6 } as const
/** The darkening round an island or a hole: black at 0.16 behind the cutout, blurred by 14 pt, faded out from the
 *  cutout's middle to its foot (none under it, as in mock-island.png). */
export const SHADE = { opacity: 0.16, blur: 14 } as const

/** The notches, measured 13 December 2026 on Xcode 26's simulators like the islands (relay/w1/0072-review-queue/
 *  welcome-garden/flower-arch/after-b8/notches.md): `simctl io screenshot --mask=black` over Settings in light, the
 *  notch's black at its half depth (its body; the shoulders above it wider) and its foot under the screen's middle, in
 *  points (the 13 mini's screenshot is 1080 wide for 375 points). Screen width × height and the top inset are the key.
 *  `shared`: the other models with the same key whose notch is not this one, by the simulator's own sensor-bar drawing
 *  in each device type (sensor_bar_class_0x.pdf): the 13, 13 Pro and 14 draw the 16e's (the same file, 176 × 34), the
 *  12 and 12 Pro a wider one (222 × 32), the 12 mini a wider one than the 13 mini's (242 × 34 against 189 × 38). A web
 *  page cannot tell those models apart, so a key shared with a different notch gets no cap: the chain whole under the
 *  notch, as on a model not measured (the independent review of B8). Today both keys are shared, so no notch has a cap;
 *  the islands (./island.tsx) and Android's reported hole keep theirs. Every notched iPhone has a top inset of 44 or
 *  more, so it takes the chain painting (flowerTop), the 2× XR and 11 included. */
export const NOTCHES: readonly { w: number; h: number; top: number; notch: Rect; devices: string; shared: readonly string[] }[] = [
  { w: 375, h: 812, top: 50, notch: { x: 101.39, y: 0, w: 172.22, h: 37.5 }, devices: 'iPhone 13 mini (iOS 26.3)', shared: ['iPhone 12 mini'] },
  { w: 390, h: 844, top: 47, notch: { x: 115.33, y: 0, w: 159.33, h: 33.67 }, devices: 'iPhone 16e (iOS 18.5)', shared: ['iPhone 12', 'iPhone 12 Pro'] },
]

/** The notch's frame on this screen, or null where it was not measured or its key is shared with a different notch. */
export function notchOf(w: number, h: number, top: number): Rect | null {
  const r = (n: number) => Math.round(n)
  const n = NOTCHES.find((k) => k.w === r(w) && k.h === r(h) && k.top === r(top))
  return n && n.shared.length === 0 ? n.notch : null
}

/** A punch hole Android reports (CSS px of the web view, `width` its width): the one whose middle is within 12% of the
 *  screen's middle and whose foot is in the top 12% of the screen, or null (none, or one at a corner). */
export function centreHole(rects: readonly Rect[], width: number, height: number): Rect | null {
  if (!(width > 0) || !(height > 0)) return null
  return rects.find((r) => r.w > 0 && r.h > 0 && Math.abs(r.x + r.w / 2 - width / 2) <= 0.12 * width && r.y + r.h <= 0.12 * height) ?? null
}

/** The top for this screen: the chain where a cutout sits in the middle of the top edge, else the rosette. In a browser
 *  `asked` (?wltop=chain|rosette, for the launch image and the tests) chooses; with nothing asked, the rosette (a
 *  browser gives no cutout: a page tab is under the browser's own bar, and a home-screen web app keeps the status bar). */
export function flowerTop(o: { ios: boolean; android: boolean; safeTop: number; hole: Rect | null; asked?: string | null }): FlowerTop {
  if (o.ios) return o.safeTop >= 44 ? 'chain' : 'rosette'
  if (o.android) return o.hole ? 'chain' : 'rosette'
  return o.asked === 'chain' ? 'chain' : 'rosette'
}

/** The cutout under which the chain hangs, in points: an island (./island.tsx), a notch (above) or Android's hole; null
 *  where its frame was not measured (the chain then runs whole to the top edge, under it). */
export function cutoutOf(o: { ios: boolean; island: Rect | null; notch: Rect | null; hole: Rect | null }): Cutout | null {
  if (o.ios) return o.island ? { kind: 'island', rect: o.island } : o.notch ? { kind: 'notch', rect: o.notch } : null
  return o.hole ? { kind: 'hole', rect: o.hole } : null
}

/** How much of the chain sprite is hidden from its top, in the art box's px: down to just under the cutout's foot, or
 *  nothing (no measured cutout: the chain whole, under it). `artTop` is the painting's top on the screen. */
export function chainClip(cut: Cutout | null, artTop: number, artH: number): number {
  if (!cut?.rect) return 0
  const spriteH = (CHAIN.h / 2857) * artH
  return Math.min(spriteH, Math.max(0, cut.rect.y + cut.rect.h + CAP.clip - artTop))
}

/** The cap's bowl under a cutout whose foot is at y, centred on x (points). */
export function capPath(x: number, y: number): string {
  const h = CAP.w / 2
  const f = (n: number) => +n.toFixed(2)
  return `M${f(x - h)} ${f(y)} L${f(x + h)} ${f(y)} Q${f(x + h - 1.5)} ${f(y + CAP.h - 0.3)} ${f(x)} ${f(y + CAP.h)} Q${f(x - h + 1.5)} ${f(y + CAP.h - 0.3)} ${f(x - h)} ${f(y)} Z`
}
