// «جدول مواقيت الشهر» as an image to share (scope-1.3.2 row 2.5): the month's table drawn on a canvas 1080 wide, as
// long as its days need, in the share images' day paper and ink (web/src/v2/reading/share-image.ts): the Gregorian
// month, the Hijri months it spans, the place and the method, the days with their six times, the table's note, and at
// the foot the app's line and the QR code of its store page (drawStoreMark), as on every share image. Flat fills and
// lines only. Everything is drawn on the device: it works with no network.
import { drawStoreMark, storeQrBox, qrModules } from '../../reading/share-image'
import type { StoreMark } from '../../reading/store-mark'

export type MonthImageInput = {
  rtl: boolean
  title: string
  hijri: string
  placeLine: string
  /** The column heads, in reading order: date, Hijri, then the six; two lines where one is parted by a line break. */
  heads: string[]
  /** Each day's cells in the same order. */
  rows: string[][]
  note: string
  store: StoreMark
}

const C = { top: '#f6efdd', bottom: '#efe4c8', ink: '#1b3466', gold: '#94712c', muted: '#6b5d48', line: 'rgba(148,113,44,0.75)', inner: 'rgba(148,113,44,0.35)', band: 'rgba(27,52,102,0.05)' }
const UI_FONT = '"Noto Sans Bengali", "Noto Sans Devanagari", "IBM Plex Sans Arabic", system-ui, sans-serif'
const W = 1080
const PAD = 72
const ROW = 50
const HEAD_Y = 300

/** `text` at `size` or smaller until it fits `maxW` (never under 60% of it); the font set on the context. */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number) {
  let s = size
  for (; s > size * 0.6; s -= 1) {
    ctx.font = `${weight} ${s}px ${UI_FONT}`
    if (ctx.measureText(text).width <= maxW) break
  }
  ctx.font = `${weight} ${s}px ${UI_FONT}`
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${w}` : w
    if (line && ctx.measureText(next).width > width) {
      lines.push(line)
      line = w
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

/** The columns' widths, date and Hijri first, then the six equal. */
export function columns(n = 8) {
  const inner = W - 2 * PAD
  const date = 196
  const hijri = 176
  const time = (inner - date - hijri) / (n - 2)
  return [date, hijri, ...Array.from({ length: n - 2 }, () => time)]
}

export async function drawMonthImage(input: MonthImageInput): Promise<HTMLCanvasElement> {
  try {
    await Promise.all([document.fonts.load(`700 52px ${UI_FONT}`, input.title), document.fonts.load(`400 30px ${UI_FONT}`, input.rows.flat().join(' '))])
  } catch {
    // fonts unavailable: the canvas falls back to the system's
  }
  const measure = document.createElement('canvas').getContext('2d')!
  measure.font = `400 26px ${UI_FONT}`
  const noteLines = wrap(measure, input.note, W - 2 * PAD)
  const qr = storeQrBox(0, false, qrModules(input.store.url).length).size
  const tableEnd = HEAD_Y + ROW * 1.3 + input.rows.length * ROW
  const H = Math.round(tableEnd + 40 + noteLines.length * 38 + 92 + qr + 40)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, C.top)
  g.addColorStop(1, C.bottom)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // The double rule of the frame, as the other share images.
  ctx.strokeStyle = C.line
  ctx.lineWidth = 3
  ctx.strokeRect(28, 28, W - 56, H - 56)
  ctx.strokeStyle = C.inner
  ctx.lineWidth = 1.5
  ctx.strokeRect(42, 42, W - 84, H - 84)

  ctx.direction = input.rtl ? 'rtl' : 'ltr'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const cx = W / 2
  ctx.fillStyle = C.ink
  fit(ctx, input.title, 700, 52, W - 2 * PAD)
  ctx.fillText(input.title, cx, 120)
  if (input.hijri) {
    ctx.fillStyle = C.gold
    fit(ctx, input.hijri, 500, 36, W - 2 * PAD)
    ctx.fillText(input.hijri, cx, 186)
  }
  ctx.fillStyle = C.muted
  fit(ctx, input.placeLine, 400, 30, W - 2 * PAD)
  ctx.fillText(input.placeLine, cx, 240)

  // The columns from the reading side: right to left in Arabic and Urdu.
  const widths = columns(input.heads.length)
  const centres: number[] = []
  let x = input.rtl ? W - PAD : PAD
  for (const w of widths) {
    centres.push(input.rtl ? x - w / 2 : x + w / 2)
    x += input.rtl ? -w : w
  }
  const headH = ROW * 1.3
  ctx.fillStyle = C.gold
  input.heads.forEach((h, i) => {
    const [a, b] = h.split('\n')
    fit(ctx, a, 600, 26, widths[i] - 10)
    ctx.fillText(a, centres[i], HEAD_Y + headH / 2 - (b ? 13 : 0))
    if (!b) return
    fit(ctx, b, 500, 21, widths[i] - 8)
    ctx.fillText(b, centres[i], HEAD_Y + headH / 2 + 16)
  })
  ctx.strokeStyle = C.line
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(PAD, HEAD_Y + headH)
  ctx.lineTo(W - PAD, HEAD_Y + headH)
  ctx.stroke()
  input.rows.forEach((r, j) => {
    const y = HEAD_Y + headH + j * ROW
    if (j % 2 === 1) {
      ctx.fillStyle = C.band
      ctx.fillRect(PAD, y, W - 2 * PAD, ROW)
    }
    ctx.fillStyle = C.ink
    r.forEach((cell, i) => {
      fit(ctx, cell, i === 0 ? 600 : 400, i < 2 ? 26 : 28, widths[i] - 10)
      ctx.fillText(cell, centres[i], y + ROW / 2)
    })
  })
  ctx.strokeStyle = C.inner
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(PAD, tableEnd)
  ctx.lineTo(W - PAD, tableEnd)
  ctx.stroke()

  ctx.fillStyle = C.muted
  ctx.font = `400 26px ${UI_FONT}`
  noteLines.forEach((l, i) => ctx.fillText(l, cx, tableEnd + 40 + i * 38))
  drawStoreMark(ctx, input.store, W, H, false, 'day', H - 92 - qr / 2)
  return canvas
}
