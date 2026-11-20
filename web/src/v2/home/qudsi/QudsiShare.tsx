// «الحديث القدسي لليوم» as an image to share (add-on 0072-add223 «AyahShare», add-on 0072-add225 §1; the board's share
// image in relay/w1/home-design/AyahShare.dc.html, drawn at 400 × 500, here at its size, 1080 × 1350): the widget's
// later-page header (the lapis with its stars, seed 23, off the middle 60 %; the title in Amiri, «حديث N من M» under it),
// the gold band, the paper with its inset gold frame, the hadith whole as stored, its grade badge and takhrij in words,
// and outside Arabic HadeethEnc's own translation of it under the Arabic; signed with the word «مسلم» alone (Talal,
// 17 November), no app icon and no book (add-on 0072-add225). The texts are drawn as they are; a long hadith is drawn
// smaller, never cut.
import { useCallback, useEffect, useState } from 'react'
import { Sheet } from '../../../components/Sheet'
import { useI18n } from '../../../i18n'
import { isNative } from '../../../native/platform'
import { shareImage } from '../../../native/share'
import { placeStars, starPath, STAR_GOLD, STAR_HEART, STAR_HEART_RATIO } from '../../daily/names/sky-stars'
import { useReadingStrings } from '../../reading/ui'

export const QUDSI_IMAGE = { w: 1080, h: 1350 } as const
const K = QUDSI_IMAGE.w / 400
const NASKH = '"Amiri Arabic", "Amiri", serif'
const UI = '"Noto Sans Bengali", "Noto Sans Devanagari", "IBM Plex Sans Arabic", system-ui, sans-serif'

export type QudsiImageInput = { title: string; count: string; text: string; grade: string; takhrij: string; tr: { text: string; lang: string; rtl: boolean } | null; sign: string; rtl: boolean }

const img = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => ok(null)
    i.src = src
  })

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${w}` : w
      if (line && ctx.measureText(next).width > width) {
        out.push(line)
        line = w
      } else line = next
    }
    if (line) out.push(line)
  }
  return out
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export async function drawQudsiImage(q: QudsiImageInput): Promise<HTMLCanvasElement> {
  const { w: W, h: H } = QUDSI_IMAGE
  await Promise.all([
    document.fonts?.load(`700 ${26 * K}px ${NASKH}`, q.title),
    document.fonts?.load(`400 ${16 * K}px ${NASKH}`, q.text),
    document.fonts?.load(`600 ${13 * K}px ${UI}`, q.count),
  ]).catch(() => undefined)
  const [paper, lapis] = await Promise.all([img('/art/paper.png'), img('/art/sky-lapis.png')])
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  // the paper
  ctx.fillStyle = '#f1e6cc'
  ctx.fillRect(0, 0, W, H)
  if (paper) {
    const t = 320 * K
    for (let y = 0; y < H; y += t) for (let x = 0; x < W; x += t) ctx.drawImage(paper, x, y, t, t)
  }
  // the sky: the painting's lapis as cover, its stars, the title and its line
  const skyH = 96 * K
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, W, skyH)
  ctx.clip()
  ctx.fillStyle = '#1a2e55'
  ctx.fillRect(0, 0, W, skyH)
  if (lapis) {
    const s = Math.max(W / lapis.width, skyH / lapis.height)
    ctx.drawImage(lapis, (W - lapis.width * s) / 2, (skyH - lapis.height * s) / 2, lapis.width * s, lapis.height * s)
  }
  const stars = placeStars(W, skyH, K * (400 / 380), [{ x: 0.2, y: 0, w: 0.6, h: 1 }], 23)
  ctx.fillStyle = STAR_GOLD
  ctx.fill(new Path2D(stars.map(starPath).join('')))
  ctx.fillStyle = STAR_HEART
  for (const s of stars) {
    ctx.beginPath()
    ctx.arc(s.x, s.y, s.r * STAR_HEART_RATIO, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.direction = q.rtl ? 'rtl' : 'ltr'
  ctx.fillStyle = '#f3ead6'
  ctx.font = `700 ${26 * K}px ${NASKH}`
  ctx.fillText(q.title, W / 2, skyH * 0.42, W * 0.6)
  ctx.fillStyle = '#e2c27c'
  ctx.font = `600 ${12.5 * K}px ${UI}`
  ctx.fillText(q.count, W / 2, skyH * 0.74, W * 0.6)
  // the gold band
  const g = ctx.createLinearGradient(0, 0, W, 0)
  g.addColorStop(0, '#a77f33')
  g.addColorStop(0.5, '#f0d58f')
  g.addColorStop(1, '#a77f33')
  ctx.fillStyle = g
  ctx.fillRect(0, skyH, W, 3 * K)

  // the text, then the grade and the takhrij, then the translation: the largest size that leaves room for the signature
  const pad = 24 * K
  const maxW = W - 2 * pad
  const top = skyH + 3 * K + 14 * K
  const bottom = H - 56 * K
  let size = 16.5 * K
  let lines: string[] = []
  let trLines: string[] = []
  let trSize = 13 * K
  const measure = () => {
    ctx.font = `400 ${size}px ${NASKH}`
    ctx.direction = 'rtl'
    lines = wrap(ctx, q.text, maxW)
    trSize = size * 0.82
    ctx.font = `400 ${trSize}px ${UI}`
    trLines = q.tr ? wrap(ctx, q.tr.text, maxW) : []
    return lines.length * size * 1.85 + 44 * K + (trLines.length ? 10 * K + trLines.length * trSize * 1.6 : 0)
  }
  // the largest size at which the text, its grade and the translation all fit above the signature (a long hadith smaller)
  while (size > 6 * K && top + measure() > bottom) size -= 0.25 * K
  let y = top
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#2b2113'
  ctx.font = `400 ${size}px ${NASKH}`
  ctx.direction = 'rtl'
  ctx.textAlign = 'right'
  for (const l of lines) {
    ctx.fillText(l, W - pad, y + (size * 1.85) / 2)
    y += size * 1.85
  }
  // the grade badge and the takhrij, at the reading's start
  y += 10 * K
  ctx.font = `600 ${13 * K}px ${UI}`
  const bw = ctx.measureText(q.grade).width + 22 * K
  const bh = 26 * K
  const bx = W - pad - bw
  round(ctx, bx, y, bw, bh, bh / 2)
  ctx.fillStyle = '#dcefe3'
  ctx.fill()
  ctx.strokeStyle = '#a9d4b8'
  ctx.lineWidth = K
  ctx.stroke()
  ctx.fillStyle = '#2f6b4a'
  ctx.textAlign = 'center'
  ctx.fillText(q.grade, bx + bw / 2, y + bh / 2)
  ctx.font = `400 ${12.5 * K}px ${UI}`
  ctx.fillStyle = '#5f5242'
  ctx.textAlign = 'right'
  ctx.fillText(q.takhrij, bx - 8 * K, y + bh / 2)
  y += bh + 8 * K
  if (q.tr && trLines.length) {
    y += 6 * K
    ctx.font = `400 ${trSize}px ${UI}`
    ctx.fillStyle = '#2a1e14'
    ctx.direction = q.tr.rtl ? 'rtl' : 'ltr'
    ctx.textAlign = q.tr.rtl ? 'right' : 'left'
    for (const l of trLines) {
      ctx.fillText(l, q.tr.rtl ? W - pad : pad, y + (trSize * 1.6) / 2)
      y += trSize * 1.6
    }
  }
  // «مسلم» alone at the foot
  ctx.direction = 'rtl'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#1b3466'
  ctx.font = `700 ${21 * K}px ${NASKH}`
  ctx.fillText(q.sign, W / 2, H - 28 * K)
  // the inset frame over everything
  ctx.strokeStyle = 'rgba(167,127,51,.6)'
  ctx.lineWidth = K
  round(ctx, 7 * K, 7 * K, W - 14 * K, H - 14 * K, 16 * K)
  ctx.stroke()
  return c
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('no image'))), 'image/png'))

/** The sheet with the image, «شارك» and «احفظ» (the reading's own words). */
/** `text`: what goes with the image (./api.ts qudsiShareText: the hadith, its takhrij and grade, the translation, and
 *  HadeethEnc's name and link where it has the hadith; decision 256(ج)). */
export function QudsiShareSheet({ open, onClose, input, title, fileBase, text }: { open: boolean; onClose: () => void; input: QudsiImageInput; title: string; fileBase: string; text?: string }) {
  const { t } = useI18n()
  const r = useReadingStrings()
  const [got, setGot] = useState<{ url: string; canvas: HTMLCanvasElement } | null>(null)
  const key = JSON.stringify(input)
  useEffect(() => {
    if (!open) return
    let alive = true
    void drawQudsiImage(JSON.parse(key) as QudsiImageInput).then((canvas) => alive && setGot({ url: canvas.toDataURL('image/png'), canvas }))
    return () => {
      alive = false
    }
  }, [open, key])
  const fileName = `${fileBase}.png`
  const save = useCallback(async () => {
    if (!got) return
    const blob = await toBlob(got.canvas)
    if (isNative()) return void (await shareImage(blob, fileName, title, text).catch(() => 'none'))
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
  }, [got, fileName, title, text])
  const share = async () => {
    if (!got) return
    try {
      if ((await shareImage(await toBlob(got.canvas), fileName, title, text)) === 'shared') return
    } catch {
      // handed over by download instead
    }
    await save()
  }
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {got ? (
        <img className="rd-share-preview" src={got.url} alt={title} data-testid="qudsi-share-image" style={{ aspectRatio: '4 / 5' }} />
      ) : (
        <p className="small" role="status">
          {t.readerLoading}
        </p>
      )}
      <div className="rd-share-buttons">
        <button type="button" className="rd-primary" onClick={share} disabled={!got}>
          {r.shareImage}
        </button>
        <button type="button" className="rd-secondary" onClick={save} disabled={!got}>
          {r.saveImage}
        </button>
      </div>
    </Sheet>
  )
}
