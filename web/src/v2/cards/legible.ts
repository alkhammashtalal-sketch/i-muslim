// The cards' legibility rules (add-on 0072-add162 §1), for every design, current or to come: pure, no canvas, so the
// unit tests read the same numbers draw.ts draws with (worker/test/cards-legible-0072-add162.test.ts).
//
// 1. The least size of each text, as the card shows on a phone 390 points wide: the 1080 px image is drawn 390 pt wide,
//    so a point is 1080 / 390 ≈ 2.77 px of the card:
//      body   (the ayah, a hadith, a saying, the app's explanation, a text in another language) 16 pt → 45 px;
//      source (the source line, the place, the grade and takhrij, the meaning and its translator, «النص بالعربية») 12 pt → 34 px;
//      chrome (the card's number, a heading or title, the app's name, the cover's small lines, the closing card's hint) 11 pt → 31 px.
//    Each the points times 1080 / 390, rounded up (44.3, 33.2, 30.5): never under the point size. A long text is drawn
//    smaller down to these and no further: what does not fit then goes on more cards (./model.ts).
// 2. Every text against its ground at 4.5:1 at the least (WCAG 2 AA), checked for each design.
// 3. A story (9:16) keeps every text out of the bands its app draws over: Instagram's or Snapchat's (SAFE).

/** The three roles of a text and their least size in points on a 390-pt screen (add-on 0072-add162 §1). */
export const MIN_PT = { body: 16, source: 12, chrome: 11 } as const
export type TextRole = keyof typeof MIN_PT
/** The width in points of the phone the cards are judged on (iPhone 12–16, 390 pt). */
export const SCREEN_PT = 390

/** The least size in px of a role on a card `W` px wide: 45, 34 and 31 on the cards' 1080. */
export const minPx = (role: TextRole, W = 1080): number => Math.ceil((MIN_PT[role] * W) / SCREEN_PT)

/** A size floored at its role's least (and never a fraction finer than half a pixel). */
export const floorPx = (role: TextRole, px: number, W = 1080): number => Math.max(minPx(role, W), Math.round(px * 2) / 2)

/** The least contrast of a text on its ground (WCAG 2.x AA, normal text). */
export const MIN_CONTRAST = 4.5

/** The bands of a 9:16 card where each app draws its own buttons, names and reply bar, in card px on 1080 × 1920: no
 *  text of a card in them (add-on 0072-add163 §٤ الوضوح 2: two shapes, each its own app's numbers). The quotes, the
 *  pages and what each publishes: docs/CARDS_SAFE_ZONES.md.
 *  - «قصة إنستغرام»: Meta publishes no number for an ordinary (non-ad) story, only for ads in Stories and Reels: «leave
 *    roughly 14% of the top, 35% of the bottom and 6% on each side» → 269, 672 and 65 px. Kept, the safer, with that
 *    note (the bottom band is where an ordinary story's reply bar and buttons lie too).
 *  - «سناب»: Snap's own, «the top 150 px and the bottom 330 px» of a 1080 × 1920 Snap free of text and logos; no side
 *    number, so Meta's 6% (65 px) there. */
export const SAFE = {
  post: { top: 0, bottom: 0, side: 0 },
  square: { top: 0, bottom: 0, side: 0 },
  story: { top: Math.ceil(1920 * 0.14), bottom: Math.ceil(1920 * 0.35), side: Math.ceil(1080 * 0.06) },
  snap: { top: 150, bottom: 330, side: Math.ceil(1080 * 0.06) },
} as const
/** Instagram's story bands (kept under this name for the stage-one callers). */
export const STORY_SAFE = SAFE.story

/** Instagram's limit of photos in one carousel post (Meta, August 2024): a set over it is made as several posts, each
 *  with its own cover and closing card (./model.ts postsOf). The story and Snapchat take the cards one by one. */
export const POST_LIMIT = 20

// MARK: - Contrast

type RGBA = [number, number, number, number]

/** A CSS colour as the cards write them: #rgb, #rrggbb, rgb(…) or rgba(…). */
export function parseColor(c: string): RGBA {
  const s = c.trim().toLowerCase()
  if (s.startsWith('#')) {
    const h = s.length === 4 ? [...s.slice(1)].map((x) => x + x).join('') : s.slice(1, 7)
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1]
  }
  const m = /rgba?\(([^)]+)\)/.exec(s)
  if (!m) throw new Error(`colour ${c}`)
  const v = m[1].split(',').map((x) => parseFloat(x))
  return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]
}

/** `top` over `under` (each with its alpha, times `alpha` for the top). */
export function over(top: string | RGBA, under: string | RGBA, alpha = 1): RGBA {
  const t = typeof top === 'string' ? parseColor(top) : top
  const u = typeof under === 'string' ? parseColor(under) : under
  const a = t[3] * alpha
  return [t[0] * a + u[0] * (1 - a), t[1] * a + u[1] * (1 - a), t[2] * a + u[2] * (1 - a), 1]
}

const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
export const luminance = (c: string | RGBA): number => {
  const [r, g, b] = typeof c === 'string' ? parseColor(c) : c
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** The contrast of a text colour (drawn at `alpha`) on its ground, as WCAG 2 measures it. */
export function contrast(ink: string, ground: string | RGBA, alpha = 1): number {
  const g = typeof ground === 'string' ? over(ground, [255, 255, 255, 1]) : ground
  const a = luminance(over(ink, g, alpha))
  const b = luminance(g)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}
