// The site's live date card (add-on 0072-add89 §1, first in the page by 0072-add93): the app's own card of «يومك»
// (web/src/v2/home/DayCard.tsx), written again for a page with no React, from the app's own modules, so the date and
// the sky are the app's:
//   - the Umm al-Qura date on the shamsa: hijriDisc (web/src/v2/home/hijri-disc.ts), with the global offset the app
//     reads from the server (/api/config/hijri on next) and no user offset (the site keeps no settings);
//   - the weekday and the Gregorian date in the sky's two lower corners, or under the card when they do not fit
//     (corner-fit.ts's own boxes and rule);
//   - the sky with the time of day: skyStateOf, skyLight and starSet (sky-state.ts) over adhan's object for the day
//     (daily/prayer.ts dayObject), with «تلقائي حسب البلد» (daily/method-auto.ts) for the place;
//   - the next occasion under the card (occasions.ts), opening its evidence in the web app; on «١ شوال» and «١٠ ذو الحجة» by the
//     calendar, in its place the app's own line that the announcement decides (COURT), so the date is not taken for the Eid.
// The place is never asked for (no geolocation; the site's Permissions-Policy denies it): the visitor's time zone
// (Intl) picks its most populous city from site/live/zones.json, and the six times are estimated there. A zone not in
// the table gets no sky, as in the app when there is no place (the painting as painted).
// The sky is evaluated when the page opens, when it comes back (visibilitychange, pageshow), and at the next bound by
// one timer, as day-clock.ts does; a bound crossed while the card is on screen fades in 200 ms unless motion is reduced.
import { hijriParts } from '../../web/src/daily/hijri'
import { autoRule } from '../../web/src/daily/method-auto'
import { dayObject, ymdIn, timesOf, type LatLng } from '../../web/src/daily/prayer'
import { cornerTexts, fitsCorner } from '../../web/src/v2/home/corner-fit'
import { hijriDisc } from '../../web/src/v2/home/hijri-disc'
import { cardHijri, occasionWhen } from '../../web/src/v2/home/occasions'
import { nextBound, skyLight, skyStateOf, starSet, type SkyLight, type SkyState } from '../../web/src/v2/home/sky-state'
import { HOME } from '../../web/src/v2/home/strings'
import zones from './zones.json'

type Lang = 'ar' | 'en'
/** That the announcement decides, not the calendar: the Supreme Court's in the Kingdom, the visitor's own country's elsewhere
 *  (web/src/v2/daily/court-line.ts). The app's two lines (strings-today.ts, whose ten languages stay out of this page), held the
 *  same by worker/test/site-live-0072.test.ts. */
export const COURT: Record<Lang, { courtLine: string; countryLine: string }> = {
  ar: { courtLine: 'وفق تقويم أم القرى، والعبرة في رمضان والعيدين بإعلان المحكمة العليا.', countryLine: 'وفق تقويم أم القرى، والعبرة في رمضان والعيدين بإعلان بلدك.' },
  en: {
    courtLine: 'By the Umm al-Qura calendar; for Ramadan and the two Eids, the Supreme Court’s announcement is what counts.',
    countryLine: 'By the Umm al-Qura calendar; for Ramadan and the two Eids, your country’s announcement is what counts.',
  },
}
const API = 'https://i-muslim-next.alkhammashtalal.workers.dev'
const LAYERS = ['tone', 'tone2', 'light', 'gild'] as const

/** Old names some browsers still report for a zone (Chrome among them), to the names in the city list. */
const ALIASES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv',
  'Asia/Dacca': 'Asia/Dhaka',
  'Asia/Ujung_Pandang': 'Asia/Makassar',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Pacific/Truk': 'Pacific/Chuuk',
  'Pacific/Ponape': 'Pacific/Pohnpei',
}

/** The visitor's place, estimated from the time zone alone; null when the zone is not in the table. */
export function placeOfZone(tz: string | undefined): (LatLng & { timeZone: string }) | null {
  if (!tz) return null
  const row = (zones as Record<string, [number, number]>)[ALIASES[tz] ?? tz]
  return row ? { lat: row[0], lng: row[1], timeZone: tz } : null
}

type Sky = { state: SkyState | null; light: SkyLight | null; stars: number; next: number | null }

/** The sky at `now` for a place (sky-state.ts over adhan's object, as day-clock.ts evaluates it). */
export function skyAt(place: (LatLng & { timeZone: string }) | null, now: Date): Sky {
  const h = hijriParts(now)
  const stars = starSet(h?.day ?? null)
  if (!place) return { state: null, light: null, stars, next: null }
  const rule = autoRule({ timeZone: place.timeZone })
  const opts = { method: rule.method, asr: rule.asr, adjust: rule.adjust }
  const ymd = ymdIn(now, place.timeZone)
  const obj = dayObject(place, ymd, opts)
  const t = timesOf(obj)
  const state = skyStateOf(obj.pt, now)
  if (!state) return { state: null, light: null, stars, next: null }
  const tomorrow = new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d + 1))
  const after = t.isha.getTime() <= now.getTime() ? dayObject(place, { y: tomorrow.getUTCFullYear(), m: tomorrow.getUTCMonth() + 1, d: tomorrow.getUTCDate() }, opts).pt.fajr : t.fajr
  const next = nextBound(t, after, now).getTime()
  return { state, light: skyLight(state, t, now), stars, next: Number.isFinite(next) ? next : null }
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function layer(name: (typeof LAYERS)[number], sky: Sky, cls = ''): HTMLSpanElement {
  const el = document.createElement('span')
  el.className = `sky-l sky-${name}${cls}`
  el.setAttribute('aria-hidden', 'true')
  el.dataset.sky = sky.state!
  if (name === 'gild') el.dataset.stars = String(sky.stars)
  // CSSOM, not a style attribute: the site's CSP allows no inline style.
  const l = sky.light
  if (l) for (const [k, v] of Object.entries({ dx: l.dx, y: l.y, warm: l.warm, lapis: l.lapis, k: l.k, q: l.q })) el.style.setProperty(`--sky-${k}`, String(v))
  return el
}

function mount(card: HTMLElement) {
  const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'ar'
  const s = HOME[lang]
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const place = placeOfZone(zone)
  const locale = lang === 'ar' ? 'ar-u-ca-gregory-nu-arab' : 'en-u-ca-gregory'
  const under = card.parentElement!.querySelector<HTMLElement>('.dd-under')!
  const occ = card.parentElement!.querySelector<HTMLAnchorElement>('.dc-occasion')!
  const note = document.createElement('p')
  note.className = 'dc-occ-note'
  note.hidden = true
  occ.after(note)
  let offset = 0
  let shown: Sky | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let onScreen = false
  new IntersectionObserver(([e]) => (onScreen = e.isIntersecting)).observe(card)

  // The dates: the shamsa, the corners (or the line under), the card's name for a screen reader, and the occasion.
  const dates = () => {
    const now = new Date()
    const disc = hijriDisc(lang, now, undefined, offset)
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(now)
    const gDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(now)
    const gShort = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(now)
    const d = card.querySelector<HTMLElement>('.dc-disc')!
    d.hidden = !disc
    if (disc) {
      d.querySelector('.dc-day')!.textContent = disc.day
      d.querySelector('.dc-month')!.textContent = disc.month
      d.querySelector('.dc-year')!.textContent = disc.year
    }
    const mode = cornerMode(card, locale, now.getFullYear())
    card.dataset.corners = mode
    card.querySelector('.dd-start')!.textContent = mode === 'under' ? '' : weekday
    card.querySelector('.dd-end')!.textContent = mode === 'under' ? '' : mode === 'short' ? gShort : gDate
    under.hidden = mode !== 'under'
    under.textContent = `${weekday} · ${gDate}`
    const label = [weekday, disc?.full, gDate].filter(Boolean).join(' · ')
    card.setAttribute('aria-label', lang === 'ar' ? `بطاقة التاريخ: ${label}` : `The date card: ${label}`)
    const { occasion, unsaid } = cardHijri(lang, now, offset)
    const o = unsaid ? null : occasion
    note.hidden = !unsaid
    note.textContent = unsaid ? COURT[lang][zone === 'Asia/Riyadh' ? 'courtLine' : 'countryLine'] : ''
    occ.hidden = !o
    if (o) {
      occ.href = `${API}/hadith/${o.occasion.hadithId}`
      occ.dataset.occasion = o.occasion.key
      occ.querySelector('.dc-occ-name')!.textContent = `${s.occ.names[o.occasion.key]} ·`
      occ.querySelector('.dc-occ-when')!.textContent = occasionWhen(o.days, s.occ, lang)
    }
  }

  const paint = (animate: boolean) => {
    const sky = skyAt(place, new Date())
    const fade = animate && onScreen && !!shown?.state && !!sky.state && sky.state !== shown.state && document.visibilityState === 'visible' && !reduced()
    const old = [...card.querySelectorAll<HTMLElement>('.sky-l')]
    const first = card.firstElementChild
    if (sky.state) for (const n of LAYERS) card.insertBefore(layer(n, sky, fade ? ' is-entering' : ''), first)
    if (fade) {
      for (const el of old) el.classList.add('is-leaving')
      setTimeout(() => old.forEach((el) => el.remove()), 400)
    } else old.forEach((el) => el.remove())
    if (sky.state) card.dataset.sky = sky.state
    else delete card.dataset.sky
    // The page's own sky follows the card's state, as on the app's home (sky.css :root[data-sky]).
    if (sky.state) document.documentElement.dataset.sky = sky.state
    else delete document.documentElement.dataset.sky
    shown = sky
    if (timer) clearTimeout(timer)
    timer = sky.next == null ? null : setTimeout(() => (dates(), paint(true)), Math.max(0, sky.next - Date.now()) + 50)
  }

  const refresh = () => (dates(), paint(false))
  refresh()
  card.hidden = false
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && refresh())
  window.addEventListener('pageshow', refresh)
  new ResizeObserver(() => dates()).observe(card)
  document.fonts?.ready.then(dates, () => undefined)
  // The global Hijri offset set after the Supreme Court's announcement (the app's loadGlobalOffset); 0 when it fails.
  fetch(`${API}/api/config/hijri`)
    .then((r) => (r.ok ? r.json() : { offset: 0 }))
    .then((j: { offset?: number }) => {
      const n = Math.max(-2, Math.min(2, Math.trunc(Number(j.offset)) || 0))
      if (n !== offset) ((offset = n), dates())
    })
    .catch(() => undefined)
}

let probe: HTMLSpanElement | null = null
/** corner-fit.ts's rule with its own boxes: the long form when every month's date and every weekday fit a corner, else
 *  the short form, else under the card. */
function cornerMode(card: HTMLElement, locale: string, year: number): 'long' | 'short' | 'under' {
  const box = card.getBoundingClientRect()
  if (!box.width) return 'long'
  if (!probe) {
    probe = document.createElement('span')
    probe.className = 'dd-probe'
    probe.setAttribute('aria-hidden', 'true')
    document.body.append(probe)
  }
  const p = probe
  const lh = parseFloat(getComputedStyle(p).lineHeight) || 16
  const fits = (t: string) => ((p.textContent = t), fitsCorner(p.getBoundingClientRect().width, lh, box))
  const texts = cornerTexts(locale, year)
  const days = texts.weekdays.every(fits)
  return days && texts.long.every(fits) ? 'long' : days && texts.short.every(fits) ? 'short' : 'under'
}

// In a page only (the unit tests import the pure parts in Node).
const card = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.day-date')
if (card) mount(card)
