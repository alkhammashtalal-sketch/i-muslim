// The site's live «اسم الله لليوم» (add-on 0072-add89 §2, second in the page by 0072-add93): the app's home name card
// (web/src/v2/daily/names/NameCard.tsx) in its first part, from the same server route and with the app's own rules and
// strings: the header (the sky, its frame, the shamsa with the name, «اسم الله لليوم ✦ n من ٩٦ ✦ the Hijri date»), «الدليل»
// (the evidence ayah letter for letter by its id from /api/passage, its place and its source line; in English its
// meaning, Sahih International, as the app shows it), and the first «معنى الاسم عند العلماء» as the server sends it
// (letter for letter, its sayer, its book and its link). Then «اقرأ في التطبيق» opens the name in the web app.
//   - Nothing is written here: every text is the server's or the app's strings. The duas are not shown (add-on 0072-add80
//     §3 is the app's rule for them; the site shows none).
//   - If a request fails, the card is not shown at all, with no text in its place (add-on 0072-add89 §2).
//   - It is built when it comes near the screen, so its pictures (the paper, the sky, the shamsa) are not part of the
//     page's first load.
import type { Lang } from '../../shared/api'
import { hijriDisc } from '../../web/src/v2/home/hijri-disc'
import { NAME_CARD } from '../../web/src/v2/daily/names/strings-name-card'
import { quoteAttribution, quoteSite, quoteSource, riyadhNoon, shownQuotes, toArabicDigits } from '../../web/src/v2/daily/names/name-card-model'
import type { NameDay } from '../../web/src/v2/daily/names/name-day-api'
import { placeStars, starPath, STAR_GOLD, STAR_HEART, STAR_HEART_RATIO, type SkyClear } from '../../web/src/v2/daily/names/sky-stars'
import { SURA_TYPE } from '../../web/src/v2/reading/meta'

export const API = 'https://i-muslim-next.alkhammashtalal.workers.dev'
/** The app's strings these lines show (web/src/v2/reading/strings.ts and web/src/i18n; worker/test/site-live-0072.test.ts
 *  checks they are the app's own). */
export const READING = {
  ar: { makki: 'مكية', madani: 'مدنية', srcMushaf: 'نص المصحف', srcKsu: 'المصحف الإلكتروني', englishMeaning: 'المعنى بالإنجليزية' },
  en: { makki: 'Makki', madani: 'Madani', srcMushaf: 'Mushaf text', srcKsu: 'Electronic Mushaf', englishMeaning: 'Meaning in English' },
} as const
/** The link under the card, in the words of the home page's own «افتح على الويب». */
export const OPEN = { ar: 'اقرأ في التطبيق', en: 'Read in the app' } as const

/** The date in Riyadh, the day the card turns (name-day-api.ts riyadhDate, whose module brings the app's router; the test
 *  compares the two). */
export const riyadhDate = (now = Date.now()) => new Date(now + 3 * 3600_000).toISOString().slice(0, 10)

type Passage = { id: string; text: string; text_en?: string; url?: string; ayah?: { sura: number; aya: number; suraName: string } }

const NS = 'http://www.w3.org/2000/svg'
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  return el
}
const svg = (tag: string, attrs: Record<string, string | number>) => {
  const el = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  return el
}

/** The board's small four-pointed star (NameCard.tsx Star). */
const star = () => {
  const s = svg('svg', { class: 'nc-star', width: 10, height: 10, viewBox: '-5 -5 10 10', 'aria-hidden': 'true', focusable: 'false' })
  s.append(svg('path', { d: 'M0-5Q.9-.9 5 0Q.9.9 0 5Q-.9.9-5 0Q-.9-.9 0-5Z' }))
  return s
}
/** The separator between parts beside Arabic-Indic digits (NameCard.tsx Sep): the star, a comma for a screen reader. */
const sep = () => {
  const s = h('span', 'nc-sep')
  s.dataset.sep = 'star'
  s.append(star(), h('span', 'nc-sep-say', '، '))
  return s
}
/** Parts on a line: the star between them in Arabic, « · » in English (NameCard.tsx Parts). */
function parts(el: HTMLElement, list: string[], arabic: boolean) {
  if (!arabic) return void (el.textContent = list.join(' · '))
  list.forEach((x, i) => (i && el.append(sep()), el.append(x)))
}
/** The gold divider between sections (NameCard.tsx Divider). */
function divider() {
  const d = h('div', 'nc-div')
  d.setAttribute('aria-hidden', 'true')
  const s = svg('svg', { class: 'nc-div-star', width: 14, height: 14, viewBox: '-7 -7 14 14', focusable: 'false' })
  s.append(svg('rect', { x: -4.2, y: -4.2, width: 8.4, height: 8.4 }), svg('rect', { x: -4.2, y: -4.2, width: 8.4, height: 8.4, transform: 'rotate(45)' }), svg('circle', { r: 1.6, class: 'nc-div-heart' }))
  d.append(h('span', 'nc-div-rule'), s, h('span', 'nc-div-rule'))
  return d
}
let uid = 0
function section(k: string, title: string) {
  const s = h('section', 'nc-sec')
  s.dataset.sec = k
  const head = h('h4', 'nc-h')
  head.id = `nc-sec-${++uid}`
  head.append(star(), h('span', undefined, title), star())
  s.setAttribute('aria-labelledby', head.id)
  s.append(divider(), head)
  return s
}

/** The name in the shamsa's disc, on two lines when it is two words, at the largest size that fits (NameCard.tsx ShamsaName). */
const DISC = 300 / 660
function fitName(box: HTMLElement, t: HTMLElement, lines: number) {
  const d = box.getBoundingClientRect().width * DISC
  if (!(d > 0)) return
  const maxW = d * (lines > 1 ? 0.84 : 0.86)
  const maxH = d * (lines > 1 ? 0.8 : 0.66)
  let s = Math.round(d * (lines > 1 ? 0.3 : 0.4))
  for (; s > 14; s -= 1) {
    t.style.fontSize = `${s}px`
    if (t.scrollWidth <= maxW && t.getBoundingClientRect().height <= maxH) break
  }
}
/** The sky's stars around the shamsa and the line (NameCard.tsx SkyStarsLayer, sky-stars.ts). */
function drawStars(head: HTMLElement, layer: SVGSVGElement) {
  const box = head.getBoundingClientRect()
  if (!(box.width > 0 && box.height > 0)) return
  const clear: SkyClear[] = []
  for (const [sel, oval] of [['.nc-shamsa', true], ['.nc-line', false]] as const)
    head.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) clear.push({ x: (r.left - box.left) / box.width, y: (r.top - box.top) / box.height, w: r.width / box.width, h: r.height / box.height, oval })
    })
  const placed = placeStars(box.width, box.height, 1, clear, 31)
  layer.replaceChildren()
  layer.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`)
  layer.dataset.count = String(placed.length)
  layer.append(svg('path', { d: placed.map(starPath).join(''), fill: STAR_GOLD }))
  for (const s of placed) layer.append(svg('circle', { cx: s.x.toFixed(2), cy: s.y.toFixed(2), r: (s.r * STAR_HEART_RATIO).toFixed(2), fill: STAR_HEART }))
}

async function json<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return (await r.json()) as T
}

/** The card for a day's answer and its evidence ayah; null when there is nothing the app would show first. */
export function buildCard(lang: Lang & ('ar' | 'en'), data: NameDay, ayah: Passage | null, offset = 0): HTMLElement | null {
  const c = NAME_CARD[lang]
  const r = READING[lang]
  const arabic = lang === 'ar'
  const num = (n: number) => (arabic ? toArabicDigits(String(n)) : String(n))
  const e = data.entry
  if (!e?.name) return null
  const card = h('article', 'nc nd-card')
  card.dataset.mode = 'home'
  card.dataset.n = String(e.n)
  card.setAttribute('aria-label', c.cardLabel.replace('{name}', e.name))

  // The header.
  const head = h('header', 'nc-head')
  const stars = svg('svg', { class: 'nc-stars', 'aria-hidden': 'true', focusable: 'false' }) as SVGSVGElement
  const frame = h('span', 'nc-frame')
  frame.setAttribute('aria-hidden', 'true')
  const shamsa = h('div', 'nc-shamsa')
  const art = h('img', 'nc-shamsa-art')
  Object.assign(art, { src: '/art/medallion.png', alt: '', width: 660, height: 660, decoding: 'async', draggable: false })
  const disc = h('div', 'nc-disc')
  const name = h('h3', 'nc-name nd-name')
  name.lang = 'ar'
  name.dir = 'rtl'
  const words = e.name.split(/\s+/).filter(Boolean)
  const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [e.name]
  for (const l of lines) name.append(h('span', 'nc-name-line', l))
  disc.append(name)
  shamsa.append(art, disc)
  const line = h('p', 'nc-line')
  const hijri = hijriDisc(lang, riyadhNoon(data.day), 'Asia/Riyadh', offset)?.full ?? ''
  ;[c.today, c.ofCount.replace('{n}', num(e.n)).replace('{count}', num(data.count)), hijri].filter(Boolean).forEach((x, i) => {
    if (i) {
      const s = h('span', 'nc-sep')
      s.append(star(), h('span', 'nc-sep-say', arabic ? '، ' : ', '))
      line.append(s)
    }
    line.append(h('span', 'nc-line-part', x))
  })
  head.append(stars, frame, shamsa, line)
  card.append(head)

  // The body: the evidence, then the first meaning.
  const body = h('div', 'nc-body')
  if (ayah?.ayah && ayah.id === e.ayah) {
    const s = section('evidence', c.evidence)
    const part = h('div', 'nd-part nc-item')
    part.dataset.part = 'ayah'
    part.dataset.id = ayah.id
    // The ayah between the Mushaf's brackets, as the app's cards write it (web/src/v2/cards).
    const p = h('p', 'nd-ayah', `﴿${ayah.text.trim()}﴾`)
    p.lang = 'ar'
    p.dir = 'rtl'
    const a = ayah.ayah
    const type = SURA_TYPE[a.sura]
    const ref = h('p', 'nd-ref')
    parts(ref, [arabic ? a.suraName : `Surah ${a.sura}`, num(a.aya), type ? r[type] : ''].filter(Boolean), arabic)
    const src = h('p', 'nc-srcline')
    const b = h('b', undefined, r.srcMushaf)
    src.append(b, ` · `)
    if (ayah.url) {
      const link = h('a', 'nc-link', r.srcKsu)
      Object.assign(link, { href: ayah.url, target: '_blank', rel: 'noopener noreferrer' })
      src.append(link)
    } else src.append(r.srcKsu)
    part.append(p, ref, src)
    if (!arabic && ayah.text_en) {
      const m = h('div', 'nd-meaning')
      const label = h('p', 'section-label', `${r.englishMeaning} `)
      const badge = h('span', 'badge', 'Sahih International')
      badge.lang = 'en'
      label.append(badge)
      const t = h('p', 'translation', ayah.text_en)
      t.lang = 'en'
      t.dir = 'ltr'
      m.append(label, t)
      part.append(m)
    }
    s.append(part)
    body.append(s)
  }
  const q = shownQuotes(data.meaning)[0]
  if (q) {
    const s = section('meaning', c.meaning)
    if (!arabic) s.append(h('p', 'nc-note', c.quoteInArabic))
    const fig = h('figure', 'nc-quote')
    fig.lang = 'ar'
    fig.dir = 'rtl'
    fig.dataset.part = 'quote'
    const box = h('blockquote', 'nc-quote-box')
    box.cite = q.url
    if (q.context) box.append(h('p', 'nc-context', toArabicDigits(q.context)))
    box.append(h('p', 'nc-quote-text', q.text))
    const cap = h('figcaption')
    cap.append(h('p', 'nc-sayer', quoteAttribution(q)))
    if (q.via) cap.append(h('p', 'nc-via', q.via))
    const srcp = h('p', 'nc-src')
    srcp.append(h('span', undefined, quoteSource(q, true)))
    const site = quoteSite(q.url)
    if (site) {
      const w = h('span', 'nc-src-site')
      const link = h('a', 'nc-link', site)
      Object.assign(link, { href: q.url, target: '_blank', rel: 'noopener noreferrer' })
      w.append(sep(), link)
      srcp.append(w)
    }
    cap.append(srcp)
    fig.append(box, cap)
    s.append(fig)
    body.append(s)
  }
  if (!body.childElementCount) return null
  card.append(body)
  const foot = h('div', 'nc-more-wrap')
  const open = h('a', 'nc-more', OPEN[lang])
  Object.assign(open, { href: `${API}/today/name/${e.n}${arabic ? '' : '?lang=en'}`, rel: 'noopener noreferrer' })
  foot.append(open)
  card.append(foot)

  // Fitted and starred once laid out, and again when the width or the fonts change.
  const lay = () => (fitName(shamsa, name, lines.length), drawStars(head, stars))
  requestAnimationFrame(lay)
  new ResizeObserver(() => requestAnimationFrame(lay)).observe(shamsa)
  document.fonts?.ready.then(lay, () => undefined)
  return card
}

async function load(place: HTMLElement) {
  const lang = document.documentElement.lang === 'en' ? 'en' : 'ar'
  try {
    const day = riyadhDate()
    const [data, offset] = await Promise.all([
      json<NameDay>(`${API}/api/names/day?day=${day}&lang=${lang}`),
      json<{ offset?: number }>(`${API}/api/config/hijri`).then(
        (j) => Math.max(-2, Math.min(2, Math.trunc(Number(j.offset)) || 0)),
        () => 0,
      ),
    ])
    const ayah = data.entry?.ayah ? await json<Passage>(`${API}/api/passage/${data.entry.ayah}`) : null
    const card = buildCard(lang, data, ayah, offset)
    if (!card) return
    place.append(card)
    place.closest<HTMLElement>('section.feature')!.hidden = false
  } catch {
    // Any failure: no card, and no text in its place.
  }
}

if (typeof document !== 'undefined') {
  const place = document.querySelector<HTMLElement>('.live-name')
  if (place) {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        void load(place)
      },
      { rootMargin: '600px 0px' },
    )
    // The section is hidden until the card is there; its place (a 1 px marker) is what comes near the screen.
    io.observe(place.closest('section.feature')!.previousElementSibling ?? place)
  }
}
