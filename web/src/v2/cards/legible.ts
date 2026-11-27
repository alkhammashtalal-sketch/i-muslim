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

// MARK: - A decorative face by its letters' real height (add-on 0072-add170 §٢)
// A face's nominal size says little of how large its letters look: the same 31 px is a small Katibeh and a large Kufam.
// So a decorative face is held to the least sizes by the height of its letters, measured against the plain naskh the
// least sizes were set for: Noto Naskh Arabic (the kits' naskh, «Cards Naskh» 400) for Arabic script, Noto Serif
// («Cards Noto Serif» 400) for every other script.
//   - Arabic script: the mean height over the baseline of four medial letters joined by tatweel, «ـسـ ـمـ ـعـ ـصـ»
//     (no ascender, no descender: the letters' body, as the x-height is the Latin letters'), at 100 px.
//   - Other scripts: the height of «x» (the x-height), at 100 px.
// Measured in Chrome on the faces as the cards load them (14 November 2026, relay/w1/0072-review-queue/
// cards-1.3-fix170/report.md has every face). Noto Naskh 33.28 and Noto Serif 53.6 are 1. A decorative face whose
// letters are under 0.95 of these is drawn larger by their ratio (`up`), so at its least size its letters are as tall
// as the naskh's at the least size; one at 0.95 or more is as it was (the measure's own spread). Noto Nastaliq Urdu
// measured larger than the naskh (1.17, and 1.47 in bold): its letters are not small; what made a name look out of its
// circle was its tall line box, centred on instead of the ink (../draw.ts wellText).
// The text faces (the naskhs, Amiri, Noto Serif and Sans, Lora, Montserrat) and the Complex's Hafs face of the ayah
// keep the least sizes as they are.

/** The plain faces the decorative ones are measured against: their letters' height at 100 px. */
export const BODY_REF = { arabic: 33.28, latin: 53.6 } as const
/** Each decorative face (its family as the cards register it, and its weight): its script and its letters' height at
 *  100 px, measured as above. */
export const DECORATIVE: Record<string, { script: 'arabic' | 'latin'; body: number }> = {
  'Cards Nastaliq|400': { script: 'arabic', body: 38.8 },
  'Cards Nastaliq|700': { script: 'arabic', body: 48.95 },
  'Cards Katibeh|400': { script: 'arabic', body: 26.25 },
  'Cards Bouazzi|400': { script: 'arabic', body: 23.28 },
  'Cards Scheherazade|400': { script: 'arabic', body: 29.36 },
  'Cards Ruqaa|700': { script: 'arabic', body: 34.15 },
  'Cards Reem Kufi|400': { script: 'arabic', body: 38.75 },
  'Cards Kufi Title|700': { script: 'arabic', body: 41.97 },
  'Cards Kufam|400': { script: 'arabic', body: 48.65 },
  'Cards Kufam|700': { script: 'arabic', body: 51.85 },
  'Cards Messiri|700': { script: 'arabic', body: 48 },
  'Cards Cormorant|600': { script: 'latin', body: 38.6 },
  'Cards Cormorant|700': { script: 'latin', body: 38.6 },
  'Cards Display Serif|400': { script: 'latin', body: 51.5 },
  'Cards Display Serif|700': { script: 'latin', body: 51.7 },
}
/** Under this part of the plain face's height a decorative face is drawn larger. */
export const BODY_TOLERANCE = 0.95

/** The face a CSS font string is drawn in: its first family (not ﷺ's «Cards Salawat») and its weight. */
export function faceKey(font: string): string {
  const weight = /^\s*(\d{3})\s/.exec(font)?.[1] ?? '400'
  const stack = font.replace(/^.*?\d+(?:\.\d+)?px\s*/, '')
  const fam = stack
    .split(',')
    .map((x) => x.trim().replace(/^["']|["']$/g, ''))
    .find((x) => x && x !== 'Cards Salawat')
  return `${fam ?? ''}|${weight}`
}

/** How much larger a face is drawn to reach the least sizes (1 for every face but a decorative one with small letters). */
export function faceUp(font: string): number {
  const d = DECORATIVE[faceKey(font)]
  if (!d) return 1
  const r = d.body / BODY_REF[d.script]
  return r >= BODY_TOLERANCE ? 1 : 1 / r
}

// MARK: - The ayah's face and Scheherazade as a body face (decision 67)
// The same measure held two text faces under the naskh, left as they were by add-on 0072-add170: the King Fahd Complex's
// Hafs face the ayah is always written in (23.56 at 100 px, 0.71), and Scheherazade New 400, the body face of «المحراب»,
// «الرقعة», «تشجير» and «إزنيق» (27.39, 0.82; its 700 is 33.29, 1.00). Decision 67 (b): held by their letters as
// the decorative faces are, as the body only (the text a card carries; their short lines are not in these faces): the
// ayah at 64 px at the least, those bodies at 55. The reader's page font of an ayah (add-on 0072-add167, its family
// «QCF …») is the Complex's Hafs too: held as the Hafs face.

/** The body faces held by their letters (decision 67): their letters' height at 100 px, as DECORATIVE. */
export const BODY_FACES: Record<string, number> = {
  'Cards Hafs|400': 23.56,
  'Cards Naskh Wide|400': 27.39,
}
/** How much larger a face is drawn as the body: the decorative faces' rise, and the two of decision 67. */
export function bodyUp(font: string): number {
  const key = faceKey(font)
  const h = /^QCF/i.test(key) ? BODY_FACES['Cards Hafs|400'] : BODY_FACES[key]
  const r = h ? h / BODY_REF.arabic : 1
  return Math.max(faceUp(font), r >= BODY_TOLERANCE ? 1 : 1 / r)
}

/** The least size in px of a role in a face (the role's, larger for a decorative face with small letters, and for the
 *  body in the ayah's face or Scheherazade's 400: decision 67). */
export const leastPx = (role: TextRole, font: string, W = 1080): number => Math.ceil(minPx(role, W) * (role === 'body' ? bodyUp(font) : faceUp(font)) - 1e-9)

/** The least contrast of a text on its ground (WCAG 2.x AA, normal text). */
export const MIN_CONTRAST = 4.5
/** Large text needs 3:1 (WCAG 2: 18 pt, or 14 pt bold, that is 24 and 18.67 CSS px, at its shown size: 67 and 52 px of
 *  the 1080 px card shown 390 points wide). */
export const MIN_CONTRAST_LARGE = 3
export const isLarge = (px: number, bold: boolean, W = 1080): boolean => px >= Math.ceil(((bold ? 18.67 : 24) * W) / SCREEN_PT)

// MARK: - A name or a number inside a shape (add-on 0072-add170 §١)

/** The shape a name or a number is written in, for its centring and its margin: a circle (a disc, a medallion, a star by
 *  its inscribed circle), a diamond (its vertices `r` from the centre), or a rectangle (a mihrab's niche, a cartouche's
 *  text frame, a slot); `top` and `bottom` keep the ink off an ornament inside it (a crescent, palms). */
export type Well = { kind: 'circle' | 'diamond' | 'rect'; cx: number; cy: number; r: number; w?: number; h?: number; top?: number; bottom?: number; margin?: number }
/** Its diameter, the measure of its two rules: the ink's centre within 2% of it from the shape's centre, and the ink 8%
 *  of it at the least from its ring (a circle, a diamond, a mihrab's niche: `margin`; a slot and a text frame, whose
 *  art keeps its own margin round them, only hold their ink). */
export const wellDiameter = (w: Well): number => (w.kind === 'rect' ? Math.min(w.w ?? 0, w.h ?? 0) : 2 * w.r)
export const CENTRE_TOLERANCE = 0.02
export const WELL_MARGIN = 0.08

/** Whether an ink box lies inside a shape with its margin. */
export function inWell(b: { x0: number; x1: number; y0: number; y1: number }, w: Well, margin = w.margin ?? (w.kind === 'rect' ? 0 : WELL_MARGIN)): boolean {
  const m = margin * wellDiameter(w)
  if (w.top !== undefined && b.y0 < w.top) return false
  if (w.bottom !== undefined && b.y1 > w.bottom) return false
  const xs = [b.x0 - w.cx, b.x1 - w.cx]
  const ys = [b.y0 - w.cy, b.y1 - w.cy]
  if (w.kind === 'rect') return Math.min(...xs) >= -(w.w! / 2) + m - 0.5 && Math.max(...xs) <= w.w! / 2 - m + 0.5 && Math.min(...ys) >= -(w.h! / 2) + m - 0.5 && Math.max(...ys) <= w.h! / 2 - m + 0.5
  // every corner of the box inside the ring less the margin (a diamond's edges are √2 nearer by the margin)
  const lim = w.kind === 'circle' ? w.r - m : w.r - m * Math.SQRT2
  return xs.every((x) => ys.every((y) => (w.kind === 'circle' ? Math.hypot(x, y) : Math.abs(x) + Math.abs(y)) <= lim + 0.5))
}

/** The bands of a 9:16 card where each app draws its own buttons, names and reply bar, in card px on 1080 × 1920: no
 *  text of a card in them (add-on 0072-add163 §٤ الوضوح 2: two shapes, each its own app's numbers). The quotes, the
 *  pages and what each publishes: docs/CARDS_SAFE_ZONES.md.
 *  - «قصة إنستغرام»: 250 px at the top and 340 px at the bottom, 6% on each side (65 px) (add-on 0072-add258 §1,
 *    Talal 27 November). Meta's 14% / 35% / 6% (269, 672 and 65 px) are its numbers for ads in Stories, where the ad's
 *    own profile icon and button lie over the card; a person's own story has only Instagram's bands: about 250 px at the
 *    top (the name, the close button) and the reply bar at the bottom, and 340 px there leaves room for a sticker. With
 *    the ads' numbers the bottom third of every story card stood empty and the text sat high.
 *  - «سناب»: Snap's own, «the top 150 px and the bottom 330 px» of a 1080 × 1920 Snap free of text and logos; no side
 *    number, so Meta's 6% (65 px) there. */
export const SAFE = {
  post: { top: 0, bottom: 0, side: 0 },
  square: { top: 0, bottom: 0, side: 0 },
  story: { top: 250, bottom: 340, side: Math.ceil(1080 * 0.06) },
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
