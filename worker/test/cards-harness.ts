// The harness of the cards' legibility checks (add-ons 0072-add162 §1, 0072-add163 §٤): a canvas that records what
// draw.ts writes (each line's face, size, colour and place), the sets of every kind in ar, en, ur, bn and ru, the role of
// each string, and the grounds a text may lie on in each design. Used by cards-legible-0072-add162.test.ts and
// cards-legible-sizes-0072-add163.test.ts (one per font size, so the matrix runs in two workers).
import fs from 'node:fs'
import path from 'node:path'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'
import type { Block, CardOpts, Deck, Page, Section, Shape, Style, Tone } from '../../web/src/v2/cards/model'

// MARK: - A canvas that records

export type Rec = { text: string; font: string; px: number; fill: string; alpha: number; x: number; y: number; align: string; baseline: string; w: number }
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
type Kits = typeof import('../../web/src/v2/cards/styles')
type KitFaces = typeof import('../../web/src/v2/cards/styles/kit')
type Ill = typeof import('../../web/src/v2/cards/illuminated')
export let draw: Draw
export let model: Model
export let L: Legible
export let K: Kits
export let KF: KitFaces
export let I: Ill
let salafDeck: typeof import('../../web/src/v2/cards/decks').salafDeck
let hadithDeck: typeof import('../../web/src/v2/cards/decks').hadithDeck
export async function load() {
  draw = await import('../../web/src/v2/cards/draw')
  model = await import('../../web/src/v2/cards/model')
  L = await import('../../web/src/v2/cards/legible')
  K = await import('../../web/src/v2/cards/styles')
  KF = await import('../../web/src/v2/cards/styles/kit')
  I = await import('../../web/src/v2/cards/illuminated')
  ;({ salafDeck, hadithDeck } = await import('../../web/src/v2/cards/decks'))
}

// MARK: - The sets

export const ROOT = path.resolve(import.meta.dirname, '../..')
export const LANGS = ['ar', 'en', 'ur', 'bn', 'ru'] as const
export type L5 = (typeof LANGS)[number]
export const DIR: Record<L5, 'rtl' | 'ltr'> = { ar: 'rtl', en: 'ltr', ur: 'rtl', bn: 'ltr', ru: 'ltr' }
/** The interface's short words a set carries, per language (stand-ins of the screens' own: these tests read sizes). */
export const W: Record<L5, { note: string | null; heading: string; source: string; explain: string; title: string; kicker: string }> = {
  ar: { note: null, heading: 'الآية', source: 'المصدر', explain: 'شرح أعدّه التطبيق من النصوص أعلاه، وقد يخطئ.', title: 'ماذا تفعل', kicker: 'آية اليوم' },
  en: { note: 'Text in Arabic', heading: 'The ayah', source: 'Source', explain: 'The app wrote this explanation from the texts above. It may be wrong. Read the source.', title: 'What to do', kicker: 'Ayah of the day' },
  ur: { note: 'عربی متن', heading: 'آیت', source: 'ماخذ', explain: 'یہ وضاحت ایپ نے اوپر کے متون سے لکھی ہے، اس میں غلطی ہو سکتی ہے۔ ماخذ دیکھیں۔', title: 'کیا کریں', kicker: 'آج کی آیت' },
  bn: { note: 'আরবি পাঠ', heading: 'আয়াত', source: 'উৎস', explain: 'এই ব্যাখ্যাটি অ্যাপ উপরের পাঠগুলো থেকে লিখেছে। এতে ভুল থাকতে পারে। উৎস পড়ুন।', title: 'কী করবেন', kicker: 'আজকের আয়াত' },
  ru: { note: 'Текст на арабском', heading: 'Аят', source: 'Источник', explain: 'Это пояснение приложение составило из текстов выше. Оно может ошибаться. Читайте источник.', title: 'Что делать', kicker: 'Аят дня' },
}
// Source (أ)'s text of al-Baqara 255, as D1 has it.
export const KURSI =
  'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ'
/** A stand-in for a text of the app's or a source's of a given length, in the language's script (the tests measure
 *  sizes and places, not words): sentences of plain words. */
export const prose = (lang: string, n: number) => {
  const s = lang === 'ar' || lang === 'ur' ? 'هذه جملة من كلمات بسيطة لقياس الحجم، وفيها فاصلة ثم تتم. ' : lang === 'bn' ? 'এটি আকার মাপার জন্য সহজ শব্দের একটি বাক্য, এতে একটি কমা আছে। ' : lang === 'ru' ? 'Это предложение из простых слов для измерения размера, с запятой. ' : 'This is a sentence of plain words to measure the size, with a comma in it. '
  return s.repeat(Math.ceil(n / s.length)).slice(0, n).replace(/\s*\S*$/, '.')
}
const meaningOf = (lang: L5) => ({ text: prose(lang === 'ar' ? 'en' : lang, 420), lang: lang === 'ar' ? 'en' : lang, dir: lang === 'ur' ? ('rtl' as const) : ('ltr' as const), by: 'QuranEnc — Translator, v1.0.0' })
export const deckBase = (lang: L5, title: string, tone: Tone, sections: Section[], extra: Partial<Deck> = {}): Deck => ({ title, lang, dir: DIR[lang], quoteNote: W[lang].note, sections, tone, fileBase: 't', kicker: W[lang].kicker, ...extra })
const ayahBlock = (lang: L5): Block => ({ kind: 'ayah', text: KURSI, num: '٢٥٥', ref: 'سورة البقرة ✦ ٢٥٥', source: 'نص المصحف ✦ المصحف الإلكتروني', meaning: lang === 'ar' ? null : meaningOf(lang) })
export const arQuote = (n: number, by?: string): Block => ({ kind: 'quote', text: prose('ar', n), lang: 'ar', dir: 'rtl', by, source: 'تفسير السعدي ✦ ص ٩٥' })
export const explain = (lang: L5, n: number): Block => ({ kind: 'explain', title: W[lang].title, text: prose(lang, n), lang, dir: DIR[lang], note: W[lang].explain })

function hadithRows(lang: L5) {
  if (!HAS_HADITH) return null
  const rows = hadithLinesOf(['10108']).map((l) => JSON.parse(l) as Record<string, unknown>)
  const as = (r: Record<string, unknown> | undefined) =>
    r && { id: String(r.id), lang: String(r.lang), title: (r.title as string) ?? null, text: String(r.hadeeth), intro: null, attribution: (r.attribution as string) ?? null, grade: (r.grade as string) ?? null, explanation: (r.explanation as string) ?? null, hints: ((r.hints as string[]) ?? []).filter((h) => h.trim()), words: [], reference: null, categories: [], class: null, tier: null, version: (r.version as string) ?? null, mawquf: false, url: '' }
  const ar = as(rows.find((r) => r.lang === 'ar'))
  const tr = as(rows.find((r) => r.lang === lang && lang !== 'ar'))
  return ar ? { ar, ...(tr ? { tr } : {}) } : null
}

export const KINDS = ['ayah', 'hadith', 'name', 'salaf', 'lesson', 'answer'] as const
export type Kind = (typeof KINDS)[number]
export function deckOf(kind: Kind, lang: L5): Deck {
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

export const optsOf = (deck: Deck, shape: Shape, style: Style, pages: Page[], opt?: CardOpts) => ({ deck, shape, style, pages, opt, corner: deck.lang === 'ar' ? '{i} من {n}' : '{i} / {n}', appName: deck.lang === 'ar' || deck.lang === 'ur' ? '«مسلم»' : 'Muslim', storeLine: 'مسلم ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6753180196', scanHint: 'Scan the code to get the app', partOf: 'الجزء {i} من {n}' })

// MARK: - The roles of what a card writes

/** Each string of a set by the least size its role allows: the body (the texts), the source lines, the rest (31). */
export function rolesOf(deck: Deck): { body: string[]; source: string[]; chrome: string[] } {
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
export const squash = (t: string) => t.replace(/\s+/g, ' ').trim()
/** The least size a written line may have: the smallest of the roles whose strings hold it (a line that could be a
 *  heading's is held to 31 px). */
export function leastFor(line: string, roles: { body: string[]; source: string[]; chrome: string[] }, page: Page['kind']): number {
  const l = squash(line)
  // the cover and the closing card: the title, the kicker, the name, the number, the store's lines
  if (page !== 'body' || roles.chrome.some((x) => squash(x).includes(l))) return L.minPx('chrome')
  const inSource = roles.source.some((x) => squash(x).includes(l))
  const inBody = roles.body.some((x) => squash(x).includes(l))
  if (inBody && !inSource && l.length > 2) return L.minPx('body')
  if (inSource) return L.minPx('source')
  return L.minPx('chrome')
}

export async function drawn(deck: Deck, shape: Shape, style: Style, opt?: CardOpts) {
  const pages = draw.layoutFor(deck, shape, deck.sections, style, opt)
  const cs = (await draw.drawCards(optsOf(deck, shape, style, pages, opt), 1)) as unknown as FakeCanvas[]
  return { pages, cards: cs.map((c, i) => ({ page: pages[i], star: c.dataset.star, emblem: c.dataset.emblem, recs: c.recs.filter((r) => r.text.trim() && (L.parseColor(r.fill)[3] * r.alpha >= 0.3)) })) }
}

/** The grounds a text of the three first designs may lie on (draw.ts: the lapis; the paper and its grain; a tone with
 *  its lattice, the large star, the band, a reference's pill; the sand of the closing card; the gold star). */
export function groundsOf(style: Style, tone: Tone, page: Page['kind'], fill: string): string[] {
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

/** Whether any point of a line's box (its corners, its edges' middles, its centre) lies inside «الهندسة»'s cover star. */
export function onStar(r: Rec, [sx, top, size]: [number, number, number]): boolean {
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

// MARK: - The checks of one set drawn (add-on 0072-add163 §٤)

/** The colours a text may lie on, in a design, on a card of a kind; null where the ground is the art's own picture
 *  (the art designs' covers and closing cards: measured on their pixels by web/e2e/v2-0072-cards-158.spec.ts). */
export function groundsFor(style: Style, page: Page, tone: Tone, r: Rec, deck: Deck, emblem?: string): string[] | null {
  const kit = K.kitOf(style)
  if (kit.look) {
    const g = kit.look.grounds
    if (page.kind === 'cover' && emblem && deck.shamsaName && squash(deck.shamsaName).includes(squash(r.text))) return [emblem.split('|')[1]]
    if (kit.look.chip && r.fill === kit.look.chip.ink) return [kit.look.chip.fill]
    return page.kind === 'body' ? g.body : page.kind === 'cover' ? g.cover : g.closing
  }
  if (style === 'manuscript' || style === 'paper' || style === 'geometry') return groundsOf(style, tone, page.kind, r.fill)
  if (page.kind !== 'body') return null
  const p = I.PANELS[style as keyof typeof I.PANELS]
  return p ? [p.fill] : null
}

/** The least line height of a font string's face (./styles/kit.ts FACES), or null (Hafs, the interface's faces). */
export function leastLh(font: string): number | null {
  for (const f of Object.values(KF.FACES)) if (font.endsWith(f.stack) && font.startsWith(`${f.weight} `)) return f.lh
  return null
}

/** Every fault of a set drawn in a design at a size with the options: a text under its least size, under 4.5:1 on a
 *  ground it may lie on, in its app's bands on a story, two lines of one face nearer than its least line height, an
 *  ayah's words in another face than the Complex's Hafs. */
export async function faultsOf(kind: Kind, lang: L5, style: Style, shape: Shape, opt: CardOpts): Promise<{ bad: string[]; lines: number }> {
  const deck = deckOf(kind, lang)
  const roles = rolesOf(deck)
  const bad: string[] = []
  let lines = 0
  const { cards } = await drawn(deck, shape, style, opt)
  const H = model.SIZES[shape].h
  const band = L.SAFE[shape]
  const ayahs = deck.sections.flatMap((s) => s.blocks.filter((b) => b.kind === 'ayah').map((b) => squash(b.text)))
  cards.forEach(({ page, recs, star, emblem }, k) => {
    const tone = page.kind === 'body' ? (page.section.tone ?? deck.tone) : deck.tone
    recs.forEach((r, j) => {
      lines++
      const at = `${kind} ${lang} ${style} ${shape} ${opt.size}/${opt.urdu} card ${k + 1} (${page.kind}) «${r.text.slice(0, 24)}»`
      const least = leastFor(r.text, roles, page.kind)
      if (r.px < least - 0.01) bad.push(`${at}: ${r.px}px < ${least}`)
      // the shamsa's name on its picture (the medallion's light disc), measured on its pixels apart
      const onPicture = style === 'manuscript' && page.kind === 'cover' && r.fill === '#1e3a6b'
      if (style === 'geometry' && page.kind === 'cover') {
        const on = !!star && onStar(r, star.split(',').map(Number) as [number, number, number])
        if (r.fill === '#ffffff' && on) bad.push(`${at}: white on the gold star`)
      }
      const grounds = onPicture ? [] : groundsFor(style, page, tone, r, deck, emblem)
      for (const gr of grounds ?? []) {
        const c = L.contrast(r.fill, gr, r.alpha)
        if (c < L.MIN_CONTRAST) bad.push(`${at}: ${r.fill}@${r.alpha} on ${gr} ${c.toFixed(2)}:1`)
      }
      if (model.isStory(shape)) {
        const half = r.px * 0.6
        const x0 = r.align === 'center' ? r.x - r.w / 2 : r.align === 'right' ? r.x - r.w : r.x
        const top = r.baseline === 'alphabetic' ? r.y - r.px * 0.8 : r.y - half
        const bottom = r.baseline === 'alphabetic' ? r.y + r.px * 0.3 : r.y + half
        if (top < band.top || bottom > H - band.bottom) bad.push(`${at}: y ${Math.round(top)}–${Math.round(bottom)} in the app's band`)
        if (x0 < band.side - 1 || x0 + r.w > 1080 - band.side + 1) bad.push(`${at}: x ${Math.round(x0)}–${Math.round(x0 + r.w)} in the side band`)
      }
      // two lines of one face, one under the other: never nearer than the face's least line height
      const next = recs[j + 1]
      const lh = leastLh(r.font)
      if (next && lh && next.font === r.font && next.align === r.align && Math.abs(next.x - r.x) < 1 && next.y > r.y && next.y - r.y < r.px * 4) {
        if (next.y - r.y < lh * r.px - 0.6) bad.push(`${at}: lines ${(next.y - r.y).toFixed(1)} px apart < ${lh} × ${r.px}`)
      }
      // the Quran in the Complex's Hafs face, in every design
      const t = squash(r.text)
      if (t.length > 6 && ayahs.some((a) => a.includes(t)) && !/Cards Hafs/.test(r.font)) bad.push(`${at}: an ayah's words in ${r.font}`)
    })
  })
  return { bad, lines }
}
