// An ayah as an image to share (reply 0032 C-7, board ShareAfter): drawn on a canvas, 1080×1920 (story) or
// 1080×1080 (square), day or night. The ayah's text is the one from D1, drawn as it is; the source line is always
// printed on the image. Flat fills and lines only (CLAUDE.md §8). At the foot of every image, the app's line and the
// QR code of its store page (add-on 0072-add26 §3, drawStoreMark).
// The ayah in the Complex's «KFGQPC HAFS Uthmanic Script» (Ver13), as the cards draw it since add-on 0072-add114
// (add-on 0072-add117): Amiri, which drew it before, attached each waqf mark to the space before it, displaced the
// harakat and dotted the final yeh. Every other text (the sura's title, the name, a hadith, a saying) stays in Amiri.
import { HAFS, inkSpacing, LINE_GAP, loadHafs } from '../cards/draw'
import { joinOf } from '../daily/arabic-marks'
import { wholeNumber } from '../../quran/whole-number'
import type { StoreMark } from './store-mark'
import { drawQr, qrModules } from './store-qr'

export type Shape = 'story' | 'square'
export type Look = 'day' | 'night'
export type ImageInput = { text: string; suraName: string; ayaLabel: string; refLine: string; sourceLine: string; store: StoreMark; shape: Shape; look: Look }

const COLORS = {
  day: { top: '#f6efdd', bottom: '#efe4c8', ink: '#1b3466', gold: '#94712c', muted: '#7d6d55', line: 'rgba(148,113,44,0.75)', inner: 'rgba(148,113,44,0.35)' },
  night: { top: '#0f1f45', bottom: '#0a1330', ink: '#efe7d4', gold: '#d9b866', muted: '#a39a86', line: 'rgba(217,184,102,0.75)', inner: 'rgba(217,184,102,0.35)' },
}
/** The naskh of the titles, the name, a hadith and a saying; never the ayah (HAFS). */
const NASKH = '"Amiri Arabic", "Amiri", serif'
// The two Noto faces first, limited to their scripts (styles/fonts-bnhi.css): a Bengali or Hindi line is not drawn
// as boxes by system-ui on iOS 26 (add-on 0072-add58 §2); Arabic and Latin are drawn by IBM Plex Sans Arabic as before.
const UI_FONT = '"Noto Sans Bengali", "Noto Sans Devanagari", "IBM Plex Sans Arabic", system-ui, sans-serif'

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Lines that fit `width`, breaking between words only (the text itself is never altered). */
function wrap(ctx: CanvasRenderingContext2D, text: string | string[], width: number): string[] {
  const words = typeof text === 'string' ? text.split(/\s+/).filter(Boolean) : text
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const next = line ? `${line} ${w}` : w
    if (line && ctx.measureText(next).width > width) {
      lines.push(line)
      line = w
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

/** A waqf mark, the sajda mark or the ayah's number, written apart in source (أ)'s text: kept on the line of the word
 *  before it (the cards' rule, ../cards/draw.ts wrapText, with ۩ too: al-Alaq 19 would open a line with it). */
const CLINGS = /^[\u06D6-\u06DD\u06E9\u0660-\u0669\u202E\u202C]+$/

/** The ayah's lines that fit `width`, breaking between words only, a mark or the number never at a line's head. */
function wrapAyah(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const words = text.split(/\s+/).filter(Boolean).reduce<string[]>((ws, w) => (ws.length && CLINGS.test(w) ? (ws[ws.length - 1] += ` ${w}`, ws) : (ws.push(w), ws)), [])
  return wrap(ctx, words, width)
}

/** The ayah's face registered and loaded, then (up to two seconds) until the canvas draws `text` in it: added by script,
 *  a face is drawn by a canvas only a moment after it has loaded, and a measure taken before lays the ayah out in the
 *  face after it (its letters then measured the same before a serif and a monospace face, as the test checks). */
async function hafsReady(text: string) {
  await loadHafs()
  // a face after it that fails (a network error) does not stop the wait
  await document.fonts.load(`400 64px ${HAFS}`, text).catch(() => undefined)
  const c = document.createElement('canvas').getContext('2d')
  if (!c) return
  const own = () => {
    c.font = '40px "Cards Hafs", serif'
    const a = c.measureText(text).width
    c.font = '40px "Cards Hafs", monospace'
    return a === c.measureText(text).width
  }
  for (let i = 0; i < 120 && !own(); i++) await new Promise((r) => setTimeout(r, 16))
}

/** The ayah laid out in the Complex's face (add-on 0072-add117, as the cards, add-on 0072-add114): source (أ)'s text as it
 *  is with its number after it, which the face draws in its end-of-ayah ornament; broken between words only, a waqf mark
 *  or the number never at a line's head; its lines never nearer than LINE_GAP of ink (measured column by column, as the
 *  cards), and never nearer than `lh` × the size. The largest size from `from` down to `min` whose ink fits `maxH`
 *  (`fits` false: the smallest, which does not). `up` and `down`: its ink over the first line's middle and under the
 *  last's. The context's baseline is the middle, its direction right to left. */
export function fitAyah(ctx: CanvasRenderingContext2D, text: string, num: string, from: number, min: number, maxW: number, maxH: number, lh: number) {
  const full = `${text.trim()} ${wholeNumber(num, HAFS)}`
  let out = { size: from, font: '', lines: [] as string[], lh: 0, up: 0, down: 0, height: Infinity, fits: false }
  for (let size = from; size >= min; size -= 2) {
    const font = `400 ${size}px ${HAFS}`
    ctx.font = font
    const lines = wrapAyah(ctx, full, maxW)
    let step = size * lh
    for (let i = 0; i + 1 < lines.length; i++) step = Math.max(step, inkSpacing(font, lines[i], lines[i + 1], 'center') + LINE_GAP + 2)
    ctx.font = font
    const up = ctx.measureText(lines[0]).actualBoundingBoxAscent
    const down = ctx.measureText(lines[lines.length - 1]).actualBoundingBoxDescent
    const height = up + (lines.length - 1) * step + down
    out = { size, font, lines, lh: step, up, down, height, fits: height <= maxH }
    if (out.fits) break
  }
  return out
}

/** The ayah's lines from `y` (its ink's top), centred at `cx`; the bottom of its ink. */
function drawAyahLines(ctx: CanvasRenderingContext2D, fit: ReturnType<typeof fitAyah>, cx: number, y: number) {
  ctx.font = fit.font
  fit.lines.forEach((l, i) => ctx.fillText(l, cx, y + fit.up + fit.lh * i))
  return y + fit.height
}

export async function drawAyahImage(input: ImageInput): Promise<HTMLCanvasElement> {
  const W = 1080
  const H = input.shape === 'story' ? 1920 : 1080
  const c = COLORS[input.look]
  try {
    await Promise.all([hafsReady(`${input.text} ${input.ayaLabel}`), document.fonts.load(`700 44px ${NASKH}`, input.suraName), document.fonts.load(`32px ${UI_FONT}`, input.sourceLine), document.fonts.load(`500 34px ${UI_FONT}`, input.refLine)])
  } catch {
    // fonts unavailable: the canvas falls back to the system's
  }
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, c.top)
  g.addColorStop(1, c.bottom)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // The double rule of the frame.
  ctx.strokeStyle = c.line
  ctx.lineWidth = 3
  roundRect(ctx, 40, 40, W - 80, H - 80, 36)
  ctx.stroke()
  ctx.strokeStyle = c.inner
  ctx.lineWidth = 2
  roundRect(ctx, 56, 56, W - 112, H - 112, 26)
  ctx.stroke()

  ctx.direction = 'rtl'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const cx = W / 2
  const footer = H - 150
  const top = input.shape === 'story' ? 260 : 170
  // The sura's title.
  ctx.fillStyle = c.gold
  ctx.font = `700 46px ${NASKH}`
  ctx.fillText(input.suraName, cx, top - 70)

  // The ayah with its number in the face's ornament: the largest size whose ink fits between the title and the reference.
  const maxW = W - 220
  const avail = footer - 120 - top
  const fit = fitAyah(ctx, input.text, input.ayaLabel, input.shape === 'story' ? 96 : 80, 28, maxW, avail, 1.9)
  ctx.fillStyle = c.ink
  const inkBottom = drawAyahLines(ctx, fit, cx, top + (avail - fit.height) / 2)

  // The reference under it (its number now in the ayah's ornament, not in a medallion of its own).
  ctx.fillStyle = c.gold
  ctx.font = `500 34px ${UI_FONT}`
  ctx.fillText(input.refLine, cx, inkBottom + 46)

  // The source line, always.
  ctx.fillStyle = c.muted
  ctx.font = `400 32px ${UI_FONT}`
  ctx.fillText(input.sourceLine, cx, footer)
  drawStoreMark(ctx, input.store, W, H, input.shape === 'story', input.look, footer + 50)
  return canvas
}

export const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'))

// MARK: - «اسم الله لليوم» and «من أقوال السلف» as images (add-on 0072-add10 §3; the content rules of 0072-add9)
// On the same canvas, frame and colours as the ayah's. Only quoted words and their sources go on an image: the name, its
// Quranic evidence from D1 whole (never cut: it shrinks, and with no room the image carries its place alone), or with no
// ayah its HadeethEnc hadith with its grade and takhrij; the salaf saying as its card has it, with «قال» or «يُروى عن»,
// the book, its author and page. Then the Hijri date by Umm al-Qura, the source line, and «مسلم» small. «القراءة»
// (the app's own explanation) never goes on an image. The name of the day is the same for everyone by the Riyadh date,
// so the images of one day match.

/** The welcome painting's shamsa as the widgets carry it (web/ios/App/MuslimWidgets medallion.png, the same file):
 *  660 px square, its light disc of radius about 150 at the centre. */
export const SHAMSA_SRC = '/art/medallion.png'
const SHAMSA_DISC = 150 / 660

export type NameEvidence = { kind: 'ayah'; text: string; ayaLabel: string; refLine: string } | { kind: 'hadith'; text: string; grade: string; attribution: string }
/** «النص بالعربية» in the interface's language, above the quoted Arabic text outside the Arabic interface (add-on
 *  0072-add23 §4.7); its direction is the interface's. */
export type QuoteNote = { text: string; rtl: boolean }
export type NameImageInput = {
  name: string
  /** «هو الله» */
  title: string
  /** «اسمٌ من أسمائه الحسنى كل يوم», small under the title (add-on 0072-add169 §5); none on another name's image. */
  sub?: string
  evidence: NameEvidence
  quoteNote?: QuoteNote | null
  hijri: string
  sourceLine: string
  store: StoreMark
  shape: Shape
  look: Look
}
export type SalafImageInput = {
  /** «من أقوال السلف» */
  title: string
  parts: { text: string; gloss: boolean }[]
  attribution: string
  sourceLine: string
  quoteNote?: QuoteNote | null
  hijri: string
  store: StoreMark
  shape: Shape
  look: Look
}

/** The note in the muted ink, centred at `y`, in its own direction. */
function drawNote(ctx: CanvasRenderingContext2D, note: QuoteNote, cx: number, y: number, story: boolean, muted: string) {
  ctx.save()
  ctx.direction = note.rtl ? 'rtl' : 'ltr'
  ctx.fillStyle = muted
  ctx.font = `400 ${story ? 30 : 24}px ${UI_FONT}`
  ctx.fillText(note.text, cx, y)
  ctx.restore()
}

const SKY = { top: '#1f4a96', mid: '#163a7c', bottom: '#0f2a5e' }

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function ground(ctx: CanvasRenderingContext2D, W: number, H: number, look: Look) {
  const c = COLORS[look]
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, c.top)
  g.addColorStop(1, c.bottom)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = c.line
  ctx.lineWidth = 3
  roundRect(ctx, 40, 40, W - 80, H - 80, 36)
  ctx.stroke()
  ctx.strokeStyle = c.inner
  ctx.lineWidth = 2
  roundRect(ctx, 56, 56, W - 112, H - 112, 26)
  ctx.stroke()
}

/** The shamsa on its lapis, as in the widgets: the picture whole in a square of the painting's sky, a gold rule round it. */
function shamsa(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, cx: number, top: number, size: number, look: Look) {
  const x = cx - size / 2
  ctx.save()
  roundRect(ctx, x, top, size, size, 28)
  ctx.clip()
  const g = ctx.createRadialGradient(cx, top + size * 0.45, 0, cx, top + size * 0.45, size * 0.75)
  g.addColorStop(0, SKY.top)
  g.addColorStop(0.6, SKY.mid)
  g.addColorStop(1, SKY.bottom)
  ctx.fillStyle = g
  ctx.fillRect(x, top, size, size)
  if (img) ctx.drawImage(img, x, top, size, size)
  else {
    ctx.fillStyle = '#f3ead6'
    ctx.beginPath()
    ctx.arc(cx, top + size / 2, size * SHAMSA_DISC, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  ctx.strokeStyle = look === 'day' ? 'rgba(148,113,44,0.75)' : 'rgba(217,184,102,0.75)'
  ctx.lineWidth = 3
  roundRect(ctx, x, top, size, size, 28)
  ctx.stroke()
}

/** The largest size from `from` down to `min` whose wrapped lines fit `maxW` × `maxH`; null when none does. */
export function fitLines(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, from: number, min: number, maxW: number, maxH: number, lh: number) {
  for (let size = from; size >= min; size -= 2) {
    ctx.font = font(size)
    const lines = wrap(ctx, text, maxW)
    if (lines.length * size * lh <= maxH) return { size, lines }
  }
  return null
}

/** The name inside the shamsa's light disc: one line, or two for a pair («القابض الباسط»), in ink. */
function nameInDisc(ctx: CanvasRenderingContext2D, name: string, cx: number, cy: number, r: number) {
  const words = name.split(/\s+/).filter(Boolean)
  const half = Math.ceil(words.length / 2)
  const lines = words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [name]
  const maxW = r * (lines.length > 1 ? 1.5 : 1.62)
  let size = Math.round(r * (lines.length > 1 ? 0.62 : 0.78))
  for (; size > 20; size -= 2) {
    ctx.font = `700 ${size}px ${NASKH}`
    if (lines.every((l) => ctx.measureText(l).width <= maxW)) break
  }
  ctx.fillStyle = '#1b3466'
  ctx.font = `700 ${size}px ${NASKH}`
  const lh = size * 1.25
  lines.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * lh + size * 0.08))
}

export async function drawNameImage(input: NameImageInput): Promise<HTMLCanvasElement> {
  const W = 1080
  const story = input.shape === 'story'
  const H = story ? 1920 : 1080
  const c = COLORS[input.look]
  const ev = input.evidence
  try {
    await Promise.all([
      ev.kind === 'ayah' ? hafsReady(`${ev.text} ${ev.ayaLabel}`) : document.fonts.load(`64px ${NASKH}`, ev.text),
      document.fonts.load(`700 64px ${NASKH}`, input.name),
      document.fonts.load(`32px ${UI_FONT}`, input.sourceLine),
      document.fonts.load(`600 32px ${UI_FONT}`, input.title),
    ])
  } catch {
    // fonts unavailable: the canvas falls back to the system's
  }
  const img = await loadImage(SHAMSA_SRC)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ground(ctx, W, H, input.look)
  ctx.direction = 'rtl'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const cx = W / 2

  // «هو الله» and its line, then the shamsa with the name in it.
  const titleY = story ? 150 : 104
  ctx.fillStyle = c.gold
  ctx.font = `600 ${story ? 46 : 36}px ${UI_FONT}`
  ctx.fillText(input.title, cx, titleY)
  const subH = input.sub ? (story ? 46 : 32) : 0
  if (input.sub) {
    ctx.fillStyle = c.muted
    ctx.font = `500 ${story ? 32 : 24}px ${UI_FONT}`
    ctx.fillText(input.sub, cx, titleY + (story ? 52 : 38))
  }
  const size = story ? 620 : 380
  const top = titleY + (story ? 50 : 32) + subH
  shamsa(ctx, img, cx, top, size, input.look)
  nameInDisc(ctx, input.name, cx, top + size / 2, size * SHAMSA_DISC)

  // The footer: the source line and «مسلم»; the Hijri date above them.
  const footer = H - (story ? 140 : 110)
  ctx.fillStyle = c.muted
  ctx.font = `400 ${story ? 32 : 26}px ${UI_FONT}`
  ctx.fillText(input.sourceLine, cx, footer)
  drawStoreMark(ctx, input.store, W, H, story, input.look, footer + (story ? 48 : 36))
  const hijriY = footer - (story ? 66 : 46)
  ctx.fillStyle = c.ink
  ctx.font = `500 ${story ? 34 : 26}px ${UI_FONT}`
  ctx.fillText(input.hijri, cx, hijriY)

  // The evidence between the shamsa and the date: whole, or its place alone.
  const e = input.evidence
  const refH = e.kind === 'ayah' ? (story ? 120 : 96) : story ? 60 : 50
  const noteH = input.quoteNote ? (story ? 56 : 38) : 0
  if (input.quoteNote) drawNote(ctx, input.quoteNote, cx, top + size + (story ? 60 : 22) + noteH / 2, story, c.muted)
  const areaTop = top + size + (story ? 60 : 22) + noteH
  const areaH = hijriY - (story ? 60 : 36) - refH - areaTop
  const maxW = W - 220
  if (e.kind === 'ayah') {
    // The ayah in the Complex's face with its number in its ornament (add-on 0072-add117), then its place; with no
    // room, its place alone, where it stood.
    const fit = fitAyah(ctx, e.text, e.ayaLabel, story ? 72 : 52, story ? 40 : 28, maxW, areaH, 1.85)
    ctx.fillStyle = c.ink
    const refY = fit.fits ? drawAyahLines(ctx, fit, cx, areaTop + (areaH - fit.height) / 2) + (story ? 46 : 40) : areaTop + areaH / 2 + (story ? 92 : 80)
    ctx.fillStyle = c.gold
    ctx.font = `500 ${story ? 34 : 28}px ${UI_FONT}`
    ctx.fillText(e.refLine, cx, refY)
  } else {
    const fit = fitLines(ctx, e.text, (s) => `${s}px ${NASKH}`, story ? 72 : 52, story ? 40 : 28, maxW, areaH, 1.85)
    let y: number
    if (fit) {
      const lh = fit.size * 1.85
      y = areaTop + (areaH - fit.lines.length * lh) / 2
      ctx.fillStyle = c.ink
      ctx.font = `${fit.size}px ${NASKH}`
      fit.lines.forEach((l, i) => ctx.fillText(l, cx, y + lh * (i + 0.5)))
      y += fit.lines.length * lh + 8
    } else y = areaTop + areaH / 2
    ctx.fillStyle = c.gold
    ctx.font = `600 ${story ? 32 : 26}px ${UI_FONT}`
    // apart by the app's rule: the image is Arabic, and a «·» beside Arabic-Indic digits reads as a zero (add-on 0072-add23 §4.4)
    ctx.fillText(joinOf(e.grade, e.attribution), cx, y + 28)
  }
  return canvas
}

/** Words with their ink, wrapped between words only (the text itself is never altered). */
function wrapRuns(ctx: CanvasRenderingContext2D, parts: { text: string; gloss: boolean }[], width: number) {
  const words = parts.flatMap((p) =>
    p.text
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => ({ w, gloss: p.gloss })),
  )
  const space = ctx.measureText(' ').width
  const lines: { words: typeof words; width: number }[] = []
  let cur: typeof words = []
  let cw = 0
  for (const x of words) {
    const ww = ctx.measureText(x.w).width
    const next = cur.length ? cw + space + ww : ww
    if (cur.length && next > width) {
      lines.push({ words: cur, width: cw })
      cur = [x]
      cw = ww
    } else {
      cur.push(x)
      cw = next
    }
  }
  if (cur.length) lines.push({ words: cur, width: cw })
  return { lines, space }
}

export async function drawSalafImage(input: SalafImageInput): Promise<HTMLCanvasElement> {
  const W = 1080
  const story = input.shape === 'story'
  const H = story ? 1920 : 1080
  const c = COLORS[input.look]
  const text = input.parts.map((p) => p.text).join('')
  try {
    await Promise.all([document.fonts.load(`64px ${NASKH}`, text), document.fonts.load(`700 44px ${NASKH}`, input.title), document.fonts.load(`32px ${UI_FONT}`, input.sourceLine), document.fonts.load(`600 32px ${UI_FONT}`, input.attribution)])
  } catch {
    // fonts unavailable: the canvas falls back to the system's
  }
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ground(ctx, W, H, input.look)
  ctx.direction = 'rtl'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const cx = W / 2

  // The title, and an eight-pointed star between two rules under it (flat lines, CLAUDE.md §8).
  const titleY = story ? 230 : 130
  ctx.fillStyle = c.gold
  ctx.font = `700 ${story ? 58 : 48}px ${NASKH}`
  ctx.fillText(input.title, cx, titleY)
  const starY = titleY + (story ? 82 : 62)
  ctx.strokeStyle = c.gold
  ctx.lineWidth = 2.5
  for (const rot of [0, Math.PI / 4]) {
    ctx.save()
    ctx.translate(cx, starY)
    ctx.rotate(rot)
    ctx.strokeRect(-15, -15, 30, 30)
    ctx.restore()
  }
  ctx.beginPath()
  ctx.moveTo(cx - 200, starY)
  ctx.lineTo(cx - 40, starY)
  ctx.moveTo(cx + 40, starY)
  ctx.lineTo(cx + 200, starY)
  ctx.stroke()

  const footer = H - (story ? 140 : 110)
  drawStoreMark(ctx, input.store, W, H, story, input.look, footer + (story ? 48 : 36))
  ctx.fillStyle = c.ink
  ctx.font = `500 ${story ? 32 : 26}px ${UI_FONT}`
  ctx.fillText(input.hijri, cx, footer)

  // The saying, as large as fits, then «قال فلان» and the book with its author and page.
  const maxW = W - 220
  ctx.font = `400 ${story ? 32 : 26}px ${UI_FONT}`
  // On the square its last lines come down beside the QR code: they keep clear of it.
  const qr = storeQrBox(H, story)
  const src = wrap(ctx, input.sourceLine, story ? maxW : W - 2 * (qr.x + qr.size + 24))
  const srcLh = story ? 46 : 36
  const tail = (story ? 110 : 80) + src.length * srcLh
  const noteH = input.quoteNote ? (story ? 56 : 38) : 0
  if (input.quoteNote) drawNote(ctx, input.quoteNote, cx, starY + (story ? 90 : 46) + noteH / 2, story, c.muted)
  const areaTop = starY + (story ? 90 : 46) + noteH
  const areaH = footer - (story ? 80 : 50) - tail - areaTop
  let size = story ? 78 : 60
  let laid = wrapRuns(ctx, input.parts, maxW)
  for (; size >= 30; size -= 2) {
    ctx.font = `${size}px ${NASKH}`
    laid = wrapRuns(ctx, input.parts, maxW)
    if (laid.lines.length * size * 1.85 <= areaH) break
  }
  const lh = size * 1.85
  let y = areaTop + Math.max(0, (areaH - laid.lines.length * lh) / 2)
  ctx.font = `${size}px ${NASKH}`
  ctx.textAlign = 'right'
  for (const line of laid.lines) {
    let x = cx + line.width / 2
    for (const w of line.words) {
      ctx.fillStyle = w.gloss ? c.muted : c.ink
      ctx.fillText(w.w, x, y + lh / 2)
      x -= ctx.measureText(w.w).width + laid.space
    }
    y += lh
  }
  ctx.textAlign = 'center'
  ctx.fillStyle = c.gold
  ctx.font = `600 ${story ? 40 : 32}px ${UI_FONT}`
  ctx.fillText(input.attribution, cx, y + (story ? 50 : 36))
  ctx.fillStyle = c.muted
  ctx.font = `400 ${story ? 32 : 26}px ${UI_FONT}`
  src.forEach((l, i) => ctx.fillText(l, cx, y + (story ? 116 : 84) + i * srcLh))
  return canvas
}

// MARK: - The foot: the app's line and the QR code of its store page (add-on 0072-add26 §3)
// The line where «مسلم» stood, centred, in a muted gold, in the interface's language and direction (store-mark.ts); the
// code in the lower left corner inside the frame, clear of the text and the shamsa. By day the code is gold on the
// paper; by night gold paper with the night's ink, so it is always dark on light, as every phone's camera reads it.
// A version-4 code (33 modules) at correction M for the site's /get (store-mark.ts qrTarget); 5 px a module on the
// story, 4 on the square; its quiet zone the paper itself (at least 4 modules on every side).

const QR_GOLD = { day: { line: 'rgba(148,113,44,0.85)', dark: '#94712c', light: null }, night: { line: 'rgba(217,184,102,0.85)', dark: '#0f1f45', light: '#cfb06a' } } as const

/** The QR code's square on the image: its corner, its size and its module. */
export function storeQrBox(H: number, story: boolean, modules = 33) {
  const m = story ? 5 : 4
  const size = modules * m
  return { x: 92, y: H - 92 - size, size, m }
}

export { qrModules }

export function drawStoreMark(ctx: CanvasRenderingContext2D, mark: StoreMark, W: number, H: number, story: boolean, look: Look, lineY: number) {
  const g = QR_GOLD[look]
  ctx.save()
  ctx.direction = mark.rtl ? 'rtl' : 'ltr'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = g.line
  ctx.font = `400 ${story ? 28 : 22}px ${UI_FONT}`
  ctx.fillText(mark.line, W / 2, lineY)
  const box = storeQrBox(H, story, qrModules(mark.url).length)
  drawQr(ctx, mark.url, { x: box.x, y: box.y, module: box.m, dark: g.dark, light: g.light })
  ctx.restore()
}
