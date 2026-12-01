// The two illuminated designs Talal approved from the third round (add-ons 0072-add103 §1, 0072-add104 §1; the round
// in relay/w1/0072-review-queue/card-designs-0072/r3/README.md): «تذهيب» (r3's trial 1, "Illumination") and «ورق الذهب»
// (r3's trial 3, "Gold leaf"). The art is the Cleveland Museum of Art's 1924.746.1.b (the right folio of a Safavid
// Qur'an frontispiece, Herat, 1500s; CC0), its full TIFF 3941 × 6335. Each design is one crop of it, shipped as it is
// (lossless WebP, cut with no resampling: web/public/art/cards/), drawn at one uniform scale: no stretching, no
// retouching, no generated picture. The Fatiha panel (full y 2150–4170) is never in a crop.
//
// The text is written in the work's own empty space, the gold cartouche, in an ink of the work (#0a0c22, the lapis at
// its darkest) with a hair of light under it, as letters pressed into gold leaf. The cartouche was found as r3 found it
// (lib.js cartouche(): the gold pixels flood-filled from its centre, eroded by the pad), and its body, crown and foot
// are kept here as rectangles in card pixels (relay/w1/0072-review-queue/cards-styles-0072/README.md has the method).
// The three sizes take the same cartouche at the same scale, the crop taller or shorter around it (the story shows
// more of the frames above and below it, the square fewer): the text room is the same in the three.
import { isStory, type Shape, type Style } from './model'
import { SAFE } from './legible'

/** The designs drawn from the art, every text inside the work's own frame: the two of r3, and the five of r7
 *  (add-on 0072-add107 §1, ./designs-r7.ts). */
export type IllStyle = 'tadhhib' | 'goldleaf' | 'tashjir' | 'mamluk' | 'zellige' | 'iznik' | 'iznik2' | 'kufic'
export const ILL_STYLES: IllStyle[] = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2', 'kufic']
export const isIlluminated = (s: Style): s is IllStyle => (ILL_STYLES as Style[]).includes(s)

/** The ink: the work's lapis at its darkest (r3), with a light hair under it. */
export const ILL_INK = '#0a0c22'
export const ILL_SHADOW = 'rgba(255, 238, 196, 0.5)'
/** The gold of the cartouche, measured on the crops (its median): the ground drawn if the picture does not load. */
export const ILL_GOLD = '#dbb065'

/** A rectangle in card pixels. */
export type Rect = { x0: number; x1: number; top: number; bottom: number }
/** A short line's place: its centre, its band from y0 to y1, its width. `room`: the clear space over and under the band
 *  that a line may take when at its least size its ink is taller than the band (cards255: «मुस्लिम» in Devanagari is
 *  46–52 px of ink at the 40 px add-on 0072-add199 sets as «مسلم»'s least, in a band of 40–44); the band itself, and
 *  every line that fits it, as they were. */
export type Slot = { cx: number; y0: number; y1: number; w: number; room?: { up: number; down: number }; /** a pair's row (./templates.ts fitText `pair`): the number's slot and this one side by side, x0 to x1 */ row?: { x0: number; x1: number } }

type Art = {
  /** The crop in web/public, and where it lies in the full image (x, y of its top left). */
  src: string
  origin: [number, number]
  /** The one scale the crop is drawn at (r3: 1.2 and 1.68). */
  scale: number
  /** Each size: the part of the crop on the card (its top, in the crop's pixels; its left is 0), and how far the
   *  cartouche lies below where it lies on the post. */
  shapes: Record<Shape, { sy: number; dy: number }>
  /** On the post: the cartouche's body (the text), its crown (the card's number) and its foot (the app's name). */
  body: Rect
  crown: Slot
  foot: Slot
  /** The leaf's dark specks in the body (8 px squares, on the post), where the ink's contrast after smoothing (r3's
   *  method, the smallest radius 2 px) falls under 4.6: no line is drawn over them. */
  specks: { x: number; y: number }[]
  /** The lines centred on the cartouche's axis (trial 1), or from the reading side (trial 3, its left end past the card). */
  center: boolean
}

export const ART: Record<'tadhhib' | 'goldleaf', Art> = {
  // r3 trial 1 «الخرطوشة»: the upper text-free panel, (1240,772)–(2140,1972) on the post at 1.2; the crop runs from
  // y 550 to 2150 for the story. The cartouche's body x 206–866, y 575–871 (its side lobes at y 687–751 are wider).
  tadhhib: {
    src: '/art/cards/cards-illumination-upper.webp',
    origin: [1240, 550],
    scale: 1.2,
    shapes: { post: { sy: 222, dy: 0 }, story: { sy: 0, dy: 266 }, snap: { sy: 0, dy: 266 }, square: { sy: 372, dy: -180 } },
    body: { x0: 206, x1: 866, top: 575, bottom: 871 },
    crown: { cx: 540, y0: 529, y1: 565, w: 120 },
    foot: { cx: 550, y0: 881, y1: 917, w: 116 },
    specks: [],
    center: true,
  },
  // r3 trial 3 «الذهب»: the lower panel, (1530,4543)–(2173,5400) on the post at 1.68, the cartouche close, its right end
  // whole, its left end past the card's edge; the crop runs from y 4388 to 5531 for the story.
  goldleaf: {
    src: '/art/cards/cards-illumination-lower.webp',
    origin: [1530, 4388],
    scale: 1.68,
    shapes: { post: { sy: 154.857, dy: 0 }, story: { sy: 0, dy: 260 }, snap: { sy: 0, dy: 260 }, square: { sy: 249.571, dy: -159 } },
    // the body's foot above the leaf's lower dark speck (848–856): at the least sizes (add-on 0072-add162 §1) a block
    // that fills the frame has no room to move off it, and a source line on it measured 3.4:1
    body: { x0: 96, x1: 741, top: 488, bottom: 842 },
    crown: { cx: 307, y0: 428, y1: 464, w: 104 },
    // 4 px more above and below than r3's band (still the lobe's gold): «مسلم» at the app name's least size, 31 px
    // (add-on 0072-add162 §1), is 36 px of ink
    foot: { cx: 316, y0: 940, y1: 978, w: 111 },
    specks: [
      { x: 360, y: 848 },
      { x: 424, y: 528 },
    ],
    center: false,
  },
}

/** A design at a size: the crop's rectangle to draw over the whole card (or `draw`, the design drawn by code over its
 *  piece of art), the text's frame and the two slots on that card, and its inks: `ink` the texts, `srcInk` the short
 *  lines, `shadow` a hair of light under them or none, `deco` the short lines' face, `qrInk` the closing card's code. */
export type IllShape = {
  style: IllStyle
  src?: string
  sx: number
  sy: number
  sw: number
  sh: number
  body: Rect
  crown: Slot
  foot: Slot
  center: boolean
  specks: { x0: number; x1: number; y0: number; y1: number }[]
  ink: string
  srcInk: string
  shadow: string | null
  deco: string
  qrInk: string
  /** The closing card's tile for the code, of the design's own light. */
  qrTile: string
  /** A second picture the drawing needs (the shamsa's mask of «تشجير»). */
  src2?: string
  draw?: (ctx: CanvasRenderingContext2D, W: number, H: number, art: HTMLImageElement | null, art2?: HTMLImageElement | null) => void
}

/** Katibeh, the short lines' face of the two designs of r3. */
export const KATIBEH_FACE = '"Cards Katibeh", "IBM Plex Sans Arabic", serif'

/** The designs of r7 at a size, registered by ./designs-r7.ts. */
export const R7: Partial<Record<IllStyle, (shape: Shape, W: number, H: number) => IllShape>> = {}

export function illShape(style: IllStyle, shape: Shape, W: number, H: number): IllShape {
  const r7 = R7[style]
  // «سناب» is drawn as the story (the same art at 9:16), its text kept out of Snap's own bands
  if (r7) return isStory(shape) ? storySafe(r7('story', W, H), H, shape) : r7(shape, W, H)
  const a = ART[style as 'tadhhib' | 'goldleaf']
  const { sy, dy } = a.shapes[shape]
  const r = (x: Rect): Rect => ({ x0: x.x0, x1: x.x1, top: x.top + dy, bottom: x.bottom + dy })
  const sl = (x: Slot): Slot => ({ ...x, y0: x.y0 + dy, y1: x.y1 + dy })
  const specks = a.specks.map((k) => ({ x0: k.x, x1: k.x + 8, y0: k.y + dy, y1: k.y + 8 + dy }))
  return { style, src: a.src, sx: 0, sy, sw: W / a.scale, sh: H / a.scale, body: r(a.body), crown: sl(a.crown), foot: sl(a.foot), center: a.center, specks, ink: ILL_INK, srcInk: ILL_INK, shadow: ILL_SHADOW, deco: KATIBEH_FACE, qrInk: ILL_INK, qrTile: '#f7ecd0' }
}

/** The sizes of each design's texts (px on the card, before a long text's scale): the ayah in the Complex's Hafs face
 *  (its least: an ayah alone on its card is drawn as large as the cartouche holds, up to `ayahMax`, r3's short ayah),
 *  a quoted Arabic text in Amiri, the app's own words, another script's text in the interface's face, and Katibeh's
 *  lines (the source, the heading, «١ من ٢»). The cartouche of trial 1 is the smaller (660 × 296 against 645 × 408), so
 *  its sizes are a little smaller; r3 drew Ayat al-Kursi at 49.5 and 44.5 there, and 56 in trial 3. */
export type IllSizes = { ayah: number; ayahLh: number; ayahMax: number; bigQuote: number; txt: number; explain: number; latin: number; ref: number; label: number; gap: number; refGap: number; chrome: number }
export const ILL_SIZES: Partial<Record<IllStyle, IllSizes>> = {
  tadhhib: { ayah: 38, ayahLh: 1.55, ayahMax: 110, bigQuote: 40, txt: 36, explain: 34, latin: 30, ref: 30, label: 30, gap: 28, refGap: 12, chrome: 28 },
  goldleaf: { ayah: 48, ayahLh: 1.55, ayahMax: 117.5, bigQuote: 44, txt: 40, explain: 38, latin: 32, ref: 32, label: 32, gap: 32, refGap: 14, chrome: 28 },
}

/** A design's sizes (the five of r7 register theirs with their drawing). */
export const illSizes = (style: IllStyle): IllSizes => ILL_SIZES[style] ?? ILL_SIZES.tadhhib!

/** Whether a line is written in Katibeh: Arabic script (Arabic, Urdu: Katibeh has their letters) with no Latin,
 *  Bengali or Devanagari letter in it; any other line in the interface's face (add-on 0072-add104 §1.3). */
export const katibehFor = (t: string) => /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/.test(t) && !/[A-Za-zÀ-ɏऀ-ॿঀ-৿]/.test(t)

/** The story's text kept out of the apps' bands (add-on 0072-add162 §1, ./legible.ts STORY_SAFE): the art as it is, its
 *  text frame cut to the band between them, and a slot (the number, the app's name) that lies in a band moved inside
 *  the frame, at its top or its foot, the frame shorter by it. The two designs of r3 lie inside the band already. */
export function storySafe(x: IllShape, H: number, shape: Shape = 'story'): IllShape {
  const band = SAFE[shape]
  const top = band.top + 6
  const bottom = H - band.bottom - 6
  const body = { ...x.body, top: Math.max(x.body.top, top), bottom: Math.min(x.body.bottom, bottom) }
  const out = (sl: Slot) => sl.y0 < top || sl.y1 > bottom
  const SLOT = 40
  const GAP = 14
  const w = Math.min(body.x1 - body.x0, 340)
  const cx = (body.x0 + body.x1) / 2
  let crown = x.crown
  let foot = x.foot
  if (out(crown)) {
    crown = { cx, y0: body.top, y1: body.top + SLOT, w }
    body.top += SLOT + GAP
  }
  if (out(foot)) {
    // its room over it, in the gap the text keeps (none under it: the app's band)
    foot = { cx, y0: body.bottom - SLOT, y1: body.bottom, w, room: { up: GAP - 6, down: 0 } }
    body.bottom -= SLOT + GAP
  }
  return { ...x, body, crown, foot, specks: x.specks.filter((k) => k.y0 >= body.top && k.y1 <= body.bottom) }
}

// MARK: - The text cards (add-on 0072-add171)
// The seven drawn from the art had small frames (تذهيب 660 × 296, تشجير 440 × 349): at the comfortable sizes 48 of 54
// sets were drawn in «المخطوطة» instead (add-on 0072-add163 §٤ الوضوح 1). A calm panel laid over the art's middle gave
// their text cards room (decision 18), and Talal found it spoiled the art (add-on 0072-add171, decision 58): each text
// card is now the cover's own shape grown, the ornament a band round it at its own scale (./templates.ts). «كوفي»'s
// page was the large frame already: its text cards are its cover's page. Drawing in «المخطوطة» is the last resort only.
