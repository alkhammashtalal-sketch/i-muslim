// «اصنع كروت» (add-ons 0072-add30 §1 and 0072-add39): each card drawn on a canvas by code, in one of three designs that
// match the mockups in relay/w1/0072-cards/mockups/ (A «المخطوطة», B «الورق», C «الهندسة», 1080×1440; gen.py has their
// colours, faces, sizes and spacing, taken here as they are):
//   A «المخطوطة»: the welcome painting's lapis, a gold double frame, its arabesque spandrel in the four corners, the
//     shamsa on the cover, the text centred;
//   B «الورق»: the paper's colour, a label and «٣ / ٦» over a gold rule, the card's number large and faint, the text
//     from its side, a short lapis rule between texts;
//   C «الهندسة»: a colour by what the card holds (./model.ts Tone), the eight-pointed star in a faint lattice and one
//     large, a band on the reading side with the number, the references in chips.
// The only pictures are the painting's own (welcome-B5.webp since add257: its lapis, its corner spandrel) and its shamsa
// (medallion.png), drawn from the app's files: nothing from the network. The splitting, the sources, «١ من ٦», the
// closing card with the icon and the QR code, and the three sizes are the same in the three; on the story and the square
// the space is laid out anew, nothing is stretched. Every text is drawn as it was given: lines break between words only,
// and a text too long for its card is drawn smaller, never cut (./model.ts).
// The two illuminated designs (add-on 0072-add104 §1, ./illuminated.ts) draw the approved r3: the crop of the museum's
// frontispiece over the whole card, every text inside its gold cartouche in the work's dark ink, the ayah in the King
// Fahd Complex's Hafs face, the source lines, the headings and «١ من ٢» in Katibeh.
// Cards 1.3 (add-on 0072-add163 §٤): twenty designs, each its kit (./styles/<name>.ts: its title, text and short-line
// faces, its Latin faces, and for the ten of add-on 0072-add162 §٤ its palette and its ornament drawn by code); the ayah
// always in the Complex's Hafs face; four shapes (the post, «قصة إنستغرام», «سناب», the square), each story its own
// app's bands; «حجم الخط في الكروت» (the body 52, 60 or 68 px) and Urdu in Nastaliq or the kit's naskh; the seven drawn
// from the art with their cover and closing card the art's own composition, and their text cards the cover's own shape
// grown, the ornament a band round it at its own scale (add-on 0072-add171, ./templates.ts).
import { BODY_PX, byLine, continues, cornerOf, DEFAULT_OPTS, digitsOf, isStory, layoutDeck, numberIn, POST_LIMIT, SIZES, type Block, type CardOpts, type Deck, type Measure, type Page, type Piece, type Section, type Shape, type Style, type Tone } from './model'
import { faceUp, floorPx, inWell, leastPx, minPx, SAFE, WELL_MARGIN, type TextRole, type Well } from './legible'
import { cardsStrings } from './strings'
import { PLAY_STORE_NAME } from '../../native/share-text'
import { packGeneration } from '../../i18n/pack-core'
import { ALL_LANGS } from '../../../../shared/langs'
import { drawStoreQr, qrCount } from './qr'
import { ILL_GOLD, ILL_INK, ILL_SHADOW, illSizes, illShape, isIlluminated, katibehFor, type IllShape, type Slot } from './illuminated'
import { textShape, type TextShape } from './templates'
import { kitOf, KITS } from './styles'
import { FACES, familiesOf, type Face, type Frame, type Kit, type Layout, type Look, type LookRound } from './styles/kit'
import { loadFamilies } from './styles/fonts'
import { fillNr, loadNr, NR_FAMILY, nrWidth } from './nr'
// The Complex's «KFGQPC HAFS Uthmanic Script» 0.13, the reader's own copy (CLAUDE.md §8, add-on 0072-add62 §4): it draws
// every code point of source (أ)'s text (worker/test/reader-hafs-font.test.ts); versions 3.0 lack «آ» (U+0622).
import hafsUrl from '../../quran/fonts/UthmanicHafs1-Ver13.ttf?url'
// Katibeh (OFL 1.1, Google Fonts), the naskh «with some qualities of the Thuluth script» r3 chose for the source line.
import katibehUrl from './fonts/Katibeh-Regular.woff2?url'
// The short lines' faces of the five of r7 (add-on 0072-add107), each file as its makers publish it (OFL 1.1).
import scheherazadeUrl from './fonts/ScheherazadeNew-Medium.ttf?url'
import reemKufiUrl from './fonts/ReemKufi-Regular.ttf?url'
import bouazziUrl from './fonts/BouazziMaghribi-Regular.ttf?url'
// The five of r7 register their drawings and sizes (./designs-r7.ts).
import { BOUAZZI, MP, REEM_KUFI, SCHEHERAZADE } from './designs-r7'
import { joinOf } from '../daily/arabic-marks'
import { wholeNumber } from '../../quran/whole-number'
/** For the review's measures (e2e/cards-ill-check.ts): the designs' frames as this module sees them. */
export { illShape } from './illuminated'
export { textShape } from './templates'

const NASKH = '"Amiri Arabic", "Amiri", serif'
/** The illuminated designs' two faces, registered by loadFonts under names of their own. */
export const HAFS = '"Cards Hafs", "Amiri Arabic", "Amiri", serif'
/** The ayah's least size: the body's, held by the Hafs face's letters (decision 67: 64 px; ./legible.ts BODY_FACES). */
export const AYAH_LEAST = leastPx('body', `400 10px ${HAFS}`)
const KATIBEH = '"Cards Katibeh", "IBM Plex Sans Arabic", serif'
// The two Noto faces first, limited to their scripts (styles/fonts-bnhi.css): a Bengali or Hindi line is not drawn
// as boxes by system-ui on iOS 26 (add-on 0072-add58 §2); Arabic and Latin are drawn by IBM Plex Sans Arabic as before.
const UI = '"Noto Sans Bengali", "Noto Sans Devanagari", "IBM Plex Sans Arabic", system-ui, sans-serif'
/** CLAUDE.md §8: an approved picture is used whole, never cut, the date card from B4 its one exception. Parts of the
 *  welcome painting on the cards (its lapis, its corner spandrel), as in the mockups of add-on 0072-add39, would be a
 *  second exception: until Talal decides, false, and «المخطوطة» takes the painting's lapis as one colour sampled from
 *  it, corners drawn by code in the app's own ornament vocabulary (components/Ornaments: the lobed rose, the five-petal
 *  flower, the leaf, the gold vine), and the shamsa as the widgets carry it, the picture whole in its gold-ruled square.
 *  True: the parts of the painting. */
export const CARDS_USE_B4_PARTS = false
/** The development server's switch for the comparison shots (never in a build): window.__cardsB4 = true. */
function useB4(): boolean {
  if (CARDS_USE_B4_PARTS) return true
  return !!import.meta.env.DEV && (globalThis as { __cardsB4?: boolean }).__cardsB4 === true
}
/** The painting's lapis as one colour: the mean of its plain ground under the flowers (LAPIS), sampled once. */
export const LAPIS_SOLID = '#1a2e56'
/** The ornament palette of the app (styles/tokens.css). */
const ORN = { gold: '#c9a24a', goldDark: '#8c6d2a', azure: '#1e3a6b', white: '#fbf7ec', teal: '#3a8c84', coral: '#b5523a', ink: '#2a1e14' }

/** The welcome painting (1320 × 2857) and the parts of it the cards take, drawn from it as they are. Since add-on
 *  0072-add257 the app carries welcome-B5 alone (B4 left the bundle): its lapis under the flowers is B4's to the pixel,
 *  its spandrel not (the lowered arch); used only behind the development switch above, never in a build. */
const PAINTING_SRC = '/art/welcome-B5.webp'
/** Its lapis with no star or flower: the ground under the flowers. */
const LAPIS = { x: 110, y: 2540, w: 1100, h: 200 }
/** Its arabesque spandrel in the top corner, above the arch. */
const SPANDREL = { x: 96, y: 96, w: 256, h: 256 }
/** The painting's shamsa as the widgets carry it (medallion.png, 660 × 660, its disc of radius 150 at the centre). */
const SHAMSA_SRC = '/art/medallion.png'
const SHAMSA_DISC = 150 / 660
/** The app's icon «المورّقة» (relay/w1/0072-icon-v2/icon-default.png, 256 px), small on the closing card (add-ons
 *  0072-add31 §4 and 0072-add32). */
export const ICON_SRC = '/art/app-icon-256.png'

/** «الهندسة»: the colour of each kind (add-on 0072-add39 §4), and the closing card's sand. */
//  The brick of a hadith darkened from #a8462f to #963c28 (add-on 0072-add162 §1): white text on it, over the large
//  star, was 3.7:1; now 4.9:1 at the least (worker/test/cards-legible-0072-add162.test.ts).
export const TONES: Record<Tone, string> = { name: '#0f5c4d', ayah: '#0b3f6b', hadith: '#963c28', lesson: '#0f5c4d', answer: '#0b3f6b' }
/** «الهندسة»'s cover: the name in the gold star in its tone's colour, darkened where the tone on the gold is under 4.5:1. */
export const TONE_ON_GOLD: Record<Tone, string> = { name: '#0f5c4d', ayah: '#0b3f6b', hadith: '#7a2f1f', lesson: '#0f5c4d', answer: '#0b3f6b' }
/** «الهندسة»'s large star over the card: 8% white (16% put the white text on the brick under 4.5:1). */
export const GEO_STAR_ALPHA = 0.08
/** «الورق»'s gold of the heading, the number and the labels: #8a6d2c was 4.2:1 on the paper; 5.1:1 now. */
const PAPER_GOLD = '#765c22'
export const SAND = '#ecdcb9'
/** «المخطوطة»'s third gold rule, this far in from the card's edge (add-on 0072-add180 §٤ 10). */
const MS_RULE3 = 96
const STAR = 'M50 0 L61.2 22.9 L85.4 14.6 L77.1 38.8 L100 50 L77.1 61.2 L85.4 85.4 L61.2 77.1 L50 100 L38.8 77.1 L14.6 85.4 L22.9 61.2 L0 50 L22.9 38.8 L14.6 14.6 L38.8 22.9 Z'

type Ink = { ink: string; big: string; ref: string; label: string }
/** A design at a size: its text box, its faces and inks, its spacing (gen.py's CSS, the post's; the story and the
 *  square take the same faces in a box of their own). */
type Spec = {
  style: Style
  W: number
  H: number
  box: { x0: number; x1: number; top: number; bottom: number }
  center: boolean
  /** The heading drawn in the text's flow, over it (A), or in the card's head (B, C). */
  headInFlow: boolean
  /** The section's heading where one line of the head does not hold it (headed): its lines, and the box under it lower. */
  headLines?: HeadLines
  big: number
  bigLh: number
  bigQuote: number
  txt: number
  txtLh: number
  explain: number
  latin: number
  ref: number
  refGap: number
  label: number
  gap: number
  ink: (tone: Tone) => Ink
  /** The illuminated designs: the crop and the cartouche at this size (./illuminated.ts); the ayah's largest size when it
   *  has its card alone (r3's short ayah). Its text cards' frame: the cover's own shape grown (add-on 0072-add171,
   *  ./templates.ts, `text`), and the art's own frame for the cover and the closing card (`illCover`). */
  ill?: IllShape
  illCover?: IllShape
  text?: TextShape
  ayahMax?: number
  /** The band of the card text may be written in, top to bottom: a story keeps out of its app's bands (SAFE), the other
   *  sizes the whole card; and the app's side band. */
  safe: { top: number; bottom: number; side: number }
  /** The three first designs: the middle of the head's line (the number, the heading) and of the foot's (the app's name). */
  headY: number
  footY: number
  /** «الهندسة»: the band's width and the middle of what is written in it, from the card's edge. */
  band: number
  bandMid: number
  /** The design's kit (./styles): its faces and, for the ten drawn there, its look and layout. */
  kit: Kit
  look?: Look
  lay?: Layout
  /** The person's options (add-on 0072-add163 §٤): the body's size and Urdu's face. */
  opt: CardOpts
  shape: Shape
  /** The short lines of a text (the source, the takhrij, the headings) in the design's naskh (a plain Latin face for
   *  other scripts) instead of its decorative face, for a section its frame holds only so (decision 63). */
  plainShort?: boolean
  /** A section of an ayah whose part between two waqf marks no card of the design holds at the ayah's least (64 px,
   *  decision 67): its ayah as large as its card holds it, down to the body's least (45), as before decision 67, and
   *  never left out (add-on 0072-add162 §2; decision 73). */
  ayahLow?: boolean
}

/** Whether a design writes its short lines in a decorative face its least sizes make larger (add-on 0072-add170 §٢:
 *  Katibeh, Bouazzi Maghribi, Scheherazade's medium; Cormorant for other scripts). */
const decoUp = (d: Spec) => [d.kit.meta, d.kit.latinTitle, d.kit.latin].some((f) => faceUp(fontOf(f, 10)) > 1)
/** The same design with its short lines in its naskh (and a plain Latin face): for a section its frame holds only so. */
const plainOf = (d: Spec): Spec => ({ ...d, plainShort: true })

/** The scale a long text may be drawn down to in a design: where its largest body text reaches the body's least size;
 *  under it every body text is at its least already (add-on 0072-add162 §1). 1 when none is larger than the least. */
export const scaleFloor = (d: Pick<Spec, 'big' | 'bigQuote' | 'txt' | 'explain' | 'latin'>): number =>
  Math.min(1, minPx('body') / Math.max(d.big, d.bigQuote, d.txt, d.explain, d.latin * URDU_UP))

/** The text's place in a design of ./styles at a size: its sides, its head's and foot's lines, its top and bottom; a
 *  story's inside its app's bands (SAFE), the look's own where it draws something there. */
export function lookLayout(look: Look, f: Frame): Layout {
  const side = 110
  const base: Layout = f.story
    ? { x0: Math.max(side, f.safe.side + 45), x1: f.W - Math.max(side, f.safe.side + 45), headY: f.safe.top + 30, top: f.safe.top + (look.head === 'col' ? 150 : 110), bottom: f.H - f.safe.bottom - 80, footY: f.H - f.safe.bottom - 30 }
    : f.H <= 1080
      ? { x0: side, x1: f.W - side, headY: 82, top: look.head === 'col' ? 200 : 170, bottom: f.H - 130, footY: f.H - 72 }
      : { x0: side, x1: f.W - side, headY: 105, top: look.head === 'col' ? 232 : 200, bottom: f.H - 165, footY: f.H - 100 }
  const own = look.layout?.(f) ?? {}
  const out = { ...base, ...own }
  // a story's text and its foot never in its app's bands, whatever the look draws there
  if (f.story) {
    out.headY = Math.max(out.headY, base.headY)
    out.top = Math.max(out.top, base.top)
    out.footY = Math.min(out.footY, base.footY)
    out.bottom = Math.min(out.bottom, out.footY - 50)
  }
  return out
}
/** The pictures of the card being drawn, for a design of ./styles that draws with them (add-on 0072-add193). */
let pagePics: Frame['pics'] = undefined
const frameOf = (d: Spec, kind: Frame['kind'], tone: Tone, rtl: boolean): Frame => ({ W: d.W, H: d.H, shape: d.shape, story: isStory(d.shape), safe: { ...SAFE[d.shape] }, kind, tone, rtl, pics: pagePics })

export function spec(style: Style, shape: Shape, opt: CardOpts = DEFAULT_OPTS): Spec {
  const { w: W, h: H } = SIZES[shape]
  const story = isStory(shape)
  const square = shape === 'square'
  const k = square ? 0.88 : 1
  // «حجم الخط في الكروت»: the body 52, 60 or 68 px, every other text in proportion (add-on 0072-add163 §٤ الخطوط 7)
  const f = BODY_PX[opt.size] / 52
  const kit = kitOf(style)
  // A story: every text between its app's bands (add-on 0072-add162 §1), the head 30 px under the top band, the foot
  // 30 px over the bottom one; the other sizes as they were.
  const band0 = SAFE[shape]
  const safe = story ? { top: band0.top, bottom: H - band0.bottom, side: band0.side } : { top: 0, bottom: H, side: 0 }
  const head = (post: number) => (story ? safe.top + 30 : post)
  const foot = (post: number) => (story ? safe.bottom - 30 : post)
  const chromeAt = { safe, band: 120, bandMid: 70, kit, opt, shape }
  if (isIlluminated(style)) {
    // The text cards: the cover's own shape grown (add-on 0072-add171, ./templates.ts; «كوفي»'s page as it is), at the
    // sizes of the designs drawn by code; the cover and the closing card in the art's own frame, at the art's own sizes
    // (drawCoverIll, drawClosingIll).
    const text = textShape(style, shape, W, H) ?? undefined
    const ill = text ?? illShape(style, shape, W, H)
    const z = illSizes(style)
    const kq = square ? 0.92 : 1
    // the texts of the six windows at 46 (add-on 0072-add259 §1.2: they were 50; over the body's least, 45), the user's
    // larger sizes from it; «كوفي»'s page, no window, as it was
    const tq = text ? 46 : 50
    return {
      // The lines 6 px inside the frame: a letter's ink may pass its advance by a few pixels.
      style, W, H, box: { ...ill.body, x0: ill.body.x0 + 6, x1: ill.body.x1 - 6 }, center: ill.center, headInFlow: false,
      big: 58 * f * kq, bigLh: z.ayahLh, bigQuote: tq * f * kq, txt: tq * f * kq, txtLh: 1.6, explain: 46 * f * kq, latin: 44 * f * kq, ref: 34 * f, refGap: 16, label: 32 * f, gap: 36,
      ink: () => ({ ink: ill.ink, big: ill.ink, ref: ill.srcInk, label: ill.srcInk }),
      ill, illCover: illShape(style, shape, W, H), text, ayahMax: z.ayahMax,
      ...chromeAt, headY: 0, footY: 0,
    }
  }
  if (kit.look) {
    const look = kit.look
    const lay = lookLayout(look, { W, H, shape, story, safe: { ...band0 }, kind: 'body', tone: 'ayah', rtl: true })
    // the text under the head: under the heading's line by its face's half line and 24 px
    const hm = kit.meta.lh
    // the head's lines at their size in the short lines' faces (a decorative face with small letters larger, add-on
    // 0072-add170 §٢: Cormorant's heading of «الليل» and «الرخام» is 47 px)
    const hu = Math.max(faceUp(fontOf(kit.meta, 10)), faceUp(fontOf(kit.latinTitle, 10)))
    lay.top = Math.max(lay.top, look.head === 'col' ? lay.headY + Math.max(62, hm * 33 * hu) + (hm * 34 * hu) / 2 + 24 : lay.headY + (hm * 34 * hu) / 2 + 40)
    const kq = square ? 0.92 : 1
    return {
      style, W, H,
      box: { x0: lay.x0, x1: lay.x1, top: lay.top, bottom: lay.bottom },
      center: look.align === 'center', headInFlow: false,
      big: 62 * f * kq, bigLh: 1.7, bigQuote: 52 * f * kq, txt: 52 * f * kq, txtLh: 1.7, explain: 47 * f * kq, latin: 46 * f * kq, ref: 36 * f, refGap: 24, label: 34 * f, gap: 64,
      ink: () => ({ ink: look.pal.ink, big: look.pal.big, ref: look.pal.ref, label: look.pal.label }),
      ...chromeAt, headY: lay.headY, footY: lay.footY, look, lay,
    }
  }
  if (style === 'manuscript') {
    // the number lower, clear of the corners' ornament, and «مسلم» over the third rule (add-on 0072-add180 §٤ 8, 10)
    const headY = head(square ? 150 : 180)
    const footY = foot(H - (square ? 130 : 150))
    return {
      style, W, H,
      box: { x0: 130, x1: W - 130, top: story ? headY + 60 : square ? 205 : 250, bottom: story ? footY - 60 : H - (square ? 185 : 230) },
      center: true, headInFlow: true,
      // the approved mockup M1's sizes (add-on 0072-add163 §٤): the ayah 62, the texts 52, the source 36, the heading 34
      big: 62 * k * f, bigLh: 1.7, bigQuote: 52 * k * f, txt: 52 * k * f, txtLh: 1.85, explain: 46 * k * f, latin: 44 * k * f, ref: 36 * k * f, refGap: 34 * k, label: 34 * k * f, gap: 62 * k,
      ink: () => ({ ink: '#f3e7c8', big: '#f6e3a8', ref: '#d6c497', label: '#e8c97c' }),
      ...chromeAt, headY, footY,
    }
  }
  if (style === 'paper') {
    const headY = head(97)
    const footY = foot(H - 86 - 17)
    return {
      style, W, H,
      box: { x0: 110, x1: W - 110, top: story ? headY + 90 : square ? 190 : 220, bottom: story ? footY - 70 : H - (square ? 170 : 200) },
      center: false, headInFlow: false,
      // mockup M2: the ayah 62, the texts 54, the source 36, the heading and the number 34
      big: 62 * k * f, bigLh: 1.65, bigQuote: 54 * k * f, txt: 54 * k * f, txtLh: 1.8, explain: 46 * k * f, latin: 44 * k * f, ref: 36 * k * f, refGap: 22 * k, label: 34 * k * f, gap: 92 * k,
      ink: () => ({ ink: '#1f1a14', big: '#1e3a6b', ref: '#5f4d31', label: PAPER_GOLD }),
      ...chromeAt, headY, footY,
    }
  }
  // «الهندسة»: on a story the band is wider, clear of the apps' side band (6%); the number now in the head (mockup M3).
  const headY = head(92)
  const footY = foot(H - 80 - 18)
  const band = story ? 170 : 120
  return {
    style, W, H,
    box: { x0: 90, x1: W - band - 70, top: story ? headY + 100 : square ? 170 : 200, bottom: story ? footY - 70 : H - (square ? 160 : 200) },
    center: false, headInFlow: false,
    // mockup M3: the ayah 62, the texts 52, the source 36
    big: 62 * k * f, bigLh: 1.6, bigQuote: 52 * k * f, txt: 52 * k * f, txtLh: 1.8, explain: 46 * k * f, latin: 44 * k * f, ref: 36 * k * f, refGap: 24 * k, label: 34 * k * f, gap: 50 * k,
    // every text full white (its 85% and 90% were under 4.5:1 on the brick)
    ink: () => ({ ink: '#ffffff', big: '#ffffff', ref: '#ffffff', label: '#ffffff' }),
    ...chromeAt, safe, headY, footY, band, bandMid: story ? 105 : 70,
  }
}

// MARK: - Faces (./styles: each design its kit)

/** Urdu's own letters (ٹ ڈ ڑ ں ھ ہ ی ے): a short line in an Urdu set written in Urdu, not Arabic. */
const URDU_LETTERS = /[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06CC\u06D2]/
/** Whether a text is drawn as Urdu: a text whose language is Urdu, or a short line of an Urdu set with Urdu's letters. */
export const isUrduText = (lang: string, t: string, strong = false) => lang.split('-')[0] === 'ur' && (strong || URDU_LETTERS.test(t))
type FaceRole = 'title' | 'meta' | 'body' | 'bold'
/** The face a text is drawn in: Arabic script in the kit's face of its role (Urdu in Nastaliq, or the kit's naskh when the
 *  person chose it; add-on 0072-add163 §٤ الخطوط 6), every other script in the kit's Latin face (bold for the titles
 *  and the short lines). */
export function faceFor(d: Pick<Spec, 'kit' | 'opt' | 'plainShort'>, role: FaceRole, t: string, urdu = false): Face {
  const k = d.kit
  const strong = role === 'title' || role === 'meta' || role === 'bold'
  // a section a design drawn from the art holds only with its short lines in its naskh (decision 63)
  if (d.plainShort && (role === 'meta' || role === 'title')) return katibehFor(t) ? k.body : FACES.serifB
  if (!katibehFor(t)) return strong ? k.latinTitle : k.latin
  if (urdu) return d.opt.urdu === 'nastaliq' ? (strong ? FACES.nastaliqB : FACES.nastaliq) : strong ? k.bold : k.body
  return role === 'title' ? k.title : role === 'meta' ? k.meta : role === 'bold' ? k.bold : k.body
}
const fontOf = (f: Face, px: number) => `${f.weight} ${px}px ${f.stack}`
/** A size of a role in a face: never under the role's least, and a decorative face whose letters are small larger by
 *  their measured height (add-on 0072-add170 §٢, ./legible.ts faceUp: Katibeh, Bouazzi Maghribi, Scheherazade's medium,
 *  Cormorant). */
const sizeIn = (f: Face, px: number, role: TextRole) => Math.max(leastPx(role, fontOf(f, 10)), Math.round(px * 2) / 2)
/** The font of a role's text in a face, at `px` or its least. */
const fontIn = (f: Face, px: number, role: TextRole) => fontOf(f, sizeIn(f, px, role))
/** The size in px a font string draws at. */
const pxIn = (font: string) => parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '0')
/** A row's least line height: its face's (Face.lh), so no two of its lines touch, nor its line and the next row's. */
const rowLh = (font: string) => {
  const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '0')
  const lh = faceLh(font)
  return lh * px
}
/** A short line's font: the kit's meta face (or its Latin bold), `lang` the set's (an Urdu line in Nastaliq). */
// An Urdu short line (a heading, a source, the number) in the kit's own face, which has Urdu's letters: Nastaliq is for
// Urdu's texts (its line of 3.35 made each short line a third of a card); «النستعليق» writes its short lines in it.
const metaFont = (d: Spec, t: string, px: number, _lang?: string) => fontIn(faceFor(d, 'meta', t), px, 'chrome')
const titleFont = (d: Spec, t: string, px: number, _lang?: string) => fontIn(faceFor(d, 'title', t), px, 'chrome')
/** The least line height of a font string's face (Face.lh), by its stack. */
const faceLh = (font: string): number => {
  for (const f of Object.values(FACES)) if (font.endsWith(f.stack) && font.startsWith(`${f.weight} `)) return f.lh
  return 1.2
}

// MARK: - What the measures keep (add-on 0072-add134: the builder froze for a minute on a phone at each design)
// Laying out a long hadith measures the same lines, the same pairs of lines and the same pieces again and again (the
// greedy fill, the even spread, the default choice, the sections left out and the set, each over every unit). Each
// measure is kept here as the canvas gave it, so every card comes out exactly as before, only measured once. A face
// that finishes loading changes the measures: every one kept is dropped then (document.fonts «loadingdone»).

/** Changes whenever a face finishes loading: what was measured before it is measured again. */
let fontGen = 0
const widths = new Map<string, number>()
const spacings = new Map<string, number>()
if (typeof document !== 'undefined' && document.fonts && 'addEventListener' in document.fonts)
  document.fonts.addEventListener('loadingdone', () => {
    fontGen++
    widths.clear()
    spacings.clear()
  })

/** ctx.measureText(t).width in the context's present face and direction, measured once. */
function widthOf(ctx: CanvasRenderingContext2D, t: string): number {
  const key = `${ctx.font}|${ctx.direction}|${t}`
  let w = widths.get(key)
  if (w === undefined) {
    if (widths.size >= 50_000) widths.clear()
    widths.set(key, (w = nrWidth(ctx, t)))
  }
  return w
}

/** A waqf mark, the sajda mark ۩ or an ayah's number, written apart in source (أ)'s text: kept on the line of the word
 *  before it (add-on 0072-add158 §2.5: «۩ ١٥» of 13:15 opened a line of its own in «المخطوطة» and «الورق»). */
const CLINGS = /^[\u06D6-\u06DD\u06E9\u0660-\u0669\u202E\u202C]+$/

/** A separator between the parts of a source line never ends a line: it goes down with the word after it; and a
 *  version («1.7.0») never starts one: it stays with the word before it (decision 75: «موسوعة الأحاديث النبوية المترجمة
 *  ·» over «الإصدار 1.7.0», and «1.7.0» alone on a line in «ورق الذهب»). */
const SEPARATOR = /^[✦·•|]$/
const VERSION = /^[([]?v?[\d٠-٩۰-۹]+(?:[.٫][\d٠-٩۰-۹]+)+[)\].,،؛]*$/
/** The words of a store's name never part («App Store», and the Play Store by its name in each language, «بلاي ستور»,
 *  «Play Store», «Gedung Play»…, share-text.ts PLAY_STORE_NAME, add-on 0072-add179 §3: each word goes with the one
 *  before it; the review of decision 75: «· App» kept together left «Store» alone on the closing card's next line). */
const PAIRS: [RegExp, RegExp][] = [[/^App$/, /^Store\b/]]
/** Each two words that follow one another in a language's name of the Play Store (read when a text is wrapped, and again
 *  once a pack is loaded, which gives its own). */
let playKept: { gen: number; pairs: [string, string][] } | null = null
const playPairs = (): [string, string][] => {
  if (playKept?.gen === packGeneration()) return playKept.pairs
  const out = new Map<string, [string, string]>()
  for (const code of ALL_LANGS) {
    const ws = PLAY_STORE_NAME[code].split(/\s+/)
    for (let i = 0; i + 1 < ws.length; i++) out.set(`${ws[i]} ${ws[i + 1]}`, [ws[i], ws[i + 1]])
  }
  playKept = { gen: packGeneration(), pairs: [...out.values()] }
  return playKept.pairs
}
const storePair = (last: string, w: string, play: [string, string][]) => PAIRS.some(([a, b]) => a.test(last) && b.test(w)) || play.some(([a, b]) => a === last && w.startsWith(b))

/** Lines that fit `width`, breaking between words only; a line break in the text stays one. `cling`: a waqf mark or
 *  the ayah's number never starts a line (the illuminated designs' ayah). A separator never ends a line, a version never
 *  starts one (SEPARATOR, VERSION), and a store's name stays whole (storePair). */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number, cling = false): string[] {
  const out: string[] = []
  const play = playPairs()
  for (const para of text.split(/\n+/)) {
    const words = para
      .split(/\s+/)
      .filter(Boolean)
      .reduce<string[]>((ws, w) => {
        const prev = ws[ws.length - 1]
        const last = prev?.slice(prev.lastIndexOf(' ') + 1) ?? ''
        if (prev !== undefined && (SEPARATOR.test(last) || VERSION.test(w) || storePair(last, w, play) || (cling && CLINGS.test(w)))) ws[ws.length - 1] = `${prev} ${w}`
        else ws.push(w)
        return ws
      }, [])
    let line = ''
    for (const w of words)
      // a word of a script written without spaces (Thai, Lao, Khmer, Burmese, Chinese, Japanese) broken between its own
      // words where it is longer than the line (the «هو الله» meaning in Thai ran past the frame)
      piecesOf(w).forEach((p, k) => {
        const next = line ? `${line}${k ? '' : ' '}${p}` : p
        if (line && widthOf(ctx, next) > width) {
          out.push(line)
          line = p
        } else line = next
      })
    if (line) out.push(line)
  }
  return out
}

const NO_SPACES = /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff]/
const WORDS = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null
/** A word as the pieces a line may break between: its own words where its script has no spaces, else itself. */
const piecesOf = (w: string): string[] => {
  if (!WORDS || !NO_SPACES.test(w)) return [w]
  const out: string[] = []
  // a mark or a stop stays with the word before it
  for (const x of WORDS.segment(w)) if (out.length && !x.isWordLike && !/^[\s]+$/.test(x.segment)) out[out.length - 1] += x.segment
    else out.push(x.segment)
  return out
}

/** The lines of a text in as many lines as wrapText gives, the words spread so the last line is not left short (r3's
 *  balance: the narrowest measure from 55% of the width up that keeps the count). */
export function balancedWrap(ctx: CanvasRenderingContext2D, text: string, width: number, cling = false): string[] {
  const lines = wrapText(ctx, text, width, cling)
  if (lines.length < 2 || /\n/.test(text)) return lines
  for (let t = 0.55; t < 1; t += 0.03) {
    const out = wrapText(ctx, text, width * t, cling)
    if (out.length === lines.length && out.every((l) => widthOf(ctx, l) <= width)) return out
  }
  return lines
}

const isArabic = (lang: string) => lang === 'ar'
type RowKind = 'head' | 'note' | 'label' | 'context' | 'lines' | 'chip' | 'ref' | 'source' | 'meaning' | 'meaningBy' | 'explainNote' | 'cont'
/** `tag`: «١ من ٢» of a cut ayah, at the other end of its place's line (r3), in `tagFont`. `inkTop`, `inkBot` (the
 *  illuminated designs): how far the ink of its first line rises over its line box, and of its last line falls under it
 *  (the Hafs face's marks and the ornament of the ayah's number reach past a line of 1.5). */
type Row = { kind: RowKind; lines: string[]; font: string; lh: number; dir: 'rtl' | 'ltr'; color: string; before: number; bar?: boolean; tag?: string; tagFont?: string; inkTop?: number; inkBot?: number; /** an ayah's lines drawn this far in from the box's reading side (rowsIll) */ dx?: number }

/** The distance between the middles of a block's lines: `lh`, or more where two of its lines, aligned as drawn, would
 *  come nearer than `gap` of ink (add-on 0072-add158 §2.3); a height that keeps them apart is left as it is. */
function clearLh(font: string, lines: string[], lh: number, align: Align, gap = LINE_GAP): number {
  for (let i = 0; i + 1 < lines.length; i++) lh = Math.max(lh, inkSpacing(font, lines[i], lines[i + 1], align) + gap + 2)
  return lh
}

/** The illuminated designs: whether the section's heading is written over a piece. Not over an ayah (r3: the ayah and its
 *  place alone), nor where the piece's own source, by-line or label already says it (a tafsir under «تفسير السعدي»). */
function headingShown(b: Block, heading: string): boolean {
  if (!heading.trim() || b.kind === 'ayah') return false
  if (b.kind === 'explain') return true
  return ![b.source, b.by ?? '', b.label ?? ''].some((x) => x.includes(heading.trim()))
}

/** «١ من ٢» of a cut ayah: Arabic beside an Arabic place, else the interface's digits. */
const partTag = (lang: string, place: string, i: number, n: number) => (katibehFor(place) ? `${digitsOf('ar', i)} من ${digitsOf('ar', n)}` : `${digitsOf(lang, i)} / ${digitsOf(lang, n)}`)
/** The end of an ayah as the Complex's face draws it: its number, which this face draws in the end-of-ayah ornament
 *  (r3: the ayah's last part carries it, a part that does not end the ayah none). */
const ayahEnd = (num: string) => ` ${wholeNumber(num, HAFS)}`

/** A line's ink, column by column from its left end: its highest and lowest point about its middle. Cached, the
 *  least recently used dropped first (a long text's layout measures the same lines again and again). */
type InkProfile = { w: number; top: Float32Array; bot: Float32Array }
const profiles = new Map<string, InkProfile>()
let inkCtx: CanvasRenderingContext2D | null = null
function inkProfile(font: string, text: string): InkProfile {
  const key = `${font}|${text}`
  const got = profiles.get(key)
  if (got) {
    profiles.delete(key)
    profiles.set(key, got)
    return got
  }
  const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '40')
  // one canvas for every line (setting its size clears it)
  const x = (inkCtx ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!)
  const c = x.canvas
  x.font = font
  // measured right to left as drawn (a bracket or a number between two runs lies otherwise in a left-to-right line)
  x.direction = 'rtl'
  x.textBaseline = 'middle'
  const m = x.measureText(text)
  const w = Math.ceil(m.width)
  // A margin of a size each side: a mark or a ligature's ink may pass the line's advance (the shadda over «الله»).
  const pad = Math.ceil(px)
  c.width = w + 2 * pad
  c.height = Math.ceil(px * 4)
  x.font = font
  x.direction = 'rtl'
  x.textAlign = 'left'
  x.textBaseline = 'middle'
  x.fillText(text, pad, c.height / 2)
  // only the rows the line's ink can reach: its box about the middle, and 4 px more each way for the smoothing
  const mid = c.height / 2
  const y0 = Math.max(0, Math.floor(mid - m.actualBoundingBoxAscent) - 4)
  const y1 = Math.min(c.height, Math.ceil(mid + m.actualBoundingBoxDescent) + 4)
  const top = new Float32Array(c.width).fill(Infinity)
  const bot = new Float32Array(c.width).fill(-Infinity)
  if (y1 > y0) {
    const d = x.getImageData(0, y0, c.width, y1 - y0).data
    // column by column: its first inked row from the top, then its last from the bottom (the same rows as a scan of
    // every pixel, add-on 0072-add134: a seventh of the time)
    const W = c.width
    const n = y1 - y0
    const stride = W * 4
    for (let xx = 0; xx < W; xx++) {
      let k = xx * 4 + 3
      let yy = 0
      for (; yy < n; yy++, k += stride) if (d[k] > 24) break
      if (yy === n) continue
      top[xx] = yy + y0 - mid
      let zz = n - 1
      for (k = zz * stride + xx * 4 + 3; zz > yy; zz--, k -= stride) if (d[k] > 24) break
      bot[xx] = zz + y0 - mid
    }
  }
  const out = { w, top, bot }
  if (profiles.size >= 3000) for (const k of [...profiles.keys()].slice(0, 500)) profiles.delete(k)
  profiles.set(key, out)
  return out
}

/** How a block's lines are aligned on the card: centred, from the right (right to left), from the left. */
type Align = 'center' | 'right' | 'left'

/** The least distance between the middles of two lines, one over the other, at which their ink just meets (each
 *  column against its neighbours 8 px either way: the measures' 3 px each side, and 2 more for where a letter's edge falls
 *  on the card's pixels), as they are aligned on the card. */
export function inkSpacing(font: string, upper: string, lower: string, align: Align): number {
  const key = `${align}|${font}|${upper}|${lower}`
  const got = spacings.get(key)
  if (got !== undefined) return got
  if (spacings.size >= 20_000) spacings.clear()
  const need = inkSpacingOf(font, upper, lower, align)
  spacings.set(key, need)
  return need
}
function inkSpacingOf(font: string, upper: string, lower: string, align: Align): number {
  const a = inkProfile(font, upper)
  const b = inkProfile(font, lower)
  // a column of the upper line in the lower's columns: both drawn a size (the same) into their canvases
  const shift = align === 'center' ? (b.w - a.w) / 2 : align === 'right' ? b.w - a.w : 0
  let need = 0
  for (let i = 0; i < a.bot.length; i++) {
    if (a.bot[i] === -Infinity) continue
    for (let k = -8; k <= 8; k++) {
      const j = Math.round(i + shift) + k
      if (j < 0 || j >= b.top.length || b.top[j] === Infinity) continue
      need = Math.max(need, a.bot[i] - b.top[j])
    }
  }
  return need
}

/** The illuminated designs' rows (r3): Katibeh for every line of Arabic script that is not a quoted text, the
 *  interface's face for another script; the ayah in the Complex's Hafs face, its lines balanced, `grow` times its size
 *  when it has the card alone; the section's heading over the first piece of a card (`withHead`). */
function rowsIll(ctx: CanvasRenderingContext2D, deck: Deck, p: Piece, d: Spec, s: number, heading: string, withHead: boolean, grow: number): Row[] {
  const b = p.block
  const width = d.box.x1 - d.box.x0
  const rows: Row[] = []
  const add = (kind: RowKind, text: string, font: string, lh: number, dir: 'rtl' | 'ltr', before: number, extra: Partial<Row> & { balance?: boolean; less?: number; cling?: boolean } = {}) => {
    ctx.font = font
    const w = width - (extra.less ?? 0)
    const cling = !!extra.cling
    let lines = extra.balance ? balancedWrap(ctx, text, w, cling) : wrapText(ctx, text, w, cling)
    // The ayah's ink inside the frame (the window designs' writing frame lies 6 px outside the box the lines are set in, for
    // a letter's ink past its advance), measured 1 px short of it for the edge pixel a glyph's antialiasing adds: where a
    // line's marks reach further (20:33 «كَيْ نُسَبِّحَكَ» in «ورق الذهب»'s post, its first letter 7 px right of the line's
    // start, as cards255 ad32fce74 found; 2:185 «مَرِيضًا أَوْ عَلَىٰ» in «النجمة المملوكية»'s story 0.6 px past its end since
    // add-on 0072-add259's 44 px margin, decision 385), its lines are set in from the reading side by the excess at their
    // start and wrapped to the width left; centred, wrapped narrower. The face and its size as they were (never smaller);
    // every other ayah as it was.
    let dx = 0
    if (cling) {
      const IN = 5
      const over = (ls: string[]) => {
        ctx.direction = 'rtl'
        ctx.textAlign = d.center ? 'center' : 'right'
        let start = 0
        let end = 0
        for (const l of ls) {
          const m = ctx.measureText(l)
          if (d.center) start = Math.max(start, Math.max(m.actualBoundingBoxLeft, m.actualBoundingBoxRight) - (w / 2 + IN))
          else {
            start = Math.max(start, m.actualBoundingBoxRight - IN)
            end = Math.max(end, m.actualBoundingBoxLeft - (w + IN))
          }
        }
        return { start: Math.ceil(start), end: Math.ceil(end) }
      }
      const o = over(lines)
      if (o.start > 0 || o.end > 0) {
        const w2 = w - (d.center ? 2 * o.start : o.start + o.end)
        lines = extra.balance ? balancedWrap(ctx, text, w2, cling) : wrapText(ctx, text, w2, cling)
        if (!d.center) dx = over(lines).start
      }
    }
    delete extra.balance
    delete extra.less
    delete extra.cling
    if (!lines.length) return
    // Never closer than the face's own least line height (./styles/kit.ts Face.lh: no two lines of its touch with every
    // mark of the texts, add-on 0072-add163 §٤), the ayah's Hafs aside (its ink is measured below).
    if (!cling) lh = Math.max(lh, rowLh(font))
    // The lines of an Arabic-script text (Hafs: its marks stand high, a waqf mark written apart higher still; Amiri and
    // the short lines' faces: their tall letters and their marks): never closer than their ink, column by column, with LINE_GAP to spare (CLAUDE.md §8:
    // no two lines touch; add-on 0072-add107: 10 px at the least).
    // And the lines of another script as well (add-on 0072-add158 §2.3: an English source line of two lines in «ورق
    // الذهب» was 9 px of ink apart), aligned as drawn; a height that keeps them apart already is as it was.
    if (lines.length > 1) lh = clearLh(font, lines, lh, d.center ? 'center' : dir === 'rtl' ? 'right' : 'left')
    // The ink beyond the line boxes, so no two lines of different rows ever touch (CLAUDE.md §8): the space before a
    // row grows by what the row above lets fall and what this one lets rise, with 3 px between them at the least.
    ctx.textBaseline = 'middle'
    ctx.direction = dir
    const first = ctx.measureText(lines[0])
    const last = ctx.measureText(lines[lines.length - 1])
    const inkTop = Math.max(0, first.actualBoundingBoxAscent - lh / 2)
    const inkBot = Math.max(0, last.actualBoundingBoxDescent - lh / 2)
    const prev = rows[rows.length - 1]
    const room = prev ? before - (prev.inkBot ?? 0) - inkTop : 0
    const srcRow = kind !== 'lines' && kind !== 'meaning' && kind !== 'context'
    rows.push({ kind, lines, font, lh, dir, color: srcRow ? d.ill!.srcInk : d.ill!.ink, before: prev && room < LINE_GAP + 2 ? before + LINE_GAP + 2 - room : before, ...extra, inkTop, inkBot, ...(dx ? { dx } : {}) })
  }
  // Every line at its role's least size or larger (add-on 0072-add162 §1, ./legible.ts): the body 45 px, the source
  // lines (source, place, grade, «النص بالعربية», the meaning and its translator) 34, the headings and labels 31.
  // `up`: Urdu's letters larger by URDU_UP, its least size too (its body as tall as the Latin x-height, add-on 0072-add115 §3)
  const dpx = (px: number, role: TextRole = 'source', up = 1) => Math.max(Math.ceil(minPx(role) * up), floorPx(role, px * s))
  // a short line (a source, a heading): Arabic script in the kit's short-line face, another in its Latin face
  // (an Urdu short line in the kit's naskh as an Arabic one, at its size: URDU_UP was for Urdu in the interface's
  // face, whose Urdu letters are small; Urdu's texts keep it, in Nastaliq)
  const deco = (px: number, t: string, role: TextRole = 'source') => {
    const f = katibehFor(t) ? faceFor(d, 'meta', t) : d.plainShort ? (role === 'chrome' ? FACES.serifB : FACES.serif) : role === 'chrome' ? d.kit.latinTitle : d.kit.latin
    return fontIn(f, dpx(px, role), role)
  }
  // a text: Arabic in the kit's body face (bold for a hadith), another script in its Latin face, Urdu in its own
  const textFont = (px: number, t: string, lang: string, bold = false) => {
    const ur = isUrduText(lang, t, true)
    return fontIn(faceFor(d, bold ? 'bold' : 'body', t, ur), dpx(px, 'body', ur ? URDU_UP : 1), 'body')
  }
  const decoLh = (px: number, role: TextRole = 'source') => dpx(px, role) * 1.3
  const uiDir = deck.dir
  const before = () => (rows.length ? 10 * s : 0)
  const head = withHead && headingShown(b, heading)
  if (head) add('head', heading, deco(d.label, heading, 'chrome'), decoLh(d.label, 'chrome'), uiDir, 0)
  if (deck.quoteNote && b.kind !== 'explain' && (b.kind === 'ayah' || isArabic(b.lang))) add('note', deck.quoteNote, deco(d.ref * 0.8, deck.quoteNote), decoLh(d.ref * 0.8), uiDir, before())
  if (b.kind === 'explain' && !(head && b.title === heading)) add('label', b.title, deco(d.label, b.title, 'chrome'), decoLh(d.label, 'chrome'), b.dir, before())
  else if (b.kind !== 'explain' && b.label) add('label', b.label, deco(d.label, b.label, 'chrome'), decoLh(d.label, 'chrome'), uiDir, before())
  if (b.kind === 'quote' && b.context && p.first) add('context', b.context, textFont(d.txt * 0.8, b.context, 'ar'), dpx(d.txt * 0.8, 'body') * 1.7, 'rtl', before())
  const first = rows.length ? 14 * s : 0
  if (b.kind === 'ayah') {
    const px = Math.max(d.ayahLow ? 0 : AYAH_LEAST, floorPx('body', d.big * s * grow))
    add('lines', `${p.text.trim()}${p.last ? ayahEnd(b.num) : ''}`, `400 ${px}px ${HAFS}`, px * d.bigLh, 'rtl', first, { balance: true, cling: true })
    const tag = p.parts > 1 ? partTag(deck.lang, b.ref, p.part, p.parts) : undefined
    const refFont = deco(d.ref, b.ref)
    let less = 0
    if (tag) {
      ctx.font = refFont
      less = ctx.measureText(tag).width + d.ref * 1.6 * s
    }
    add('ref', b.ref, refFont, decoLh(d.ref), 'rtl', d.refGap * s, { tag, tagFont: refFont, less })
    add('source', b.source, deco(d.ref * 0.8, b.source), decoLh(d.ref * 0.8), uiDir, 2 * s)
    if (b.meaning) {
      const ur = isUrduText(b.meaning.lang, b.meaning.text, true)
      add('meaning', b.meaning.text, fontIn(faceFor(d, 'body', b.meaning.text, ur), dpx(latinOf(d, b.meaning.lang), 'source', upOf(b.meaning.lang)), 'source'), dpx(latinOf(d, b.meaning.lang), 'source', upOf(b.meaning.lang)) * 1.55, b.meaning.dir, 24 * s)
      add('meaningBy', b.meaning.by, deco(d.ref * 0.8, b.meaning.by), decoLh(d.ref * 0.8), b.meaning.dir, 4 * s)
    }
    return rows
  }
  const text = p.text.trim()
  if (b.kind === 'quote') {
    // `grow`: the text alone on its card drawn as large as the frame holds (add-on 0072-add111 §2)
    if (!isArabic(b.lang)) add('lines', text, textFont(latinOf(d, b.lang) * grow, text, b.lang), dpx(latinOf(d, b.lang) * grow, 'body', upOf(b.lang)) * 1.55, b.dir, first)
    else if (b.big) add('lines', text, textFont(d.bigQuote * grow, text, 'ar', true), dpx(d.bigQuote * grow, 'body') * 1.65, 'rtl', first, { balance: true })
    else add('lines', text, textFont(d.txt * grow, text, 'ar'), dpx(d.txt * grow, 'body') * d.txtLh, 'rtl', first)
    const bdir = isArabic(b.lang) ? 'rtl' : b.dir
    // a part cut between two words, the last resort (model.ts spansOf `words`): «يتبع» under it
    if (continues(b, p.text)) add('cont', cardsStrings(deck.lang).continues, deco(d.ref, cardsStrings(deck.lang).continues, 'chrome'), decoLh(d.ref, 'chrome'), uiDir, 8 * s)
    // The grade and the takhrij one paragraph in the frame, their own line breaks (HadeethEnc's, one line a narration
    // of a hadith of several) taken as spaces, every letter as it is: at 27 px at the least their five lines of 10108
    // were taller than the cartouche of «تذهيب», and the hadith was left off its cards (add-on 0072-add158 §2.3).
    if (b.by) add('ref', byLine(b.by), deco(d.ref * 0.9, b.by), decoLh(d.ref * 0.9), bdir, d.refGap * s)
    add('source', b.source, deco(d.ref * 0.8, b.source), decoLh(d.ref * 0.8), bdir, b.by ? 2 * s : d.refGap * s)
    return rows
  }
  if (isArabic(b.lang)) add('lines', text, textFont(d.explain * grow, text, 'ar'), dpx(d.explain * grow, 'body') * 1.7, 'rtl', first)
  else add('lines', text, textFont(latinOf(d, b.lang) * grow, text, b.lang), dpx(latinOf(d, b.lang) * grow, 'body', upOf(b.lang)) * 1.55, b.dir, first)
  if (continues(b, p.text)) add('cont', cardsStrings(deck.lang).continues, deco(d.ref, cardsStrings(deck.lang).continues, 'chrome'), decoLh(d.ref, 'chrome'), uiDir, 8 * s)
  if (b.note) add('explainNote', b.note, deco(d.ref * 0.8, b.note), decoLh(d.ref * 0.8), b.dir, d.refGap * s)
  return rows
}

/** A piece's rows with their heights at scale `s`: what ./model.ts measures and what is drawn are the same list.
 *  `withHead`: the piece is the first on its card (the illuminated designs write the heading over it); `grow`: an ayah
 *  alone on its card drawn larger (the illuminated designs). */
function rowsOf(ctx: CanvasRenderingContext2D, deck: Deck, p: Piece, d: Spec, s: number, heading: string, tone: Tone, withHead = true, grow = 1): Row[] {
  if (d.ill) return rowsIll(ctx, deck, p, d, s, heading, withHead, grow)
  const b = p.block
  const c = d.ink(tone)
  const width = d.box.x1 - d.box.x0
  const rows: Row[] = []
  const add = (kind: RowKind, text: string, font: string, lh: number, dir: 'rtl' | 'ltr', color: string, before: number, extra: Partial<Row> & { cling?: boolean } = {}) => {
    ctx.font = font
    const cling = !!extra.cling
    delete extra.cling
    const lines = wrapText(ctx, text, kind === 'chip' ? width - 60 * s : extra.bar ? width - 30 * s : width, cling)
    if (!lines.length) return
    const prev = rows[rows.length - 1]
    // The row after the ayah: clear of the Hafs marks it lets fall, LINE_GAP to spare (CLAUDE.md §8, add-on 0072-add114).
    const after = prev?.inkBot ? Math.max(before, prev.inkBot + LINE_GAP + 2) : before
    if (!cling) {
      // never closer than its face's least line height (./styles/kit.ts Face.lh, add-on 0072-add163 §٤)
      lh = Math.max(lh, rowLh(font))
      // A text's lines (a vocalized hadith, a saying, a tafsir): never closer than CLASSIC_GAP of ink (CLAUDE.md §8: no
      // two lines touch; add-on 0072-add158 §2.3: the harakat of HadeethEnc 10108 met the line above in «الورق» and
      // «الهندسة»). A line height that keeps them apart already is as it was.
      if (kind !== 'chip') lh = clearLh(font, lines, lh, d.center ? 'center' : dir === 'rtl' ? 'right' : 'left', CLASSIC_GAP)
      rows.push({ kind, lines, font, lh, dir, color, before: after, ...extra })
      return
    }
    // The ayah in the Complex's face (add-on 0072-add114), as the designs drawn from the art write it: its lines never
    // closer than their ink, column by column, with LINE_GAP to spare; the ink above and below its row kept.
    for (let i = 0; i + 1 < lines.length; i++) lh = Math.max(lh, inkSpacing(font, lines[i], lines[i + 1], d.center ? 'center' : 'right') + LINE_GAP + 2)
    ctx.textBaseline = 'middle'
    ctx.direction = dir
    const inkTop = Math.max(0, ctx.measureText(lines[0]).actualBoundingBoxAscent - lh / 2)
    const inkBot = Math.max(0, ctx.measureText(lines[lines.length - 1]).actualBoundingBoxDescent - lh / 2)
    rows.push({ kind, lines, font, lh, dir, color, before: after + (prev ? inkTop : 0), ...extra, inkTop: prev ? 0 : inkTop, inkBot })
  }
  // Every text at its role's least size or larger (add-on 0072-add162 §1, ./legible.ts): a long text drawn smaller stops
  // there, and its line height with it.
  // `up`: Urdu's letters larger by URDU_UP, its least size too (its body as tall as the Latin x-height, add-on 0072-add115 §3)
  const px = (base: number, role: TextRole, up = 1) => Math.max(Math.ceil(minPx(role) * up), floorPx(role, base * s))
  // a short line (a source, a heading, a label): Arabic script in the kit's text face (a label in its short-line
  // face), another script in its Latin face; an Urdu line in Urdu's face, larger by URDU_UP
  // (an Urdu short line in the kit's naskh as an Arabic one, at its size: URDU_UP was for Urdu in the interface's
  // face, whose Urdu letters are small; Urdu's texts keep it, in Nastaliq)
  const line = (t: string, base: number, role: TextRole, strong = false, _lang = deck.lang) => {
    const f = katibehFor(t) ? faceFor(d, strong ? 'meta' : 'body', t) : d.plainShort ? (strong ? FACES.serifB : FACES.serif) : strong ? d.kit.latinTitle : d.kit.latin
    return fontIn(f, px(base, role), role)
  }
  // a text: Arabic in the kit's body face (bold for a hadith), another script in its Latin face, Urdu in its own
  const textFont = (base: number, t: string, lang: string, bold = false, role: TextRole = 'body') => {
    const ur = isUrduText(lang, t, true)
    return fontIn(faceFor(d, bold ? 'bold' : 'body', t, ur), px(base, role, ur ? URDU_UP : 1), role)
  }
  const refLh = px(d.ref, 'source') * 1.5
  const uiDir = deck.dir
  const arabicText = b.kind === 'ayah' || (b.kind !== 'explain' && isArabic(b.lang)) || (b.kind === 'explain' && isArabic(b.lang))
  // «النص بالعربية» above an Arabic quoted text outside Arabic (add-on 0072-add23 §4.7), on every card it is on.
  if (deck.quoteNote && b.kind !== 'explain' && (b.kind === 'ayah' || isArabic(b.lang))) add('note', deck.quoteNote, line(deck.quoteNote, d.ref * 0.95, 'source'), refLh, uiDir, c.ref, 0)
  // The app's explanation under its title on every card: the section's heading, or a line of its own when that is another.
  if (b.kind === 'explain' && b.title !== heading) add('label', b.title, line(b.title, d.ref, 'chrome', true, b.lang), px(d.ref, 'chrome') * 1.5, b.dir, c.label, rows.length ? 10 * s : 0)
  else if (b.kind !== 'explain' && b.label) add('label', b.label, line(b.label, d.ref, 'chrome', true), px(d.ref, 'chrome') * 1.5, uiDir, c.label, rows.length ? 10 * s : 0)
  if (b.kind === 'quote' && b.context && p.first) add('context', b.context, textFont(d.txt * 0.8, b.context, 'ar'), px(d.txt * 0.8, 'body') * 1.7, 'rtl', c.ref, rows.length ? 12 * s : 0)
  const first = rows.length ? 14 * s : 0
  if (b.kind === 'ayah') {
    // The ayah in the Complex's «KFGQPC HAFS Uthmanic Script» (Ver13), source (أ)'s text as it is, its number in the
    // face's end-of-ayah ornament on its last part, as the seven designs drawn from the art write it (add-on 0072-add114:
    // Amiri, which these three drew it in, displaced its marks and dotted its final yeh); its place, then its source.
    // Where the reader has its page's font (add-on 0072-add167, ./page-face.ts): the ayah whole on its card, in its own
    // glyphs from the reader's page data, the print's end mark with them; a cut ayah stays in the Complex's face.
    const g = b.glyphs && p.parts === 1 && p.text.trim() === b.text.trim() ? b.glyphs : null
    // at the Hafs face's least (decision 67), the page's font as the Hafs face it is
    const ap = Math.max(d.ayahLow ? 0 : AYAH_LEAST, px(d.big, 'body'))
    if (g) add('lines', g.text, `400 ${ap}px '${g.family}'`, ap * d.bigLh, 'rtl', c.big, first, { cling: true })
    else add('lines', `${p.text.trim()}${p.last ? ayahEnd(b.num) : ''}`, `400 ${ap}px ${HAFS}`, ap * d.bigLh, 'rtl', c.big, first, { cling: true })
    // a cut ayah's part beside its place (cut after its waqf marks, ./model.ts spansOf)
    const place = p.parts > 1 ? joinOf(b.ref, partTag(deck.lang, b.ref, p.part, p.parts)) : b.ref
    if (d.style === 'geometry') add('chip', place, line(place, d.ref * 0.93, 'source', true), px(d.ref * 0.93, 'source') + 20 * s, 'rtl', c.ink, 34 * s)
    else add('ref', place, line(place, d.ref, 'source'), refLh, 'rtl', c.ref, d.refGap * s)
    add('source', d.style === 'paper' ? `— ${b.source}` : b.source, line(b.source, d.ref * 0.9, 'source'), px(d.ref * 0.9, 'source') * 1.5, uiDir, c.ref, 6 * s)
    if (b.meaning) {
      add('meaning', b.meaning.text, textFont(latinOf(d, b.meaning.lang), b.meaning.text, b.meaning.lang, false, 'source'), px(latinOf(d, b.meaning.lang), 'source', upOf(b.meaning.lang)) * 1.6, b.meaning.dir, c.ink, 36 * s)
      add('meaningBy', b.meaning.by, line(b.meaning.by, d.ref * 0.9, 'source', false, b.meaning.lang), px(d.ref * 0.9, 'source') * 1.5, b.meaning.dir, c.ref, 8 * s)
    }
    return rows
  }
  const text = p.text.trim()
  if (b.kind === 'quote') {
    if (!isArabic(b.lang)) add('lines', text, textFont(latinOf(d, b.lang), text, b.lang), px(latinOf(d, b.lang), 'body', upOf(b.lang)) * 1.6, b.dir, c.ink, first)
    else if (b.big) add('lines', text, textFont(d.bigQuote, text, 'ar', true), px(d.bigQuote, 'body') * d.bigLh, 'rtl', d.style === 'paper' ? c.ink : c.big, first)
    else add('lines', text, textFont(d.txt, text, 'ar'), px(d.txt, 'body') * d.txtLh, 'rtl', c.ink, first)
    const bdir = isArabic(b.lang) ? 'rtl' : b.dir
    // a part cut between two words, the last resort (model.ts spansOf `words`): «يتبع» under it
    if (continues(b, p.text)) add('cont', cardsStrings(deck.lang).continues, line(cardsStrings(deck.lang).continues, d.ref, 'chrome', true), px(d.ref, 'chrome') * 1.5, uiDir, c.label, 8 * s)
    if (b.by) {
      // the grade and the takhrij one paragraph, as the art designs write them (add-on 0072-add158 §2.3): at 34 px their
      // lines one under the other left no room for the hadith on «المخطوطة»'s square (add-on 0072-add162 §1)
      if (d.style === 'geometry') add('chip', byLine(b.by), line(b.by, d.ref * 0.93, 'source', true, b.lang), px(d.ref * 0.93, 'source') + 20 * s, bdir, c.ink, 34 * s)
      else add('ref', byLine(b.by), line(b.by, d.ref, 'source', false, b.lang), refLh, bdir, c.ref, d.refGap * s)
    }
    add('source', d.style === 'paper' ? `— ${b.source}` : b.source, line(b.source, d.ref * 0.9, 'source', false, b.lang), px(d.ref * 0.9, 'source') * 1.5, bdir, c.ref, b.by ? 6 * s : d.refGap * s)
    return rows
  }
  // Our own words: the text face smaller (Arabic) or the kit's Latin (another language), a lapis bar beside it on paper.
  if (arabicText) add('lines', text, textFont(d.explain, text, 'ar'), px(d.explain, 'body') * 1.7, 'rtl', c.ink, first, { bar: d.style === 'paper' })
  else add('lines', text, textFont(latinOf(d, b.lang), text, b.lang), px(latinOf(d, b.lang), 'body', upOf(b.lang)) * 1.6, b.dir, c.ink, first, { bar: d.style === 'paper' })
  if (continues(b, p.text)) add('cont', cardsStrings(deck.lang).continues, line(cardsStrings(deck.lang).continues, d.ref, 'chrome', true), px(d.ref, 'chrome') * 1.5, uiDir, c.label, 8 * s)
  if (b.note) add('explainNote', b.note, line(b.note, d.ref * 0.85, 'source', false, b.lang), px(d.ref * 0.85, 'source') * 1.5, b.dir, c.ref, d.refGap * s)
  return rows
}

/** The size of a text in another language than Arabic: the interface's face at the design's size, and Urdu larger
 *  (add-on 0072-add115 §3), its letters' body (س م) as tall as the Latin letters' x-height at the least: measured in
 *  the interface's face, 37.5 against 51.6 at 100 px. */
export const URDU_UP = 1.38
const upOf = (lang: string) => (lang.split('-')[0] === 'ur' ? URDU_UP : 1)
const latinOf = (d: Spec, lang: string) => d.latin * upOf(lang)

const rowsHeight = (rows: Row[]) => rows.reduce((h, r) => h + r.before + r.lines.length * r.lh, 0)
/** The ink over the first row's box and under the last row's (the illuminated designs; 0 in the others). */
const inkOver = (rows: Row[][]) => [rows[0]?.[0]?.inkTop ?? 0, rows.at(-1)?.at(-1)?.inkBot ?? 0] as const
/** The least space between the ink of two lines in the designs drawn from the art (add-on 0072-add107: 10 px). */
export const LINE_GAP = 10
/** The three first designs' text: 4 px of ink at the least between two lines (add-on 0072-add158 §2.3). Their lines were
 *  set by the face's line height alone; 10 px, as the art designs', made a long vocalized hadith take a fifth more cards
 *  in «المخطوطة» (HadeethEnc 3073: 16 to 20, past one post, under the day's max_chars); at 4 px the lines never touch and
 *  no hadith of 2,500 letters up to max_chars passes one post there (measured). The ayah keeps LINE_GAP (add-on 0072-add114). */
const CLASSIC_GAP = 4
/** The space between two pieces on a card: the design's gap, and the ink the one lets fall and the next lets rise. */
const pieceGap = (d: Spec, s: number, prev: Row[], next: Row[]) => d.gap * s + (prev.at(-1)?.inkBot ?? 0) + (next[0]?.inkTop ?? 0)
const headHeight = (d: Spec) => (d.headInFlow ? floorPx('chrome', d.label) * 1.4 + 34 + headMore(d) : 0)

const toneOf = (deck: Deck, sectionTone: Tone | undefined) => sectionTone ?? deck.tone

/** A heading of several lines: its lines, their font, the distance between their middles. */
type HeadLines = { lines: string[]; font: string; lh: number }
/** The room across the head has for a heading (all-pages-1224 §3: an occasion's line, «When you intend a matter, pray two
 *  rak‘ahs…», was drawn past both edges of the card): the text's column under the card's number, or beside the number, as
 *  wide as a post's numbers are. */
function headRoom(ctx: CanvasRenderingContext2D, d: Spec, lang: string): number {
  if (d.headInFlow) return d.box.x1 - d.box.x0
  if (d.look?.head === 'col') return Math.min(d.look.headW?.(frameOf(d, 'body', 'ayah', true), d.lay!.headY + 62) ?? Infinity, d.lay!.x1 - d.lay!.x0 - (d.look.chip ? 80 : 0))
  const n = digitsOf(lang, POST_LIMIT)
  const num = d.style === 'paper' || d.look?.numSlash ? `${n} / ${n}` : cornerOf(lang, cardsStrings(lang).of, POST_LIMIT, POST_LIMIT)
  ctx.font = metaFont(d, num, cpx(32), lang)
  const beside = widthOf(ctx, num) + 40
  if (d.look) return d.lay!.x1 - d.lay!.x0 - beside
  if (d.style === 'paper') return d.W - 192 - beside
  return d.W - d.band - 60 - Math.max(90, d.safe.side + 10) - beside
}
/** The design for a section whose heading one line of its head does not hold: the heading on two lines, its words spread
 *  over them, smaller down to the labels' least where that keeps it to two; on more only where no size does; never cut
 *  at the card's edge. The text begins lower by the lines added, in the measures and on the card alike. Every other
 *  heading, and the seven designs drawn from the art, which write it in the text's flow (rowsIll): as they were. */
function headed(d: Spec, deck: Deck, heading: string): Spec {
  if (d.ill || !heading.trim()) return d
  const ctx = measureCtx()
  const from = d.headInFlow ? cpx(d.label) : cpx(34)
  const room = headRoom(ctx, d, deck.lang)
  const at = (px: number) => {
    const font = metaFont(d, heading, px, deck.lang)
    ctx.font = font
    ctx.direction = deck.dir
    return { font, one: widthOf(ctx, heading) <= room, lines: balancedWrap(ctx, heading, room) }
  }
  let got = at(from)
  if (got.one) return d
  for (let px = from - 1; got.lines.length > 2 && px >= CHROME; px--) {
    const x = at(px)
    if (x.lines.length < got.lines.length) got = x
  }
  const align: Align = d.headInFlow || d.look?.head === 'col' ? 'center' : deck.dir === 'rtl' ? 'right' : 'left'
  const lh = clearLh(got.font, got.lines, pxIn(got.font) * Math.max(1.35, faceLh(got.font)), align)
  const more = (got.lines.length - 1) * lh
  const headLines = { lines: got.lines, font: got.font, lh }
  // in the text's flow the head itself is taller (headHeight); in the card's head the text's box begins lower
  return d.headInFlow ? { ...d, headLines } : { ...d, headLines, box: { ...d.box, top: d.box.top + more }, ...(d.lay ? { lay: { ...d.lay, headMore: more } } : {}) }
}
/** What a heading of several lines adds under its first. */
const headMore = (d: Spec) => (d.headLines ? (d.headLines.lines.length - 1) * d.headLines.lh : 0)
/** The heading in the text's flow («المخطوطة»), over the text from `y`. */
function flowHead(ctx: CanvasRenderingContext2D, d: Spec, deck: Deck, heading: string, y: number) {
  const h = d.headLines
  const font = h?.font ?? metaFont(d, heading, cpx(d.label), deck.lang)
  textLines(ctx, h?.lines ?? [heading], d.W / 2, y + cpx(d.label) * 0.7, h?.lh ?? 0, font, '#e8c97c', 'center', deck.dir)
}
/** For the checks: a heading as a design writes it at a size (its lines, or the one), the room across it has. */
export function headOf(deck: Deck, heading: string, shape: Shape, style: Style, opt: CardOpts = DEFAULT_OPTS): { lines: string[]; widths: number[]; room: number; px: number; more: number } | null {
  const d0 = spec(style, shape, opt)
  if (d0.ill || !heading.trim()) return null
  const d = headed(d0, deck, heading)
  const ctx = measureCtx()
  const font = d.headLines?.font ?? metaFont(d0, heading, d0.headInFlow ? cpx(d0.label) : cpx(34), deck.lang)
  const lines = d.headLines?.lines ?? [heading]
  const room = headRoom(ctx, d0, deck.lang)
  ctx.font = font
  ctx.direction = deck.dir
  return { lines, widths: lines.map((l) => widthOf(ctx, l)), room, px: pxIn(font), more: headMore(d) }
}

/** The canvas the measures are taken on. */
let scratch: CanvasRenderingContext2D | null = null
const measureCtx = () => (scratch ??= document.createElement('canvas').getContext('2d')!)

/** A piece as measured: a part of a cut ayah with its «٨ من ٩» beside its place (the tag drawn with it takes room: the
 *  place's line could wrap and the card not hold it, add-on 0072-add162 §1, where no smaller size is left to try). */
const pieceOf = (block: Block, text: string, first: boolean): Piece => {
  const cut = block.kind === 'ayah' && text.trim() !== block.text.trim()
  // and as drawn: the ayah's number on its last part alone (its ornament's ink is not a last line's)
  const last = !cut || block.text.trimEnd().endsWith(text.trimEnd())
  return { block, text, part: cut ? 8 : 1, parts: cut ? 9 : 1, first, last, units: 1 }
}

/** The measures of each set, by design and size, while no face has loaded since (see fontGen): one Measure for the
 *  default choice, the sections left out and the set, so a piece measured for one is not measured again for another. */
const measures = new WeakMap<Deck, { gen: number; byForm: Map<string, Measure> }>()

/** The room and the pieces' heights for a design and a size, for ./model.ts layoutDeck. Each piece measured once (by
 *  its block, its text, whether it is the block's first, and its section's heading and tone). */
/** The designs a set falls back to when its own cannot hold it, in the builder's order (./CardsSheet.tsx FALLBACK). */
const LAST_RESORT: Style[] = ['manuscript', 'paper', 'geometry']

export function measureFor(deck: Deck, shape: Shape, style: Style = 'manuscript', opt: CardOpts = DEFAULT_OPTS): Measure {
  let kept = measures.get(deck)
  if (!kept || kept.gen !== fontGen) measures.set(deck, (kept = { gen: fontGen, byForm: new Map() }))
  const form = `${style}|${shape}|${opt.size}|${opt.urdu}`
  const got = kept.byForm.get(form)
  if (got) return got
  const d = spec(style, shape, opt)
  // a design drawn from the art whose decorative short lines are larger by their letters: a section it holds only with
  // them in its naskh is held so (decision 63)
  const dp = decoUp(d) ? plainOf(d) : null
  // and an ayah's part between two waqf marks no card holds at the ayah's least: measured as large as a card holds it
  // (decision 73), only where it is not held at the least
  const low = (x: Spec): Spec => ({ ...x, ayahLow: true })
  const ctx = measureCtx()
  const heights = new WeakMap<Block, Map<string, number>>()
  const fitting = new WeakMap<Block, Map<string, boolean>>()
  const fittingWhole = new WeakMap<Block, Map<string, boolean>>()
  const once = <T,>(memo: WeakMap<Block, Map<string, T>>, block: Block, key: string, f: () => T): T => {
    let byText = memo.get(block)
    if (!byText) memo.set(block, (byText = new Map()))
    if (byText.has(key)) return byText.get(key)!
    const v = f()
    byText.set(key, v)
    return v
  }
  const keyOf = (text: string, first: boolean, section: Section) => `${first ? 1 : 0}|${section.tone ?? ''}|${section.heading}|${text}`
  // a section whose heading takes more than a line of the head: its texts in the room under it (headed)
  const heads = new Map<string, { d: Spec; dp: Spec | null }>()
  const of = (section: Section) => {
    let got = heads.get(section.heading)
    if (!got) {
      const h = headed(d, deck, section.heading)
      heads.set(section.heading, (got = { d: h, dp: dp && (h === d ? dp : plainOf(h)) }))
    }
    return got
  }
  const roomIn = (x: Spec) => x.box.bottom - x.box.top - headHeight(x)
  const roomOf = (section: Section) => roomIn(of(section).d)
  const m: Measure = {
    room: roomIn(d),
    roomOf,
    gap: d.gap,
    // every design cuts a long ayah after its waqf marks only (add-on 0072-add114: the three first too)
    splitAyah: true,
    // a text with no other cut a card holds, between two words with «يتبع» (add-on 0072-add162 §2), outside its
    // quotations; in every design now that the seven drawn from the art have their larger frame (add-on 0072-add163 §٤)
    words: true,
    // a window's text card of a word or two is no card (add-on 0072-add171, decision 72)
    minWords: d.text ? 6 : undefined,
    // a short text is drawn whole, its isnad with its matn, in the set's last resort where this design cannot hold it on
    // one card (add-on 0072-add172 §٤, add-on 0072-add111 §1): «المخطوطة», else «الورق» or «الهندسة», the builder's own
    // order (CardsSheet FALLBACK, model.ts drawnIn)
    wholeElsewhere: (block, text, section) =>
      LAST_RESORT.some((st) => {
        if (st === style) return false
        const x = measureFor(deck, shape, st, opt)
        return x.piece(block, text, true, section) <= (x.roomOf?.(section) ?? x.room) || (x.fitsWhole ?? x.fits)(block, text, true, section)
      }),
    // and the last resorts themselves hold every text (add-on 0072-add158 §2.3): cut where another holds it whole
    lastResort: LAST_RESORT.includes(style),
    piece: (block, text, first, section) =>
      once(heights, block, keyOf(text, first, section), () => {
        const { d, dp } = of(section)
        const h = (dd: Spec) => {
          const rows = rowsOf(ctx, deck, pieceOf(block, text, first), dd, 1, section.heading, toneOf(deck, section.tone))
          const [top, bot] = inkOver([rows])
          return rowsHeight(rows) + top + bot
        }
        const at64 = dp ? Math.min(h(d), h(dp)) : h(d)
        if (block.kind !== 'ayah' || at64 <= roomOf(section) || m.fits(block, text, first, section)) return at64
        return Math.min(at64, h(low(d)), ...(dp ? [h(low(dp))] : []))
      }),
    // Drawn smaller, as drawPage would, down to the design's scale floor (every text at its least size there, add-on
    // 0072-add162 §1): it fits when it fits at the smallest size scaleFor tries (scaleFor takes that size whatever the
    // leaf's specks), else as scaleFor finds (add-on 0072-add134: one measure, not twenty, for a text that fits drawn smaller).
    fits: (block, text, first, section) =>
      once(fitting, block, keyOf(text, first, section), () => {
        const { d, dp } = of(section)
        const piece = pieceOf(block, text, first)
        const tone = toneOf(deck, section.tone)
        const fitsIn = (dd: Spec) => {
          const rows = [rowsOf(ctx, deck, piece, dd, smallestOf(dd), section.heading, tone, true)]
          if (rowsHeight(rows[0]) + inkOver(rows)[0] + inkOver(rows)[1] <= roomIn(d)) return true
          return scaleFor(ctx, deck, [piece], dd, section.heading, tone).fits
        }
        const at64 = fitsIn(d) || (!!dp && fitsIn(dp))
        return at64 || (block.kind === 'ayah' && (fitsIn(low(d)) || (!!dp && fitsIn(low(dp)))))
      }),
    // a whole ayah (add-on 0072-add172 §٤) drawn as small as 45 px, as an ayah's part is (decision 73), but not in a design
    // whose decorative short lines are larger by their letters (decoUp): there they reach 45 px, and the ayah would no
    // longer be the card's largest text (CLAUDE.md §11; «زليج»'s story): there the ayah whole at its least, 64 px
    fitsWhole: (block, text, first, section) => {
      if (block.kind !== 'ayah' || !dp) return m.fits(block, text, first, section)
      return once(fittingWhole, block, keyOf(text, first, section), () => {
        const { d, dp } = of(section)
        const piece = pieceOf(block, text, first)
        const tone = toneOf(deck, section.tone)
        const fitsIn = (dd: Spec) => {
          const rows = [rowsOf(ctx, deck, piece, dd, smallestOf(dd), section.heading, tone, true)]
          if (rowsHeight(rows[0]) + inkOver(rows)[0] + inkOver(rows)[1] <= roomIn(d)) return true
          return scaleFor(ctx, deck, [piece], dd, section.heading, tone).fits
        }
        return fitsIn(d) || (!!dp && fitsIn(dp))
      })
    },
  }
  kept.byForm.set(form, m)
  return m
}

/** The largest scale from 1 down to the design's scale floor at which the pieces fit the card's room, with their rows; `fits` false
 *  when none does (such a card is never drawn: its section is left out, ./model.ts). */
/** The illuminated designs: the block's first baseline, moved up or down within its room the least it must so no line
 *  lies on a dark speck of the leaf (its contrast measured after smoothing would fall under 4.5; ./illuminated.ts
 *  specks); null when no place in the room is clear of them. */
function clearOfSpecks(ctx: CanvasRenderingContext2D, d: Spec, rows: Row[][], s: number, room: number, total: number): number | null {
  const y = d.box.top + Math.max(0, (room - total) / 2) + inkOver(rows)[0]
  const slack = Math.max(0, room - total) / 2
  const hits = (y0: number) => {
    const boxes: Box[] = []
    let yy = y0
    rows.forEach((r, k) => {
      yy = drawRowsIll(ctx, r, yy, d, boxes) + (k < rows.length - 1 ? pieceGap(d, s, r, rows[k + 1]) : 0)
    })
    return boxes.some((b) => d.ill!.specks.some((k) => b.x0 < k.x1 + 3 && b.x1 > k.x0 - 3 && b.y0 < k.y1 + 3 && b.y1 > k.y0 - 3))
  }
  for (let off = 0; off <= slack; off += 4) {
    if (!hits(y + off)) return y + off
    if (off && !hits(y - off)) return y - off
  }
  return null
}

/** The scales scaleFor tries, from `top` down by 0.02 to the design's scale floor (scaleFloor: under it no text is drawn
 *  smaller, add-on 0072-add162 §1), the floor itself the last. */
const SCALE_STEP = 0.02
const scalesOf = (d: Spec, top = 1): number[] => {
  const floor = scaleFloor(d)
  const out: number[] = []
  for (let s = top; s > floor + 1e-9; s -= SCALE_STEP) out.push(s)
  out.push(Math.min(top, floor))
  return out
}
const smallestOf = (d: Spec) => Math.min(1, scaleFloor(d))

/** `top`: the largest scale tried (a section's one size, sectionFit); `grow`: whether a text alone on its card may be
 *  drawn larger (a section of one card only). */
function scaleFor(ctx: CanvasRenderingContext2D, deck: Deck, pieces: Piece[], d: Spec, heading: string, tone: Tone, opt: { top?: number; grow?: boolean } = {}) {
  const room = d.box.bottom - d.box.top - headHeight(d)
  let rows: Row[][] = []
  let total = 0
  const height = (rs: Row[][], s: number) => rs.reduce((h, r, k) => h + rowsHeight(r) + (k ? pieceGap(d, s, rs[k - 1], r) : 0), 0) + inkOver(rs)[0] + inkOver(rs)[1]
  const scales = scalesOf(d, opt.top ?? 1)
  for (const s of scales) {
    rows = pieces.map((x, k) => rowsOf(ctx, deck, x, d, s, heading, tone, k === 0))
    total = height(rows, s)
    // on the leaf, a size at which the block has a place clear of its dark specks (else a smaller one)
    if (total <= room && d.ill?.specks.length && s > scales[scales.length - 1] + 1e-9 && clearOfSpecks(ctx, d, rows, s, room, total) === null) continue
    if (total <= room) {
      // The illuminated designs: a text alone on its card as large as the frame holds: an ayah up to r3's short ayah,
      // any other text up to 72 px (add-on 0072-add111 §2: a short lesson's line no longer small in an empty frame).
      const one = pieces.length === 1 ? pieces[0].block : null
      if (d.ill && d.ayahMax && s === 1 && one && opt.grow !== false)
      {
        const isAyah = one.kind === 'ayah'
        const ar = one.kind === 'ayah' || isArabic(one.lang)
        const base = isAyah ? d.big : one.kind === 'quote' ? (!ar ? latinOf(d, one.lang) : one.big ? d.bigQuote : d.txt) : ar ? d.explain : latinOf(d, one.lang)
        const cap = isAyah ? d.ayahMax : 72
        // grown (an ayah on one line stays on one, r7: the short ayah is one line): the largest size, found from
        // the top down by 4 px, then up again by half a pixel
        const n = (r: Row[]) => r.find((x) => x.kind === 'lines')?.lines.length ?? 0
        const at = (px: number) => [rowsOf(ctx, deck, pieces[0], d, 1, heading, tone, true, px / base)]
        // and, on the leaf, a place in the frame clear of its dark specks (the grown text leaves the block no room to move)
        // and every line's ink inside the frame across: a letter's or the number's ink reaches past its advance, more as
        // the text grows (the short ayah 20:33 grown in «تذهيب» passed the cartouche by 5.9 px, add-on 0072-add158 §2.5)
        const across = (rs: Row[][]) => {
          const boxes: Box[] = []
          for (const r of rs) drawRowsIll(ctx, r, d.box.top, d, boxes)
          // 2 px inside: the measured box and the drawn ink's edge pixels differ by a little (20:33 in «ورق الذهب»: 0.5 px)
          return boxes.every((b) => b.x0 >= d.ill!.body.x0 + 2 && b.x1 <= d.ill!.body.x1 - 2)
        }
        const ok = (rs: Row[][]) =>
          (!isAyah || n(rows[0]) > 1 || n(rs[0]) === 1) && height(rs, 1) <= room && across(rs) && (!d.ill!.specks.length || clearOfSpecks(ctx, d, rs, 1, room, height(rs, 1)) !== null)
        let best: Row[][] | null = null
        let px = cap
        // a text that fills its card already (a long one's every card) is not searched: half a pixel more does not fit
        if (!ok(at(base + 0.5))) px = base
        for (; px > base; px -= 4) {
          const rs = at(px)
          if (ok(rs)) {
            best = rs
            break
          }
        }
        if (best)
          for (let up = px + 0.5; up < Math.min(px + 4, cap + 0.01); up += 0.5) {
            const rs = at(up)
            if (!ok(rs)) break
            best = rs
          }
        if (best) return { s, rows: best, total: height(best, 1), room, fits: true }
      }
      return { s, rows, total, room, fits: true }
    }
  }
  return { s: scales[scales.length - 1], rows, total, room, fits: false }
}

/** One size for every card of a section (add-on 0072-add115 §2): the smallest scale any of its cards needs, the same on
 *  all of them, and a text drawn larger than its base size (add-on 0072-add111 §2) only in a section of one card. Kept
 *  per set, design and size. */
type Fit = ReturnType<typeof scaleFor>
const fitsOf = new WeakMap<Page[], Map<string, Map<Page, Fit>>>()
function sectionFit(o: Pick<DrawOpts, 'deck' | 'shape' | 'style' | 'pages' | 'opt'>, p: Extract<Page, { kind: 'body' }>): Fit {
  let byForm = fitsOf.get(o.pages)
  if (!byForm) fitsOf.set(o.pages, (byForm = new Map()))
  const opt = o.opt ?? DEFAULT_OPTS
  const form = `${o.style}|${o.shape}|${opt.size}|${opt.urdu}`
  let m = byForm.get(form)
  if (!m) byForm.set(form, (m = new Map()))
  const got = m.get(p)
  if (got) return got
  const d0 = headed(spec(o.style, o.shape, opt), o.deck, p.section.heading)
  const ctx = measureCtx()
  const tone = toneOf(o.deck, p.section.tone)
  const mine = o.pages.filter((x): x is Extract<Page, { kind: 'body' }> => x.kind === 'body' && x.section === p.section)
  /** In a design drawn from the art, a card whose ayah is not its largest text (r3): a decorative short line made larger
   *  by its letters (Bouazzi Maghribi's source line at 49 px) as large as an ayah drawn smaller. */
  const ayahSmall = (f: Fit) => {
    if (!d0.ill || !f.fits) return false
    const rows = f.rows.flat()
    const ayah = rows.filter((r) => r.kind === 'lines' && /Cards Hafs|'QCF /.test(r.font)).map((r) => pxIn(r.font))
    return ayah.length > 0 && rows.some((r) => !(r.kind === 'lines' && /Cards Hafs|'QCF /.test(r.font)) && pxIn(r.font) >= Math.min(...ayah))
  }
  /** Every card of the section at one size in a design (its variant), and whether a card of it is amiss: one it does
   *  not hold, one of several texts it holds only drawn smaller (only a text alone on its card is, add-on 0072-add162
   *  §1), or one whose ayah is not its largest text. */
  const fitAll = (d: Spec): { each: Fit[]; amiss: boolean } => {
    const one = (x: Extract<Page, { kind: 'body' }>) => x.pieces.length === 1 && x.pieces[0].units === 1
    if (mine.length <= 1) {
      const f = scaleFor(ctx, o.deck, p.pieces, d, p.section.heading, tone)
      return { each: [f], amiss: !f.fits || (f.s < 1 - 1e-9 && !one(p)) || ayahSmall(f) }
    }
    let each = mine.map((x) => scaleFor(ctx, o.deck, x.pieces, d, x.section.heading, tone, { grow: false }))
    const amiss = each.some((e, k) => !e.fits || (e.s < 1 - 1e-9 && !one(mine[k])) || ayahSmall(e))
    // the smallest size any card needs; again from there until every card takes it (on the leaf a card may need a
    // smaller one still to be clear of its specks)
    for (let k = 0; k < 40; k++) {
      const top = Math.min(...each.map((e) => e.s))
      if (each.every((e) => Math.abs(e.s - top) < 1e-9)) break
      each = mine.map((x, i) => (Math.abs(each[i].s - top) < 1e-9 ? each[i] : scaleFor(ctx, o.deck, x.pieces, d, x.section.heading, tone, { top, grow: false })))
    }
    return { each, amiss }
  }
  // a section the design's frame holds only with its short lines in its naskh (decision 63), or only with an ayah's part
  // as large as its card holds it (decision 73), or both: the layout measured its texts so (measureFor: the lowest of
  // the heights), and it is drawn in the first of these that holds every card
  const ayah = p.section.blocks.some((b) => b.kind === 'ayah')
  const variants: Spec[] = [...(decoUp(d0) ? [plainOf(d0)] : []), ...(ayah ? [{ ...d0, ayahLow: true }] : []), ...(ayah && decoUp(d0) ? [{ ...plainOf(d0), ayahLow: true }] : [])]
  let cur = fitAll(d0)
  for (const v of variants) {
    if (!cur.amiss) break
    const f = fitAll(v)
    if (!f.amiss || (f.each.every((e) => e.fits) && cur.each.some((e) => !e.fits))) cur = f
  }
  const each = cur.each
  if (mine.length <= 1) m.set(p, each[0])
  else mine.forEach((x, k) => m!.set(x, each[k]))
  return m.get(p)!
}

/** Every ayah line of a set (its font and its text), card by card: for the marks check over the Mushaf (add-on
 *  0072-add114). `drawn`: at the size each card is drawn at (an ayah alone grown); else at the base size, the same face
 *  and the same words, found many times faster. */
export function ayahLinesOf(deck: Deck, shape: Shape, style: Style = 'manuscript', drawn = true, opt: CardOpts = DEFAULT_OPTS): AyahLines[] {
  const d = spec(style, shape, opt)
  const ctx = measureCtx()
  const pages = layoutFor(deck, shape, deck.sections, style, opt)
  const align = d.center ? 'center' : 'right'
  return pages.flatMap((p) => {
    if (p.kind !== 'body') return []
    const tone = toneOf(deck, p.section.tone)
    const rows = drawn ? sectionFit({ deck, shape, style, pages, opt }, p).rows : p.pieces.map((x, k) => rowsOf(ctx, deck, x, d, 1, p.section.heading, tone, k === 0))
    return rows.flatMap((rs, k) => (p.pieces[k].block.kind === 'ayah' ? rs.filter((r) => r.kind === 'lines').map((r) => ({ font: r.font, lines: r.lines, lh: r.lh, align, x0: d.box.x0, x1: d.box.x1 - (r.dx ?? 0) }) as AyahLines) : []))
  })
}
/** An ayah's lines on a card: their face, their text, the distance between their middles, how they are aligned and the
 *  text box they are drawn in (add-on 0072-add158 §2.5: the gaps and the widths over the Mushaf). */
export type AyahLines = { font: string; lines: string[]; lh: number; align: 'center' | 'right'; x0: number; x1: number }

/** The set at a size and design: a post or a square as posts of 20 cards at most, each with its cover and closing card;
 *  a story as one run (add-on 0072-add162 §2). */
export const layoutFor = (deck: Deck, shape: Shape, sections = deck.sections, style: Style = 'manuscript', opt: CardOpts = DEFAULT_OPTS): Page[] => layoutDeck(sections, measureFor(deck, shape, style, opt), !isStory(shape))

// MARK: - Drawing

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

const images = new Map<string, Promise<HTMLImageElement | null>>()
function loadImage(src: string): Promise<HTMLImageElement | null> {
  let p = images.get(src)
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = src
    })
    images.set(src, p)
  }
  return p
}

/** `art`: the illuminated design's crop (./illuminated.ts), loaded only for that design. */
type Pics = { painting: HTMLImageElement | null; shamsa: HTMLImageElement | null; icon: HTMLImageElement | null; art?: HTMLImageElement | null; art2?: HTMLImageElement | null; lapis?: HTMLImageElement | null; gold?: HTMLImageElement | null; marble?: HTMLImageElement | null; extra?: Record<string, HTMLImageElement | null> }

/** The app's lapis paper (add-on 0072-add180 §٤ 9): the welcome painting's starless lapis as its seamless tile
 *  (public/art/lapis3x.webp, 1152 × 1152, all-pages-1224 §2), at the grain it had when the 1121 px picture lay across the
 *  card's width, never stretched (one scale across and down). */
const LAPIS_PAPER_SRC = '/art/lapis3x.webp'
const LAPIS_PAPER_W = 1121
/** The designs on the lapis paper. */
const ON_LAPIS: Style[] = ['manuscript', 'night']
/** The sky's gold, its rays and lilies (add-on 0072-add193): «الليل». */
const SKY_GOLD_SRC = '/art/sky-gold-mask.png'
const ON_GOLD: Style[] = ['night']
/** A design's own pictures, by name (the rounds' vectors from their generators, add-ons 0072-add196 to 0072-add204). */
const STYLE_PICS: Partial<Record<Style, Record<string, string>>> = {
  madinah: { madinahCoverPost: '/art/cards/madinah-cover-post.svg', madinahCoverStory: '/art/cards/madinah-cover-story.svg', madinahCoverSquare: '/art/cards/madinah-cover-square.svg', madinahPlainPost: '/art/cards/madinah-plain-post.svg', madinahPlainStory: '/art/cards/madinah-plain-story.svg', madinahPlainSquare: '/art/cards/madinah-plain-square.svg', madinahSep: '/art/cards/madinah-sep.svg' },
  andalus: { andalusPost: '/art/cards/andalus-frame-post.svg', andalusStory: '/art/cards/andalus-frame-story.svg', andalusSquare: '/art/cards/andalus-frame-square.svg', andalusSep: '/art/cards/andalus-sep.svg' },
  roshan: { roshanPost: '/art/cards/roshan-frame-post.svg', roshanStory: '/art/cards/roshan-frame-story.svg', roshanSquare: '/art/cards/roshan-frame-square.svg', roshanShutter: '/art/cards/roshan-shutter.svg', roshanSep: '/art/cards/roshan-sep.svg' },
  desert: { cover: '/art/cards/desert-cover.svg', plain: '/art/cards/desert-plain.svg', sun: '/art/cards/desert-sun.svg', paper: '/art/paper3x.webp' },
  oasis: { pond: '/art/cards/oasis-pond.svg' },
  dawn: { dawnCover: '/art/cards/dawn-cover.svg', dawnPlain: '/art/cards/dawn-plain.svg', dawnSun: '/art/cards/dawn-sun.svg' },
}
async function stylePics(style?: Style): Promise<Record<string, HTMLImageElement | null>> {
  const want = style ? [STYLE_PICS[style] ?? {}] : Object.values(STYLE_PICS)
  const out: Record<string, HTMLImageElement | null> = {}
  await Promise.all(want.flatMap((m) => Object.entries(m!).map(async ([k, src]) => void (out[k] = await loadImage(src)))))
  return out
}
/** «الرخام»'s marble, generated once by the round's method (add-on 0072-add195 §1). */
const MARBLE_SRC = '/art/cards/marble.webp'
function lapisPaper(ctx: CanvasRenderingContext2D, W: number, H: number, img: HTMLImageElement | null | undefined, under = LAPIS_SOLID) {
  ctx.fillStyle = under
  ctx.fillRect(0, 0, W, H)
  if (!img || !img.width) return
  // whole pixels, so no edge between two tiles is blended
  const t = Math.round((img.width * W) / LAPIS_PAPER_W)
  for (let y = 0; y < H; y += t) for (let x = 0; x < W; x += t) ctx.drawImage(img, x, y, t, t)
}

/** The painting's lapis over the card: its plain ground, tiled with every other row mirrored so no seam shows. */
function lapis(ctx: CanvasRenderingContext2D, W: number, H: number, img: HTMLImageElement | null) {
  ctx.fillStyle = '#1b3a86'
  ctx.fillRect(0, 0, W, H)
  if (!img) return
  const x = (W - LAPIS.w) / 2
  for (let y = 0, k = 0; y < H; y += LAPIS.h, k++) {
    ctx.save()
    if (k % 2) {
      ctx.translate(0, y * 2 + LAPIS.h)
      ctx.scale(1, -1)
    }
    ctx.drawImage(img, LAPIS.x, LAPIS.y, LAPIS.w, LAPIS.h, x, y, LAPIS.w, LAPIS.h)
    ctx.restore()
  }
}

/** The spandrel at a corner, `size` square, its inner side fading into the lapis (no edge of the crop shows). */
function spandrel(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, x: number, y: number, size: number, flipX: boolean, flipY: boolean) {
  if (!img) return
  const off = document.createElement('canvas')
  off.width = off.height = Math.round(size)
  const o = off.getContext('2d')!
  o.drawImage(img, SPANDREL.x, SPANDREL.y, SPANDREL.w, SPANDREL.h, 0, 0, size, size)
  o.globalCompositeOperation = 'destination-in'
  const g = o.createRadialGradient(0, 0, size * 0.55, 0, 0, size * 1.05)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  o.fillStyle = g
  o.fillRect(0, 0, size, size)
  ctx.save()
  ctx.globalAlpha = 0.95
  ctx.translate(x + (flipX ? size : 0), y + (flipY ? size : 0))
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1)
  ctx.drawImage(off, 0, 0)
  ctx.restore()
}

/** A corner of «المخطوطة» drawn by code from the app's ornament vocabulary (components/Ornaments): a gold vine in two
 *  scrolls along the corner, spirals, white five-petal flowers with a coral heart, gold and turquoise leaves, and the
 *  lobed rose at the corner itself. Flat fills and lines, `size` square, the corner at the top left (flips for the others). */
function codeCorner(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, flipX: boolean, flipY: boolean) {
  const k = size / 250
  ctx.save()
  ctx.translate(x + (flipX ? size : 0), y + (flipY ? size : 0))
  ctx.scale(flipX ? -k : k, flipY ? -k : k)
  ctx.lineCap = 'round'
  // The vine: an outer scroll and an inner one, from one edge round to the other.
  const vine = (d: string, w: number) => {
    ctx.strokeStyle = ORN.gold
    ctx.lineWidth = w
    ctx.stroke(new Path2D(d))
  }
  vine('M236 14 C150 14 70 22 40 52 C18 74 14 150 14 236', 4.2)
  vine('M196 42 C140 44 92 58 72 82 C54 104 44 140 42 196', 3)
  // Spirals off the vine.
  const spiral = (cx: number, cy: number, r: number, a0: number) => {
    ctx.beginPath()
    for (let t = 0; t <= 1.6 * Math.PI; t += 0.12) {
      const rr = r * (1 - t / (2.2 * Math.PI))
      const px = cx + rr * Math.cos(a0 + t)
      const py = cy + rr * Math.sin(a0 + t)
      if (t === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.strokeStyle = ORN.gold
    ctx.lineWidth = 2.2
    ctx.stroke()
  }
  spiral(150, 34, 16, Math.PI * 0.9)
  spiral(34, 150, 16, Math.PI * 1.6)
  spiral(112, 70, 12, Math.PI * 1.2)
  spiral(70, 112, 12, Math.PI * 0.3)
  // Leaves: the leaf of the vine pattern, gold and turquoise, along the stems.
  const leaf = new Path2D('M0 -2.6 C1.3 -1.2 1.3 0.8 0 1.6 C-1.3 0.8 -1.3 -1.2 0 -2.6 Z')
  const putLeaf = (lx: number, ly: number, rot: number, color: string, sc = 6) => {
    ctx.save()
    ctx.translate(lx, ly)
    ctx.rotate(rot)
    ctx.scale(sc, sc)
    ctx.fillStyle = color
    ctx.fill(leaf)
    ctx.lineWidth = 0.25
    ctx.strokeStyle = ORN.ink
    ctx.globalAlpha = 0.6
    ctx.stroke(leaf)
    ctx.restore()
  }
  putLeaf(200, 26, -1.2, ORN.gold)
  putLeaf(26, 200, 2.7, ORN.gold)
  putLeaf(128, 20, -0.5, ORN.teal)
  putLeaf(20, 128, 2.1, ORN.teal)
  putLeaf(166, 52, 0.9, ORN.teal, 5)
  putLeaf(52, 166, 0.7, ORN.teal, 5)
  putLeaf(96, 50, -0.9, ORN.gold, 5)
  putLeaf(50, 96, 2.5, ORN.gold, 5)
  // Flowers: five white petals, a coral heart, a gold dot.
  const flower = (fx: number, fy: number, sc: number) => {
    ctx.save()
    ctx.translate(fx, fy)
    ctx.scale(sc, sc)
    for (let i = 0; i < 5; i++) {
      ctx.save()
      ctx.rotate((i * 72 * Math.PI) / 180)
      ctx.beginPath()
      ctx.ellipse(0, -1.45, 0.95, 1.45, 0, 0, Math.PI * 2)
      ctx.fillStyle = ORN.white
      ctx.fill()
      ctx.lineWidth = 0.25
      ctx.strokeStyle = ORN.ink
      ctx.stroke()
      ctx.restore()
    }
    ctx.beginPath()
    ctx.arc(0, 0, 0.75, 0, Math.PI * 2)
    ctx.fillStyle = ORN.coral
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 0, 0.3, 0, Math.PI * 2)
    ctx.fillStyle = ORN.gold
    ctx.fill()
    ctx.restore()
  }
  flower(176, 30, 6.5)
  flower(30, 176, 6.5)
  flower(120, 52, 5.5)
  flower(52, 120, 5.5)
  flower(84, 84, 6)
  // The lobed rose at the corner: eight gold lobes, an azure heart, six white petals, a coral heart.
  ctx.save()
  ctx.translate(34, 34)
  ctx.scale(2.3, 2.3)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    ctx.beginPath()
    ctx.arc(9.2 * Math.sin(a), -9.2 * Math.cos(a), 3.6, 0, Math.PI * 2)
    ctx.fillStyle = ORN.gold
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(0, 0, 9.7, 0, Math.PI * 2)
  ctx.fillStyle = ORN.gold
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, 0, 7.7, 0, Math.PI * 2)
  ctx.fillStyle = ORN.azure
  ctx.fill()
  ctx.lineWidth = 0.45
  ctx.strokeStyle = ORN.ink
  ctx.stroke()
  for (let i = 0; i < 6; i++) {
    ctx.save()
    ctx.rotate((i * Math.PI) / 3)
    ctx.beginPath()
    ctx.ellipse(0, -3.3, 1.55, 2.6, 0, 0, Math.PI * 2)
    ctx.fillStyle = ORN.white
    ctx.fill()
    ctx.lineWidth = 0.3
    ctx.stroke()
    ctx.restore()
  }
  ctx.beginPath()
  ctx.arc(0, 0, 1.6, 0, Math.PI * 2)
  ctx.fillStyle = ORN.coral
  ctx.fill()
  ctx.restore()
  ctx.restore()
}

/** «الورق»'s grain (add-on 0072-add42 §4): no picture of paper, a light noise drawn by code over #f3ece0, each pixel at
 *  most 3% lighter or darker, the same on every card (a fixed seed), so the paper does not look flat. */
let grainTile: HTMLCanvasElement | null = null
function paperGrain(ctx: CanvasRenderingContext2D, W: number, H: number) {
  if (!grainTile) {
    const n = 256
    grainTile = document.createElement('canvas')
    grainTile.width = grainTile.height = n
    const g = grainTile.getContext('2d')!
    const img = g.createImageData(n, n)
    let seed = 0x9e3779b9
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    for (let i = 0; i < n * n; i++) {
      const v = rnd()
      // Dark or light, up to 3% of full strength (alpha 0..0.03 of black or white).
      const dark = v < 0.5
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = dark ? 60 : 255
      img.data[i * 4 + 3] = Math.round(Math.abs(v - 0.5) * 2 * 0.03 * 255)
    }
    g.putImageData(img, 0, 0)
  }
  const pat = ctx.createPattern(grainTile, 'repeat')
  if (!pat) return
  ctx.save()
  ctx.fillStyle = pat
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const p = new Path2D(STAR)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 100, size / 100)
  return { p, done: () => ctx.restore() }
}

/** The lattice of eight-pointed stars, 100 px a cell, as in the mockups. */
function lattice(ctx: CanvasRenderingContext2D, W: number, H: number, color: string, alpha: number) {
  const p = new Path2D(STAR)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  for (let x = -1; x < Math.ceil(W / 100) + 1; x++)
    for (let y = -1; y < Math.ceil(H / 100) + 1; y++) {
      ctx.save()
      ctx.translate(x * 100 + 4, y * 100 + 4)
      ctx.scale(0.92, 0.92)
      ctx.lineWidth = 2.2 / 0.92
      ctx.stroke(p)
      ctx.restore()
    }
  ctx.restore()
}

/** The grounds of the designs drawn by code (r7), each drawn once for its size and scale and copied onto every card of
 *  it: «زليج» redrew its lattices, arches and bands for each card, and a phone's web view rasterised them all again
 *  when the pictures were made (on Android 14, 14 of the 17 s of a switch to it, add-on 0072-add134). The card's canvas
 *  is new and clear when its ground is drawn, of the same size and scale as the copy's, so it gets the same pixels as
 *  drawing the ground on it, and its context the same state after them. The latest kept, up to the pixels of three
 *  stories (the five covers and the preview are small; a file's ground is full size). */
const codeGrounds = new Map<string, { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }>()
const GROUND_PIXELS = 3 * 1080 * 1920
const GROUND_STATE = ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset', 'globalAlpha', 'globalCompositeOperation', 'shadowBlur', 'shadowColor', 'shadowOffsetX', 'shadowOffsetY', 'font', 'textAlign', 'textBaseline', 'direction', 'imageSmoothingEnabled', 'imageSmoothingQuality', 'filter'] as const

function codeGround(ctx: CanvasRenderingContext2D, d: Spec, pics: Pics, scale: number) {
  const { W, H } = d
  const art = pics.art ?? null
  const art2 = pics.art2 ?? null
  // a text card's ground apart from its cover's (add-on 0072-add171)
  const key = `${d.style}|${W}x${H}|${scale}|${art?.src ?? ''}|${art2?.src ?? ''}|${(d.ill as TextShape | undefined)?.key ?? ''}`
  let g = codeGrounds.get(key)
  if (g) codeGrounds.delete(key)
  else {
    const canvas = document.createElement('canvas')
    canvas.width = ctx.canvas.width
    canvas.height = ctx.canvas.height
    const gx = canvas.getContext('2d')!
    // as drawPage sets up the card's context before its ground
    gx.scale(scale, scale)
    gx.textBaseline = 'middle'
    d.ill!.draw!(gx, W, H, art, art2)
    g = { canvas, ctx: gx }
  }
  codeGrounds.set(key, g)
  let px = 0
  for (const x of codeGrounds.values()) px += x.canvas.width * x.canvas.height
  for (const [k, x] of codeGrounds) {
    if (px <= GROUND_PIXELS || x === g) break
    px -= x.canvas.width * x.canvas.height
    codeGrounds.delete(k)
  }
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(g.canvas, 0, 0)
  ctx.restore()
  const to = ctx as unknown as Record<string, unknown>
  const from = g.ctx as unknown as Record<string, unknown>
  for (const k of GROUND_STATE) if (k in from && to[k] !== from[k]) to[k] = from[k]
  ctx.setLineDash(g.ctx.getLineDash())
}

/** The ground and frame of a card of the design (A: lapis, frame and corners; B: paper; C: the tone, the lattice, the
 *  large star and the band). `rtl`: the reading side is the right. `scale`: the card's, for a design drawn by code. */
function ground(ctx: CanvasRenderingContext2D, d: Spec, pics: Pics, tone: Tone, rtl: boolean, body: boolean, scale: number, kind: Frame['kind'] = body ? 'body' : 'cover') {
  if (d.look) {
    // a design of ./styles: its ground and ornament, by code
    d.look.ground(ctx, frameOf(d, kind, tone, rtl), d.lay!)
    return
  }
  // a design drawn from the art: its cover's ground, or its text card's (the cover's shape grown, add-on 0072-add171)
  if (d.ill) {
    groundIll(ctx, d, pics, scale)
    return
  }
  groundClassic(ctx, d, pics, tone, rtl, body)
}

/** The art of a design drawn from it: drawn by code (r7) over its pieces of art, or the crop over the whole card. */
function groundIll(ctx: CanvasRenderingContext2D, d: Spec, pics: Pics, scale: number) {
  const { W, H } = d
  if (d.ill?.draw) {
    // A design drawn by code (r7), over its pieces of art where it has them.
    codeGround(ctx, d, pics, scale)
    return
  }
  if (d.ill) {
    // The crop over the whole card at its one scale (W / sw = H / sh): nothing stretched, nothing retouched.
    ctx.fillStyle = ILL_GOLD
    ctx.fillRect(0, 0, W, H)
    if (pics.art) {
      ctx.save()
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(pics.art, d.ill.sx, d.ill.sy, d.ill.sw, d.ill.sh, 0, 0, W, H)
      ctx.restore()
    }
  }
}

/** The three first designs' grounds (A: lapis, frame and corners; B: paper; C: the tone, the lattice, the star, the band). */
function groundClassic(ctx: CanvasRenderingContext2D, d: Spec, pics: Pics, tone: Tone, rtl: boolean, body: boolean) {
  const { W, H } = d
  if (d.style === 'manuscript') {
    const b4 = useB4()
    if (b4) lapis(ctx, W, H, pics.painting)
    else lapisPaper(ctx, W, H, pics.lapis)
    ctx.strokeStyle = '#c9a24a'
    ctx.lineWidth = 5
    roundRect(ctx, 34 + 2.5, 34 + 2.5, W - 68 - 5, H - 68 - 5, 6)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(201,162,74,0.75)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(50.75, 50.75, W - 101.5, H - 101.5)
    // a third gold rule inside the two, the frame stronger (add-on 0072-add180 §٤ 10); the corners drawn over it
    ctx.strokeStyle = 'rgba(201,162,74,0.55)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(MS_RULE3, MS_RULE3, W - 2 * MS_RULE3, H - 2 * MS_RULE3)
    const size = H <= 1080 ? 200 : 250
    const corner = b4 ? (x: number, y: number, fx: boolean, fy: boolean) => spandrel(ctx, pics.painting, x, y, size, fx, fy) : (x: number, y: number, fx: boolean, fy: boolean) => codeCorner(ctx, x, y, size, fx, fy)
    corner(46, 46, false, false)
    corner(W - 46 - size, 46, true, false)
    corner(46, H - 46 - size, false, true)
    corner(W - 46 - size, H - 46 - size, true, true)
    return
  }
  if (d.style === 'paper') {
    ctx.fillStyle = '#f3ece0'
    ctx.fillRect(0, 0, W, H)
    paperGrain(ctx, W, H)
    return
  }
  ctx.fillStyle = TONES[tone]
  ctx.fillRect(0, 0, W, H)
  lattice(ctx, W, H, '#ffffff', body ? 0.07 : 0.09)
  if (!body) return
  // The large star toward the end of the reading, and the band on its start with the number.
  const big = starPath(ctx, rtl ? -260 : W + 260 - 760, H + 240 - 760, 760)
  ctx.globalAlpha = GEO_STAR_ALPHA
  ctx.fillStyle = '#ffffff'
  ctx.fill(big.p)
  big.done()
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  ctx.fillRect(rtl ? W - d.band : 0, 0, d.band, H)
}

/** `partOf`: «الجزء {i} من {n}» on the cover of each post of a set made as several (add-on 0072-add162 §2). */
/** `opt`: the person's options (the body's size, Urdu's face; add-on 0072-add163 §٤), the defaults when not given. */
type DrawOpts = { deck: Deck; shape: Shape; style: Style; pages: Page[]; corner: string; appName: string; storeLine: string; storeUrl: string; scanHint: string; partOf?: string; opt?: CardOpts }

/** The signature «مسلم» at the foot of the cover and the text cards: the design's face and ink, 40 px at the least on
 *  the 1080 px card (add-on 0072-add199 §١). */
const SIGN_PX = 44
/** The least size of the head's and foot's short lines (the number, the heading, the app's name): 31 px. */
const CHROME = minPx('chrome')
/** A size of a short line, never under its role's least (add-on 0072-add162 §1). */
const cpx = (px: number, role: TextRole = 'chrome') => floorPx(role, px)
/** «الجزء ٢ من ٣» of a post's cover, or nothing when the set is one post. */
const partLine = (o: DrawOpts, p: Page): string => (p.pos && p.pos.posts > 1 && o.partOf ? o.partOf.replace('{i}', digitsOf(o.deck.lang, p.pos.post)).replace('{n}', digitsOf(o.deck.lang, p.pos.posts)) : '')

/** A short line, its ink's middle on `y` (add-on 0072-add170 §١): by the line's measured ink, not the face's line box,
 *  whose middle lies far from the ink of a Nastaliq, a Katibeh or a Kufi word (a Nastaliq name rose half its size). */
const text = (ctx: CanvasRenderingContext2D, t: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign, dir: 'rtl' | 'ltr', alpha = 1) => {
  ctx.save()
  ctx.font = font
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.direction = dir
  ctx.textBaseline = 'alphabetic'
  ctx.globalAlpha = alpha
  const m = ctx.measureText(t)
  ctx.fillText(t, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  ctx.restore()
}
/** The lines of a block, `lh` apart, the first's middle at `y`: one baseline step for all (a paragraph's lines as one),
 *  the block's ink (its first line's top to its last's foot) centred on its lines' middles. */
function textLines(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, lh: number, font: string, color: string, align: CanvasTextAlign, dir: 'rtl' | 'ltr') {
  if (!lines.length) return
  ctx.save()
  ctx.font = font
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.direction = dir
  ctx.textBaseline = 'alphabetic'
  const off = (ctx.measureText(lines[0]).actualBoundingBoxAscent - ctx.measureText(lines[lines.length - 1]).actualBoundingBoxDescent) / 2
  lines.forEach((l, k) => ctx.fillText(l, x, y + k * lh + off))
  ctx.restore()
}

// MARK: - A name or a number inside a shape (add-on 0072-add170 §١)

/** Each name or number written in a shape on the card being drawn, for the checks (drawPage writes them on the canvas:
 *  dataset.wells; worker/test/cards-legible-0072-add170.test.ts). */
let wells: (Well & { lines: string[]; fonts: string[]; role: string })[] = []

/** The ways a text may be cut into `n` lines between its words, each line's words in order (one way for one line). */
function splitsOf(t: string, n: number): string[][] {
  const w = t.split(/\s+/).filter(Boolean)
  if (n <= 1 || w.length < 2) return [[w.join(' ')]]
  if (n === 2) return w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')])
  return []
}

/** A name or a number written in its shape: centred on the shape's centre by its measured ink (the box of its letters,
 *  measureText's actualBoundingBox*), never by its baseline or its face's line box, across and down; its ink 8% of the
 *  shape's diameter inside its ring (./legible.ts inWell). From `from` px down to its least (`font` floors it there:
 *  the labels' 31 px, larger for a decorative face with small letters), on one line; then on two, again from `from`;
 *  where none fits, at its least on as many lines as the shape's width takes, never cut. `given`: its lines already
 *  (a heading's of several, headed). */
function wellText(ctx: CanvasRenderingContext2D, t: string, well: Well, font: (px: number) => string, from: number, color: string, dir: 'rtl' | 'ltr', role: string, dry = false, largest = false, two2 = false, given?: HeadLines): { px: number; lines: string[]; fits: boolean } {
  type At = { lines: string[]; xs: number[]; ys: number[]; box: Box }
  const place = (px: number, lines: string[]): At => {
    const f0 = font(px)
    ctx.font = f0
    ctx.direction = dir
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    const real = pxIn(f0)
    const ms = lines.map((l) => ctx.measureText(l))
    // each line under the one before by their ink and LINE_GAP, and never nearer than its face's own least line height
    // (./styles/kit.ts Face.lh)
    const ys = [0]
    for (let k = 1; k < lines.length; k++) ys.push(ys[k - 1] + (given?.lh ?? Math.max(ms[k - 1].actualBoundingBoxDescent + ms[k].actualBoundingBoxAscent + LINE_GAP, real * Math.max(1.15, faceLh(f0)))))
    const top = -ms[0].actualBoundingBoxAscent
    const bottom = ys[ys.length - 1] + ms[ms.length - 1].actualBoundingBoxDescent
    const off = well.cy - (top + bottom) / 2
    const xs = ms.map((m) => well.cx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2)
    const box = { x0: Math.min(...ms.map((m, k) => xs[k] - m.actualBoundingBoxLeft)), x1: Math.max(...ms.map((m, k) => xs[k] + m.actualBoundingBoxRight)), y0: top + off, y1: bottom + off }
    return { lines, xs, ys: ys.map((y) => y + off), box }
  }
  const least = pxIn(font(0))
  let got: At | null = given ? place(least, given.lines) : null
  let px = Math.max(from, least)
  // `largest`: a title of several words in a shamsa's disc (add-on 0072-add180 §١ 2) on two lines where they are drawn
  // nearly as large as one line or larger (85%), else on one
  if (largest) {
    const at = (n: number): { px: number; got: At } | null => {
      for (let q = Math.max(from, least); q >= least; q -= 2) {
        let best: At | null = null
        for (const ls of splitsOf(t, n)) {
          const a = place(q, ls)
          if (!best || a.box.x1 - a.box.x0 < best.box.x1 - best.box.x0) best = a
        }
        if (best && inWell(best.box, well)) return { px: q, got: best }
      }
      return null
    }
    const one = at(1)
    const two = t.trim().includes(' ') ? at(2) : null
    const pick = two && (two2 || !one || two.px >= one.px * 0.85) ? two : one
    if (pick) {
      got = pick.got
      px = pick.px
    }
  }
  for (const n of largest || given ? [] : [1, 2]) {
    for (px = Math.max(from, least); !got && px >= least; px -= 2) {
      // the most even cut into n lines at this size (the narrowest widest line)
      let best: At | null = null
      for (const ls of splitsOf(t, n)) {
        const at = place(px, ls)
        if (!best || at.box.x1 - at.box.x0 < best.box.x1 - best.box.x0) best = at
      }
      if (best && inWell(best.box, well)) got = best
    }
    if (got) {
      px += 2
      break
    }
  }
  const fits = !!got
  if (dry) return { px: pxIn(font(px)), lines: got?.lines ?? [], fits }
  if (!got) {
    // at its least, its words over as many lines as the shape's inner width takes: past the margin, never cut
    px = least
    ctx.font = font(px)
    ctx.direction = dir
    const inner = (well.kind === 'rect' ? well.w! : 2 * well.r) * (1 - 2 * (well.margin ?? (well.kind === 'rect' ? 0 : WELL_MARGIN)))
    got = place(px, wrapText(ctx, t, inner))
  }
  ctx.save()
  ctx.font = font(px)
  ctx.fillStyle = color
  ctx.direction = dir
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  got.lines.forEach((l, k) => ctx.fillText(l, got!.xs[k], got!.ys[k]))
  ctx.restore()
  wells.push({ ...well, lines: got.lines, fonts: got.lines.map(() => font(px)), role })
  return { px: pxIn(font(px)), lines: got.lines, fits }
}

/** The middle of a short line's ink at `y`, moved the least it must so its ink lies between `lo` and `hi`: a tall
 *  face's line (Nastaliq's «مسلم» is twice its size tall) set on the line meant for a naskh's, kept out of a story's
 *  bands and inside the writing frame (add-on 0072-add170 §٣). */
function inkWithin(ctx: CanvasRenderingContext2D, t: string, font: string, dir: 'rtl' | 'ltr', y: number, lo: number, hi: number): number {
  ctx.save()
  ctx.font = font
  ctx.direction = dir
  ctx.textBaseline = 'alphabetic'
  const m = ctx.measureText(t)
  ctx.restore()
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  return Math.min(Math.max(y, lo + h / 2), hi - h / 2)
}
/** Where the head's and the foot's lines of a design of ./styles may lie: inside its writing frame (40 px in), on a
 *  story between its app's bands; on a cover, whose foot's line is in the middle where a frame may set an ornament (the
 *  diamond of «الرقعة» on the square), the foot 20 px further in. */
const lookBand = (d: Spec, cover = false) => (isStory(d.shape) ? { lo: d.safe.top + 2, hi: d.safe.bottom - 2 } : { lo: 42, hi: d.H - (cover ? 62 : 42) })

/** The text's side: right for right-to-left. */
const sideX = (d: Spec, dir: 'rtl' | 'ltr') => (dir === 'rtl' ? d.box.x1 : d.box.x0)

/** A body card's head and foot: the number and the heading, «مسلم» small, in the kit's short-line face. */
function chrome(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, i: number, heading: string, closing = false, cover = false) {
  const { W } = d
  const { i: at, n } = numberIn(o.pages, i)
  const lang = o.deck.lang
  const rtl = o.deck.dir === 'rtl'
  const dir = o.deck.dir
  const mf = (t: string, px: number) => metaFont(d, t, cpx(px), lang)
  if (d.look) {
    lookChrome(ctx, o, d, i, heading, closing)
    return
  }
  if (d.style === 'manuscript') {
    // mockup M1: the number and the app's name in Amiri; no number on the cover, «مسلم» alone at 44 (add-ons
    // 0072-add180 §١ 3, 0072-add199)
    const num = cornerOf(lang, o.corner, at, n)
    if (!cover) text(ctx, num, W / 2, d.headY, mf(num, 32), '#e8c97c', 'center', dir)
    // on the Instagram story its ink whole over the bottom band (add-on 0072-add258 §4.2: Amiri's «مسلم» at 44 is taller
    // than the 30 px the foot is set over the band, and its ink passed into it by 2 px)
    const foot = d.shape === 'story' ? inkWithin(ctx, o.appName, mf(o.appName, SIGN_PX), dir, d.footY, 0, d.safe.bottom) : d.footY
    text(ctx, o.appName, W / 2, foot, mf(o.appName, SIGN_PX), '#d6c497', 'center', dir)
    return
  }
  if (d.style === 'paper') {
    // the head as it was (the heading at the reading side, the number at the other end, a gold rule under them; on
    // the closing card «مسلم» for the heading), «مسلم» in the middle of the foot with no rule, and no large faint number
    // (add-on 0072-add182 §5, §8)
    const start = rtl ? W - 96 : 96
    const end = rtl ? 96 : W - 96
    // mockup M2: the heading and the number at 32–34 (they were 26)
    const num = `${digitsOf(lang, at)} / ${digitsOf(lang, n)}`
    const head = closing ? o.appName : heading
    // a heading of several lines (headed): the first on the number's line, the rule under the last
    const hl = closing ? undefined : d.headLines
    if (hl) textLines(ctx, hl.lines, start, d.headY, hl.lh, hl.font, PAPER_GOLD, rtl ? 'right' : 'left', dir)
    else text(ctx, head, start, d.headY, mf(head, 34), PAPER_GOLD, rtl ? 'right' : 'left', dir)
    text(ctx, num, end, d.headY, mf(num, 32), PAPER_GOLD, rtl ? 'left' : 'right', dir)
    ctx.fillStyle = '#b08d3c'
    ctx.fillRect(96, d.headY + 35 + (hl ? headMore(d) : 0), W - 192, 1.5)
    text(ctx, o.appName, W / 2, d.footY, mf(o.appName, SIGN_PX), '#1e3a6b', 'center', dir)
    return
  }
  // «الهندسة» (mockup M3): the heading at the reading side and «٢ من ٦» at the other end of the head, at 32–34 (the
  // number was in the band, at the card's edge, where a story's buttons lie); the band stays, an ornament.
  const num = cornerOf(lang, o.corner, at, n)
  if (d.headLines) textLines(ctx, d.headLines.lines, rtl ? W - d.band - 60 : d.band + 60, d.headY, d.headLines.lh, d.headLines.font, '#ffffff', rtl ? 'right' : 'left', dir)
  else text(ctx, heading, rtl ? W - d.band - 60 : d.band + 60, d.headY, mf(heading, 34), '#ffffff', rtl ? 'right' : 'left', dir)
  text(ctx, num, rtl ? Math.max(90, d.safe.side + 10) : W - Math.max(90, d.safe.side + 10), d.headY, mf(num, 32), '#ffffff', rtl ? 'left' : 'right', dir)
  // «مسلم» in the middle of the text's field, beside the band (add-on 0072-add199 §3)
  text(ctx, o.appName, rtl ? (W - d.band) / 2 : (W + d.band) / 2, d.footY, mf(o.appName, SIGN_PX), '#ffffff', 'center', dir)
}

/** The head and the foot of a design of ./styles: «col» the number over the heading in the middle, «row» the heading at
 *  the reading side and the number at the other end; the app's name at the foot (on its chip where the look has one). */
function lookChrome(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, i: number, heading: string, closing: boolean) {
  const look = d.look!
  const L = d.lay!
  const { i: at, n } = numberIn(o.pages, i)
  const lang = o.deck.lang
  const rtl = o.deck.dir === 'rtl'
  const dir = o.deck.dir
  const P = look.pal
  const num = look.numSlash ? `${digitsOf(lang, at)} / ${digitsOf(lang, n)}` : cornerOf(lang, o.corner, at, n)
  const mf0 = (t: string, px: number) => metaFont(d, t, cpx(px), lang)
  // the number in the design's face for numbers where it has one (add-on 0072-add192 §2)
  const mf = (t: string, px: number) => (t === num && look.numFace && katibehFor(t) ? fontIn(look.numFace, cpx(px), 'chrome') : mf0(t, px))
  const cx = (L.x0 + L.x1) / 2
  const band = lookBand(d)
  const headY = inkWithin(ctx, num, mf(num, 32), dir, L.headY, band.lo, band.hi)
  if (look.head === 'col') {
    text(ctx, num, cx, headY, mf(num, 32), P.num, 'center', dir)
    // the heading under the number, their lines apart by both faces' half line (./styles/kit.ts Face.lh)
    const hy = headY + Math.max(62, (faceLh(mf(num, 32)) * pxIn(mf(num, 32)) + faceLh(mf(heading, 34)) * pxIn(mf(heading, 34))) / 2)
    if (heading && !closing) chipText(ctx, d, heading, cx, hy, mf(heading, 34), P.label, 'center', dir, d.headLines)
  } else {
    const head = closing && look.closeHead ? (o.deck.kicker ?? '') : heading
    if (head && (!closing || look.closeHead)) chipText(ctx, d, head, rtl ? L.x1 : L.x0, L.headY, mf(head, 34), P.label, rtl ? 'right' : 'left', dir, d.headLines)
    text(ctx, num, rtl ? L.x0 : L.x1, headY, mf(num, 32), P.num, rtl ? 'left' : 'right', dir)
  }
  // a round's design: «مسلم» alone in the middle of the foot at 44 (add-on 0072-add199 §1, §3)
  const mid = look.align === 'center' || (!!look.round && !look.signSide)
  const sp = SIGN_PX
  const sf = (t: string, px: number) => (look.signFace && katibehFor(t) ? fontIn(look.signFace, cpx(px), 'chrome') : mf(t, px))
  if (!closing) text(ctx, o.appName, mid ? cx : rtl ? L.x1 : L.x0, inkWithin(ctx, o.appName, sf(o.appName, sp), dir, L.footY, band.lo, band.hi), sf(o.appName, sp), P.app, mid ? 'center' : rtl ? 'right' : 'left', dir)
}

/** A heading on the look's chip (a lapis cartouche in «النستعليق»), or as a plain line. The chip as large as the
 *  heading's ink and 40 px each side, 14 px over and under it at the least, the heading centred in it by its ink
 *  (add-on 0072-add170 §١: by the face's line box, a Nastaliq heading rose out of its cartouche's middle). */
function chipText(ctx: CanvasRenderingContext2D, d: Spec, t: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign, dir: 'rtl' | 'ltr', hl?: HeadLines) {
  const chip = d.look?.chip
  // a heading of several lines (headed): the first where the one line lies, the others under it; the chip round them all
  if (hl && !chip) return textLines(ctx, hl.lines, x, y, hl.lh, hl.font, color, align, dir)
  if (!chip) return text(ctx, t, x, y, font, color, align, dir)
  if (hl) font = hl.font
  ctx.save()
  ctx.font = font
  ctx.direction = dir
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const ms = (hl?.lines ?? [t]).map((l) => ctx.measureText(l))
  const ink = Math.max(...ms.map((m) => Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight)))
  const w = ink + 80
  const px = pxIn(font)
  const h = Math.max(px * Math.max(1.5, faceLh(font) * 0.75), Math.max(...ms.map((m) => m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)) + 28) + (hl ? headMore(d) : 0)
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  const cy = y + (hl ? headMore(d) / 2 : 0)
  ctx.fillStyle = chip.fill
  roundRect(ctx, x0, cy - h / 2, w, h, 14)
  ctx.fill()
  ctx.restore()
  wellText(ctx, t, { kind: 'rect', cx: x0 + w / 2, cy, r: 0, w, h }, () => font, 0, chip.ink, dir, 'chip', false, false, false, hl)
}

// MARK: - The illuminated designs

/** For the measures of the review (relay/w1/0072-review-queue/cards-styles-0072/): on the development server only,
 *  window.__cardsLog collects every line the illuminated designs write (its role, face, place), and
 *  window.__cardsNoText draws the cards with no text (the ground the contrast is measured on). Never in a build. */
type InkLog = { role: string; text: string; font: string; px: number; x: number; y: number; align: CanvasTextAlign; dir: 'rtl' | 'ltr'; baseline: CanvasTextBaseline; color: string }
const devGlobal = () => (import.meta.env.DEV ? (globalThis as { __cardsLog?: InkLog[][]; __cardsNoText?: boolean }) : null)
let inkLog: InkLog[] | null = null
/** Inside inkText: its own line is logged with its role, not again by the patched fillText. */
let inInk = false
/** A halo round the letters inkText writes while it is set (the large saying of a design that has one). */
let inkHalo: string | null = null
/** A faint dark shadow under the letters inkText writes while it is set. */
let inkShadow: string | null = null
/** The design the card now drawn is in (drawPage): its inks. */
let curIll: IllShape | null = null

/** A line in the work's ink (or `color`), with the design's hair of light under it if it has one (r3: 1 px, or a 55th
 *  of the size). */
function inkText(ctx: CanvasRenderingContext2D, role: string, t: string, x: number, y: number, font: string, align: CanvasTextAlign, dir: 'rtl' | 'ltr', baseline: CanvasTextBaseline = 'middle', color?: string) {
  const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '30')
  const fill = color ?? curIll?.ink ?? ILL_INK
  inkLog?.push({ role, text: t, font, px, x, y, align, dir, baseline, color: fill })
  if (devGlobal()?.__cardsNoText) return
  ctx.save()
  ctx.font = font
  ctx.fillStyle = fill
  ctx.textAlign = align
  ctx.direction = dir
  ctx.textBaseline = baseline
  const shadow = curIll ? curIll.shadow : ILL_SHADOW
  if (inkShadow) {
    // a faint dark shadow under the letters (add-on 0072-add186 §3)
    ctx.shadowColor = inkShadow
    ctx.shadowBlur = Math.max(1, px / 30)
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = Math.max(1, px / 40)
  } else if (inkHalo) {
    // a light halo round the letters (add-on 0072-add184 §٣), not seen as a shadow
    ctx.shadowColor = inkHalo
    ctx.shadowBlur = Math.max(2, px / 14)
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 0
  } else if (shadow) {
    ctx.shadowColor = shadow
    ctx.shadowBlur = 0
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = Math.max(1, px / 55)
  }
  inInk = true
  ctx.fillText(t, x, y)
  inInk = false
  ctx.restore()
}

/** A short line in a slot of the cartouche (its crown, its foot), as large as `px` or smaller to fit its width, never
 *  under the chrome's least size (31 px, add-on 0072-add162 §1; it was 27). */
function slotText(ctx: CanvasRenderingContext2D, d: Spec, role: string, t: string, slot: Slot, px: number, dir: 'rtl' | 'ltr', floor = 0) {
  /** The largest size from `px` down to the face's least at which the line's ink fits the slot. */
  const fit = (f: Face) => {
    // the least of the labels, larger for a decorative face with small letters (add-on 0072-add170 §٢)
    const least = Math.max(floor, leastPx('chrome', fontOf(f, 10)))
    let size = Math.max(px, least)
    let m: TextMetrics
    for (; ; size -= 1) {
      ctx.font = fontOf(f, size)
      ctx.direction = dir
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      m = ctx.measureText(t)
      if (size <= least || holds(m)) break
    }
    return { f, size, m, fits: holds(m) }
  }
  // its ink 2 px inside the slot each way
  const holds = (m: TextMetrics) => m.actualBoundingBoxLeft + m.actualBoundingBoxRight <= slot.w - 4 && m.actualBoundingBoxAscent + m.actualBoundingBoxDescent <= slot.y1 - slot.y0 - 2
  // The design's short-line face; where a slot of the art is too small for it at its legible size (Katibeh's «مسلم» at
  // 40 px in «تذهيب»'s 36 px lobe), the design's own naskh (or a plain Latin face) at the labels' 31 px, inside the
  // slot (decision 63).
  let r = fit(faceFor(d, 'meta', t))
  for (const alt of katibehFor(t) ? [d.kit.body, FACES.naskh] : [FACES.serifB, FACES.lora, FACES.sans]) {
    if (r.fits) break
    const x = fit(alt)
    if (x.fits) r = x
  }
  const { f, size, m } = r
  // The ink centred in the slot, down and across (not the face's line box: «مسلم» between guillemets reaches lower
  // than it rises; add-on 0072-add170 §١: the card's number in the crown's medallion). A line taller than the slot at
  // its least («मुस्लिम», cards255) kept inside the slot's room (illuminated.ts Slot), never cut.
  const ih = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  const mid = (slot.y0 + slot.y1) / 2
  const inkMid = slot.room && ih > slot.y1 - slot.y0 - 2 ? Math.min(Math.max(mid, slot.y0 - slot.room.up + 1 + ih / 2), slot.y1 + slot.room.down - 1 - ih / 2) : mid
  const y = inkMid + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
  const x = slot.cx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2
  inkText(ctx, role, t, x, y, fontOf(f, size), 'center', dir, 'alphabetic', curIll?.srcInk)
  wells.push({ kind: 'rect', cx: slot.cx, cy: (slot.y0 + slot.y1) / 2, r: 0, w: slot.w, h: slot.y1 - slot.y0, lines: [t], fonts: [fontOf(f, size)], role })
}

/** The cartouche's crown and foot: the card's number «٣ / ٨» over the text, the app's name under it. */
function chromeIll(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, i: number, foot = true, corner = true) {
  const ill = d.ill!
  const z = illSizes(ill.style)
  const lang = o.deck.lang
  const { i: at, n } = numberIn(o.pages, i)
  // on a text card the short lines at 32 (add-on 0072-add163 §٤), in the art's own slots at its size
  const px = d.text ? 32 : z.chrome
  if (corner) slotText(ctx, d, 'corner', `${digitsOf(lang, at)} / ${digitsOf(lang, n)}`, ill.crown, px, o.deck.dir)
  // «مسلم» at 44 where its slot holds it, smaller to its width, never under 40 (add-on 0072-add199 §1)
  if (foot) slotText(ctx, d, 'app', o.appName, ill.foot, Math.max(px, SIGN_PX), o.deck.dir, 40)
}

/** The rows of a piece in the cartouche: centred on its axis (trial 1) or from the reading side (trial 3). */
type Box = { x0: number; x1: number; y0: number; y1: number }
/** Where a line's ink lies (the box inkText would fill). */
function inkBox(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, font: string, align: CanvasTextAlign, dir: 'rtl' | 'ltr'): Box {
  ctx.font = font
  ctx.textAlign = align
  ctx.direction = dir
  ctx.textBaseline = 'middle'
  const m = ctx.measureText(t)
  return { x0: x - m.actualBoundingBoxLeft, x1: x + m.actualBoundingBoxRight, y0: y - m.actualBoundingBoxAscent, y1: y + m.actualBoundingBoxDescent }
}

/** `sink`: the lines' boxes only, nothing drawn (to place the block clear of the leaf's dark specks). */
function drawRowsIll(ctx: CanvasRenderingContext2D, rows: Row[], y: number, d: Spec, sink?: Box[]) {
  let color = ''
  const put = (role: string, t: string, x: number, yy: number, font: string, align: CanvasTextAlign, dir: 'rtl' | 'ltr') => {
    if (sink) sink.push(inkBox(ctx, t, x, yy, font, align, dir))
    else inkText(ctx, role, t, x, yy, font, align, dir, 'middle', color)
  }
  for (const r of rows) {
    y += r.before
    color = r.color
    for (const l of r.lines) {
      ctx.font = r.font
      const w = ctx.measureText(l).width
      const role = r.kind === 'lines' ? 'text' : r.kind
      if (r.tag && r.tagFont) {
        // The place and «١ من ٢» on one line: the place at the reading side, the part at the other end (r3).
        ctx.font = r.tagFont
        const tw = ctx.measureText(r.tag).width
        const gap = parseFloat(/(\d+(?:\.\d+)?)px/.exec(r.tagFont)?.[1] ?? '30') * 1.6
        const all = w + gap + tw
        const x0 = d.center ? (d.box.x0 + d.box.x1) / 2 - all / 2 : r.dir === 'rtl' ? d.box.x1 - all : d.box.x0
        put(role, l, x0 + all, y + r.lh / 2, r.font, 'right', 'rtl')
        put('part', r.tag, x0, y + r.lh / 2, r.tagFont, 'left', 'rtl')
      } else {
        const x = d.center ? (d.box.x0 + d.box.x1) / 2 : r.dir === 'rtl' ? d.box.x1 - (r.dx ?? 0) : d.box.x0
        put(r.kind === 'lines' && /Cards Hafs|'QCF /.test(r.font) ? 'ayah' : role, l, x, y + r.lh / 2, r.font, d.center ? 'center' : r.dir === 'rtl' ? 'right' : 'left', r.dir)
      }
      y += r.lh
    }
  }
  return y
}

/** The cover in the cartouche: the kicker, then the name of Allah large (a name's set) or the title, in the design's
 *  face; the block as large as the frame holds by its ink, centred by its ink, the lines LINE_GAP apart at the least. */
function drawCoverIll(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, i = 0) {
  const deck = o.deck
  const cv = COVER_ILL[d.style]
  // a round's own place for the block (the gold the cartouche shows, the shamsa's middle), else the art's frame; a
  // round's block centred where the art's was from the reading side (add-on 0072-add185 §1)
  const b = cv?.box?.(d) ?? d.box
  const centred = cv?.center ?? d.center
  const width = b.x1 - b.x0
  const z = illSizes(d.ill!.style)
  const big = deck.shamsaName ?? deck.title
  // the design's title face; where the block does not fit the art's frame in it at its legible least (a long Urdu
  // title of a hadith in «تشجير»'s shamsa), the design's naskh (decision 63); a round's face for the title, the kicker
  // and «مسلم» (add-ons 0072-add184 §1 to 0072-add190 §1)
  const roundFace = (t: string, f: Face | undefined) => (f && katibehFor(t) ? f : null)
  let face = (t: string, px: number) => {
    const f = roundFace(t, t === big ? cv?.title : t === kick ? cv?.kick : cv?.app)
    return f ? fontIn(f, px, 'chrome') : titleFont(d, t, px, deck.lang)
  }
  const kick = deck.kicker ?? ''
  // the kicker («اسم الله لليوم») over the name, and not the title («اسم الله الحفيظ») again under it (add111 §3); under
  // it «الجزء ٢ من ٣» when the set is made as several posts (add-on 0072-add162 §2)
  const titleLine = partLine(o, o.pages[i] ?? { kind: 'cover' })
  const xOf = (dir: 'rtl' | 'ltr') => (centred ? (b.x0 + b.x1) / 2 : dir === 'rtl' ? b.x1 : b.x0)
  const alignOf = (dir: 'rtl' | 'ltr'): CanvasTextAlign => (centred ? 'center' : dir === 'rtl' ? 'right' : 'left')
  type Item = { role: string; text: string; font: string; dir: 'rtl' | 'ltr'; y: number; box: Box }
  /** The lines at a title size, each under the one before by LINE_GAP of ink. */
  const place = (from: number): Item[] => {
    const t = fitTitle(ctx, big, (px) => face(big, px), from, CHROME, Math.min(width, cv?.titleW ?? width), deck.shamsaName ? 1 : cv?.lines ?? 3)
    const lines: Omit<Item, 'y' | 'box'>[] = []
    if (kick) {
      const k = fitTitle(ctx, kick, (px) => face(kick, px), Math.max(cv?.kickPx ?? z.label, CHROME), CHROME, width, 2)
      for (const l of k.lines) lines.push({ role: 'kicker', text: l, font: face(kick, k.px), dir: dirOfText(kick) })
    }
    for (const l of t.lines) lines.push({ role: 'title', text: l, font: face(big, t.px), dir: dirOfText(big) })
    if (titleLine) lines.push({ role: 'subtitle', text: titleLine, font: face(titleLine, cpx(z.ref)), dir: dirOfText(titleLine) })
    // «مسلم» under the title, in the block (add-on 0072-add184 §1)
    if (cv?.appPx) lines.push({ role: 'app', text: o.appName, font: face(o.appName, cv.appPx), dir: deck.dir })
    const sepH = big.length <= 32 ? (cv?.under?.h ?? 0) : 0
    const out: Item[] = []
    let y = 0
    for (const l of lines) {
      const at0 = inkBox(ctx, l.text, xOf(l.dir), 0, l.font, alignOf(l.dir), l.dir)
      if (out.length) {
        const prev = out[out.length - 1]
        // a round's separator between the title and «مسلم» (add-on 0072-add189 §1)
        y = prev.box.y1 + LINE_GAP + 4 - at0.y0 + (l.role === 'app' && prev.role !== 'app' ? sepH : 0)
        // two lines of one face never nearer than its least line height (./styles/kit.ts Face.lh); a round's title by its
        // own ink, LINE_GAP of it and more (the rounds' two large lines, add-ons 0072-add184 to 0072-add190)
        if (prev.font === l.font && !cv) y = Math.max(y, prev.y + faceLh(l.font) * parseFloat(/(\d+(?:\.\d+)?)px/.exec(l.font)?.[1] ?? '0'))
      }
      out.push({ ...l, y, box: { ...at0, y0: at0.y0 + y, y1: at0.y1 + y } })
    }
    return out
  }
  // the round's ornament over the kicker, and its separator under the title when «مسلم» is not in the block: over a
  // short title only (a long hadith's title takes the frame's room)
  const orned = big.length <= 32
  const ornH = orned ? (cv?.top?.h ?? 0) : 0
  const tailH = orned && cv?.under && !cv.appPx ? cv.under.h : 0
  const holds = (its: Item[]) => its[its.length - 1].box.y1 - its[0].box.y0 + ornH + tailH <= b.bottom - b.top - 4
  const top = deck.shamsaName ? 120 : (cv?.titleMax ?? 76)
  const sized = () => {
    let its = place(top)
    for (let from = top - 4; from >= CHROME && !holds(its); from -= 4) its = place(from)
    return its
  }
  let items = sized()
  if (!holds(items)) {
    face = (t: string, px: number) => fontIn(faceFor(d, 'body', t), px, 'chrome')
    const plain = sized()
    if (holds(plain)) items = plain
  }
  const off = b.top + (b.bottom - b.top - (items[items.length - 1].box.y1 - items[0].box.y0) - ornH - tailH) / 2 + ornH - items[0].box.y0
  // each line centred across by its ink too, in a frame that centres (add-on 0072-add170 §١); the block in the
  // frame's middle, for the checks
  const across = (it: Item) => (centred ? (b.x0 + b.x1) / 2 - (it.box.x0 + it.box.x1) / 2 : 0)
  inkHalo = cv?.halo ?? null
  inkShadow = cv?.shadow ?? null
  for (const it of items) inkText(ctx, it.role, it.text, xOf(it.dir) + across(it), it.y + off, it.font, alignOf(it.dir), it.dir, 'middle', it.role === 'title' ? cv?.ink : (cv?.small ?? curIll?.srcInk))
  inkHalo = null
  inkShadow = null
  {
    const cx = (b.x0 + b.x1) / 2
    if (cv?.top && ornH) cv.top.draw(ctx, cx, items[0].box.y0 + off - ornH / 2)
    const lastTitle = [...items].reverse().find((it) => it.role === 'title')
    const app = items.find((it) => it.role === 'app')
    if (cv?.under && orned && lastTitle) cv.under.draw(ctx, cx, app ? (lastTitle.box.y1 + app.box.y0) / 2 + off : lastTitle.box.y1 + off + cv.under.h / 2)
  }
  // the words centred in the frame less the round's ornament over them and its separator under them
  if (centred) wells.push({ kind: 'rect', cx: (b.x0 + b.x1) / 2, cy: (b.top + ornH + b.bottom - tailH) / 2, r: 0, w: b.x1 - b.x0, h: b.bottom - b.top - ornH - tailH, lines: items.map((it) => it.text), fonts: items.map((it) => it.font), role: 'title' })
  // for the checks: a round's lines of one face set apart by their ink (worker/test/cards-harness.ts)
  const cvs = ctx.canvas as HTMLCanvasElement
  if (cv && cvs?.dataset) cvs.dataset.inkLines = JSON.stringify(items.slice(1).filter((it, j) => it.font === items[j].font).map((it) => [items[items.indexOf(it) - 1].text, it.text]))
  // no number on a round's cover (add-ons 0072-add184 §1 …); «مسلم» in the block, or in the foot as before
  chromeIll(ctx, o, cv?.appMid ? midFoot(d) : d, i, !cv?.appPx, !cv)
}

/** The same frame with «مسلم»'s slot in the middle of its band (add-on 0072-add188 §1: «زليج»'s lower band). */
const midFoot = (d: Spec): Spec => {
  // in the middle of the card, its slot 56 px tall at the least (it lies in the plaster: «مسلم» at 40, add-on 0072-add199)
  const f = d.ill!.foot
  const m = (f.y0 + f.y1) / 2
  const h = Math.max(f.y1 - f.y0, 56)
  return { ...d, ill: { ...d.ill!, foot: { ...f, cx: d.W / 2, y0: m - h / 2, y1: m + h / 2 } } }
}

/** A cover of the art designs as a round made it: the title's face and largest size, its lines, the kicker's face and
 *  size, «مسلم»'s face and size in the block (none: in the foot), the inks and halo, and the block's own place. */
type CoverIll = { appMid?: boolean; title?: Face; kick?: Face; app?: Face; titleMax: number; /** the title's lines at most this wide (px), inside the block's width */ titleW?: number; lines?: number; kickPx?: number; appPx?: number; ink?: string; small?: string; halo?: string; shadow?: string; center?: boolean; box?: (d: Spec) => { x0: number; x1: number; top: number; bottom: number }; top?: Orn; under?: Orn }
/** A small ornament of a round, `h` px tall, drawn about its middle (cx, cy). */
type Orn = { h: number; draw: (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void }
// MARK: - The rounds' small ornaments (add-ons 0072-add188 to 0072-add190)

/** Two rules fading away from the middle, `half` long each side, a gap of `gap` about the middle for an ornament. */
function fadeRules(ctx: CanvasRenderingContext2D, cx: number, y: number, half: number, gap: number, color: string, width = 1.6) {
  ctx.save()
  for (const s of [-1, 1]) {
    const x0 = cx + s * gap
    const x1 = cx + s * (gap + half)
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    g.addColorStop(0, color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(Math.min(x0, x1), y - width / 2, Math.abs(x1 - x0), width)
  }
  ctx.restore()
}
/** A small zellige star of eight points (add-on 0072-add188 §4): the frieze's yellow, its dark green edge, a teal heart. */
function zelligeStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const pts = (rr: number) => {
    const out: [number, number][] = []
    for (let k = 0; k < 16; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 8
      const q = k % 2 ? rr * 0.7654 : rr
      out.push([cx + q * Math.cos(a), cy + q * Math.sin(a)])
    }
    return out
  }
  ctx.save()
  ctx.beginPath()
  pts(r).forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.fillStyle = '#e6a42b'
  ctx.fill()
  ctx.lineWidth = Math.max(1.5, r * 0.12)
  ctx.strokeStyle = '#0e3b26'
  ctx.lineJoin = 'miter'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2)
  ctx.fillStyle = '#2b8c8a'
  ctx.fill()
  ctx.lineWidth = Math.max(1, r * 0.08)
  ctx.stroke()
  ctx.restore()
}

/** A small rosette of the tiles (add-on 0072-add189 §1): eight petals turquoise and pink about a blue heart. */
function iznikRosette(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, c = IZNIK_ROSE) {
  ctx.save()
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2
    ctx.beginPath()
    ctx.ellipse(cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58, r * 0.4, r * 0.24, a, 0, Math.PI * 2)
    ctx.fillStyle = k % 2 ? c.odd : c.even
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2)
  ctx.fillStyle = c.heart
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.12, 0, Math.PI * 2)
  ctx.fillStyle = c.eye
  ctx.fill()
  ctx.restore()
}
/** The rosette's colours: «إزنيق الكلاسيكي»'s, turquoise and pink; «إزنيق» (iznik2)'s, turquoise and white about a coral heart. */
const IZNIK_ROSE = { even: '#4fb3bd', odd: '#b98a9a', heart: '#1f4fa0', eye: '#e8f4f5' }
const IZNIK2_ROSE = { even: '#4fb3bd', odd: '#f2f0e8', heart: '#c4432d', eye: '#fdfcf7' }
/** The verse rosette of Kufic Qurans (add-on 0072-add190 §1): a gold disc in a ring, red and green dots round it. */
function kuficRosette(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save()
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4
    ctx.beginPath()
    ctx.arc(cx + Math.cos(a) * r * 1.02, cy + Math.sin(a) * r * 1.02, r * 0.16, 0, Math.PI * 2)
    ctx.fillStyle = k % 2 ? '#3f6b3a' : '#a8402c'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2)
  ctx.fillStyle = '#d4a63c'
  ctx.fill()
  ctx.lineWidth = Math.max(1.2, r * 0.1)
  ctx.strokeStyle = '#8a6420'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2)
  ctx.fillStyle = '#f3dc8e'
  ctx.fill()
  ctx.restore()
}
/** «تذهيب»'s ink and halo (add-on 0072-add184 §3): a darker ink, and round its letters a light gold halo so faint it is
 *  not seen as a shadow, parting them from the gold leaf's grain. */
const TADHHIB_INK = '#1c1206'
const TADHHIB_HALO = 'rgba(255, 244, 214, 0.75)'
/** «تشجير»'s inks (add-on 0072-add186 §3): an ivory white with a faint dark shadow under its letters, the labels a light
 *  gold. */
// `cover`: the cover's labels in the shamsa («من أقوال السلف» over the title, «مسلم» under it), a lighter tone of the
// labels' gold: in the label gold they read 4.07–4.38:1 on the shamsa's worst ground under them, by title and language
// (e2e/v2-0072-cards-158, F-reg2), under AA (CLAUDE.md §8) and the 4.5:1 add-on 0072-add199 asks of «مسلم»
const TASHJIR = { ink: '#fbf5e4', label: '#ecd89a', cover: '#f8edcc', shadow: 'rgba(28, 20, 0, 0.55)' }
/** The labels of «تشجير»'s large saying on its text card (HERO below, decision 382). */
const TASHJIR_LABEL = '#fdf8ec'
/** «النجمة المملوكية»'s inks, as its art writes them (./designs-r7.ts MP). */
const MAMLUK_INK = { gold: MP.goldLight, ivory: MP.ivory }
/** «زليج»'s inks (add-on 0072-add188 §6): the text a dark green, the kicker and the foot a turquoise of the zellige. */
const ZELLIGE = { ink: '#0e3b26', teal: '#1f6f6b', rule: '#2b8c8a' }
/** The zellige separator: two turquoise rules fading out and a small zellige star between (add-on 0072-add188 §5). */
const zelligeSep = (ctx: CanvasRenderingContext2D, cx: number, y: number) => {
  fadeRules(ctx, cx, y, 120, 26, ZELLIGE.rule)
  zelligeStar(ctx, cx, y, 13)
}
/** «إزنيق»'s inks (add-on 0072-add189 §3): the text white, the kicker and the foot a light turquoise, the source a light
 *  blue. */
const IZNIK_INK = { ink: '#fdfdfb', turq: '#7fd0d6', src: '#bcd3f2', rule: '#4fb3bd' }
/** The tiles' separator: two turquoise rules and a small rosette (add-on 0072-add189 §1, §2). */
const iznikSep = (ctx: CanvasRenderingContext2D, cx: number, y: number) => {
  fadeRules(ctx, cx, y, 120, 24, IZNIK_INK.rule)
  iznikRosette(ctx, cx, y, 13)
}
/** «إزنيق» (iznik2)'s: the same rules, its rosette (Talal, 1 December 10:28). */
const iznik2Sep = (ctx: CanvasRenderingContext2D, cx: number, y: number) => {
  fadeRules(ctx, cx, y, 120, 24, IZNIK_INK.rule)
  iznikRosette(ctx, cx, y, 13, IZNIK2_ROSE)
}
/** «كوفي»'s inks: its own ink, the kicker a gold brown (add-on 0072-add190 §1). */
const KUFIC_INK = { ink: '#3b2717', gold: '#5c3c0f', rule: '#b08a3e' }
/** The separator of Kufic Qurans: two fading gold rules and the verse rosette (add-on 0072-add190 §1). */
const kuficSep = (ctx: CanvasRenderingContext2D, cx: number, y: number) => {
  fadeRules(ctx, cx, y, 120, 22, KUFIC_INK.rule)
  kuficRosette(ctx, cx, y, 11)
}
const COVER_ILL: Partial<Record<Style, CoverIll>> = {
  // add-on 0072-add190 §1, §3: no number in the head («مسلم» stays); the kicker in Markazi bold, gold brown; the title in
  // Reem Kufi (the elegant one) about three times larger, the separator under it; the block in the inner frame's middle
  kufic: { title: FACES.reem, kick: FACES.markaziB, titleMax: 128, lines: 2, kickPx: 42, ink: KUFIC_INK.ink, small: KUFIC_INK.gold, under: { h: 60, draw: kuficSep } },
  // add-on 0072-add189 §1: a small rosette over the kicker, the title on two large lines (about two and a half times),
  // the separator, «مسلم»; no number
  iznik: { titleMax: 112, lines: 2, kickPx: 40, appPx: SIGN_PX, ink: IZNIK_INK.ink, small: IZNIK_INK.turq, top: { h: 70, draw: (ctx, cx, cy) => iznikRosette(ctx, cx, cy, 24) }, under: { h: 56, draw: iznikSep } },
  // «إزنيق» (iznik2): «إزنيق الكلاسيكي»'s, its rosette's colours
  iznik2: { titleMax: 112, lines: 2, kickPx: 40, appPx: SIGN_PX, ink: IZNIK_INK.ink, small: IZNIK_INK.turq, top: { h: 70, draw: (ctx, cx, cy) => iznikRosette(ctx, cx, cy, 24, IZNIK2_ROSE) }, under: { h: 56, draw: iznik2Sep } },
  // add-on 0072-add188 §1, §4-§6: the kicker and the title in the same Maghribi face, larger (the title about twice),
  // in the middle of the arch's opening; a small zellige star over the kicker, the separator under the title; «مسلم»
  // in the middle of the lower band, no number
  zellige: { appMid: true, titleMax: 104, lines: 2, kickPx: 44, ink: ZELLIGE.ink, small: ZELLIGE.teal, top: { h: 76, draw: (ctx, cx, cy) => zelligeStar(ctx, cx, cy, 24) }, under: { h: 56, draw: zelligeSep }, box: (d) => {
    // the opening's middle, between the arch's crown and its foot (the frame's rectangle sat low in it)
    const h = d.box.bottom - d.box.top
    return { x0: d.box.x0, x1: d.box.x1, top: d.box.top - 0.13 * h, bottom: d.box.bottom - 0.165 * h }
  } },
  // add-on 0072-add187 §1: the kicker and the title in KufiTitle, much larger (the title about two and a half times), in
  // the middle of the star; no number in the lower band («مسلم» stays there)
  mamluk: { title: FACES.reemB, kick: FACES.reemB, titleMax: 118, lines: 2, kickPx: 44 },
  // add-on 0072-add186 §1: the title on two large lines (about two and a half times) in the middle of the shamsa, the
  // kicker over it and «مسلم» under it, all inside the shamsa clear of its top
  tashjir: { titleMax: 116, lines: 2, kickPx: 42, appPx: SIGN_PX, ink: TASHJIR.ink, small: TASHJIR.cover, shadow: TASHJIR.shadow, box: (d) => ({ x0: d.box.x0, x1: d.box.x1, top: d.ill!.crown.y0 + 10, bottom: d.ill!.foot.y1 - 2 }) },
  // add-on 0072-add185 §1: the block in the middle of the gold the cartouche shows (it runs past the card's edge, so not the
  // card's middle), the kicker over the title, the title about two and a half times larger in Amiri bold, «مسلم» under it
  // `titleW` (cards255): a short title at its largest (al-Ikhlas 1, «أركان الإسلام») ran past the gold into the lapis lobe
  // at its right (x 796–806 at the title's lines, the same at the three sizes) and read 2.27–2.4:1 there, under AA
  // (CLAUDE.md §8, add-on 0072-add199); its lines are fitted to 550 px about the block's middle (500), so they end by 775
  goldleaf: { title: FACES.amiriB, kick: FACES.amiriB, app: FACES.amiriB, titleMax: 124, titleW: 550, lines: 2, kickPx: 46, appPx: SIGN_PX, ink: TADHHIB_INK, small: TADHHIB_INK, halo: TADHHIB_HALO, center: true, box: (d) => ({ x0: d.box.x0 + 80, x1: d.box.x1 + 80, top: d.box.top, bottom: d.box.bottom }) },
  // add-on 0072-add184 §1: no number in the cartouche; the title about two and a half times larger, in Amiri bold;
  // «من أقوال السلف» and «مسلم» larger and bold; a darker ink with a faint gold halo (§3)
  tadhhib: { title: FACES.amiriB, kick: FACES.amiriB, app: FACES.amiriB, titleMax: 124, lines: 2, kickPx: 46, appPx: SIGN_PX, ink: TADHHIB_INK, small: TADHHIB_INK, halo: TADHHIB_HALO },
}

/** The closing card in the cartouche: the code on a tile of the gold's own light at the end of the reading, and at its
 *  start the icon, «مسلم · App Store» and the line under it. */
function drawClosingIll(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, pics: Pics, i: number) {
  const deck = o.deck
  const b = d.box
  const rtl = deck.dir === 'rtl'
  // «مسلم · App Store» whole, on two lines where one is too narrow (never cut); in the design's naskh where the frame
  // does not hold the words in its decorative face at their legible least (decision 63: «زليج» on the square, in Urdu)
  let sf = (px: number) => metaFont(d, o.storeLine, px, deck.lang)
  let hf = (px: number) => metaFont(d, o.scanHint, px, deck.lang)
  /** The code's tile and the words beside it, the code's module `module` px. */
  const layout = (module: number) => {
    const tile = qrCount(o.storeUrl) * module + 4 * module
    // RTL: the code at the left (the end of the reading); LTR at the right.
    const qx = rtl ? b.x0 : b.x1 - tile
    const tx0 = rtl ? qx + tile + 24 : b.x0
    const tx1 = rtl ? b.x1 : qx - 24
    const line = fitTitle(ctx, o.storeLine, sf, 36, CHROME, tx1 - tx0, 2)
    const hint = fitTitle(ctx, o.scanHint, hf, CHROME, CHROME, tx1 - tx0, 3)
    const lineLh = line.px * Math.max(1.5, faceLh(sf(line.px)))
    const hintLh = hint.px * Math.max(1.7, faceLh(hf(hint.px)))
    return { module, tile, qx, tcx: (tx0 + tx1) / 2, line, hint, lineLh, hintLh, words: 18 + line.lines.length * lineLh + 6 + hint.lines.length * hintLh }
  }
  // The code at 7 px a module; smaller (6, then 5: still read by a phone's camera from the screen) only where the words
  // beside it, at their least size, are taller than the frame (Urdu's Nastaliq in «تشجير»'s shamsa, 440 × 349).
  const sized = () => {
    let x = layout(7)
    for (const m of [6, 5]) if (x.words - 18 > b.bottom - b.top) x = layout(m)
    return x
  }
  let L = sized()
  if (L.words - 18 > b.bottom - b.top && decoUp(d)) {
    const plain = plainOf(d)
    sf = (px: number) => metaFont(plain, o.storeLine, px, deck.lang)
    hf = (px: number) => metaFont(plain, o.scanHint, px, deck.lang)
    L = sized()
  }
  const { module, tile, qx, tcx, line, hint, lineLh, hintLh, words } = L
  const pad = 2 * module
  const top = b.top + (b.bottom - b.top - tile) / 2
  ctx.fillStyle = d.ill!.qrTile
  roundRect(ctx, qx, top, tile, tile, 14)
  ctx.fill()
  drawStoreQr(ctx, o.storeUrl, { x: Math.round(qx + pad), y: Math.round(top + pad), module, dark: d.ill!.qrInk, light: null })
  // the icon smaller where the words at their least size (add-on 0072-add162 §1) leave it less of the frame, and left
  // out where under 24 px would be left: the words stay inside the frame (in «زليج» square, 422 × 327, English's three
  // lines of the hint and two of the store line left the icon 28 px; at 40 the hint's last line fell 12 px below it)
  const room = b.bottom - b.top - words
  const icon = room >= 24 ? Math.min(96, room) : 0
  const block = icon ? icon + words : words - 18
  let y = b.top + (b.bottom - b.top - block) / 2
  if (icon) {
    ctx.save()
    roundRect(ctx, tcx - icon / 2, y, icon, icon, icon * 0.227)
    ctx.clip()
    if (pics.icon) ctx.drawImage(pics.icon, tcx - icon / 2, y, icon, icon)
    ctx.restore()
    y += icon + 18
  }
  for (const l of line.lines) {
    inkText(ctx, 'store', l, tcx, y + lineLh / 2, sf(line.px), 'center', deck.dir)
    y += lineLh
  }
  y += 6
  for (const l of hint.lines) {
    inkText(ctx, 'hint', l, tcx, y + hintLh / 2, hf(hint.px), 'center', deck.dir)
    y += hintLh
  }
  chromeIll(ctx, o, d, i, false)
}

function drawRows(ctx: CanvasRenderingContext2D, rows: Row[], y: number, d: Spec, s: number) {
  if (d.ill) return drawRowsIll(ctx, rows, y, d)
  for (const r of rows) {
    y += r.before
    ctx.font = r.font
    ctx.direction = r.dir
    ctx.fillStyle = r.color
    ctx.textBaseline = 'middle'
    if (r.kind === 'chip') {
      // A chip: the reference on a light pill, from the text's side.
      for (const l of r.lines) {
        const w = ctx.measureText(l).width + 52 * s
        const h = r.lh
        const x = d.center ? d.W / 2 - w / 2 : r.dir === 'rtl' ? sideX(d, 'rtl') - w : sideX(d, 'ltr')
        ctx.save()
        // a darker pill (a light one put the white reference under 4.5:1 on the brick, add-on 0072-add162 §1)
        ctx.fillStyle = 'rgba(0,0,0,0.2)'
        roundRect(ctx, x, y, w, h, h / 2)
        ctx.fill()
        ctx.restore()
        ctx.textAlign = 'center'
        ctx.fillText(l, x + w / 2, y + h / 2 + 1)
        y += h + 8 * s
      }
      y -= 8 * s
      continue
    }
    const center = d.center
    ctx.textAlign = center ? 'center' : r.dir === 'rtl' ? 'right' : 'left'
    const inset = r.bar ? 30 * s : 0
    const x = center ? d.W / 2 : r.dir === 'rtl' ? sideX(d, 'rtl') - inset : sideX(d, 'ltr') + inset
    if (r.bar) {
      ctx.save()
      ctx.fillStyle = '#1e3a6b'
      ctx.fillRect(r.dir === 'rtl' ? sideX(d, 'rtl') - 4 * s : sideX(d, 'ltr'), y + r.lh * 0.12, 4 * s, r.lines.length * r.lh - r.lh * 0.24)
      ctx.restore()
    }
    for (const l of r.lines) {
      ctx.fillText(l, x, y + r.lh / 2)
      y += r.lh
    }
  }
  return y
}

/** The space between two texts on a card: A a gold rule, B a short lapis rule from the side, C air. */
function between(ctx: CanvasRenderingContext2D, d: Spec, y: number, s: number, dir: 'rtl' | 'ltr') {
  if (d.look) {
    const cx = d.center ? (d.box.x0 + d.box.x1) / 2 : dir === 'rtl' ? d.box.x1 - 110 : d.box.x0 + 110
    d.look.sep?.(ctx, cx, d.box.x0, d.box.x1, y + d.gap * s * 0.5, frameOf(d, 'body', 'ayah', dir === 'rtl'))
  } else if (d.ill) {
    // A hairline of the ink between two texts in the cartouche.
    ctx.fillStyle = d.text ? d.text.rule : 'rgba(10,12,34,0.55)'
    const w = 90
    const x = d.center ? (d.box.x0 + d.box.x1) / 2 - w / 2 : dir === 'rtl' ? d.box.x1 - w : d.box.x0
    ctx.fillRect(x, y + d.gap * s * 0.5 - 1, w, 2)
  } else if (d.style === 'manuscript') {
    // two gold rules and a small star between (add-on 0072-add180 §٢ 6)
    goldStarRule(ctx, d.W / 2, y + d.gap * s * 0.5, '#c9a24a', 110, 7)
  } else if (d.style === 'paper') {
    ctx.fillStyle = '#1e3a6b'
    ctx.fillRect(dir === 'rtl' ? d.box.x1 - 70 : d.box.x0, y + d.gap * s * 0.5 - 2, 70, 4)
  }
}

// MARK: - A short saying alone on its card, large (add-ons 0072-add180 to 0072-add204)
// The rounds of Talal's card designs: a saying of the Salaf or a hadith whose section is one card is drawn larger, in
// lines of even length, over a separator, its by-line on a line of its own and its source on its own lines (the parts
// of the source line, the book then «المكتبة الشاملة», one under the other: Block `lines`). Only where the card holds it
// at its base size already (the layout is unchanged: ./model.ts measures the base sizes), and never under a role's
// least (add-on 0072-add170). Each design gives its sizes, its inks and its separator (HeroCfg).

/** The words a line never ends on: a preposition or a particle stays with the word after it («من / الخير» parted in
 *  add-ons 0072-add187 §2 and 0072-add189 §2). */
const ENDS_NOT = new Set(['من', 'في', 'على', 'عن', 'إلى', 'الى', 'حتى', 'أو', 'و', 'ثم', 'لا', 'ما', 'يا', 'قد', 'لم', 'لن', 'أن', 'إن', 'كل', 'بل', 'ولا', 'فلا', 'عند', 'مع'])

/** The most even cut of `words` into `n` lines no wider than `width`: the least spread between the longest and the
 *  shortest line, a line ending on a particle only where nothing else fits, no line of one or two words where the text
 *  has the words for it (add-on 0072-add180 §٢ 4); null when no cut fits. */
export function evenSplit(ctx: CanvasRenderingContext2D, words: string[], n: number, width: number): { lines: string[]; widest: number } | null {
  const N = words.length
  if (n < 1 || n > N) return null
  const seg = new Map<string, number>()
  const w = (i: number, j: number) => {
    const k = `${i}:${j}`
    let v = seg.get(k)
    if (v === undefined) seg.set(k, (v = nrWidth(ctx, words.slice(i, j).join(' '))))
    return v
  }
  const least = N >= 3 * n ? 3 : N >= 2 * n ? 2 : 1
  let best: { cuts: number[]; score: number; widest: number } | null = null
  const cuts: number[] = []
  const walk = (from: number, left: number) => {
    if (left === 1) {
      if (N - from < least || w(from, N) > width) return
      const ends = [...cuts, N]
      const ws = ends.map((e, k) => w(k ? ends[k - 1] : 0, e))
      const widest = Math.max(...ws)
      const spread = widest - Math.min(...ws)
      const bad = ends.slice(0, -1).filter((e) => ENDS_NOT.has(words[e - 1])).length
      const score = spread + bad * width
      if (!best || score < best.score - 1e-6 || (Math.abs(score - best.score) < 1e-6 && widest < best.widest)) best = { cuts: [...cuts], score, widest }
      return
    }
    for (let e = from + least; e <= N - least * (left - 1); e++) {
      if (w(from, e) > width) break
      cuts.push(e)
      walk(e, left - 1)
      cuts.pop()
    }
  }
  walk(0, n)
  if (!best) return null
  const b = best as { cuts: number[]; widest: number }
  const ends = [...b.cuts, N]
  return { lines: ends.map((e, k) => words.slice(k ? ends[k - 1] : 0, e).join(' ')), widest: b.widest }
}

/** A design's large saying: its largest size (on the 1080 px post; the square ×0.92), the lines it may take, the part of
 *  its room the block may fill, its by-line's and source's sizes, the room its separator takes, and its inks. */
export type HeroCfg = {
  max: number
  lines: [number, number]
  fill: number
  lh?: number
  byPx: number
  srcPx: number
  /** the by-line in the kit's short-line face (its meta), else its text face */
  byMeta?: boolean
  /** the by-line bold */
  byBold?: boolean
  sepH: number
  gapBy?: number
  gapSrc?: number
  ink: { quote: string; by: string; src: string }
  sep?: (ctx: CanvasRenderingContext2D, cx: number, y: number) => void
  /** faces of its own (else the kit's: the bold for the saying, the body for the by-line and the source) */
  qFace?: Face
  byFace?: Face
  srcFace?: Face
  /** the heading over the saying (the designs drawn from the art write it in the card's flow): its face, size, ink */
  head?: { face: Face; px: number; ink: string; gap: number }
  /** a light halo round the letters, in this colour (add-on 0072-add184 §٣), or a faint shadow under them */
  halo?: string
  shadow?: string
  /** the space between words, a part of the size (Reem Kufi's own is narrow: add-on 0072-add190 §٢); `spaceAll`: on
   *  the by-line and the source too (Amiri's narrow space in «الليل», add-on 0072-add193 §5) */
  wordSpacing?: number
  spaceAll?: boolean
  /** the by-line's and the source's own spacing of words (a part of their size) */
  byWS?: number
  srcWS?: number
  /** from the reading side, the block from the box's top (add-on 0072-add197 §2: «البسيط»'s identity) */
  side?: boolean
  atTop?: boolean
  /** the foot («مسلم» and the card's number side by side) under the source; `slot`: in the window's own foot slot (the
   *  arch's foot, add-on 0072-add188 §7) */
  foot?: { face: Face; px: number; ink: string; slot?: boolean }
}
type HeroPlan = { qFont: string; q: string[]; qLh: number; byFont: string; by: string[]; byLh: number; srcFont: string; src: string[]; srcLh: number; h: number; cfg: HeroCfg; gapBy: number; gapSrc: number }

/** The one text of a card drawn large: a whole Arabic saying or hadith (`big`), its section's one card, at most 40 words. */
export function heroBlock(o: Pick<DrawOpts, 'pages'>, p: Extract<Page, { kind: 'body' }>): Extract<Block, { kind: 'quote' }> | null {
  if (p.pieces.length !== 1) return null
  const piece = p.pieces[0]
  const b = piece.block
  if (b.kind !== 'quote' || !b.big || !isArabic(b.lang) || b.context || piece.text.trim() !== b.text.trim()) return null
  if (b.text.trim().split(/\s+/).length > 40 || /\n/.test(b.text.trim())) return null
  if (o.pages.filter((x) => x.kind === 'body' && x.section === p.section).length !== 1) return null
  return b
}

/** The saying's lines and size: the largest from cfg.max down to its base size whose most even cut into cfg.lines lines
 *  fits `width`, and whose block fits `room` and cfg.fill of `frameH`; null when none does (the card is drawn as
 *  before). */
function heroPlan(ctx: CanvasRenderingContext2D, d: Spec, b: Extract<Block, { kind: 'quote' }>, width: number, room: number, frameH: number, cfg: HeroCfg, extra = 0): HeroPlan | null {
  const k = d.shape === 'square' ? 0.92 : 1
  const f = BODY_PX[d.opt.size] / 52
  const qFace = cfg.qFace ?? faceFor(d, 'bold', b.text)
  const base = Math.max(d.bigQuote, leastPx('body', fontOf(qFace, 10)))
  const max = Math.max(base, cfg.max * k * f)
  const sFace = cfg.byFace ?? faceFor(d, cfg.byMeta ? 'meta' : cfg.byBold ? 'bold' : 'body', b.by ?? b.source)
  const byFont = fontIn(sFace, cfg.byPx * k * f, 'source')
  const srcFont = fontIn(cfg.srcFace ?? faceFor(d, 'body', b.source), cfg.srcPx * k * f, 'source')
  ctx.direction = 'rtl'
  ctx.font = byFont
  const by = b.by ? wrapText(ctx, byLine(b.by), width) : []
  // the block's lines apart by their own ink (inkSpacing, LINE_GAP of it at the least: CLAUDE.md §8, no two lines
  // touch), not by the face's least line height, which holds for every mark of every text the cards carry (a vocalized
  // hadith's): the round's three lines at 1.5 of the size need the room (add-ons 0072-add184 to 0072-add204)
  const byLh = clearLh(byFont, by, pxIn(byFont) * 1.5, 'center', LINE_GAP)
  ctx.font = srcFont
  const src = (b.lines ?? [b.source]).filter(Boolean).flatMap((x) => wrapText(ctx, x, width))
  const srcLh = clearLh(srcFont, src, pxIn(srcFont) * 1.45, 'center', LINE_GAP)
  const gapBy = (cfg.gapBy ?? 18) * k
  const gapSrc = (cfg.gapSrc ?? 6) * k
  const words = b.text.trim().split(/\s+/)
  // a face whose words are set further apart is measured so (add-on 0072-add190 §2)
  const spaced = !!cfg.wordSpacing && 'wordSpacing' in ctx
  const fill = cfg.fill * frameH
  const sizes: number[] = []
  for (let px = Math.round(max); px > base + 1e-9; px -= 2) sizes.push(px)
  sizes.push(base)
  for (const px of sizes) {
    // grown up to cfg.fill of the frame; at its base size wherever the box holds it
    const limit = px > base + 1e-9 ? Math.min(room, fill) : room
    const qFont = fontOf(qFace, px)
    ctx.font = qFont
    if (spaced) ctx.wordSpacing = `${(cfg.wordSpacing! * px).toFixed(1)}px`
    // a short saying on fewer lines than the round's (its words two to a line at the most)
    const most = Math.max(1, Math.min(cfg.lines[1], Math.ceil(words.length / 2)))
    for (let n = Math.min(cfg.lines[0], most); n <= most; n++) {
      const cut = evenSplit(ctx, words, n, width)
      if (!cut) continue
      const qLh = clearLh(qFont, cut.lines, pxIn(qFont) * (cfg.lh ?? 1.6), 'center', LINE_GAP)
      const h = extra + cut.lines.length * qLh + cfg.sepH * k + (by.length ? gapBy + by.length * byLh : 0) + gapSrc + src.length * srcLh
      if (h <= limit) {
        if (spaced) ctx.wordSpacing = '0px'
        return { qFont, q: cut.lines, qLh, byFont, by, byLh, srcFont, src, srcLh, h, cfg, gapBy, gapSrc }
      }
      break
    }
  }
  if (spaced) ctx.wordSpacing = '0px'
  return null
}

/** The planned saying drawn from `y` (its block's top), centred on `x` or from its side; returns the block's foot. */
type LinesDraw = (ctx: CanvasRenderingContext2D, role: string, lines: string[], x: number, y: number, lh: number, font: string, color: string, align: CanvasTextAlign) => void
const plainLines: LinesDraw = (ctx, _role, lines, x, y, lh, font, color, align) => textLines(ctx, lines, x, y, lh, font, color, align, 'rtl')
function drawHero(ctx: CanvasRenderingContext2D, plan: HeroPlan, x: number, y: number, align: CanvasTextAlign, sepX = x, k = 1, draw: LinesDraw = plainLines) {
  const c = plan.cfg
  // for the checks (worker/test/cards-harness.ts): the lines set apart by their own ink, each with the one under it
  const cv = ctx.canvas as HTMLCanvasElement
  const pairs = [plan.q, plan.by, plan.src].flatMap((ls) => ls.slice(1).map((l, j) => [ls[j], l]))
  if (cv?.dataset) cv.dataset.inkLines = JSON.stringify(pairs)
  const spaced = !!c.wordSpacing && 'wordSpacing' in ctx
  const ws = spaced ? ctx.wordSpacing : ''
  if (spaced) ctx.wordSpacing = `${(c.wordSpacing! * pxIn(plan.qFont)).toFixed(1)}px`
  draw(ctx, 'quote', plan.q, x, y + plan.qLh / 2, plan.qLh, plan.qFont, c.ink.quote, align)
  if (spaced) ctx.wordSpacing = ws
  y += plan.q.length * plan.qLh
  c.sep?.(ctx, sepX, y + (c.sepH * k) / 2)
  y += c.sepH * k
  const all = spaced && c.spaceAll
  const wsOf = (own: number | undefined, font: string) => {
    const k = own ?? (all ? c.wordSpacing! : 0)
    if ('wordSpacing' in ctx) ctx.wordSpacing = `${(k * pxIn(font)).toFixed(1)}px`
  }
  if (plan.by.length) {
    y += plan.gapBy
    wsOf(c.byWS, plan.byFont)
    draw(ctx, 'ref', plan.by, x, y + plan.byLh / 2, plan.byLh, plan.byFont, c.ink.by, align)
    y += plan.by.length * plan.byLh
  }
  y += plan.gapSrc
  wsOf(c.srcWS, plan.srcFont)
  draw(ctx, 'source', plan.src, x, y + plan.srcLh / 2, plan.srcLh, plan.srcFont, c.ink.src, align)
  if ('wordSpacing' in ctx) ctx.wordSpacing = spaced ? ws : '0px'
  return y + plan.src.length * plan.srcLh
}

/** Each design's large saying (the rounds of add-ons 0072-add180 to 0072-add204). */
const HERO: Partial<Record<Style, HeroCfg>> = {
  // add-on 0072-add204 §12-§14: «٢ من ٣» (its ink's top at y 366), the heading at 44, three lines of Amiri bold at 78
  // with a line of 1.55 in the green #1C5641, the brass crown with its petals between two rules, the by-line at 48, the
  // source on two lines at 36 20 px under it
  madinah: { max: 78, lines: [3, 4], fill: 0.62, lh: 1.55, byPx: 48, srcPx: 36, qFace: FACES.amiriB, byFace: FACES.amiriB, srcFace: FACES.amiri, sepH: 96, gapBy: 0, gapSrc: 20, ink: { quote: '#1c5641', by: '#2b3a33', src: '#3e4a44' } },
  // add-on 0072-add203 §12-§15: «٢ من ٣», the heading, three lines of Amiri bold at 72 with a line of 1.6 in the arch's
  // opening (620 wide at the most), three of its voussoirs between two rules, the by-line at 48, the source on two
  // lines in the blue #2B4E74
  andalus: { max: 72, lines: [3, 4], fill: 0.62, lh: 1.6, byPx: 48, srcPx: 36, qFace: FACES.amiriB, byFace: FACES.amiriB, srcFace: FACES.amiri, sepH: 80, gapBy: 0, gapSrc: 10, ink: { quote: '#22324a', by: '#22324a', src: '#2b4e74' } },
  // add-on 0072-add202 §13-§16: «٢ من ٣», the heading, three lines of Amiri bold at 78 with a line of 1.45 in the panel
  // (640 wide at the most), the small lattice diamond between two rules, the by-line at 46, the source on two lines at 34
  roshan: { max: 78, lines: [3, 4], fill: 0.62, lh: 1.45, byPx: 46, srcPx: 34, qFace: FACES.amiriB, byFace: FACES.amiriB, srcFace: FACES.amiri, sepH: 90, gapBy: 0, gapSrc: 8, ink: { quote: '#3e2718', by: '#3e2718', src: '#56371f' } },
  // add-on 0072-add201 §8-§12: three lines in Nastaliq at 84 with a line of 1.95 and the words .45 of the size apart
  // («الخيرفاعمل» read as one word otherwise), the small star with a gold heart between two gold rules, the by-line in
  // Nastaliq at 54 with its words .5 apart («عمروبن»), the source on two lines in Amiri; 32 px between the rule and the name
  nastaliq: { max: 84, lines: [3, 4], fill: 0.66, lh: 1.95, byPx: 54, srcPx: 38, qFace: FACES.nastaliqB, byFace: FACES.nastaliq, srcFace: FACES.amiri, sepH: 110, gapBy: 0, gapSrc: 10, wordSpacing: 0.45, byWS: 0.5, srcWS: 0, ink: { quote: '#1f3a68', by: '#1f3a68', src: '#4b4a4a' } },
  // add-on 0072-add200 §12-§16: three lines of Amiri bold at 86 with a line of 1.55 («الخير» in the NR face), the palm's
  // crown between two hairlines, the by-line, the source on two lines
  oasis: { max: 86, lines: [3, 4], fill: 0.6, lh: 1.55, byPx: 44, srcPx: 38, qFace: FACES.amiriB, byFace: FACES.amiriB, srcFace: FACES.amiri, sepH: 84, gapBy: 0, gapSrc: 6, wordSpacing: 0.12, ink: { quote: '#2f4a26', by: '#5a3418', src: '#4a5a3a' } },
  // add-on 0072-add198 §4, §5: three lines of Amiri in the indigo, the small sun, the by-line at 46, the source on two
  // lines at 38; the rose of the texts #94455D
  dawn: { max: 94, lines: [3, 4], fill: 0.6, lh: 1.6, byPx: 46, srcPx: 38, qFace: FACES.amiriB, byFace: FACES.amiriB, srcFace: FACES.amiri, sepH: 90, gapBy: 0, gapSrc: 8, wordSpacing: 0.1, spaceAll: true, ink: { quote: '#2b2f5e', by: '#7a4258', src: '#4a4f72' } },
  // add-on 0072-add197 §2: from the reading side, three lines at 96 from y 360, the emerald bar, the by-line 600, the
  // source on two lines at 40 in #4D4D4D
  simple: { max: 96, lines: [3, 4], fill: 0.62, lh: 1.5, byPx: 46, srcPx: 40, byFace: FACES.plexSemi, srcFace: FACES.plex, qFace: FACES.plexB, sepH: 74, gapBy: 6, gapSrc: 8, side: true, atTop: true, ink: { quote: '#141414', by: '#141414', src: '#4d4d4d' } },
  // add-on 0072-add196 §5: three lines of Amiri at 96, the small sun between two fading rules, the by-line, the source on
  // two lines at 38; the words 0.18 of the size apart
  desert: { max: 96, lines: [3, 4], fill: 0.62, lh: 1.6, byPx: 46, srcPx: 38, qFace: FACES.amiriB, byFace: FACES.amiriB, srcFace: FACES.amiri, sepH: 96, gapBy: 0, gapSrc: 8, wordSpacing: 0.18, spaceAll: true, ink: { quote: '#4a2412', by: '#8a4a22', src: '#6b4a33' } },
  // add-on 0072-add195 §4: Amiri; three lines at 96, the small star of twelve points between two rules, the by-line gold
  // at 46, the source on two lines grey at 38
  marble: { max: 96, lines: [3, 4], fill: 0.64, lh: 1.6, byPx: 46, srcPx: 38, byFace: FACES.amiriB, srcFace: FACES.amiri, sepH: 70, gapBy: 0, gapSrc: 8, ink: { quote: '#2a2824', by: '#6f531c', src: '#565045' } },
  // add-on 0072-add194 §4: three lines at 96 with a line of 1.6, the star between two rules, the by-line, the source on
  // two lines 20 px at the least under it
  mihrab: { max: 96, lines: [3, 4], fill: 0.66, lh: 1.6, byPx: 46, srcPx: 36, byFace: FACES.amiriB, srcFace: FACES.amiri, sepH: 70, gapBy: 0, gapSrc: 20, ink: { quote: '#0b3a2e', by: '#6a531f', src: '#5a5040' } },
  // add-on 0072-add193 §4, §5: «من أقوال السلف» over the saying with more room, three even lines in Amiri bold, the small
  // shamsa between two gold rules, the by-line gold at 42, the source on two lines in a cream at 70% at 36; the words
  // 0.18 of the size apart in every Amiri line (its own space is narrow: «عمرو بن», «ولو مرة»)
  night: { max: 74, lines: [3, 4], fill: 0.62, lh: 1.6, byPx: 42, srcPx: 36, byFace: FACES.amiri, srcFace: FACES.amiri, sepH: 84, gapBy: 0, gapSrc: 8, wordSpacing: 0.18, spaceAll: true, ink: { quote: '#f3ecd9', by: '#e0c078', src: 'rgba(240, 232, 208, 0.7)' } },
  // add-on 0072-add192 §3: the head as it is; three even lines in the middle (it was from the side); the red rosette from
  // the card's corner a separator between two fine rules; the by-line in Ruqaa, the source on two lines in Amiri bold
  ruqaa: { max: 70, lines: [3, 4], fill: 0.62, lh: 1.6, byPx: 44, srcPx: 34, byFace: FACES.ruqaaB, srcFace: FACES.amiriB, sepH: 76, gapBy: 0, gapSrc: 6, ink: { quote: '#3d2716', by: '#3d2716', src: '#644629' } },
  // add-on 0072-add190 §2-§4: three even lines in Reem Kufi with its words further apart (0.28 of the size), the
  // rosette's separator, the by-line and the source in Markazi bold, larger, the source on two lines; the head as it is
  kufic: { max: 66, lines: [3, 4], fill: 1, lh: 1.6, qFace: FACES.reem, wordSpacing: 0.28, byPx: 44, srcPx: 34, byFace: FACES.markaziB, srcFace: FACES.markaziB, sepH: 58, gapBy: 0, gapSrc: 4, ink: { quote: KUFIC_INK.ink, by: KUFIC_INK.ink, src: KUFIC_INK.ink }, sep: kuficSep, head: { face: FACES.markaziB, px: 38, ink: KUFIC_INK.gold, gap: 8 } },
  // add-on 0072-add189 §2, §3: three even lines («من» with «الخير»), the rosette's separator, the by-line, the source on
  // two lines in a light blue, «مسلم» and the number under them
  iznik: { max: 68, lines: [3, 4], fill: 1, lh: 1.58, byPx: 40, srcPx: 34, sepH: 52, gapBy: 0, gapSrc: 4, ink: { quote: IZNIK_INK.ink, by: IZNIK_INK.ink, src: IZNIK_INK.src }, sep: iznikSep, head: { face: FACES.sheh, px: 38, ink: IZNIK_INK.turq, gap: 6 }, foot: { face: FACES.sheh, px: SIGN_PX, ink: IZNIK_INK.turq } },
  iznik2: { max: 68, lines: [3, 4], fill: 1, lh: 1.58, byPx: 40, srcPx: 34, sepH: 52, gapBy: 0, gapSrc: 4, ink: { quote: IZNIK_INK.ink, by: IZNIK_INK.ink, src: IZNIK_INK.src }, sep: iznik2Sep, head: { face: FACES.sheh, px: 38, ink: IZNIK_INK.turq, gap: 6 }, foot: { face: FACES.sheh, px: SIGN_PX, ink: IZNIK_INK.turq } },
  // add-on 0072-add188 §2, §5-§7: three even lines a little larger, the separator between the saying and its source, the
  // by-line and the source in the wide naskh (bold for the by-line) with room between them, the foot in the middle of
  // the arch's foot
  zellige: { max: 60, lines: [3, 4], fill: 1, lh: 1.6, byPx: 42, srcPx: 34, byFace: FACES.wideB, srcFace: FACES.wide, sepH: 56, gapBy: 0, gapSrc: 14, ink: { quote: ZELLIGE.ink, by: ZELLIGE.ink, src: ZELLIGE.ink }, sep: zelligeSep, head: { face: FACES.bouazzi, px: 38, ink: ZELLIGE.teal, gap: 8 }, foot: { face: FACES.wide, px: SIGN_PX, ink: ZELLIGE.teal, slot: true } },
  // add-on 0072-add187 §2-§4: three even lines a little larger («من» with «الخير»), the by-line and the source in Markazi
  // bold, larger (the by-line about 1.5), the source on two lines, «مسلم» and the number under them; the block in the
  // middle of the star, clear of the inner frame's two rules
  mamluk: { max: 62, lines: [3, 4], fill: 1, lh: 1.6, byPx: 46, srcPx: 36, byFace: FACES.markaziB, srcFace: FACES.markaziB, sepH: 16, gapBy: 0, gapSrc: 2, ink: { quote: MAMLUK_INK.gold, by: MAMLUK_INK.ivory, src: MAMLUK_INK.ivory }, head: { face: FACES.reemB, px: 40, ink: MAMLUK_INK.gold, gap: 8 }, foot: { face: FACES.markaziB, px: SIGN_PX, ink: MAMLUK_INK.gold } },
  // add-on 0072-add186 §2, §3: three even lines about 1.5 of the size, the block in the middle of the shamsa, the source
  // on two lines, «مسلم» and the number under it
  // Its text card on the darkened leaf (decision 382, after cards255 c0cd3565e): the saying, its by-line and its source
  // white, as the leaf's other text cards write them, and the labels («من أقوال السلف», «مسلم», the number) in the
  // cover's paler gold #f8edcc taken a little further to white, #fdf8ec: the cream #fbf5e4 read 4.42:1, the label gold
  // #ecd89a 3.40:1 and #f8edcc itself 4.12:1 on the leaf's lightest (SHAMSA_DARK), under AA and add-on 0072-add199's
  // 4.5:1 (#fdf8ec 4.54, white 4.81), once add-on 0072-add259's room let a saying reach this layout on the story and snap
  tashjir: { max: 72, lines: [3, 4], fill: 1, lh: 1.58, byPx: 40, srcPx: 34, sepH: 12, gapBy: 0, gapSrc: 2, ink: { quote: '#ffffff', by: '#ffffff', src: '#ffffff' }, head: { face: FACES.sheh, px: 40, ink: TASHJIR_LABEL, gap: 6 }, shadow: TASHJIR.shadow, foot: { face: FACES.sheh, px: SIGN_PX, ink: TASHJIR_LABEL } },
  // add-on 0072-add185 §2, §3: every line in the middle of the cartouche, as «تذهيب»
  goldleaf: { max: 76, lines: [3, 4], fill: 1, lh: 1.62, byPx: 42, srcPx: 34, byFace: FACES.amiriB, srcFace: FACES.amiri, qFace: FACES.amiriB, sepH: 14, gapBy: 0, gapSrc: 2, ink: { quote: TADHHIB_INK, by: TADHHIB_INK, src: TADHHIB_INK }, head: { face: FACES.amiri, px: 40, ink: TADHHIB_INK, gap: 6 }, halo: TADHHIB_HALO, foot: { face: FACES.amiriB, px: SIGN_PX, ink: TADHHIB_INK } },
  // add-on 0072-add184 §2: three even lines about 1.5 of the size before, the by-line bold on one line, the source on
  // two with no star, «مسلم» and the number under them (the cartouche and its art as they are)
  tadhhib: { max: 76, lines: [3, 4], fill: 1, lh: 1.62, byPx: 42, srcPx: 34, byFace: FACES.amiriB, srcFace: FACES.amiri, qFace: FACES.amiriB, sepH: 14, gapBy: 0, gapSrc: 2, ink: { quote: TADHHIB_INK, by: TADHHIB_INK, src: TADHHIB_INK }, head: { face: FACES.amiri, px: 40, ink: TADHHIB_INK, gap: 6 }, halo: TADHHIB_HALO, foot: { face: FACES.amiriB, px: SIGN_PX, ink: TADHHIB_INK } },
  // add-on 0072-add180 §٢: about half the frame's height, the lines even, the by-line and the source two lines under a
  // gold separator
  manuscript: { max: 84, lines: [1, 3], fill: 0.5, lh: 1.7, byPx: 40, srcPx: 34, sepH: 76, gapBy: 8, gapSrc: 4, ink: { quote: '#f3e7c8', by: '#f3e7c8', src: '#d6c497' }, sep: (ctx, cx, y) => goldStarRule(ctx, cx, y) },
  // add-on 0072-add182 §4, §6, §7: in the middle of the card, Amiri bold in a dark ink, the by-line and the source two
  // lines under it with no ornament (the page's calm)
  paper: { max: 84, lines: [1, 3], fill: 0.5, lh: 1.7, byPx: 40, srcPx: 34, sepH: 28, gapBy: 0, gapSrc: 4, ink: { quote: '#1f1a14', by: '#3d3227', src: '#5f4d31' } },
}

/** The large saying in a design drawn from the art (add-ons 0072-add184 to 0072-add190): the heading over it, the block
 *  in the middle of the window, each line in the work's ink (its halo where the design has one); under the source, in the
 *  window's foot, «مسلم» and the card's number side by side, the number no longer in the crown. */
function heroCardIll(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, p: Extract<Page, { kind: 'body' }>, b: Extract<Block, { kind: 'quote' }>, cfg: HeroCfg, i: number): boolean {
  const box = d.box
  const width = box.x1 - box.x0
  const k = d.shape === 'square' ? 0.92 : 1
  const heading = headingShown(b, p.section.heading) ? p.section.heading : ''
  const hFont = cfg.head && heading ? fontIn(katibehFor(heading) ? cfg.head.face : faceFor(d, 'meta', heading), cfg.head.px * k, 'chrome') : ''
  // the heading on as many lines as the window takes (an occasion's long line, all-pages-1224 §3)
  ctx.font = hFont || ctx.font
  const hLines = hFont ? balancedWrap(ctx, heading, width) : []
  const hStep = hLines.length > 1 ? clearLh(hFont, hLines, pxIn(hFont) * 1.45, 'center') : 0
  const hLh = hFont ? pxIn(hFont) * 1.45 + cfg.head!.gap * k + (hLines.length - 1) * hStep : 0
  // the foot right under the source, in the block (add-ons 0072-add184 §2, 0072-add185 §2: under the by-line and the
  // source, not in the crown)
  const foot = cfg.foot
  const footH = foot && !foot.slot ? foot.px * k * 1.5 + 16 * k : 0
  const top = box.top
  const bottom = box.bottom
  const room = bottom - top
  // the heading's ink over its line (Amiri's «من أقوال السلف» rises 4 px over a line of 1.45 at 40 px): kept in the frame
  // (cards255: «تذهيب»'s story, saying 32, its heading 4 px over the window's top)
  let headUp = 0
  if (hFont) {
    ctx.font = hFont
    ctx.direction = 'rtl'
    ctx.textBaseline = 'middle'
    headUp = Math.max(0, Math.ceil(ctx.measureText(hLines[0]).actualBoundingBoxAscent - (pxIn(hFont) * 1.45) / 2))
  }
  const plan = heroPlan(ctx, d, b, width, room, room, cfg, hLh + footH + headUp)
  if (!plan) return false
  const cx = (box.x0 + box.x1) / 2
  let y = top + Math.max(headUp, (room - plan.h + headUp) / 2)
  const draw: LinesDraw = (c, role, lines, x, y0, lh, font, color, align) => {
    inkHalo = cfg.halo ?? null
    inkShadow = cfg.shadow ?? null
    lines.forEach((l, j) => inkText(c, role, l, x, y0 + j * lh, font, align, 'rtl', 'middle', color))
    inkHalo = null
    inkShadow = null
  }
  if (hFont) {
    draw(ctx, 'head', hLines, cx, y + (pxIn(hFont) * 1.45) / 2, hStep, hFont, cfg.head!.ink, 'center')
    y += hLh
  }
  const end = drawHero(ctx, plan, cx, y, 'center', cx, k, draw)
  if (foot) {
    const { i: at, n } = numberIn(o.pages, i)
    const num = `${digitsOf(o.deck.lang, at)} / ${digitsOf(o.deck.lang, n)}`
    footPair(ctx, o, d, foot.slot ? d.ill!.foot : { cx, y0: end + 16 * k, y1: end + footH, w: width }, num, foot, k)
  } else chromeIll(ctx, o, d, i)
  return true
}

/** «مسلم» and the card's number side by side in a slot (the window's foot), their ink centred in it together, as large
 *  as `px` or smaller to fit, never under the chrome's least (add-ons 0072-add184 §٢, 0072-add185 §٢). */
function footPair(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, slot: Slot, num: string, foot: { face: Face; px: number; ink: string }, k = 1) {
  const dir = o.deck.dir
  const face = (t: string) => (katibehFor(t) ? foot.face : faceFor(d, 'meta', t))
  // measured on the baseline it is drawn on: heroCardIll leaves the context at its heading's 'middle', and the pair stood
  // 0.16 to 0.32 of its size too high, «زليج»'s «مسلم» up out of its row in the arch's foot
  ctx.textBaseline = 'alphabetic'
  let px = foot.px * k
  const gap = () => px * 1.1
  const wOf = (t: string) => {
    ctx.font = fontIn(face(t), px, 'chrome')
    ctx.direction = dir
    const m = ctx.measureText(t)
    return m.actualBoundingBoxLeft + m.actualBoundingBoxRight
  }
  const over = () => wOf(o.appName) + gap() + wOf(num) > slot.w
  // «مسلم» never under 40 px (add-on 0072-add199 §1)
  const least = Math.max(CHROME, 40)
  while (px > least && over()) px -= 1
  const wa = wOf(o.appName)
  const wn = wOf(num)
  const total = wa + gap() + wn
  const y = (slot.y0 + slot.y1) / 2
  // the name at the reading side, the number after it
  const rtl = dir === 'rtl'
  const xa = rtl ? slot.cx + total / 2 - wa / 2 : slot.cx - total / 2 + wa / 2
  const xn = rtl ? slot.cx - total / 2 + wn / 2 : slot.cx + total / 2 - wn / 2
  const items = ([[o.appName, xa], [num, xn]] as const).map(([t, x]) => {
    const font = fontIn(face(t), px, 'chrome')
    ctx.font = font
    const m = ctx.measureText(t)
    const at = x - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2
    // its ink as drawn centred at `at`
    ctx.save()
    ctx.textAlign = 'center'
    ctx.direction = dir
    const c = ctx.measureText(t)
    ctx.restore()
    return { t, font, m, at, x0: at - c.actualBoundingBoxLeft, x1: at + c.actualBoundingBoxRight }
  })
  // a pair in a slots' row (./templates.ts fitText `pair`, «زليج»): its ink kept inside the row (decision 382: «مسلم»
  // passed the row's end by 47 px, on rc3's story and now on the post)
  const lo = Math.min(...items.map((it) => it.x0))
  const hi = Math.max(...items.map((it) => it.x1))
  const shift = slot.row ? Math.min(Math.max(0, slot.row.x0 - lo), slot.row.x1 - hi) : 0
  for (const { t, font, m, at } of items) {
    const yy = inkWithin(ctx, t, font, dir, y, slot.y0, slot.y1)
    inkText(ctx, t === num ? 'corner' : 'app', t, at + shift, yy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, font, 'center', dir, 'alphabetic', foot.ink)
  }
}

/** A card of a design of HERO drawn with its saying large; false where the design's room does not take it (the card is
 *  drawn as before). The three first designs and those of ./styles: the block in the middle of the text's box. */
function heroCard(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, p: Extract<Page, { kind: 'body' }>, b: Extract<Block, { kind: 'quote' }>, cfg: HeroCfg): boolean {
  const box = d.box
  const width = box.x1 - box.x0
  const room = box.bottom - box.top
  const head = headHeight(d)
  const frameH = d.H - 2 * writingFrame(d.style, d.shape).rects[0].top
  // the design's own separator where the round names none
  const own = d.look?.heroSep
  const plan = heroPlan(ctx, d, b, width, room, frameH, own && !cfg.sep ? { ...cfg, sep: (c, x, y) => own(c, x, y, frameOf(d, 'body', 'ayah', o.deck.dir === 'rtl')) } : cfg, head)
  if (!plan) return false
  let y = cfg.atTop ? box.top : box.top + (room - plan.h) / 2
  if (d.headInFlow) {
    flowHead(ctx, d, o.deck, p.section.heading, y)
    y += head
  }
  // the saying is Arabic: from the right
  const end = cfg.side ? drawHero(ctx, plan, box.x1, y, 'right', box.x1) : drawHero(ctx, plan, d.W / 2, y, 'center')
  // the design's ornament round the block, clear of its ink (add-on 0072-add193 §6: «الليل»'s stars)
  if (d.look?.around) {
    const wide = (font: string, ls: string[]) => {
      ctx.font = font
      return Math.max(0, ...ls.map((l) => nrWidth(ctx, l)))
    }
    const w = Math.max(wide(plan.qFont, plan.q) * (1 + (cfg.wordSpacing ?? 0) * 0.3), wide(plan.byFont, plan.by), wide(plan.srcFont, plan.src))
    d.look.around(ctx, frameOf(d, 'body', 'ayah', o.deck.dir === 'rtl'), { x0: d.W / 2 - w / 2, x1: d.W / 2 + w / 2, y0: Math.min(box.top - 60, box.top + (room - plan.h) / 2), y1: end })
  }
  return true
}

/** The gold separator of «المخطوطة» (add-on 0072-add180 §٢ 6): two fine rules and a small four-pointed star between. */
function goldStarRule(ctx: CanvasRenderingContext2D, cx: number, y: number, color = '#c9a24a', half = 130, star = 9) {
  ctx.save()
  ctx.fillStyle = color
  ctx.globalAlpha = 0.85
  ctx.fillRect(cx - half, y - 0.75, half - star * 2.2, 1.5)
  ctx.fillRect(cx + star * 2.2, y - 0.75, half - star * 2.2, 1.5)
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.moveTo(cx, y - star)
  ctx.quadraticCurveTo(cx + star * 0.18, y - star * 0.18, cx + star, y)
  ctx.quadraticCurveTo(cx + star * 0.18, y + star * 0.18, cx, y + star)
  ctx.quadraticCurveTo(cx - star * 0.18, y + star * 0.18, cx - star, y)
  ctx.quadraticCurveTo(cx - star * 0.18, y - star * 0.18, cx, y - star)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Every text of the set, so each subset its letters need (Arabic, Latin, the digits) is loaded before a measure. */
/** The illuminated designs' two faces, registered once from the app's own files (fonts from this origin only). */
let illFaces: Promise<void> | null = null
function loadIllFaces(): Promise<void> {
  illFaces ??= (async () => {
    if (typeof FontFace === 'undefined') return
    const faces = [
      new FontFace('Cards Hafs', `url(${hafsUrl})`),
      new FontFace('Cards Katibeh', `url(${katibehUrl})`),
      new FontFace('Cards Scheherazade', `url(${scheherazadeUrl})`, { weight: '400' }),
      new FontFace('Cards Reem Kufi', `url(${reemKufiUrl})`),
      new FontFace('Cards Bouazzi', `url(${bouazziUrl})`),
    ]
    await Promise.all(
      faces.map(async (f) => {
        try {
          document.fonts.add(await f.load())
        } catch {
          // the face did not load: the canvas draws the next face of the stack
        }
      }),
    )
    // Added by script, a face is drawn by a canvas only a moment later (Chrome measures in the next face of the stack
    // until then, and a measure taken then lays the cards out wrong): wait, up to two seconds, until a line in each
    // face measures otherwise than in the faces after it.
    const c = document.createElement('canvas').getContext('2d')
    if (!c) return
    const differs = (face: string, rest: string) => {
      c.font = `40px ${face}`
      const a = c.measureText('قُلْ هُوَ اللَّهُ أَحَدٌ').width
      c.font = `40px ${rest}`
      return a !== c.measureText('قُلْ هُوَ اللَّهُ أَحَدٌ').width
    }
    for (let i = 0; i < 120 && !(differs(HAFS, NASKH) && differs(KATIBEH, '"IBM Plex Sans Arabic", serif')); i++) await new Promise((r) => setTimeout(r, 16))
  })()
  return illFaces
}
/** The ayah's face for the share images (../reading/share-image.ts, add-on 0072-add117): the same registration. */
export const loadHafs = loadIllFaces

/** A set's letters, so each subset its letters need (Arabic, Latin, the digits) is loaded before a measure. */
const sampleOf = (deck: Deck, chrome: string) =>
  [deck.title, deck.kicker ?? '', deck.quoteNote ?? '', ...deck.sections.flatMap((s) => [s.heading, ...s.blocks.flatMap((b) => [b.text, b.kind === 'ayah' ? `${b.ref} ${b.source} ${b.meaning?.text ?? ''} ${b.meaning?.by ?? ''}` : b.kind === 'quote' ? `${b.by ?? ''} ${b.source} ${b.label ?? ''}` : `${b.title} ${b.note ?? ''}`])]), chrome, '٠١٢٣٤٥٦٧٨٩ ۰۱۲۳۴۵۶۷۸۹ ০১২৩৪৫৬৭৮৯ ०१२३४५६७८९ 0123456789 ﴿﴾ / — «مسلم» App Store ﷺ'].join(' ')

/** The faces a design draws a set in (its kit, and Urdu's Nastaliq when the set has Urdu and the person keeps it):
 *  the kit's title and short-line faces only for its cover (`cover`), every face for its cards. */
function facesOf(style: Style, deck: Deck, opt: CardOpts, cover = false): Face[] {
  const k = kitOf(style)
  const out: Face[] = [...(cover ? [k.title, k.meta, k.latinTitle] : [k.title, k.body, k.bold, k.meta, k.latin, k.latinTitle]), ...(k.extra ?? [])]
  if (opt.urdu === 'nastaliq' && (deck.lang === 'ur' || deck.sections.some((s) => s.blocks.some((b) => (b.kind === 'ayah' ? b.meaning?.lang === 'ur' : b.lang === 'ur'))))) out.push(FACES.nastaliq, FACES.nastaliqB)
  return out
}

/** The faces of a design loaded (./styles/fonts.ts registers the kit's files only now: none at the app's start). */
export async function loadKit(style: Style, deck: Deck, opt: CardOpts = DEFAULT_OPTS, chrome = '', cover = false): Promise<void> {
  const faces = facesOf(style, deck, opt, cover)
  const sample = sampleOf(deck, chrome)
  try {
    await loadFamilies(familiesOf(faces))
    await Promise.all(faces.map((f) => document.fonts.load(`${f.weight} 40px ${f.stack}`, sample)))
  } catch {
    // fonts unavailable: the canvas falls back to the system's
  }
}

/** The app's own faces and the art designs' (always), and the faces of `style` (its kit: on demand); with no style,
 *  every kit's (the checks and the review's shots draw every design; the builder always names the one it draws). */
export async function loadFonts(deck: Deck, chrome = '', style?: Style, opt: CardOpts = DEFAULT_OPTS, cover = false) {
  const sample = sampleOf(deck, chrome)
  try {
    await Promise.all([
      document.fonts.load(`40px ${NASKH}`, sample),
      document.fonts.load(`700 60px ${NASKH}`, sample),
      document.fonts.load(`400 30px ${UI}`, sample),
      document.fonts.load(`600 30px ${UI}`, sample),
      // The illuminated designs' faces, registered, then loaded by name.
      loadIllFaces().then(() => Promise.all([HAFS, KATIBEH, SCHEHERAZADE, REEM_KUFI, BOUAZZI].map((f) => document.fonts.load(`40px ${f}`, sample)))),
      loadNr().then(() => Promise.all(['400', '700'].map((w) => document.fonts.load(`${w} 40px "${NR_FAMILY}"`, 'الخير')))),
      ...(style ? [style] : (Object.keys(KITS) as Style[])).map((st) => loadKit(st, deck, opt, chrome, cover)),
    ])
  } catch {
    // fonts unavailable: the canvas falls back to the system's
  }
}

/** Every card of the set, drawn at `scale` of its size (1 for the files, smaller for the preview). */
export async function drawCards(o: DrawOpts, scale = 1): Promise<HTMLCanvasElement[]> {
  await loadFonts(o.deck, [o.corner, o.appName, o.storeLine, o.scanHint].join(' '), o.style, o.opt)
  const pics = await loadPics(o.style)
  return o.pages.map((p, i) => drawPage(o, p, i, scale, pics))
}

/** The set's cards drawn one at a time by their place in it, at `scale`, as drawCards draws them (the same pages, faces,
 *  pictures and corner diamonds): for «حفظ فيديو» (./video), which holds only the few the fan shows at once. */
export async function cardDrawer(o: DrawOpts, scale = 1): Promise<(i: number) => HTMLCanvasElement> {
  await loadFonts(o.deck, [o.corner, o.appName, o.storeLine, o.scanHint].join(' '), o.style, o.opt)
  const pics = await loadPics(o.style)
  return (i) => drawPage(o, o.pages[i], i, scale, pics)
}
export type { DrawOpts }

const loadPics = async (style?: Style): Promise<Pics> => {
  const shp = style && isIlluminated(style) ? illShape(style, 'post', 1080, 1440) : null
  const [painting, shamsa, icon, artImg, art2, lapisImg, goldImg, marbleImg] = await Promise.all([
    useB4() ? loadImage(PAINTING_SRC) : Promise.resolve(null),
    loadImage(SHAMSA_SRC),
    loadImage(ICON_SRC),
    shp?.src ? loadImage(shp.src) : Promise.resolve(null),
    shp?.src2 ? loadImage(shp.src2) : Promise.resolve(null),
    !style || ON_LAPIS.includes(style) ? loadImage(LAPIS_PAPER_SRC) : Promise.resolve(null),
    !style || ON_GOLD.includes(style) ? loadImage(SKY_GOLD_SRC) : Promise.resolve(null),
    !style || style === 'marble' ? loadImage(MARBLE_SRC) : Promise.resolve(null),
  ])
  return { painting, shamsa, icon, art: artImg, art2, lapis: lapisImg, gold: goldImg, marble: marbleImg, extra: await stylePics(style) }
}

/** The cover alone, small: the design's picture in the builder. */
export async function drawCover(o: Omit<DrawOpts, 'pages'> & { pages?: Page[] }, scale: number) {
  await loadFonts(o.deck, [o.corner, o.appName, o.storeLine, o.scanHint].join(' '), o.style, o.opt, true)
  const pics = await loadPics(o.style)
  const pages: Page[] = o.pages ?? [{ kind: 'cover' }, { kind: 'closing' }]
  return drawPage({ ...o, pages }, { kind: 'cover' }, 0, scale, pics)
}

/** The largest face from `from` down whose lines (at most `max`) fit `width`; at `min` at the least, in as many lines
 *  as it takes there (add-on 0072-add162 §1: the loop ended 2 px under `min` when nothing fitted). */
function fitTitle(ctx: CanvasRenderingContext2D, t: string, font: (px: number) => string, from: number, min: number, width: number, max: number) {
  // the sizes as `font` draws them: a role's font floors a size at its least, larger for a decorative face with small
  // letters (add-on 0072-add170 §٢)
  min = Math.max(min, pxIn(font(min)))
  for (let px = Math.max(from, min); px >= min; px -= 2) {
    ctx.font = font(px)
    const lines = wrapText(ctx, t, width)
    if (lines.length <= max && lines.every((l) => ctx.measureText(l).width <= width)) return { px: pxIn(ctx.font), lines }
  }
  ctx.font = font(min)
  return { px: pxIn(ctx.font), lines: wrapText(ctx, t, width) }
}

const dirOfText = (t: string): 'rtl' | 'ltr' => (/[؀-ۿ]/.test(t) ? 'rtl' : 'ltr')

function drawCover2(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, pics: Pics, i = 0) {
  const { W, H } = d
  const deck = o.deck
  const name = deck.shamsaName
  const lang = deck.lang
  const { n } = numberIn(o.pages, i)
  const tdir = dirOfText(deck.title)
  // «الجزء ٢ من ٣» of a set made as several posts (add-on 0072-add162 §2)
  const part = partLine(o, o.pages[i] ?? { kind: 'cover' })
  // The story: the cover's block between the apps' bands (add-on 0072-add162 §1).
  const top0 = d.safe.top
  const room0 = d.safe.bottom - d.safe.top
  // the kit's faces: the title's and the short lines' (add-on 0072-add163 §٤)
  const TF = (t: string, px: number) => titleFont(d, t, px, lang)
  const MF = (t: string, px: number) => metaFont(d, t, px, lang)
  if (d.look) {
    lookCover(ctx, o, d, i)
    return
  }
  if (d.style === 'manuscript') {
    // add-on 0072-add180 §١: the shamsa with no square, faded at its rim into the lapis paper, about 65% of the card's
    // width; the title in its disc in Amiri bold, lapis, on two lines if need be, smaller until the disc holds it with a
    // margin (a name's set: the name in the disc, the title under it, as before); no number on the cover.
    const story = room0 < H
    const cx = W / 2
    const lo = story ? top0 : 70
    // over «مسلم» at the foot by more than a line of its face (a story's too: its foot is inside its band)
    const hi = d.footY - (story ? 80 : 40)
    const size0 = Math.round(W * (H <= 1080 ? 0.6 : 0.7))
    const titleFace = (px: number) => (name ? MF(deck.title, px) : TF(deck.title, px))
    // the title in the disc where it holds it (dry: measured, nothing drawn)
    const inDisc = !name && wellText(ctx, deck.title, { kind: 'circle', cx, cy: 0, r: size0 * SHAMSA_DISC }, (px) => TF(deck.title, px), Math.round(size0 * SHAMSA_DISC * 0.62), '#1e3a6b', tdir, 'title', true, true).fits
    const kick = deck.kicker && (inDisc || !name) ? 76 : 0
    const fitAt = (from: number) => {
      const f = fitTitle(ctx, deck.title, titleFace, from, CHROME, W - 300, name ? 2 : 4)
      return { ...f, lh: clearLh(titleFace(f.px), f.lines, f.px * Math.max(name ? 1.4 : 1.6, faceLh(titleFace(f.px))), 'center') }
    }
    const partH = part ? 56 : 0
    let titleFit = fitAt(name ? 44 : 64)
    const under = () => (inDisc ? 0 : 30 + titleFit.lines.length * titleFit.lh)
    // a long title under the shamsa: the title smaller, then the shamsa, so the block keeps between the head and the foot
    while (!inDisc && titleFit.px > CHROME && 420 + under() + kick + partH > hi - lo) {
      const next = fitAt(titleFit.px - 2)
      if (next.px >= titleFit.px) break
      titleFit = next
    }
    const size = Math.max(300, Math.min(size0, Math.floor(hi - lo - under() - kick - partH)))
    const r = size * SHAMSA_DISC
    const block = size + under() + kick + partH
    let y = lo + (hi - lo - block) / 2
    if (kick) {
      text(ctx, deck.kicker!, cx, y + 24, MF(deck.kicker!, cpx(38)), '#e8c97c', 'center', dirOfText(deck.kicker!))
      y += kick
    }
    if (pics.shamsa) {
      const off = document.createElement('canvas')
      off.width = off.height = size
      const g = off.getContext('2d')!
      g.drawImage(pics.shamsa, 0, 0, size, size)
      g.globalCompositeOperation = 'destination-in'
      const R = size * Math.SQRT1_2
      const m = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, R)
      m.addColorStop(0, '#000')
      m.addColorStop(0.6, '#000')
      m.addColorStop(0.7, 'rgba(0,0,0,0)')
      g.fillStyle = m
      g.fillRect(0, 0, size, size)
      ctx.drawImage(off, cx - size / 2, y)
    }
    const cy = y + size / 2
    // the name or the title in the medallion's disc, centred on it by its ink (add-on 0072-add170 §١)
    if (name) wellText(ctx, name, { kind: 'circle', cx, cy, r }, (px) => TF(name, px), Math.round(r * 1.03), '#1e3a6b', 'rtl', 'name')
    else if (inDisc) wellText(ctx, deck.title, { kind: 'circle', cx, cy, r }, (px) => TF(deck.title, px), Math.round(r * 0.62), '#1e3a6b', tdir, 'title', false, true)
    else star(ctx, cx, cy, r * 0.75, '#94712c')
    y += size
    if (!inDisc) {
      y += 30
      textLines(ctx, titleFit.lines, cx, y + titleFit.lh / 2, titleFit.lh, titleFace(titleFit.px), name ? '#e8c97c' : '#f6e3a8', 'center', tdir)
      y += titleFit.lines.length * titleFit.lh
    }
    if (part) text(ctx, part, cx, y + 30, MF(part, cpx(32)), '#e8c97c', 'center', deck.dir)
    chrome(ctx, o, d, i, '', false, true)
    return
  }
  if (d.style === 'paper') {
    // The kicker, a gold rule, the name (or the title) large in lapis, a gold rule, «١ / ٦».
    const bigT = name ?? deck.title
    const kicker = deck.kicker ?? ''
    // the title as large as fits between the head and the foot (a story's between its app's bands): a long Urdu title
    // in Nastaliq, three lines and a half of its height each, ran over both
    const fitBig = (from: number) => (name ? fitTitle(ctx, name, (px) => TF(name, px), from, 60, W - 220, 1) : fitTitle(ctx, deck.title, (px) => TF(deck.title, px), from, CHROME, W - 220, 4))
    const lhOf = (b: { px: number; lines: string[] }) => clearLh(TF(bigT, b.px), b.lines, b.px * (name ? 1.2 : Math.max(1.45, faceLh(TF(bigT, b.px)))), 'center')
    const partGap = Math.max(50, faceLh(MF(part || '١', cpx(32))) * pxIn(MF(part || '١', cpx(32))))
    // no number on the cover (add-on 0072-add182 §3); the two short gold rules over and under the title stay
    const blockOf = (b: { px: number; lines: string[] }) => (kicker ? 50 : 0) + 81.5 + b.lines.length * lhOf(b) + 81.5 + (part ? partGap : 0)
    let big = fitBig(name ? (H <= 1080 ? 220 : 290) : H <= 1080 ? 84 : 110)
    // clear of the foot's «مسلم» (and a story's bands): the block is centred in the band
    const roomBig = room0 < H ? room0 - 160 : H - 300
    while (blockOf(big) > roomBig && big.px > (name ? 60 : CHROME)) {
      const next = fitBig(big.px - 4)
      if (next.px >= big.px) break
      big = next
    }
    const lh = lhOf(big)
    const block = blockOf(big)
    let y = top0 + (room0 - block) / 2
    if (kicker) {
      text(ctx, kicker, W / 2, y + 25, MF(kicker, cpx(36)), PAPER_GOLD, 'center', dirOfText(kicker))
      y += 50
    }
    ctx.fillStyle = '#b08d3c'
    ctx.fillRect(W / 2 - 60, y + 40, 120, 1.5)
    y += 81.5
    textLines(ctx, big.lines, W / 2, y + lh / 2, lh, TF(bigT, big.px), '#1e3a6b', 'center', dirOfText(bigT))
    y += big.lines.length * lh
    ctx.fillStyle = '#b08d3c'
    ctx.fillRect(W / 2 - 60, y + 40, 120, 1.5)
    y += 81.5
    if (part) text(ctx, part, W / 2, y + partGap / 2, MF(part, cpx(32)), PAPER_GOLD, 'center', deck.dir)
    text(ctx, o.appName, W / 2, d.footY, MF(o.appName, SIGN_PX), '#1e3a6b', 'center', deck.dir)
    return
  }
  // «الهندسة»: the gold star large, the name in it in the tone's colour; the title under it, «١ من ٦» at the top.
  const tone = TONE_ON_GOLD[deck.tone]
  const story = room0 < H
  const star0 = coverStar(d)
  const size0 = star0.size
  // «الجزء ٢ من ٣» under the number: the star under it (on the square it lay on the star's tip, white on gold)
  const cornerY = story ? d.headY : 90
  const partY = cornerY + Math.max(44, faceLh(MF(part || '١', cpx(32))) * pxIn(MF(part || '١', cpx(32))))
  const top = part ? Math.max(star0.top, partY + 40) : star0.top
  // the cover's lowest line: over the apps' band on the story
  const low = story ? d.safe.bottom - 40 : H - 150
  const cx = W / 2
  // The words under the star first: the star smaller where they need the room, so no white line lies on its gold
  // (the kicker on the star's tip was 1.6:1, add-on 0072-add162 §1).
  const tf = (px: number) => (name ? MF(deck.title, px) : TF(deck.title, px))
  const fitT = (from: number) => (name ? fitTitle(ctx, deck.title, tf, from, CHROME, W - 180, 2) : fitTitle(ctx, deck.title, tf, from, CHROME, W - 180, 3))
  const kick = !name && deck.kicker ? 56 : 0
  // add-on 0072-add183 §1: the title in the khatam (two squares, the upright and the one turned 45°), in KufiTitle in
  // the tone's red, on two lines; «من أقوال السلف» under it where the title was; the old title line gone. Where the
  // khatam does not hold the title, as before (a small star in it, the title under it).
  const kf = (px: number) => fontIn(katibehFor(deck.title) ? FACES.reemB : faceFor(d, 'title', deck.title), px, 'chrome')
  const khatamR = (sz: number) => (Math.min(sz, 0.77 * W) / Math.SQRT2) * 0.5
  const inKhatam = !name && wellText(ctx, deck.title, { kind: 'circle', cx: W / 2, cy: 0, r: khatamR(size0) }, kf, Math.round(khatamR(size0) * 0.5), tone, tdir, 'title', true, true).fits
  const kickPx = 44
  const underOf = (x: { px: number; lines: string[] }) =>
    inKhatam ? (deck.kicker ? 40 + faceLh(MF(deck.kicker, kickPx)) * kickPx : 40) : kick + x.lines.length * clearLh(tf(x.px), x.lines, x.px * Math.max(name ? 1.4 : 1.5, faceLh(tf(x.px))), 'center') + 40
  let t = fitT(name ? 46 : H <= 1080 ? 56 : 66)
  // the title under the smallest star between it and the foot (a long Urdu title in Nastaliq passed a story's band)
  while (top + 320 + underOf(t) > low && t.px > CHROME) {
    const next = fitT(t.px - 2)
    if (next.px >= t.px) break
    t = next
  }
  const tFont = tf(t.px)
  const tlh = clearLh(tFont, t.lines, t.px * Math.max(name ? 1.4 : 1.5, faceLh(tFont)), 'center')
  const under = underOf(t)
  const size = Math.max(320, Math.min(size0, low - under - top))
  const sx = (W - size) / 2
  // where the star lies, for the checks (worker/test/cards-legible-0072-add162.test.ts)
  const cv = ctx.canvas as HTMLCanvasElement
  if (cv.dataset) cv.dataset.star = `${sx},${top},${size}`
  const cy = top + size / 2
  if (inKhatam) {
    // the two squares, as large as 77% of the card and no larger than the star was, on its centre
    const q = Math.min(size, 0.77 * W) / Math.SQRT2
    ctx.save()
    ctx.fillStyle = '#f2c14e'
    ctx.beginPath()
    for (const rot of [0, Math.PI / 4])
      for (let k = 0; k < 4; k++) {
        const a = rot + Math.PI / 4 + (k * Math.PI) / 2
        const r = q / Math.SQRT2
        if (k) ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
        else ctx.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
        if (k === 3) ctx.closePath()
      }
    ctx.fill('nonzero')
    ctx.restore()
  } else {
    const s = starPath(ctx, sx, top, size)
    ctx.fillStyle = '#f2c14e'
    ctx.fill(s.p)
    s.done()
  }
  if (inKhatam) {
    wellText(ctx, deck.title, { kind: 'circle', cx, cy, r: khatamR(size) }, kf, Math.round(khatamR(size) * 0.5), tone, tdir, 'title', false, true)
    if (deck.kicker) text(ctx, deck.kicker, cx, Math.min(low - 30, cy + Math.min(size, 0.77 * W) / 2 + 40 + (faceLh(MF(deck.kicker, kickPx)) * kickPx) / 2), MF(deck.kicker, kickPx), '#ffffff', 'center', dirOfText(deck.kicker))
  } else if (name) {
    // the name in the star, centred on its centre by its ink, inside the circle through its eight notches (add-on
    // 0072-add170 §١; it was 2% of the star over its centre, by its line box)
    wellText(ctx, name, { kind: 'circle', cx, cy, r: STAR_NOTCH * size }, (px) => TF(name, px), Math.round(size * 0.222), tone, 'rtl', 'name')
    textLines(ctx, t.lines, cx, low - 23 - (t.lines.length - 1) * tlh, tlh, tFont, '#ffffff', 'center', tdir)
  } else {
    star(ctx, cx, cy, size * 0.16, TONES[deck.tone])
    const ty = Math.max(top + size + 40 + kick, Math.min(low - t.lines.length * tlh, top + size + 40 + kick))
    textLines(ctx, t.lines, cx, ty + tlh / 2, tlh, tFont, '#ffffff', 'center', tdir)
    if (deck.kicker) text(ctx, deck.kicker, cx, ty - 36, MF(deck.kicker, 32), '#ffffff', 'center', dirOfText(deck.kicker))
  }
  text(ctx, cornerOf(lang, o.corner, 1, n), cx, cornerY, MF(cornerOf(lang, o.corner, 1, n), cpx(32)), '#ffffff', 'center', deck.dir)
  if (part) text(ctx, part, cx, partY, MF(part, cpx(32)), '#ffffff', 'center', deck.dir)
}

/** «الهندسة»'s cover: the gold star's largest size and its top (its left centres it; drawCover2 draws it smaller where
 *  the words under it need the room, and writes where on the canvas, dataset.star), and its outline's points. */
export const coverStar = (d: Pick<Spec, 'H' | 'safe'>) => {
  const story = d.safe.bottom < d.H
  return { size: d.H <= 1080 ? 640 : story ? 640 : 900, top: d.H <= 1080 ? 150 : story ? d.safe.top + 110 : 200 }
}
export const STAR_POINTS: [number, number][] = (STAR.match(/-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?/g) ?? []).map((p) => p.split(/\s+/).map(Number) as [number, number])
/** The star's inscribed circle, through its eight notches, as a part of its size (its notch (61.2, 22.9) from (50, 50)). */
const STAR_NOTCH = Math.hypot(61.2 - 50, 22.9 - 50) / 100

/** An eight-pointed star outlined, of radius `r`. */
function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(2, r * 0.08)
  for (const rot of [0, Math.PI / 4]) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rot)
    ctx.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4)
    ctx.restore()
  }
  ctx.restore()
}

function drawClosing(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, pics: Pics, i: number) {
  const { W, H } = d
  const deck = o.deck
  const { i: at, n } = numberIn(o.pages, i)
  const sq = H <= 1080
  const P = d.look?.pal
  const icon = d.style === 'paper' ? (sq ? 170 : 200) : sq ? 180 : 220
  const ink = P ? P.closeInk : d.style === 'manuscript' ? '#f3e7c8' : d.style === 'paper' ? '#1e3a6b' : '#3a2a14'
  const hint = P ? P.closeHint : d.style === 'manuscript' ? '#d6c497' : d.style === 'paper' ? '#5f4d31' : '#6a5434'
  // «المخطوطة»: the code lapis on the site's ivory, its quiet zone of four modules the tile (add-on 0072-add180 §٣)
  const ms = d.style === 'manuscript'
  const qrDark = P ? P.qrDark : ms ? '#1e3a6b' : d.style === 'paper' ? '#1e3a6b' : '#0f5c4d'
  const qrLight = P ? P.qrLight : ms ? '#f6f4ef' : d.style === 'paper' ? '#f3ece0' : SAND
  const module = sq ? 7 : 9
  const qr = qrCount(o.storeUrl) * module
  const pad = (ms ? 4 : 2) * module
  const MF = (t: string, px: number) => (d.look?.closeFace && katibehFor(t) ? fontIn(d.look.closeFace, px, 'chrome') : metaFont(d, t, px, deck.lang))
  // «حمّل «مسلم»» and «امسح الرمز لتحميل التطبيق» (add-on 0072-add180 §٣ 7) in as many lines as they take (two at most),
  // as large as the card's width holds them
  const width = W - 280
  const line = fitTitle(ctx, o.storeLine, (px) => MF(o.storeLine, px), ms ? (sq ? 64 : 72) : d.style === 'paper' ? 52 : 54, CHROME, width, 2)
  const lineFont = MF(o.storeLine, line.px)
  const lineLh = clearLh(lineFont, line.lines, line.px * Math.max(1.3, faceLh(lineFont) * 0.7), 'center')
  const hintFit = fitTitle(ctx, o.scanHint, (px) => MF(o.scanHint, px), ms ? 34 : 32, CHROME, width, 2)
  const hintFont = MF(o.scanHint, hintFit.px)
  const hintLh = clearLh(hintFont, hintFit.lines, hintFit.px * Math.max(1.3, faceLh(hintFont) * 0.7), 'center')
  // a story's, between its app's bands; the others between the head's and the foot's lines of a design of ./styles
  const lo = d.lay ? d.lay.headY + (d.lay.headMore ?? 0) + 40 : ms || d.style === 'paper' ? d.headY + 40 : d.safe.top
  const hi = d.lay ? d.lay.footY - 20 : ms || d.style === 'paper' ? d.footY - 40 : d.safe.bottom
  const block = icon + 34 + line.lines.length * lineLh + 8 + hintFit.lines.length * hintLh + 40 + qr + 2 * pad
  let y = lo + (hi - lo - block) / 2
  const cx = W / 2
  ctx.save()
  if (d.style === 'manuscript') {
    ctx.shadowColor = 'rgba(0,0,0,0.4)'
    ctx.shadowBlur = 30
    ctx.shadowOffsetY = 10
    ctx.fillStyle = '#163a7c'
    roundRect(ctx, cx - icon / 2, y, icon, icon, icon * 0.227)
    ctx.fill()
  }
  ctx.restore()
  ctx.save()
  roundRect(ctx, cx - icon / 2, y, icon, icon, icon * 0.227)
  ctx.clip()
  if (pics.icon) ctx.drawImage(pics.icon, cx - icon / 2, y, icon, icon)
  ctx.restore()
  y += icon + 34
  textLines(ctx, line.lines, cx, y + lineLh / 2, lineLh, lineFont, ink, 'center', dirOfText(o.storeLine))
  y += line.lines.length * lineLh + 8
  textLines(ctx, hintFit.lines, cx, y + hintLh / 2, hintLh, hintFont, hint, 'center', dirOfText(o.scanHint))
  y += hintFit.lines.length * hintLh + 40
  // The code on its light tile, its quiet zone the tile.
  ctx.fillStyle = qrLight
  roundRect(ctx, cx - qr / 2 - pad, y, qr + 2 * pad, qr + 2 * pad, ms ? 24 : 18)
  ctx.fill()
  if (d.look?.qrRim) {
    // the tile in a gold rim (add-on 0072-add193 §8)
    ctx.save()
    ctx.strokeStyle = d.look.qrRim
    ctx.lineWidth = 3
    roundRect(ctx, cx - qr / 2 - pad - 6, y - 6, qr + 2 * pad + 12, qr + 2 * pad + 12, 22)
    ctx.stroke()
    ctx.restore()
  }
  drawStoreQr(ctx, o.storeUrl, { x: Math.round(cx - qr / 2), y: Math.round(y + pad), module, dark: qrDark, light: null })
  y += qr + 2 * pad
  if (d.style === 'geometry') text(ctx, cornerOf(deck.lang, o.corner, at, n), cx, d.safe.bottom < H ? d.headY : 90, MF(cornerOf(deck.lang, o.corner, at, n), cpx(32)), '#3a2a14', 'center', deck.dir)
  if (d.style === 'manuscript' || d.style === 'paper' || d.look) chrome(ctx, o, d, i, '', true)
}

/** The cover of a design of ./styles: the number at the head, the kicker, the emblem (the name of Allah in it, in the
 *  title's face) and the title under it, the block in the middle of the card, the app's name at the foot. */
function lookCover(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, i: number) {
  if (d.look!.round && lookCoverRound(ctx, o, d, i, d.look!.round)) return
  const look = d.look!
  const L = d.lay!
  const P = look.pal
  const deck = o.deck
  const lang = deck.lang
  const name = deck.shamsaName
  const { n } = numberIn(o.pages, i)
  const part = partLine(o, o.pages[i] ?? { kind: 'cover' })
  const fr = frameOf(d, 'cover', deck.tone, deck.dir === 'rtl')
  const cx = (L.x0 + L.x1) / 2
  const width = L.x1 - L.x0
  const MF = (t: string, px: number) => metaFont(d, t, px, lang)
  const TF = (t: string, px: number) => titleFont(d, t, px, lang)
  const num = cornerOf(lang, o.corner, 1, n)
  const band = lookBand(d, true)
  text(ctx, num, cx, inkWithin(ctx, num, MF(num, cpx(32)), deck.dir, L.headY, band.lo, band.hi), MF(num, cpx(32)), P.num, 'center', deck.dir)
  const partY = L.headY + Math.max(48, faceLh(MF(part, cpx(32))) * pxIn(MF(part, cpx(32))))
  if (part) text(ctx, part, cx, partY, MF(part, cpx(32)), P.kicker, 'center', deck.dir)
  const footY = inkWithin(ctx, o.appName, MF(o.appName, SIGN_PX), deck.dir, L.footY, band.lo, band.hi)
  text(ctx, o.appName, cx, footY, MF(o.appName, SIGN_PX), P.app, 'center', deck.dir)
  const top = (part ? partY : L.headY) + 70
  const bottom = Math.min(L.footY, footY) - 50
  const room = bottom - top
  // A set with no name of Allah: its kicker («حديث اليوم», «آية اليوم») inside the emblem's shape, centred by its ink,
  // where the name is on a name's cover (add-on 0072-add170 §١, decision 61: the emblem of «حديث اليوم»'s story in
  // «النستعليق» held nothing but a faint star); not over the emblem again. Where it does not fit the shape at its least
  // size on two lines (a long title left the emblem small), over the emblem as before, the star in it. «البسيط» draws
  // no shape: its kicker as before.
  const tf = (px: number) => (name ? MF(deck.title, px) : TF(deck.title, px))
  const kickFont = (px: number) => TF(deck.kicker!, px)
  // whether the name fits its shape (one line or two, its least size at the smallest) in an emblem of this size: the
  // emblem is made smaller for a long title only while it does
  const nameFits = (sz: number) => {
    const w = name ? look.emblem(measureCtx(), 0, 0, sz, fr, true).well : undefined
    return !w || wellText(ctx, name!, w, (px) => TF(name!, px), Math.round(sz * (look.nameK ?? 0.2)), '', 'rtl', 'name', true).fits
  }
  const lay = (kickIn: boolean) => {
    // the title under the emblem, as large as its lines allow (at most four), never under the chrome's least
    const kick = deck.kicker && !kickIn ? fitTitle(ctx, deck.kicker, (px) => MF(deck.kicker!, px), 34, CHROME, width, 2) : null
    const kickLh = kick ? kick.px * Math.max(1.5, faceLh(MF(deck.kicker!, kick.px))) : 0
    let size = d.H <= 1080 ? 380 : isStory(d.shape) ? 600 : 520
    let t = fitTitle(ctx, deck.title, tf, name ? 52 : d.H <= 1080 ? 70 : 80, CHROME, width, name ? 2 : 4)
    let tlh = clearLh(tf(t.px), t.lines, t.px * Math.max(1.4, faceLh(tf(t.px))), 'center')
    const total = () => (kick ? kick.lines.length * kickLh + 24 : 0) + size + 40 + t.lines.length * tlh
    // a name its shape does not hold at the default size (a name of two words in a small diamond on the square): the
    // emblem larger, up to a third more, the title under it smaller to make the room
    for (const most = size * 1.34; name && !nameFits(size) && size + 20 <= most; ) {
      if (total() + 20 <= room) {
        size += 20
        continue
      }
      const next = fitTitle(ctx, deck.title, tf, t.px - 2, CHROME, width, 2)
      if (next.px >= t.px) break
      t = next
      tlh = clearLh(tf(t.px), t.lines, t.px * Math.max(1.4, faceLh(tf(t.px))), 'center')
    }
    while (total() > room && size > 260 && nameFits(size - 20)) size -= 20
    while (total() > room && t.px > CHROME) {
      const next = fitTitle(ctx, deck.title, tf, t.px - 2, CHROME, width, name ? 2 : 4)
      // at its face's least already (a decorative face's is larger than the labels' 31 px)
      if (next.px >= t.px) break
      t = next
      tlh = clearLh(tf(t.px), t.lines, t.px * Math.max(1.4, faceLh(tf(t.px))), 'center')
    }
    return { kick, kickLh, size, t, tlh, y: top + Math.max(0, (room - total()) / 2) }
  }
  let kickIn = !name && !!deck.kicker && !look.nameK
  let L0 = lay(kickIn)
  if (kickIn) {
    // the emblem's shape at this size and place, drawn on the measures' canvas only
    const probe = look.emblem(measureCtx(), cx - L0.size / 2, L0.y, L0.size, fr, false).well
    if (!probe || !wellText(ctx, deck.kicker!, probe, kickFont, Math.round(L0.size * 0.12), '', dirOfText(deck.kicker!), 'kicker', true).fits) {
      kickIn = false
      L0 = lay(false)
    }
  }
  const { kick, kickLh, size, t, tlh } = L0
  let y = L0.y
  if (kick) {
    textLines(ctx, kick.lines, cx, y + kickLh / 2, kickLh, MF(deck.kicker!, kick.px), P.kicker, 'center', dirOfText(deck.kicker!))
    y += kick.lines.length * kickLh + 24
  }
  const e = look.emblem(ctx, cx - size / 2, y, size, fr, !!name)
  // for the checks: the name's ink and the emblem's ground under it
  const cv = ctx.canvas as HTMLCanvasElement
  if (cv.dataset) cv.dataset.emblem = `${e.color}|${e.ground}`
  // the shape the name is written in; «البسيط»: the band it may take, its ink's middle at `at`
  const well: Well = e.well ?? { kind: 'rect', cx, cy: e.at, r: 0, w: e.width, h: size * 0.62 }
  if (name) wellText(ctx, name, well, (px) => TF(name, px), Math.round(size * (look.nameK ?? 0.2)), e.color, 'rtl', 'name')
  else if (kickIn) wellText(ctx, deck.kicker!, well, kickFont, Math.round(size * 0.12), e.color, dirOfText(deck.kicker!), 'kicker')
  // a set with no name and no kicker: an eight-pointed star in the shape's heart, in the name's ink
  else if (!look.nameK) star(ctx, well.cx, well.cy, size * 0.13, e.color)
  y += size + 40
  textLines(ctx, t.lines, cx, y + tlh / 2, tlh, tf(t.px), P.title, 'center', dirOfText(deck.title))
}

/** A round's cover of a design of ./styles (LookRound): «مسلم» at the foot, the kicker over the emblem, the title (a
 *  name's set: the name) in the emblem's shape, centred by its ink; no number. false where the title does not fit the
 *  shape (a long hadith's title): the cover as before, its number left out. */
function lookCoverRound(ctx: CanvasRenderingContext2D, o: DrawOpts, d: Spec, i: number, R: LookRound): boolean {
  const look = d.look!
  const L = d.lay!
  const P = look.pal
  const deck = o.deck
  const name = deck.shamsaName
  const fr = frameOf(d, 'cover', deck.tone, deck.dir === 'rtl')
  const cx = (L.x0 + L.x1) / 2
  const MF = (t: string, px: number) => metaFont(d, t, px, deck.lang)
  const TF = (t: string, px: number) => {
    const f = R.title.faceOf?.(t) ?? R.title.face
    return f && katibehFor(t) ? fontIn(f, px, 'chrome') : titleFont(d, t, px, deck.lang)
  }
  const KF = (t: string, px: number) => (R.kick.face && katibehFor(t) ? fontIn(R.kick.face, px, 'chrome') : MF(t, px))
  const big = name ?? deck.title
  let size = R.size(fr)
  const band = lookBand(d, true)
  const signFont = look.signFace && katibehFor(o.appName) ? fontIn(look.signFace, SIGN_PX, 'chrome') : MF(o.appName, SIGN_PX)
  const signY = inkWithin(ctx, o.appName, signFont, deck.dir, R.signY?.(fr) ?? L.footY, band.lo, band.hi)
  const kick = deck.kicker && !name ? deck.kicker : ''
  // the kicker on one line as large as the round's size, smaller to fit the card's width (a long one, «موسوعة الأحاديث
  // النبوية المترجمة» in English)
  const kickFit = kick ? fitTitle(ctx, kick, (px) => KF(kick, px), R.kick.px, CHROME, R.kick.w?.(fr) ?? L.x1 - L.x0, 2) : null
  const kickFont = kick ? KF(kick, kickFit!.px) : ''
  const kickH = kick ? R.kick.px * 1.5 + R.kick.gap : 0
  // the emblem's middle: the round's, or the block's in the middle between the top band and «مسلم»
  // under «الجزء ١ من ٢» at the head when the set is made as several posts
  const part = partLine(o, o.pages[i] ?? { kind: 'cover' })
  const top = Math.max(R.top?.(fr) ?? 0, isStory(d.shape) ? d.safe.top + 20 : 60, part ? L.headY + 50 : 0)
  const bottom = signY - SIGN_PX
  let cy = R.cy?.(fr) ?? top + (bottom - top - size - kickH) / 2 + kickH + size / 2
  // the emblem drawn on the measures' canvas first: whether its shape holds the title
  const probe = look.emblem(measureCtx(), cx - size / 2, cy - size / 2, size, fr, !!name).well
  if (!probe) return false
  const fits = wellText(ctx, big, probe, (px) => TF(big, px), Math.round(R.title.from(size)), '', dirOfText(big), name ? 'name' : 'title', true, !name && !R.title.one, !name && !!R.title.two).fits
  // a title its shape does not hold (a long hadith's): under the emblem and all it draws round it (its reach), the
  // emblem smaller to make the room, a star in its heart, as the covers before the rounds
  if (!fits && name) return false
  // the title under the emblem: a title its shape does not hold, and a name's set (its name in the shape)
  const under = !fits || !!name
  let tFit = under ? fitTitle(ctx, deck.title, (px) => MF(deck.title, px), name ? 52 : 52, CHROME, L.x1 - L.x0, name ? 2 : 4) : null
  const tLh = () => (tFit ? clearLh(MF(deck.title, tFit.px), tFit.lines, tFit.px * Math.max(1.4, faceLh(MF(deck.title, tFit.px))), 'center') : 0)
  const reach = (sz: number) => R.reach?.(sz) ?? sz / 2
  if (tFit) {
    const blockH = () => kickH + 2 * reach(size) + 30 + tFit!.lines.length * tLh()
    // a design whose emblem is its ground's (the sun of «الصحراء» and «الفجر») keeps it where it is: the title under it
    // over «مسلم»
    const over = () => (R.fixed ? cy + reach(size) + 30 + tFit!.lines.length * tLh() - bottom : blockH() - (bottom - top))
    while (!R.fixed && blockH() > bottom - top && size > R.size(fr) * 0.6) size -= 20
    while (over() > 0 && tFit.px > CHROME) {
      const next = fitTitle(ctx, deck.title, (px) => MF(deck.title, px), tFit.px - 2, CHROME, L.x1 - L.x0, 4)
      if (next.px >= tFit.px) break
      tFit = next
    }
    if (!R.fixed) cy = top + (bottom - top - blockH()) / 2 + kickH + reach(size)
    // none held: the cover of the looks before the rounds
    else if (over() > 0) return false
  }
  const e = look.emblem(ctx, cx - size / 2, cy - size / 2, size, fr, !!name)
  const cv = ctx.canvas as HTMLCanvasElement
  if (cv.dataset) cv.dataset.emblem = `${R.title.ink ?? e.color}|${e.ground}`
  let inkY1 = cy + reach(size)
  let inkW = 2 * reach(size)
  if (tFit) {
    if (name) wellText(ctx, name, e.well!, (px) => TF(name, px), Math.round(R.title.from(size)), R.title.ink ?? e.color, 'rtl', 'name')
    else star(ctx, e.well!.cx, e.well!.cy, size * 0.08, R.title.ink ?? e.color)
    const lh = tLh()
    textLines(ctx, tFit.lines, cx, cy + reach(size) + 30 + lh / 2, lh, MF(deck.title, tFit.px), P.title, 'center', dirOfText(deck.title))
    inkY1 = cy + reach(size) + 30 + tFit.lines.length * lh
    ctx.font = MF(deck.title, tFit.px)
    inkW = Math.max(inkW, ...tFit.lines.map((l) => nrWidth(ctx, l)))
  } else wellText(ctx, big, e.well!, (px) => TF(big, px), Math.round(R.title.from(size)), R.title.ink ?? e.color, dirOfText(big), name ? 'name' : 'title', false, !name && !R.title.one, !name && !!R.title.two)
  const kickY = R.kick.y && (!tFit || R.fixed) ? R.kick.y(fr) : cy - reach(size) - Math.max(0, R.kick.gap - (reach(size) - size / 2)) - (R.kick.px * 1.5) / 2
  if (kick && kickFit) {
    const klh = clearLh(kickFont, kickFit.lines, kickFit.px * Math.max(1.4, faceLh(kickFont)), 'center')
    // its first line clear of a story's band
    ctx.font = kickFont
    ctx.direction = dirOfText(kick)
    const k0 = Math.max(kickY - ((kickFit.lines.length - 1) * klh) / 2, band.lo + Math.max(kickFit.px * 0.8, ctx.measureText(kickFit.lines[0]).actualBoundingBoxAscent + 4))
    textLines(ctx, kickFit.lines, cx, k0, klh, kickFont, R.kick.ink ?? P.kicker, 'center', dirOfText(kick))
  }
  // the design's ornament round the cover's block once it is placed (add-on 0072-add193 §6: «الليل»'s stars), clear of
  // the kicker, the emblem with its reach, the title and «مسلم»
  look.around?.(ctx, fr, { x0: cx - inkW / 2, x1: cx + inkW / 2, y0: kick ? kickY - R.kick.px : cy - reach(size), y1: Math.max(inkY1, signY + SIGN_PX) })
  if (part) text(ctx, part, cx, inkWithin(ctx, part, MF(part, cpx(32)), deck.dir, L.headY, band.lo, band.hi), MF(part, cpx(32)), P.kicker, 'center', deck.dir)
  text(ctx, o.appName, cx, signY, signFont, P.app, 'center', deck.dir)
  return true
}

/** A design drawn from the art at its own frame (its cartouche, shamsa, arch): its cover and its closing card. */
const artSpec = (d: Spec): Spec => (d.illCover && d.text ? { ...d, ill: d.illCover, text: undefined, box: { ...d.illCover.body, x0: d.illCover.body.x0 + 6, x1: d.illCover.body.x1 - 6 }, center: d.illCover.center } : d)

/** A card drawn, and over it the corner diamonds of its design (add-on 0072-add169 §١), in the preview and the files
 *  alike; on its canvas, for the checks, each name and number it writes in a shape with that shape (in the card's
 *  pixels: dataset.wells, add-on 0072-add170 §٣). */
function drawPage(o: DrawOpts, p: Page, i: number, scale: number, pics: Pics) {
  const canvas = drawPageOn(o, p, i, scale, pics)
  const ctx = canvas.getContext('2d')!
  ctx.save()
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  drawDiamonds(ctx, o.style, o.shape, p.kind)
  ctx.restore()
  if (wells.length && canvas.dataset) canvas.dataset.wells = JSON.stringify(wells)
  return canvas
}

function drawPageOn(o: DrawOpts, p: Page, i: number, scale: number, pics: Pics) {
  pagePics = { lapis: pics.lapis, shamsa: pics.shamsa, gold: pics.gold, marble: pics.marble, extra: pics.extra }
  const d0 = spec(o.style, o.shape, o.opt)
  // the cover and the closing card of a design drawn from the art: in the art's own frame (add-on 0072-add163 §٤)
  // a heading its line does not hold takes more (headed): a text card's, and the closing card's where the design heads it
  // with the set's small line
  const d = p.kind === 'body' ? headed(d0, o.deck, p.section.heading) : p.kind === 'closing' && d0.look?.closeHead ? headed(d0, o.deck, o.deck.kicker ?? '') : artSpec(d0)
  const { W, H } = d
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(W * scale)
  canvas.height = Math.round(H * scale)
  const ctx = canvas.getContext('2d')!
  // Amiri's «لخ» «لح» «لج» words in its NR face, word by word (add-on 0072-add198 §2, ./nr.ts)
  const plain = ctx.fillText.bind(ctx)
  ctx.fillText = (t: string, x: number, y: number, mw?: number) => fillNr(ctx, plain, t, x, y, mw)
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'
  const rtl = o.deck.dir === 'rtl'
  const log = devGlobal()?.__cardsLog
  curIll = d.ill ?? null
  wells = []
  inkLog = log ? [] : null
  if (inkLog) {
    log!.push(inkLog)
    // the three first designs write with ctx.fillText: each of their lines logged too, for the writing-frame check
    const raw = ctx.fillText.bind(ctx)
    const sink = inkLog
    ctx.fillText = (t: string, x: number, y: number, mw?: number) => {
      if (!inInk) {
        const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? '30')
        sink.push({ role: 'text', text: t, font: ctx.font, px, x, y, align: ctx.textAlign, dir: ctx.direction === 'ltr' ? 'ltr' : 'rtl', baseline: ctx.textBaseline, color: String(ctx.fillStyle) })
      }
      if (!devGlobal()?.__cardsNoText) raw(t, x, y, mw)
    }
  }
  if (p.kind === 'cover') {
    ground(ctx, d, pics, o.deck.tone, rtl, false, scale, 'cover')
    if (d.ill) drawCoverIll(ctx, o, d, i)
    else drawCover2(ctx, o, d, pics, i)
    canvas.dataset.scale = '1.00'
    canvas.dataset.fits = 'true'
    canvas.dataset.single = 'false'
    return canvas
  }
  if (p.kind === 'closing' && d.ill) {
    ground(ctx, d, pics, o.deck.tone, rtl, false, scale, 'closing')
    drawClosingIll(ctx, o, d, pics, i)
    canvas.dataset.scale = '1.00'
    canvas.dataset.fits = 'true'
    canvas.dataset.single = 'false'
    return canvas
  }
  if (p.kind === 'closing') {
    if (o.style === 'geometry') {
      ctx.fillStyle = SAND
      ctx.fillRect(0, 0, W, H)
      lattice(ctx, W, H, '#a8462f', 0.1)
    } else ground(ctx, d, pics, o.deck.tone, rtl, false, scale, 'closing')
    drawClosing(ctx, o, d, pics, i)
    canvas.dataset.scale = '1.00'
    canvas.dataset.fits = 'true'
    canvas.dataset.single = 'false'
    return canvas
  }
  const tone = toneOf(o.deck, p.section.tone)
  ground(ctx, d, pics, tone, rtl, true, scale, 'body')
  // a design drawn from the art writes its crown and foot once its text is placed (a large saying its own way)
  if (!d.ill) chrome(ctx, o, d, i, p.section.heading)
  // The pieces at the base sizes, or smaller (to the design's scale floor, every text at its least size) when one long text has the card to itself: never cut, and
  // never past the card (a section with a text no card holds is not laid out, ./model.ts layoutDeck).
  const head = headHeight(d)
  const { s, rows, total, room, fits } = sectionFit(o, p)
  // For the checks: the scale it was drawn at, whether one text has the card alone (only then may it be < 1), and
  // whether it fits (always: a card that would not is never made).
  canvas.dataset.scale = s.toFixed(2)
  canvas.dataset.single = String(p.pieces.length === 1 && p.pieces[0].units === 1)
  canvas.dataset.fits = String(fits)
  // and whether its ayah is drawn under the ayah's least, its part held no other way (decision 73), for the checks
  canvas.dataset.ayahLow = String(rows.flat().some((r) => r.kind === 'lines' && /Cards Hafs|'QCF /.test(r.font) && pxIn(r.font) < AYAH_LEAST))
  if (!fits) {
    if (d.ill) chromeIll(ctx, o, d, i)
    return canvas
  }
  // a short saying alone on its card, large (add-ons 0072-add180 to 0072-add204), in the designs that draw it so
  const hb = heroBlock(o, p)
  const hc = hb ? HERO[o.style] : undefined
  if (hb && hc && (d.ill ? heroCardIll(ctx, o, d, p, hb, hc, i) : heroCard(ctx, o, d, p, hb, hc))) return canvas
  if (d.ill) chromeIll(ctx, o, d, i)
  let y = (d.ill?.specks.length ? clearOfSpecks(ctx, d, rows, s, room, total) : null) ?? d.box.top + Math.max(0, (room + head - total - head) / 2) + inkOver(rows)[0]
  if (d.headInFlow) {
    flowHead(ctx, d, o.deck, p.section.heading, y)
    y += head
  }
  rows.forEach((r, k) => {
    y = drawRows(ctx, r, y, d, s)
    if (k < rows.length - 1) {
      const g = pieceGap(d, s, r, rows[k + 1])
      between(ctx, d, y + (g - d.gap * s) / 2, s, o.deck.dir)
      y += g
    }
  })
  return canvas
}

/** The writing frame of a design at a size (add-on 0072-add108 §3: every text of a card inside it): the art designs'
 *  frame, its crown and its foot (./illuminated.ts); «المخطوطة» inside its inner gold rule; «الورق» and «الهندسة», drawn
 *  with no frame round the text, inside the page's 40 and 30 px margins. */
export function writingFrame(style: Style, shape: Shape): { rects: { x0: number; x1: number; top: number; bottom: number }[] } {
  const d = spec(style, shape)
  if (d.ill) {
    // a slot with its room (illuminated.ts Slot: where a line taller than it at its least is drawn, cards255)
    const sl = (x: Slot) => ({ x0: x.cx - x.w / 2, x1: x.cx + x.w / 2, top: x.y0 - (x.room?.up ?? 0), bottom: x.y1 + (x.room?.down ?? 0) })
    // and a pair's row (the number's and the name's slots side by side, ./templates.ts fitText `pair`)
    const own = (x: IllShape) => [x.body, sl(x.crown), sl(x.foot), ...(x.foot.row ? [{ ...sl(x.foot), x0: x.foot.row.x0, x1: x.foot.row.x1 }] : [])]
    // the text cards' window (add-on 0072-add171) and the art's own frame (the cover, the closing card)
    // and a round's own place for the cover's block (COVER_ILL box)
    const cv = COVER_ILL[style]
    const cs = artSpec(d)
    return { rects: [...own(d.ill), ...(d.illCover && d.text ? own(d.illCover) : []), ...(cv?.box ? [cv.box(cs)] : []), ...(cv?.appMid ? [sl(midFoot(cs).ill!.foot)] : [])] }
  }
  // a design of ./styles: inside the page's 40 px margin
  // «الورق»: 72 px, its corner diamonds in from the edge outside it (add-on 0072-add182 §2)
  const m = style === 'manuscript' ? 50.75 : style === 'paper' ? 72 : d.look ? 40 : 30
  return { rects: [{ x0: m, x1: d.W - m, top: m, bottom: d.H - m }] }
}

// MARK: - The corner diamonds (add-on 0072-add169 §١)

/** The approved board's diamond (relay/w1/0072-review-queue/cards-fan-1.3/fan-mockup.dc.html): a 9 px square turned
 *  45°, 4 px from two edges of its 214 px card: its middle 8.5 px in (4% of the card's width), its half diagonal 6.4 px. */
const DIAMOND = { at: 8.5 / 214, half: (9 * Math.SQRT1_2) / 214 }
/** The least room between a diamond and the card's edge, and between it and the writing frame. */
const DIAMOND_EDGE = 4
/** A design whose diamonds sit further in, never cut by a card's rounded corner (the fan's): their middle this far in
 *  (add-on 0072-add182 §2: «الورق»'s four, a little in from the edge, with no frame). */
const DIAMOND_IN: Partial<Record<Style, number>> = { paper: 52 }
const DIAMOND_GAP = 2
export type Diamond = { x: number; y: number; half: number; color: string }

/** A design's own colour for its diamonds: its label's (the ten of ./styles), the art's gold (the art designs, on their
 *  painted band, add-on 0072-add171),
 *  the gold of «المخطوطة»'s frame and of «الورق»'s rule, «الهندسة»'s gold star (its brick lattice on the sand of its
 *  closing card). */
export function diamondColor(style: Style, kind: Page['kind']): string {
  const kit = kitOf(style)
  if (kit.look) return kit.look.pal.label
  // «إزنيق» (iznik2): the tile's turquoise, its corner jewel over the border (Talal, 1 December 10:28: no gold on the tile)
  if (style === 'iznik2') return '#2a9ea4'
  if (isIlluminated(style)) return ILL_GOLD
  if (style === 'manuscript') return ORN.gold
  if (style === 'paper') return PAPER_GOLD
  return kind === 'closing' ? '#a8462f' : '#f2c14e'
}

/** The four corner diamonds of a card in a design at a shape: the board's size, made smaller (the same in the four
 *  corners) where the design's writing frame comes nearer the edge, so a diamond never reaches into the frame its text
 *  is written in (writingFrame, add-on 0072-add108 §3), nor past the card's edge. */
export function cornerDiamonds(style: Style, shape: Shape, kind: Page['kind'] = 'body'): Diamond[] {
  const { w: W, h: H } = SIZES[shape]
  const rects = writingFrame(style, shape).rects
  const c0 = W * DIAMOND.at
  const h0 = W * DIAMOND.half
  const at = (k: number) => {
    const half = h0 * k
    const c = Math.max(DIAMOND_EDGE + half, c0 * k, DIAMOND_IN[style] ?? 0)
    return { c, half }
  }
  const clear = (c: number, half: number) =>
    [
      [c, c],
      [W - c, c],
      [c, H - c],
      [W - c, H - c],
    ].every(([x, y]) => rects.every((r) => x + half + DIAMOND_GAP <= r.x0 || x - half - DIAMOND_GAP >= r.x1 || y + half + DIAMOND_GAP <= r.top || y - half - DIAMOND_GAP >= r.bottom))
  let k = 1
  while (k > 0.2 && !clear(at(k).c, at(k).half)) k -= 0.02
  const { c, half } = at(k)
  const color = diamondColor(style, kind)
  const foot = kitOf(style).look?.diamondFoot ?? color
  return [
    { x: c, y: c, half, color },
    { x: W - c, y: c, half, color },
    { x: c, y: H - c, half, color: foot },
    { x: W - c, y: H - c, half, color: foot },
  ]
}

function drawDiamonds(ctx: CanvasRenderingContext2D, style: Style, shape: Shape, kind: Page['kind']) {
  ctx.save()
  ctx.globalAlpha = 1
  for (const g of cornerDiamonds(style, shape, kind)) {
    ctx.fillStyle = g.color
    ctx.beginPath()
    ctx.moveTo(g.x, g.y - g.half)
    ctx.lineTo(g.x + g.half, g.y)
    ctx.lineTo(g.x, g.y + g.half)
    ctx.lineTo(g.x - g.half, g.y)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

// MARK: - A design's small card for «اختر تصميمك» (add-on 0072-add169 §١)

/** The board's word on the middle card of a design's small fan: 17 px on its 64 px card. */
const SWATCH_WORD = 17 / 64

/** A design's small card: its text card's ground and frame, its corner diamonds, and, when given, one word in its
 *  title face (its Latin title face for a word in another script) in the middle of its text frame, in its ink: the
 *  colours, frame and face of the design as its cards draw them. */
export async function drawSwatch(o: { style: Style; shape: Shape; deck: Deck; word?: string; opt?: CardOpts }, scale: number): Promise<HTMLCanvasElement> {
  await loadKit(o.style, o.deck, o.opt ?? DEFAULT_OPTS, o.word ?? '', true)
  const pics = await loadPics(o.style)
  const d = spec(o.style, o.shape, o.opt ?? DEFAULT_OPTS)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(d.W * scale)
  canvas.height = Math.round(d.H * scale)
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'
  curIll = d.ill ?? null
  ground(ctx, d, pics, o.deck.tone, o.deck.dir === 'rtl', true, scale, 'body')
  const word = o.word?.trim()
  if (word) {
    const face = faceFor(d, 'title', word)
    const width = (d.box.x1 - d.box.x0) * 0.9
    let px = Math.round(d.W * SWATCH_WORD)
    ctx.font = fontOf(face, px)
    const w = ctx.measureText(word).width
    if (w > width) px = Math.max(1, Math.floor((px * width) / w))
    ctx.font = fontOf(face, px)
    ctx.fillStyle = d.ink(o.deck.tone).big
    ctx.textAlign = 'center'
    ctx.direction = dirOfText(word)
    ctx.fillText(word, (d.box.x0 + d.box.x1) / 2, (d.box.top + d.box.bottom) / 2)
  }
  drawDiamonds(ctx, o.style, o.shape, 'body')
  return canvas
}

export const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'))

/** The four stages of making the files (add-on 0072-add90 §2), in order. */
export const MAKE_STAGES = ['fonts', 'pictures', 'drawing', 'export'] as const
export type MakeStage = (typeof MAKE_STAGES)[number]
/** Each stage's share of the bar: from timings measured on a phone (relay/w1/0072-review-queue/cards-progress.md),
 *  never a guess. Until that measurement lands they are equal, and the bar moves by the stages' real steps. */
export const MAKE_WEIGHTS: Record<MakeStage, number> = { fonts: 0.25, pictures: 0.25, drawing: 0.25, export: 0.25 }
export type MakeProgress = { stage: MakeStage; done: number; of: number; fraction: number; ms: Record<MakeStage, number> }

/** One frame for the page: the interface paints and takes touches between the steps. */
const nextFrame = () => new Promise<void>((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => setTimeout(r, 0)) : setTimeout(r, 0)))
const abortError = () => new DOMException('The making of the cards was cancelled', 'AbortError')

/**
 * The files of the set, step by step: the fonts, the pictures, each card drawn, each card exported, with a frame for
 * the interface between steps, the progress after each, and `signal` checked before each (a cancel throws AbortError).
 * `ms` carries each stage's measured time, for the weights' measurement.
 */
export async function makeFiles(o: DrawOpts, on: { progress?: (p: MakeProgress) => void; signal?: AbortSignal } = {}): Promise<Blob[]> {
  const ms: Record<MakeStage, number> = { fonts: 0, pictures: 0, drawing: 0, export: 0 }
  const before = (k: number) => MAKE_STAGES.slice(0, k).reduce((a, st) => a + MAKE_WEIGHTS[st], 0)
  const tell = (stage: MakeStage, done: number, of: number) => {
    const k = MAKE_STAGES.indexOf(stage)
    on.progress?.({ stage, done, of, fraction: Math.min(1, before(k) + MAKE_WEIGHTS[stage] * (of ? done / of : 1)), ms: { ...ms } })
  }
  const check = () => {
    if (on.signal?.aborted) throw abortError()
  }
  const timed = async <T>(stage: MakeStage, f: () => Promise<T> | T): Promise<T> => {
    check()
    const t0 = performance.now()
    const r = await f()
    ms[stage] += performance.now() - t0
    return r
  }
  tell('fonts', 0, 1)
  await timed('fonts', () => loadFonts(o.deck, [o.corner, o.appName, o.storeLine, o.scanHint].join(' '), o.style, o.opt))
  tell('fonts', 1, 1)
  await nextFrame()
  const pics = await timed('pictures', () => loadPics(o.style))
  tell('pictures', 1, 1)
  // Each card drawn, then made a file at once and its canvas let go: no limit to the cards (add-on 0072-add162 §2), and
  // a hundred full-size canvases held together (6 MB each) would pass a phone's memory. The bar moves on through the
  // drawing's and the export's shares together, never back.
  const n = o.pages.length
  const k0 = MAKE_STAGES.indexOf('drawing')
  const both = MAKE_WEIGHTS.drawing + MAKE_WEIGHTS.export
  const step = (stage: MakeStage, done: number) =>
    on.progress?.({ stage, done, of: n, fraction: Math.min(1, before(k0) + (n ? (stage === 'drawing' ? MAKE_WEIGHTS.drawing * done + MAKE_WEIGHTS.export * (done - 1) : both * done) / n : both)), ms: { ...ms } })
  const blobs: Blob[] = []
  for (let i = 0; i < n; i++) {
    await nextFrame()
    const canvas = await timed('drawing', () => drawPage(o, o.pages[i], i, 1, pics))
    step('drawing', i + 1)
    await nextFrame()
    blobs.push(await timed('export', () => toPng(canvas)))
    canvas.width = canvas.height = 0
    step('export', i + 1)
  }
  return blobs
}
