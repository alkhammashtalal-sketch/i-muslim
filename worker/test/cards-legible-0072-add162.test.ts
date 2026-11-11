// Add-on 0072-add162 §1–§2: every card legible, and no limit to the cards.
//   - every text of every card, in every design (STYLES), every kind of set (an ayah, a long hadith, a name, a saying of
//     the Salaf, a lesson, an answer of «اسأل», with their covers and closing cards), at the three sizes and in ar, en,
//     ur, bn and ru, is drawn at its role's least size or larger: the body 16 pt, the source lines 12 pt, the number,
//     the headings and the app's name 11 pt, on a 390-pt screen (45, 34 and 31 px of the 1080 px card,
//     web/src/v2/cards/legible.ts);
//   - in the three first designs every text is 4.5:1 at the least on every ground it can lie on (the seven drawn from
//     the art are measured on their pixels by web/e2e/v2-0072-cards-158.spec.ts, r3's method);
//   - on the story no text lies in the apps' bands (Meta 14% / 35% / 6%, Snap 150 / 330 px; legible.ts STORY_SAFE);
//   - a choice of 45 cards is made as 3 posts, each its cover and closing card, nothing dropped; no section is left out
//     by default.
// The cards are drawn by draw.ts itself on a canvas that records what it writes (each line's face, size, colour and
// place) and measures a letter by its kind (an Arabic letter half a size, a mark none): the layout is near the real
// one, the sizes and colours are exactly draw.ts's.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { beforeAll, describe, expect, it } from 'vitest'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'
import type { Block, Deck, Page, Section, Shape, Style, Tone } from '../../web/src/v2/cards/model'

// MARK: - A canvas that records

type Rec = { text: string; font: string; px: number; fill: string; alpha: number; x: number; y: number; align: string; baseline: string; w: number }
const MARK = /[ؐ-ًؚ-ٰٟۖ-ۭ̀-়ͯ-ৗঁ-ঃऀ-ःऺ-ॏ‌‍]/
function advance(t: string, px: number): number {
  let w = 0
  for (const ch of t) {
    if (MARK.test(ch)) continue
    const c = ch.codePointAt(0)!
    w += px * (ch === ' ' ? 0.25 : c >= 0x3000 ? 1 : c >= 0x0980 && c <= 0x09ff ? 0.6 : c >= 0x0600 && c <= 0x06ff ? 0.42 : c >= 0xfb50 ? 0.42 : 0.5)
  }
  return w
}
const pxOf = (font: string) => parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '10')

let zero = new Uint8ClampedArray(0)
class FakeCtx {
  canvas: FakeCanvas
  font = '10px sans-serif'
  fillStyle: unknown = '#000000'
  strokeStyle: unknown = '#000000'
  globalAlpha = 1
  textAlign = 'start'
  textBaseline = 'alphabetic'
  direction = 'ltr'
  lineWidth = 1
  lineCap = 'butt'
  lineJoin = 'miter'
  miterLimit = 10
  lineDashOffset = 0
  globalCompositeOperation = 'source-over'
  shadowBlur = 0
  shadowColor = 'rgba(0,0,0,0)'
  shadowOffsetX = 0
  shadowOffsetY = 0
  imageSmoothingEnabled = true
  imageSmoothingQuality = 'low'
  filter = 'none'
  m = [1, 0, 0, 1, 0, 0]
  stack: Record<string, unknown>[] = []
  constructor(c: FakeCanvas) {
    this.canvas = c
  }
  save() {
    this.stack.push({ font: this.font, fillStyle: this.fillStyle, globalAlpha: this.globalAlpha, textAlign: this.textAlign, textBaseline: this.textBaseline, direction: this.direction, m: [...this.m] })
  }
  restore() {
    const s = this.stack.pop()
    if (s) Object.assign(this, s)
  }
  translate(x: number, y: number) {
    this.m[4] += this.m[0] * x + this.m[2] * y
    this.m[5] += this.m[1] * x + this.m[3] * y
  }
  scale(x: number, y: number) {
    this.m[0] *= x
    this.m[1] *= x
    this.m[2] *= y
    this.m[3] *= y
  }
  setTransform(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) {
    this.m = [a, b, c, d, e, f]
  }
  resetTransform() {
    this.m = [1, 0, 0, 1, 0, 0]
  }
  measureText(t: string) {
    const px = pxOf(this.font)
    const width = advance(t, px)
    const al = this.textAlign === 'center' ? width / 2 : this.textAlign === 'right' || (this.textAlign === 'start' && this.direction === 'rtl') || (this.textAlign === 'end' && this.direction === 'ltr') ? width : 0
    return { width, actualBoundingBoxAscent: px * 0.8, actualBoundingBoxDescent: px * 0.4, actualBoundingBoxLeft: al, actualBoundingBoxRight: width - al }
  }
  fillText(t: string, x: number, y: number) {
    const px = pxOf(this.font) * Math.abs(this.m[3])
    this.canvas.recs.push({ text: t, font: this.font, px, fill: String(this.fillStyle), alpha: this.globalAlpha, x: this.m[0] * x + this.m[4], y: this.m[3] * y + this.m[5], align: this.textAlign === 'start' ? (this.direction === 'rtl' ? 'right' : 'left') : this.textAlign, baseline: this.textBaseline, w: advance(t, px) })
  }
  getImageData(_x: number, _y: number, w: number, h: number) {
    const n = Math.max(0, Math.ceil(w) * Math.ceil(h) * 4)
    if (zero.length < n) zero = new Uint8ClampedArray(n)
    return { data: zero, width: w, height: h }
  }
  createImageData(w: number, h: number) {
    return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }
  }
  getLineDash() {
    return []
  }
  isPointInPath() {
    return false
  }
}
const noop = () => undefined
const gradient = () => ({ addColorStop: noop })
function ctxOf(c: FakeCanvas): CanvasRenderingContext2D {
  const real = new FakeCtx(c)
  return new Proxy(real, {
    get(t, k) {
      if (k in t) {
        const v = (t as unknown as Record<string | symbol, unknown>)[k]
        return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v
      }
      if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createConicGradient' || k === 'createPattern') return gradient
      return noop
    },
    set(t, k, v) {
      ;(t as unknown as Record<string | symbol, unknown>)[k] = v
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}
class FakeCanvas {
  width = 300
  height = 150
  dataset: Record<string, string> = {}
  recs: Rec[] = []
  private ctx: CanvasRenderingContext2D | null = null
  getContext() {
    return (this.ctx ??= ctxOf(this))
  }
  toBlob(cb: (b: Blob | null) => void) {
    cb(null)
  }
  toDataURL() {
    return 'data:,'
  }
}
class FakeImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  set src(_v: string) {
    queueMicrotask(() => this.onerror?.())
  }
}
const g = globalThis as Record<string, unknown>
g.document = {
  createElement: (tag: string) => (tag === 'canvas' ? new FakeCanvas() : {}),
  fonts: { load: async () => [], add: noop, addEventListener: noop },
  documentElement: { dir: 'rtl' },
}
g.Image = FakeImage
g.Path2D = class {}

// MARK: - The modules, after the canvas

type Draw = typeof import('../../web/src/v2/cards/draw')
type Model = typeof import('../../web/src/v2/cards/model')
type Legible = typeof import('../../web/src/v2/cards/legible')
let draw: Draw
let model: Model
let L: Legible
let salafDeck: typeof import('../../web/src/v2/cards/decks').salafDeck
let hadithDeck: typeof import('../../web/src/v2/cards/decks').hadithDeck
beforeAll(async () => {
  draw = await import('../../web/src/v2/cards/draw')
  model = await import('../../web/src/v2/cards/model')
  L = await import('../../web/src/v2/cards/legible')
  ;({ salafDeck, hadithDeck } = await import('../../web/src/v2/cards/decks'))
})

// MARK: - The sets

const ROOT = path.resolve(import.meta.dirname, '../..')
const LANGS = ['ar', 'en', 'ur', 'bn', 'ru'] as const
type L5 = (typeof LANGS)[number]
const DIR: Record<L5, 'rtl' | 'ltr'> = { ar: 'rtl', en: 'ltr', ur: 'rtl', bn: 'ltr', ru: 'ltr' }
/** The interface's short words a set carries, per language (stand-ins of the screens' own: these tests read sizes). */
const W: Record<L5, { note: string | null; heading: string; source: string; explain: string; title: string; kicker: string }> = {
  ar: { note: null, heading: 'الآية', source: 'المصدر', explain: 'شرح أعدّه التطبيق من النصوص أعلاه، وقد يخطئ.', title: 'ماذا تفعل', kicker: 'آية اليوم' },
  en: { note: 'Text in Arabic', heading: 'The ayah', source: 'Source', explain: 'The app wrote this explanation from the texts above. It may be wrong. Read the source.', title: 'What to do', kicker: 'Ayah of the day' },
  ur: { note: 'عربی متن', heading: 'آیت', source: 'ماخذ', explain: 'یہ وضاحت ایپ نے اوپر کے متون سے لکھی ہے، اس میں غلطی ہو سکتی ہے۔ ماخذ دیکھیں۔', title: 'کیا کریں', kicker: 'آج کی آیت' },
  bn: { note: 'আরবি পাঠ', heading: 'আয়াত', source: 'উৎস', explain: 'এই ব্যাখ্যাটি অ্যাপ উপরের পাঠগুলো থেকে লিখেছে। এতে ভুল থাকতে পারে। উৎস পড়ুন।', title: 'কী করবেন', kicker: 'আজকের আয়াত' },
  ru: { note: 'Текст на арабском', heading: 'Аят', source: 'Источник', explain: 'Это пояснение приложение составило из текстов выше. Оно может ошибаться. Читайте источник.', title: 'Что делать', kicker: 'Аят дня' },
}
// Source (أ)'s text of al-Baqara 255, as D1 has it.
const KURSI =
  'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ'
/** A stand-in for a text of the app's or a source's of a given length, in the language's script (the tests measure
 *  sizes and places, not words): sentences of plain words. */
const prose = (lang: string, n: number) => {
  const s = lang === 'ar' || lang === 'ur' ? 'هذه جملة من كلمات بسيطة لقياس الحجم، وفيها فاصلة ثم تتم. ' : lang === 'bn' ? 'এটি আকার মাপার জন্য সহজ শব্দের একটি বাক্য, এতে একটি কমা আছে। ' : lang === 'ru' ? 'Это предложение из простых слов для измерения размера, с запятой. ' : 'This is a sentence of plain words to measure the size, with a comma in it. '
  return s.repeat(Math.ceil(n / s.length)).slice(0, n).replace(/\s*\S*$/, '.')
}
const meaningOf = (lang: L5) => ({ text: prose(lang === 'ar' ? 'en' : lang, 420), lang: lang === 'ar' ? 'en' : lang, dir: lang === 'ur' ? ('rtl' as const) : ('ltr' as const), by: 'QuranEnc — Translator, v1.0.0' })
const deckBase = (lang: L5, title: string, tone: Tone, sections: Section[], extra: Partial<Deck> = {}): Deck => ({ title, lang, dir: DIR[lang], quoteNote: W[lang].note, sections, tone, fileBase: 't', kicker: W[lang].kicker, ...extra })
const ayahBlock = (lang: L5): Block => ({ kind: 'ayah', text: KURSI, num: '٢٥٥', ref: 'سورة البقرة ✦ ٢٥٥', source: 'نص المصحف ✦ المصحف الإلكتروني', meaning: lang === 'ar' ? null : meaningOf(lang) })
const arQuote = (n: number, by?: string): Block => ({ kind: 'quote', text: prose('ar', n), lang: 'ar', dir: 'rtl', by, source: 'تفسير السعدي ✦ ص ٩٥' })
const explain = (lang: L5, n: number): Block => ({ kind: 'explain', title: W[lang].title, text: prose(lang, n), lang, dir: DIR[lang], note: W[lang].explain })

function hadithRows(lang: L5) {
  if (!HAS_HADITH) return null
  const rows = hadithLinesOf(['10108']).map((l) => JSON.parse(l) as Record<string, unknown>)
  const as = (r: Record<string, unknown> | undefined) =>
    r && { id: String(r.id), lang: String(r.lang), title: (r.title as string) ?? null, text: String(r.hadeeth), intro: null, attribution: (r.attribution as string) ?? null, grade: (r.grade as string) ?? null, explanation: (r.explanation as string) ?? null, hints: ((r.hints as string[]) ?? []).filter((h) => h.trim()), words: [], reference: null, categories: [], class: null, tier: null, version: (r.version as string) ?? null, mawquf: false, url: '' }
  const ar = as(rows.find((r) => r.lang === 'ar'))
  const tr = as(rows.find((r) => r.lang === lang && lang !== 'ar'))
  return ar ? { ar, ...(tr ? { tr } : {}) } : null
}

const KINDS = ['ayah', 'hadith', 'name', 'salaf', 'lesson', 'answer'] as const
type Kind = (typeof KINDS)[number]
function deckOf(kind: Kind, lang: L5): Deck {
  if (kind === 'ayah') return deckBase(lang, 'سورة البقرة ✦ ٢٥٥', 'ayah', [{ id: 'ayah', label: W[lang].heading, heading: W[lang].heading, blocks: [ayahBlock(lang)], tone: 'ayah' }, { id: 'saadi', label: 'تفسير السعدي', heading: 'تفسير السعدي', blocks: [arQuote(1400)], tone: 'ayah' }])
  if (kind === 'hadith') {
    const pair = hadithRows(lang)
    const d = pair && hadithDeck(pair as never, lang)
    if (d) return d
    return deckBase(lang, 'حديث', 'hadith', [{ id: 'hadith', label: 'الحديث', heading: 'الحديث', blocks: [{ ...arQuote(2400, 'صحيح ✦ رواه البخاري'), big: true }], tone: 'hadith' }])
  }
  if (kind === 'name') return deckBase(lang, 'اسم الله الحفيظ', 'name', [{ id: 'meaning', label: W[lang].title, heading: W[lang].title, blocks: [arQuote(500, 'السعدي')], tone: 'name' }, { id: 'heart', label: W[lang].title, heading: W[lang].title, blocks: [explain(lang, 700)], tone: 'name' }], { shamsaName: 'الحفيظ' })
  if (kind === 'salaf') {
    const cards = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data/salaf-daily.json'), 'utf8')) as { cards: { text: string }[] }).cards
    const longest = cards.reduce((a, b) => (b.text.length > a.text.length ? b : a))
    return salafDeck(longest as never, lang, W[lang].kicker)
  }
  if (kind === 'lesson') return deckBase(lang, W[lang].title, 'lesson', [1, 2, 3].map((k) => ({ id: `step${k}`, label: `${W[lang].title} ${k}`, heading: `${W[lang].title} ${k}`, blocks: [explain(lang, 300 * k)], tone: 'lesson' as Tone })))
  return deckBase(lang, W[lang].title, 'answer', [
    { id: 'ayah', label: W[lang].heading, heading: W[lang].heading, blocks: [ayahBlock(lang)], tone: 'answer' },
    { id: 'tafsir', label: 'تفسير الميسر', heading: 'تفسير الميسر', blocks: [arQuote(600)], tone: 'answer' },
    { id: 'explain', label: W[lang].title, heading: W[lang].title, blocks: [explain(lang, 900)], tone: 'answer' },
  ])
}

const optsOf = (deck: Deck, shape: Shape, style: Style, pages: Page[]) => ({ deck, shape, style, pages, corner: deck.lang === 'ar' ? '{i} من {n}' : '{i} / {n}', appName: deck.lang === 'ar' || deck.lang === 'ur' ? '«مسلم»' : 'Muslim', storeLine: 'مسلم ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6753180196', scanHint: 'Scan the code to get the app', partOf: 'الجزء {i} من {n}' })

// MARK: - The roles of what a card writes

/** Each string of a set by the least size its role allows: the body (the texts), the source lines, the rest (31). */
function rolesOf(deck: Deck): { body: string[]; source: string[]; chrome: string[] } {
  const body: string[] = []
  const source: string[] = []
  const chrome: string[] = []
  for (const s of deck.sections)
    for (const b of s.blocks) {
      chrome.push(s.heading, b.kind === 'explain' ? b.title : (b.label ?? ''))
      body.push(b.text)
      if (b.kind === 'ayah') source.push(b.ref, b.source, b.meaning?.text ?? '', b.meaning?.by ?? '')
      else if (b.kind === 'quote') source.push(b.by ?? '', b.source)
      else source.push(b.note ?? '')
      if (b.kind === 'quote' && b.context) body.push(b.context)
    }
  if (deck.quoteNote) source.push(deck.quoteNote)
  return { body, source: source.filter(Boolean), chrome: chrome.filter(Boolean) }
}
const squash = (t: string) => t.replace(/\s+/g, ' ').trim()
/** The least size a written line may have: the smallest of the roles whose strings hold it (a line that could be a
 *  heading's is held to 31 px). */
function leastFor(line: string, roles: { body: string[]; source: string[]; chrome: string[] }, page: Page['kind']): number {
  const l = squash(line)
  // the cover and the closing card: the title, the kicker, the name, the number, the store's lines
  if (page !== 'body' || roles.chrome.some((x) => squash(x).includes(l))) return L.minPx('chrome')
  const inSource = roles.source.some((x) => squash(x).includes(l))
  const inBody = roles.body.some((x) => squash(x).includes(l))
  if (inBody && !inSource && l.length > 2) return L.minPx('body')
  if (inSource) return L.minPx('source')
  return L.minPx('chrome')
}

// MARK: - The tests

describe('the least sizes (add-on 0072-add162 §1)', () => {
  it('16, 12 and 11 points on a 390-pt screen: 45, 34 and 31 px of the 1080 px card; the scale floor never under them', () => {
    expect([L.minPx('body'), L.minPx('source'), L.minPx('chrome')]).toEqual([45, 34, 31])
    for (const r of ['body', 'source', 'chrome'] as const) expect((L.minPx(r) * 390) / 1080).toBeGreaterThanOrEqual(L.MIN_PT[r])
    expect(L.floorPx('source', 17)).toBe(34)
    for (const st of model.STYLES)
      for (const sh of ['post', 'story', 'square'] as Shape[]) {
        const d = draw.spec(st, sh)
        const floor = draw.scaleFloor(d)
        for (const base of [d.big, d.bigQuote, d.txt, d.explain]) expect(L.floorPx('body', base * floor), `${st} ${sh}`).toBeGreaterThanOrEqual(45)
      }
  })
})

/** What a set's cards write, drawn by draw.ts at full size. */
async function drawn(deck: Deck, shape: Shape, style: Style) {
  const pages = draw.layoutFor(deck, shape, deck.sections, style)
  const cs = (await draw.drawCards(optsOf(deck, shape, style, pages), 1)) as unknown as FakeCanvas[]
  return { pages, cards: cs.map((c, i) => ({ page: pages[i], star: c.dataset.star, recs: c.recs.filter((r) => r.text.trim() && (L.parseColor(r.fill)[3] * r.alpha >= 0.3)) })) }
}

/** The grounds a text of the three first designs may lie on (draw.ts: the lapis; the paper and its grain; a tone with
 *  its lattice, the large star, the band, a reference's pill; the sand of the closing card; the gold star). */
function groundsOf(style: Style, tone: Tone, page: Page['kind'], fill: string): string[] {
  const hex = (c: number[]) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
  if (style === 'manuscript') return [draw.LAPIS_SOLID]
  if (style === 'paper') return ['#f3ece0', hex(L.over('rgba(60,60,60,0.03)', '#f3ece0'))]
  if (page === 'closing') return [draw.SAND]
  if (Object.values(draw.TONE_ON_GOLD).includes(fill) && fill !== '#ffffff') return ['#f2c14e']
  const t = draw.TONES[tone]
  const lat = L.over('rgba(255,255,255,0.09)', t)
  const star = L.over(`rgba(255,255,255,${draw.GEO_STAR_ALPHA})`, lat)
  return [hex(lat), hex(star), hex(L.over('rgba(0,0,0,0.18)', lat)), hex(L.over('rgba(0,0,0,0.2)', star))]
}

const SHAPES: Shape[] = ['post', 'story', 'square']
/** Whether any point of a line's box (its corners, its edges' middles, its centre) lies inside «الهندسة»'s cover star. */
function onStar(r: Rec, [sx, top, size]: [number, number, number]): boolean {
  const poly = draw.STAR_POINTS.map(([x, y]) => [sx + (x * size) / 100, top + (y * size) / 100])
  const inside = (x: number, y: number) => {
    let c = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]
      const [xj, yj] = poly[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
    }
    return c
  }
  const x0 = r.align === 'center' ? r.x - r.w / 2 : r.align === 'right' ? r.x - r.w : r.x
  const y0 = r.y - r.px * 0.5
  const y1 = r.y + r.px * 0.5
  return [x0, (x0 + x0 + r.w) / 2, x0 + r.w].some((x) => [y0, (y0 + y1) / 2, y1].some((y) => inside(x, y)))
}
describe('every design × every kind × every size × ar, en, ur, bn, ru (add-on 0072-add162 §1)', () => {
  for (const kind of KINDS)
    it(`${kind}: no text under its least size; the classic designs at 4.5:1; the story clear of the apps' bands`, async () => {
      const bad: string[] = []
      let lines = 0
      for (const lang of LANGS) {
        const deck = deckOf(kind, lang)
        const roles = rolesOf(deck)
        for (const style of model.STYLES)
          for (const shape of SHAPES) {
            const { cards } = await drawn(deck, shape, style)
            const W0 = 1080
            const H = model.SIZES[shape].h
            cards.forEach(({ page, recs, star }, k) => {
              const tone = page.kind === 'body' ? (page.section.tone ?? deck.tone) : deck.tone
              for (const r of recs) {
                lines++
                const at = `${kind} ${lang} ${style} ${shape} card ${k + 1} (${page.kind}) «${r.text.slice(0, 24)}»`
                const least = leastFor(r.text, roles, page.kind)
                if (r.px < least - 0.01) bad.push(`${at}: ${r.px}px < ${least}`)
                if (style === 'manuscript' || style === 'paper' || style === 'geometry') {
                  // the shamsa's name on its picture (the medallion's light disc), measured apart below
                  if (style === 'manuscript' && page.kind === 'cover' && r.fill === '#1e3a6b') continue
                  // «الهندسة»'s cover: a white line never on the gold star, the name in it never off it
                  if (style === 'geometry' && page.kind === 'cover') {
                    const on = !!star && onStar(r, star.split(',').map(Number) as [number, number, number])
                    if (r.fill === '#ffffff' && on) bad.push(`${at}: white on the gold star`)
                  }
                  for (const gr of groundsOf(style, tone, page.kind, r.fill)) {
                    const c = L.contrast(r.fill, gr, r.alpha)
                    if (c < L.MIN_CONTRAST) bad.push(`${at}: ${r.fill}@${r.alpha} on ${gr} ${c.toFixed(2)}:1`)
                  }
                }
                if (shape === 'story') {
                  const half = r.px * 0.6
                  const x0 = r.align === 'center' ? r.x - r.w / 2 : r.align === 'right' ? r.x - r.w : r.x
                  const top = r.baseline === 'alphabetic' ? r.y - r.px * 0.8 : r.y - half
                  const bottom = r.baseline === 'alphabetic' ? r.y + r.px * 0.3 : r.y + half
                  if (top < L.STORY_SAFE.top || bottom > H - L.STORY_SAFE.bottom) bad.push(`${at}: y ${Math.round(top)}–${Math.round(bottom)} in the apps' band`)
                  if (x0 < L.STORY_SAFE.side - 1 || x0 + r.w > W0 - L.STORY_SAFE.side + 1) bad.push(`${at}: x ${Math.round(x0)}–${Math.round(x0 + r.w)} in the side band`)
                }
              }
            })
          }
      }
      expect(lines).toBeGreaterThan(500)
      expect(bad.slice(0, 40), `${bad.length} lines`).toEqual([])
    }, 600_000)
})

describe('nothing left out (add-on 0072-add162 §2)', () => {
  it('the three first designs hold every set at every size in the five languages: no section unfit, so none is ever left out; the seven drawn from the art are offered only for the sets they hold (CardsSheet)', () => {
    const bad: string[] = []
    const art: Record<string, number> = {}
    for (const kind of KINDS)
      for (const lang of LANGS) {
        const deck = deckOf(kind, lang)
        for (const style of model.STYLES)
          for (const shape of SHAPES) {
            const unfit = model.unfitIn(deck.sections, draw.measureFor(deck, shape, style))
            if (['manuscript', 'paper', 'geometry'].includes(style)) {
              if (unfit.length) {
                const m = draw.measureFor(deck, shape, style)
                const why = deck.sections.filter((x) => unfit.includes(x.id)).flatMap((x) => x.blocks.map((bl) => `${bl.kind}:${bl.text.length} room ${Math.round(m.room)} whole ${Math.round(m.piece(bl, bl.text, true, x))}`))
                bad.push(`${kind} ${lang} ${style} ${shape}: ${unfit.join(', ')} ${why.join(' | ')}`)
              }
            } else if (unfit.length) art[style] = (art[style] ?? 0) + 1
          }
      }
    expect(bad).toEqual([])
    // the measure of the review (README): how many of the 90 sets of each art design it cannot hold
    console.log('sets an art design cannot hold (of 90):', JSON.stringify(art))
  }, 300_000)
})

describe('a text with no stop a card holds (add-on 0072-add162 §2)', () => {
  // the shape of Ibn Kathir on 5:92: a chain of narrators thousands of letters long, with no stop, clause or pause
  const chain = Array.from({ length: 400 }, (_, i) => (i % 2 ? 'حدثنا' : `فلان${i}`)).join(' ')
  const deck = deckBase('ar', 'تفسير', 'ayah', [{ id: 'k', label: 'ابن كثير', heading: 'ابن كثير', blocks: [{ kind: 'quote', text: chain, lang: 'ar', dir: 'rtl', source: 'تفسير ابن كثير' }], tone: 'ayah' }])
  it('the three first designs cut it between words, never inside one, its parts joined the text, «يتبع…» under each but the last; the art designs never so', async () => {
    for (const style of ['manuscript', 'paper', 'geometry'] as Style[])
      for (const shape of SHAPES) {
        const x = model.layoutSectionX(deck.sections[0], draw.measureFor(deck, shape, style))
        expect(x.fits, `${style} ${shape}`).toBe(true)
        const parts = x.cards.flat().map((p) => p.text)
        expect(parts.length).toBeGreaterThan(1)
        expect(parts.join('')).toBe(chain)
        let at = 0
        for (const p of parts.slice(0, -1)) {
          at += p.length
          expect(/\s/.test(chain[at - 1]) && !/\s/.test(chain[at]), `${style} ${shape} cut at ${at}`).toBe(true)
        }
        expect(parts.map((p) => model.continues(deck.sections[0].blocks[0], p))).toEqual(parts.map((_, k) => k < parts.length - 1))
      }
    const { cards } = await drawn(deck, 'post', 'paper')
    expect(cards.filter((c) => c.recs.some((r) => r.text === 'يتبع…')).length).toBe(cards.filter((c) => c.page.kind === 'body').length - 1)
    for (const style of ['tadhhib', 'tashjir'] as Style[]) expect(model.layoutSectionX(deck.sections[0], draw.measureFor(deck, 'post', style)).fits).toBe(false)
  }, 120_000)
})

/** The medallion's disc (web/public/art/medallion.png, its disc of radius 150 at the centre of 660), the ground of the
 *  name on «المخطوطة»'s cover: its darkest 5% against the name's lapis. */
function discLuminances(): number[] {
  const buf = fs.readFileSync(path.join(ROOT, 'web/public/art/medallion.png'))
  // a PNG decoded by hand: IHDR, the IDAT chunks inflated, each row unfiltered (8-bit RGB or RGBA)
  let p = 8
  let w = 0
  let h = 0
  let ch = 4
  const idat: Buffer[] = []
  while (p < buf.length) {
    const len = buf.readUInt32BE(p)
    const type = buf.toString('ascii', p + 4, p + 8)
    const data = buf.subarray(p + 8, p + 8 + len)
    if (type === 'IHDR') {
      w = data.readUInt32BE(0)
      h = data.readUInt32BE(4)
      ch = data[9] === 6 ? 4 : data[9] === 2 ? 3 : 0
      if (data[8] !== 8 || !ch) throw new Error('png kind')
    }
    if (type === 'IDAT') idat.push(data)
    p += 12 + len
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const px = new Uint8Array(w * h * ch)
  const stride = w * ch
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[y * stride + x - ch] : 0
      const b = y ? px[(y - 1) * stride + x] : 0
      const c = x >= ch && y ? px[(y - 1) * stride + x - ch] : 0
      const pa = Math.abs(b - c)
      const pb = Math.abs(a - c)
      const pc = Math.abs(a + b - 2 * c)
      const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      px[y * stride + x] = (row[x] + pred) & 255
    }
  }
  const out: number[] = []
  const r = 150 * (w / 660) * 0.8
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2) {
      if ((x - w / 2) ** 2 + (y - h / 2) ** 2 > r * r) continue
      const i = (y * w + x) * ch
      out.push(L.luminance([px[i], px[i + 1], px[i + 2], 1]))
    }
  return out.sort((a, b) => a - b)
}

describe('the grounds of the three first designs (add-on 0072-add162 §1)', () => {
  it('«المخطوطة»: the name in the shamsa at 4.5:1 on the medallion disc (its darkest 5%, under the name\'s middle)', () => {
    const lum = discLuminances()
    const p5 = lum[Math.floor(lum.length * 0.05)]
    const ink = L.luminance('#1e3a6b')
    expect((Math.max(ink, p5) + 0.05) / (Math.min(ink, p5) + 0.05)).toBeGreaterThanOrEqual(L.MIN_CONTRAST)
  })
})

describe('no limit to the cards: posts of 20 (add-on 0072-add162 §2)', () => {
  const body = (n: number) => Array.from({ length: n }, (_, i) => ({ kind: 'body' as const, section: { id: `s${i}`, label: '', heading: '', blocks: [] }, pieces: [], head: true }))
  it('45 cards chosen: 3 posts, each its cover and closing card, at most 20 cards, nothing dropped, in order', () => {
    const pages = model.postsOf(body(45))
    const covers = pages.flatMap((p, i) => (p.kind === 'cover' ? [i] : []))
    expect(covers.length).toBe(3)
    expect(pages.filter((p) => p.kind === 'closing').length).toBe(3)
    const runs = model.postRanges(pages)
    expect(runs.map((r) => [r.post, r.posts, r.from, r.to])).toEqual([
      [1, 3, 1, 20],
      [2, 3, 21, 40],
      [3, 3, 41, 51],
    ])
    for (const r of runs) {
      expect(r.to - r.from + 1).toBeLessThanOrEqual(L.POST_LIMIT)
      expect(pages[r.from - 1].kind).toBe('cover')
      expect(pages[r.to - 1].kind).toBe('closing')
    }
    const got = pages.filter((p) => p.kind === 'body').map((p) => (p as { section: { id: string } }).section.id)
    expect(got).toEqual(body(45).map((p) => p.section.id))
    // the corner «٣ من ٢٠» counts within the post
    expect(model.numberIn(pages, 21)).toEqual({ i: 2, n: 20 })
    expect(model.numberIn(pages, 50)).toEqual({ i: 11, n: 11 })
  })
  it('one post when it fits: the cover, the cards, the closing card, as before', () => {
    expect(model.postsOf(body(18)).map((p) => p.kind)).toEqual(['cover', ...Array(18).fill('body'), 'closing'])
    expect(model.postsOf(body(19)).filter((p) => p.kind === 'cover').length).toBe(2)
  })
  it('the default choice keeps every section; a long set drawn: «الجزء ١ من ٣» on each post\'s cover; the story one run', async () => {
    const deck = deckBase('ar', 'دروس', 'lesson', Array.from({ length: 9 }, (_, k) => ({ id: `s${k}`, label: `${k}`, heading: `القسم ${k}`, blocks: [explain('ar', 2600)], tone: 'lesson' as Tone })))
    const m = draw.measureFor(deck, 'post', 'paper')
    expect(model.defaultChoice(deck.sections, m)).toEqual(deck.sections.map((s) => s.id))
    const { pages, cards } = await drawn(deck, 'post', 'paper')
    const posts = model.postRanges(pages)
    expect(posts.length).toBeGreaterThan(1)
    const n = posts.length
    const digits = (x: number) => x.toLocaleString('ar-EG')
    posts.forEach((r, k) => expect(cards[r.from - 1].recs.map((x) => x.text)).toContain(`الجزء ${digits(k + 1)} من ${digits(n)}`))
    expect(pages.filter((p) => p.kind === 'body').length).toBe(deck.sections.reduce((a, s) => a + model.layoutSection(s, m).length, 0))
    const story = draw.layoutFor(deck, 'story', deck.sections, 'paper')
    expect(story.filter((p) => p.kind === 'cover').length).toBe(1)
    expect(story.length).toBeGreaterThan(20)
  }, 120_000)
})
