// A design's kit (add-ons 0072-add162 §٣ and 0072-add163 §٤): its faces (a title face and a body face for Arabic script,
// a Latin face and its bold for every other script, the faces of the short lines), its palette, and, for the designs
// drawn by this folder, its ground, emblem and separator. One file per design (./<name>.ts), registered in ./index.ts:
// a design is added by adding a file, with no limit.
//
// The Quran is never in a kit's face: the ayah is always the King Fahd Complex's Hafs face (../draw.ts HAFS), in every
// design. The decorative faces are for titles, names, headings and the other short lines.
import type { Shape, Style, Tone } from '../model'
import type { Well } from '../legible'
import { AFTER_AR, stackOf } from './fonts'

/** A face as a card draws it: its CSS stack, its weight, and the least line height (a multiple of the size) at which
 *  two of its lines never touch with every mark of the texts the cards carry (HarfBuzz's ink over the samples, the fonts
 *  page relay/w1/0072-review-queue/cards-1.3-fonts/, plus a margin, as the approved mockups set them). */
export type Face = { stack: string; weight: number; lh: number; name: string }

const F = (family: string, weight: number, lh: number, name: string, latin = false, own = false): Face => ({
  stack: own ? `"Cards Salawat", ${family}, ${AFTER_AR}` : stackOf(family, latin),
  weight,
  lh,
  name,
})

/** The faces of the kits. Amiri is the app's own (styles/amiri-text.css); Katibeh, Scheherazade Medium, Reem Kufi 400
 *  and Bouazzi Maghribi are r7's short-line faces (../draw.ts loadIllFaces), each kept for its design; the rest
 *  ./fonts.ts. */
export const FACES = {
  amiri: F('"Amiri Arabic", "Amiri"', 400, 2.05, 'Amiri', false, true),
  amiriB: F('"Amiri Arabic", "Amiri"', 700, 2.05, 'Amiri 700', false, true),
  naskh: F('Cards Naskh', 400, 1.7, 'Noto Naskh Arabic'),
  naskhB: F('Cards Naskh', 700, 1.7, 'Noto Naskh Arabic 700'),
  wide: F('Cards Naskh Wide', 400, 2.1, 'Scheherazade New'),
  wideB: F('Cards Naskh Wide', 700, 2.1, 'Scheherazade New 700'),
  markaziB: F('Cards Markazi', 700, 1.62, 'Markazi Text 700'),
  ruqaaB: F('Cards Ruqaa', 700, 1.8, 'Aref Ruqaa 700'),
  reemB: F('Cards Kufi Title', 700, 1.95, 'Reem Kufi 700'),
  kufam: F('Cards Kufam', 400, 1.9, 'Kufam'),
  kufamB: F('Cards Kufam', 700, 1.9, 'Kufam 700'),
  messiriB: F('Cards Messiri', 700, 1.68, 'El Messiri 700'),
  // the app's own face (styles: @fontsource IBM Plex Sans Arabic, loaded with the app), «البسيط»'s since add-on 0072-add197
  plex: F('"IBM Plex Sans Arabic"', 400, 1.75, 'IBM Plex Sans Arabic', false, true),
  plexSemi: F('"IBM Plex Sans Arabic"', 600, 1.75, 'IBM Plex Sans Arabic 600', false, true),
  plexB: F('"IBM Plex Sans Arabic"', 700, 1.75, 'IBM Plex Sans Arabic 700', false, true),
  alex: F('Cards Alexandria', 400, 2.0, 'Alexandria'),
  alexB: F('Cards Alexandria', 700, 2.0, 'Alexandria 700'),
  nastaliq: F('Cards Nastaliq', 400, 3.35, 'Noto Nastaliq Urdu'),
  nastaliqB: F('Cards Nastaliq', 700, 3.35, 'Noto Nastaliq Urdu 700'),
  // r7's short-line faces, each as its design drew it
  katibeh: F('"Cards Katibeh"', 400, 1.6, 'Katibeh', false, true),
  sheh: F('"Cards Scheherazade"', 400, 2.1, 'Scheherazade New Medium', false, true),
  reem: F('"Cards Reem Kufi"', 400, 1.95, 'Reem Kufi', false, true),
  bouazzi: F('"Cards Bouazzi"', 400, 1.9, 'Bouazzi Maghribi', false, true),
  // other scripts
  serif: F('Cards Noto Serif', 400, 1.5, 'Noto Serif', true),
  serifB: F('Cards Noto Serif', 700, 1.45, 'Noto Serif 700', true),
  sans: F('Cards Noto Sans', 400, 1.5, 'Noto Sans', true),
  sansB: F('Cards Noto Sans', 700, 1.45, 'Noto Sans 700', true),
  corm: F('Cards Cormorant', 600, 1.45, 'Cormorant Garamond 600', true),
  cormB: F('Cards Cormorant', 700, 1.4, 'Cormorant Garamond 700', true),
  play: F('Cards Display Serif', 400, 1.5, 'Playfair Display', true),
  playB: F('Cards Display Serif', 700, 1.45, 'Playfair Display 700', true),
  mont: F('Cards Montserrat', 500, 1.5, 'Montserrat 500', true),
  montB: F('Cards Montserrat', 700, 1.45, 'Montserrat 700', true),
  lora: F('Cards Text Serif', 400, 1.5, 'Lora', true),
  loraB: F('Cards Text Serif', 700, 1.45, 'Lora 700', true),
} as const

/** The registered families a set of faces needs (./fonts.ts loads only these). */
export const familiesOf = (faces: Face[]): string[] => [...new Set(faces.flatMap((f) => [...f.stack.matchAll(/"(Cards [^"]+)"/g)].map((m) => m[1])))]

export type Palette = {
  /** a quoted text, the ayah, the source lines, a label or heading, the card's number, the app's name */
  ink: string
  big: string
  ref: string
  label: string
  num: string
  app: string
  /** the cover's title and its small line over it */
  title: string
  kicker: string
  /** the closing card: its words and its line under them, the code's dark and its tile */
  closeInk: string
  closeHint: string
  qrDark: string
  qrLight: string
}

/** Where a card is drawn: its size, the bands of the apps (a story's: `safe` the heights of the top and bottom bands
 *  and the side band's width, ../legible.ts SAFE; 0 on the post and the square), its kind, its colour (a tone), its
 *  reading side. */
export type Frame = { W: number; H: number; shape: Shape; story: boolean; safe: { top: number; bottom: number; side: number }; kind: 'cover' | 'body' | 'closing'; tone: Tone; rtl: boolean; pics?: LookPics }
/** The app's pictures a design may draw with (loaded by ../draw.ts for the designs that use them): the welcome
 *  painting's starless lapis (art/sky-lapis.png), the shamsa (art/medallion.png), the sky's gold (art/sky-gold-mask.png). */
export type LookPics = { lapis?: HTMLImageElement | null; shamsa?: HTMLImageElement | null; gold?: HTMLImageElement | null; marble?: HTMLImageElement | null; extra?: Record<string, HTMLImageElement | null> }
/** The place of a card's text and its head and foot lines; `headMore`: what a heading of several lines adds under
 *  `headY`, for a design that draws a rule under its head. */
export type Layout = { x0: number; x1: number; top: number; bottom: number; headY: number; footY: number; headMore?: number }

/** A design drawn by this folder (the ten of add-on 0072-add162 §٤): its look, beside its faces. */
export type Look = {
  pal: Palette
  /** the text centred, or from its reading side */
  align: 'center' | 'side'
  /** the head: the number over the heading in the middle (col), or the heading at the reading side and the number at
   *  the other end (row) */
  head: 'col' | 'row'
  /** the text's place at a size (its default: ../draw.ts lookLayout) */
  layout?: (f: Frame) => Partial<Layout>
  /** the width its opening has for the heading, at the height of its first line `y` (an arch is narrower there than the
   *  text's column); none: the column's */
  headW?: (f: Frame, y: number) => number
  /** the ground and its ornament, drawn by code (no picture) */
  ground: (ctx: CanvasRenderingContext2D, f: Frame, box: Layout) => void
  /** the cover's emblem, `size` square from (x, y); the name's ink and the ground it is written on, and the shape it is
   *  written in (`well`: its centre, its ring, an ornament inside it kept clear; add-on 0072-add170 §١), or, with no
   *  shape («البسيط»), the width it may take and the middle of its ink (`at`) */
  emblem: (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, f: Frame, named: boolean) => { color: string; ground: string; width: number; at: number; well?: Well }
  /** the name's starting size on the cover, a part of the emblem's side (0.2; «البسيط» writes it large with no shape) */
  nameK?: number
  /** the mark between two texts on a card, `w` wide around `cx` at `y` */
  sep?: (ctx: CanvasRenderingContext2D, cx: number, x0: number, x1: number, y: number, f: Frame) => void
  /** a line's ground behind the head's number or heading where the look draws one (a chip), else the card's */
  chip?: { fill: string; ink: string }
  /** For the checks (worker/test/cards-legible-0072-add162.test.ts): every colour a text of each kind of card may lie
   *  on, the gradients' ends and the ornament's under the text frame. */
  grounds: { body: string[]; cover: string[]; closing: string[] }
  /** A round's cover (add-ons 0072-add192 to 0072-add204): no number, the kicker over the emblem, the title in it. */
  round?: LookRound
  /** the face of the card's number, where the design's own face would mislead (Aref Ruqaa's «١» reads as an alif) */
  numFace?: Face
  /** the separator between a large saying and its source (draw.ts HERO), the design's own ornament */
  heroSep?: (ctx: CanvasRenderingContext2D, cx: number, y: number, f?: Frame) => void
  /** a rim round the closing card's tile of the code, in this colour */
  qrRim?: string
  /** the card's number as «٢ / ٣» (add-on 0072-add194 §4), not the interface's «٢ من ٣» */
  numSlash?: boolean
  /** the colour of the two lower corner diamonds, where the foot's ground is dark */
  diamondFoot?: string
  /** «مسلم» at the text's side on the text cards (its cover's in the middle) */
  signSide?: boolean
  /** «مسلم»'s face, and the closing card's lines', where the short lines' own would mislead (Nastaliq's quotation marks
   *  part from the falling word: add-on 0072-add201 §14) */
  signFace?: Face
  closeFace?: Face
  /** the closing card's head as a text card's, the set's kicker for its heading */
  closeHead?: boolean
  /** an ornament drawn round a large saying once it is placed, clear of its ink's box (from its heading to its source) */
  around?: (ctx: CanvasRenderingContext2D, f: Frame, ink: { x0: number; x1: number; y0: number; y1: number }) => void
}

/** A round's cover: the emblem's side and the middle of the emblem (its box's top + side / 2) at a size, the kicker's
 *  size, face and ink and its distance over the emblem, the title's largest size in the emblem, its face and ink; with
 *  no `cy` the block (the kicker and the emblem) in the middle between the top and «مسلم». */
export type LookRound = {
  size: (f: Frame) => number
  cy?: (f: Frame) => number
  kick: { px: number; face?: Face; ink?: string; gap: number; y?: (f: Frame) => number; /** its width where it lies in the emblem */ w?: (f: Frame) => number }
  title: { from: (size: number) => number; face?: Face; ink?: string; /** on one line where it fits */ one?: boolean; /** on two lines where it has two words */ two?: boolean; /** another face for a title
   *  the design's own would mislead in (Bouazzi's final «ف» has no dot: add-on 0072-add203 §7) */ faceOf?: (t: string) => Face | undefined }
  /** the emblem is the ground's (drawn by the scene): it stays at its place and size */
  fixed?: boolean
  /** the highest the cover's block may begin (under an arch's apex) */
  top?: (f: Frame) => number
  /** how far over and under its middle the emblem draws (its rays), where it passes its side's half */
  reach?: (size: number) => number
  /** «مسلم»'s middle on the cover (else the layout's foot) */
  signY?: (f: Frame) => number
}

export type Kit = {
  style: Style
  /** Arabic script: the cover's title and the headings; the texts; a hadith's text (bold); the short lines (the number,
   *  the app's name, the source lines) */
  title: Face
  body: Face
  bold: Face
  meta: Face
  /** every other script: the texts, and the titles and short lines */
  latin: Face
  latinTitle: Face
  /** the ten drawn here */
  look?: Look
  /** faces a design's own lines take beside its roles (a cover's title in a face of its own, the rounds of add-ons
   *  0072-add183 to 0072-add204), loaded with the kit */
  extra?: Face[]
}
