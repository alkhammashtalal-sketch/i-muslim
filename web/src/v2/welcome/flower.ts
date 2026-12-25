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
/** Over the clear sky (skyOf) the sprite's outer columns hidden on each side: its links are columns 10–21 of 32 and their
 *  dark edge one more; past it are the ends of the painting's own sprigs (rows 150–195 and 240–244), which with the rest
 *  of them under the sky stood cut beside the chain. */
export const CHAIN_SIDE = 9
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

// The island's setting (relay/w1/topics/welcome-island.md; Talal 15 December 10:45 on the flower arch «هذا الي عجبني
// لاكن محتاج تشوف حل لتصميم الايلاند الي فوق», and 10:48 «هذا» on option A: island-options/A-gold-setting.png).
//   - Round a Dynamic Island measured in ./island.tsx: a patch of clear sky (below) and the gold frame of option A, the
//     chain leaving the frame's foot on its middle; the frame in place of the cap and the darkening.
//   - A notch measured in NOTCHES (even one whose key is shared: the sky is soft, it needs no exact frame): the sky
//     alone, the chain whole under the notch as before; no frame (notches.md: a key fits more than one notch).
//   - Android's punch hole: the sky alone, the cap as before.
//   - Anything not measured: as before, nothing added.
// iOS gives a web view no word of the island growing (a call, a live activity): the safe area, the window's size and
// the page's events stay the same, and UIKit has no public island frame or state, even natively. So the frame stays
// as it is (item 5: «إن لم يكن في WebView إشارة موثوقة لذلك، يبقى الإطار»); the island grows over it as over the
// painting. The frame and the sky are not in the launch screen: they come in with the pill and «ابدأ» (.wl-isle).

/** The frame of option A, in points: the inner line a capsule 4.3 out from the island's edge (its centre line), 1 wide,
 *  in #D6B262, its corners half its height; a hairline 3.3 further out in the same gold at 45%; the bezel between the
 *  island and the hairline the setting's deep lapis (the mock's 17, 38, 83); a dot 4 across 13 out from the inner line
 *  on each side on the island's middle, a short line either side of it (2.3 clear of the dot: the inner one to the
 *  hairline, the outer one 6 long). Measured on A-gold-setting.png (1320 wide for 440): the line 12 px out, the dot 12 px
 *  across, the dashes 18 px with 7 px gaps. */
export const FRAME = { gap: 4.3, stroke: 1, gold: '#D6B262', outer: 3.3, hair: 0.5, hairOpacity: 0.45, fill: '#112653', dot: 4, dotOut: 13, dashGap: 2.3, dash: 6, dashStroke: 0.6 } as const
export type Capsule = { x: number; y: number; w: number; h: number; r: number }
export type Frame = { cx: number; cy: number; inner: Capsule; outer: Capsule; foot: number; dots: { x: number; y: number }[]; dashes: { x1: number; x2: number; y: number }[] }

/** The frame round an island (points): every part centred on the island's own centre. */
export function frameOf(island: Rect): Frame {
  const grow = (g: number): Capsule => ({ x: island.x - g, y: island.y - g, w: island.w + 2 * g, h: island.h + 2 * g, r: island.h / 2 + g })
  const inner = grow(FRAME.gap)
  const outer = grow(FRAME.gap + FRAME.outer)
  const cx = island.x + island.w / 2
  const cy = island.y + island.h / 2
  const dots: Frame['dots'] = []
  const dashes: Frame['dashes'] = []
  for (const s of [-1, 1]) {
    // the inner line's side, then out from it
    const side = s < 0 ? inner.x : inner.x + inner.w
    const hairSide = s < 0 ? outer.x : outer.x + outer.w
    const dot = side + s * FRAME.dotOut
    dots.push({ x: dot, y: cy })
    const near = dot - s * (FRAME.dot / 2 + FRAME.dashGap)
    const far = dot + s * (FRAME.dot / 2 + FRAME.dashGap)
    dashes.push({ x1: Math.min(hairSide, near), x2: Math.max(hairSide, near), y: cy })
    dashes.push({ x1: Math.min(far, far + s * FRAME.dash), x2: Math.max(far, far + s * FRAME.dash), y: cy })
  }
  return { cx, cy, inner, outer, foot: outer.y + outer.h, dots, dashes }
}

/** The clear sky round the cutout (item 2), in points: from the screen's top edge to 78 down, from 37 left of the cutout
 *  to 37 right of it; its sides and foot fading out over their last 9 (the top is the screen's edge). The ground is the
 *  painting's own lapis (SKY_SRC, design/welcome-flower/make-sky.py: one piece of 900 × 280 painting px, at the
 *  painting's scale from the patch's top left corner, larger than every patch, so no seam; its mirror images beyond it
 *  only on a larger patch). Over the painting, under the chain: the chain and the lantern stay. */
export const SKY = { side: 37, foot: 78, feather: 9, w: 900, h: 280 } as const
export const SKY_SRC = '/art/welcome-flower-sky.webp'
export function skyOf(cut: Rect, artTop = 0): Rect {
  // never above the painting (the flower arch hangs from the top of a screen taller than it, artBox's `top`, so this is
  // the screen's top there too)
  const y = Math.max(0, artTop)
  return { x: cut.x - SKY.side, y, w: cut.w + 2 * SKY.side, h: Math.max(0, SKY.foot - y) }
}

/** A notch measured in NOTCHES, its key shared or not: the sky's place (the cap waits for an exact frame, notchOf). */
export function notchSkyOf(w: number, h: number, top: number): Rect | null {
  const r = (n: number) => Math.round(n)
  return NOTCHES.find((k) => k.w === r(w) && k.h === r(h) && k.top === r(top))?.notch ?? null
}
