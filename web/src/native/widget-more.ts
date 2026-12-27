// What the widgets added in 1.3.1 read (add-on 0072-add246 §2–§3; relay/w1/home-design/widgets-1.3.1/LIST.md): one
// block of the widgets' file, `more` (web/ios/App/MuslimWidgets/WidgetData.swift WidgetData.More is its contract),
// built from the app's own engines and stores as the cards of «يومك» draw them:
//   - «اليوم»: the place rounded to 0.1° (about 11 km; the widget asks Open-Meteo itself with it, at most every 30
//     minutes) and the hours of weather the app already keeps (sky/weather.ts), so it shows a reading with no request;
//   - «الحديث القدسي لليوم»: the days from the app's own bundle (qudsi/bundle.ts, add-on 0072-add236), with «حديث N من
//     164», the narrator line, the grade and takhrij; outside Arabic HadeethEnc's own translation, else no hadith;
//   - «وِردي اليوم» and «ختمتي»: the plan and the khatma on the device (wird/model.ts, reading/store.ts);
//   - «أيام الصيام»: the marked days of the fasting calendar (fasting-model.ts), with the calendar's own words;
//   - «شاركهم الأجر» and the shortcuts: their names and the links they open.
// Nothing here leaves the phone: the file stays in the App Group.
import type { Lang } from '../../../shared/api'
import { getSuras } from '../quran/api'
import { fastDayYmd } from '../v2/daily/fasting-model'
import { NO_EIDS, undecided, type Eids } from '../occasions/eid-rule'
import { lastServerHijri } from '../v2/daily/store'
import { loadSuhoorPrefs } from './suhoor'
import type { WidgetDay } from './widget-data'
import { IFTAR_WIDGET, widgetIftar, type WidgetIftar } from './widget-iftar'
import { nameOf, statusOf } from '../v2/daily/fasting-line'
import { fill, num } from '../v2/daily/format'
import { FAST } from '../v2/daily/strings-fasting'
import { TODAY } from '../v2/daily/strings-today'
import { SHORTCUTS } from '../v2/daily/shortcuts/strings-shortcuts'
import { LESSONS, hasLesson } from '../lessons/registry'
import { bundledQudsi } from '../v2/home/qudsi/bundle'
import { QUDSI } from '../v2/home/qudsi/strings-qudsi'
import { creditText } from '../v2/home/sky/weather-credit'
import { keptHours, type Weather } from '../v2/home/sky/weather'
import { HOME } from '../v2/home/strings'
import { langMeta, STRINGS } from '../i18n'
import { countSepOf } from '../i18n/digits'
import { HOME_CARDS } from '../v2/home/yourday/strings'
import { portions } from '../v2/reading/meta'
import { duePages } from '../quran/mushaf/hifz-keys'
import { isPaused, loadPlan, localDay, todayPortion, type Plan, type Pos } from '../v2/wird/model'
import { WIRD } from '../v2/wird/strings'
import { deviceStorage } from '../storage/device'
import { moreStrings, type MoreKind } from './widget-strings-131'
import { adhkarBlock, timeCats, type WidgetAdhkar } from './widget-adhkar'
import { getAdhkar } from '../v2/daily/api'
import { MORNING_EVENING } from '../v2/daily/adhkar/adhkar-model'
import { loadSayFiles } from '../v2/daily/mawaqif/say-load'

const DAY = 86_400_000
const round1 = (x: number) => Math.round(x * 10) / 10

export type WidgetQudsiDay = {
  day: string
  start: number
  end: number
  n: number
  m: number
  /** «حديث ١٢ من ١٦٤» in the app's digits. */
  count: string
  /** The narrator line from the text («عَنْ أَبِي هُرَيْرَةَ رضي الله عنه»), Arabic, or null. */
  narrator: string | null
  /** The hadith as the card shows it: Arabic in Arabic, HadeethEnc's own translation in another language. */
  text: string
  textLang: string
  grade: string
  takhrij: string
  url: string
}
export type WidgetWeatherHour = { at: number; state: Weather; temp: number | null }
export type WidgetWirdRow = { part: 'new' | 'review' | 'khatma'; title: string; line: string; done: boolean }
export type WidgetWird = { title: string; summary: string; rows: WidgetWirdRow[]; done: number; total: number; fraction: number; progress: string; url: string }
export type WidgetKhatma = { title: string; line: string; done: number; total: number; fraction: number; progress: string; started: boolean; url: string }
export type WidgetFastDay = { date: string; start: number; kind: 'recommended' | 'not' | 'single' | 'sighting'; name: string; status: string }
export type WidgetLink = { id: string; name: string; url: string; symbol: string }
export type WidgetMore = {
  v: 1
  /** The widgets' look (add-on 0072-add246 §2.4; Talal's rule: no design is discarded): «السماء» under every look of
   *  «مظهر يومك» but «الأصلي», the widgets' first look («classic») under «الأصلي». */
  look: 'sky' | 'classic'
  names: Record<MoreKind | 'iftar', { name: string; desc: string }>
  labels: {
    lastReading: string
    fastingNext: string
    fastingNone: string
    hifz: string
    noPlan: string
    noKhatma: string
    weather: Record<Weather, string>
    weatherTitle: string
    qudsi: string
    wird: string
    khatma: string
    fasting: string
    shareTitle: string
    shareSub: string
    shareApp: string
    /** The occasion line's «·» joiner is in each day's `occasion`. */
  }
  /** The place rounded to 0.1° (about 11 km), what the widget sends Open-Meteo; null with no place. */
  geo: { lat: number; lng: number } | null
  weather: { fetched: number; hours: WidgetWeatherHour[] } | null
  qudsiDays: WidgetQudsiDay[]
  wird: WidgetWird | null
  khatma: WidgetKhatma | null
  fasting: WidgetFastDay[]
  /** «العدّ إلى الإفطار» (Ramadan 1.4.0; widget-iftar.ts): the fasting days' Fajr and Maghrib, and the next one's day. */
  iftar: WidgetIftar
  links: WidgetLink[]
  share: { url: string }
  /** The adhkar widget's pages and the categories' order (add-on 0072-add247 §1.4; widget-adhkar.ts). */
  adhkar: WidgetAdhkar | null
}

/** The Riyadh day's bounds (the qudsi's day is the Worker's, Riyadh's). */
export function riyadhBounds(day: string): { start: number; end: number } {
  const start = Date.parse(`${day}T00:00:00+03:00`)
  return { start, end: start + DAY }
}

/** The qudsi of three Riyadh days from the app's bundle; a day with nothing for the language is left out. */
export async function qudsiWidgetDays(lang: Lang, content: string, now: number, days = 3): Promise<WidgetQudsiDay[]> {
  const out: WidgetQudsiDay[] = []
  const s = QUDSI[lang] ?? QUDSI.en
  for (let k = 0; k < days; k++) {
    const d = await bundledQudsi(content, now + k * DAY).catch(() => null)
    const row = d ? qudsiRow(d, content, s.count, lang) : null
    if (row) out.push(row)
  }
  return out
}

/** One day's row (pure; tested): outside Arabic only with HadeethEnc's own translation, never the Arabic alone. */
export function qudsiRow(
  d: { day: string; m: number; n: number | null; item: { n: number; text: string; grade: string; takhrij: string; narrator: string | null } | null; he: { tr?: { text: string; lang: string; grade?: string | null; attribution?: string | null } } | null },
  content: string,
  countTemplate: string,
  lang: Lang,
): WidgetQudsiDay | null {
  if (!d.item || !d.n) return null
  const tr = content !== 'ar' && d.he?.tr?.text?.trim() ? d.he.tr : null
  if (content !== 'ar' && !tr) return null
  const { start, end } = riyadhBounds(d.day)
  return {
    day: d.day,
    start,
    end,
    n: d.item.n,
    m: d.m,
    count: fill(countTemplate, { n: num(d.item.n, lang), m: num(d.m, lang) }),
    narrator: d.item.narrator?.trim() || null,
    text: tr ? tr.text.trim() : d.item.text,
    textLang: tr ? tr.lang : 'ar',
    grade: tr?.grade?.trim() || d.item.grade,
    takhrij: tr?.attribution?.trim() || d.item.takhrij,
    // The hadith itself, whole, on its own page (add-on 0072-add247 §1.1), not just the home card.
    url: `imuslim://today/qudsi/${d.item.n}`,
  }
}

type Ward = { days: number; done: number; since?: string }
function readWard(): Ward {
  try {
    const d = JSON.parse(deviceStorage.getItem('muslim.reading.v1') ?? 'null') as { ward?: Partial<Ward> } | null
    const w = d?.ward ?? {}
    const days = Number.isFinite(w.days) && (w.days as number) >= 3 ? (w.days as number) : 30
    return { days, done: Number.isInteger(w.done) ? Math.max(0, w.done as number) : 0, ...(w.since ? { since: w.since } : {}) }
  } catch {
    return { days: 30, done: 0 }
  }
}

/** «سورة ١–٧» or «البقرة ٥ – آل عمران ٣» as the card writes it. It says its own direction first: the sura's name is an isolate (buildMore),
 *  so a line that begins with it has no letter that tells one, and «ختمتي» drew it left to right, the first sura after the last ayah
 *  («٦ – يوسف ٥٢ هود», seen on the board of 27 December 2026). */
export function rangeText(a: Pos, b: Pos, sura: (n: number) => string, lang: Lang): string {
  const n = (x: number) => num(x, lang)
  const side = langMeta(lang).dir === 'rtl' ? '\u200f' : ''
  return side + (a[0] === b[0] ? `${sura(a[0])} ${n(a[1])}–${n(b[1])}` : `${sura(a[0])} ${n(a[1])} – ${sura(b[0])} ${n(b[1])}`)
}

/** «وِردي اليوم» as the home card reads it (wird/WirdCard.tsx), with the plan's progress for the ring. Pure on its input. */
export function wirdOf(plan: Plan | null, today: string, due: number[], ward: Ward, lang: Lang, sura: (n: number) => string): WidgetWird | null {
  if (!plan) return null
  const W = WIRD[lang] ?? WIRD.en
  const T = TODAY[lang] ?? TODAY.en
  const paused = isPaused(plan, today)
  const portion = todayPortion(plan, today)
  const rows: (WidgetWirdRow & { after: string })[] = []
  if (portion) rows.push({ part: 'new', title: W.partNew, line: rangeText(portion.from, portion.to, sura, lang), done: portion.marked, after: plan.after.new })
  if (!paused && due.length) rows.push({ part: 'review', title: W.partReview, line: due.slice(0, 2).map((p) => fill(W.pageN, { n: num(p, lang) })).join(countSepOf(lang)), done: false, after: plan.after.review })
  const list = portions(ward.days)
  const k = list[Math.min(ward.done, list.length)]
  if (plan.withKhatma && (!paused || plan.pause?.keepKhatma) && k) rows.push({ part: 'khatma', title: W.partKhatma, line: rangeText(k.from, k.to, sura, lang), done: false, after: plan.after.khatma })
  const order = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
  rows.sort((a, b) => order.indexOf(a.after) - order.indexOf(b.after))
  const first = rows.find((r) => !r.done)
  const summary = paused ? W.pausedLine : first ? `${fill(W.afterPrayer, { prayer: T.prayers[first.after as keyof typeof T.prayers] })} · ${first.title}` : W.planDone
  const total = plan.ends.length
  const done = Math.min(plan.done, total)
  return {
    title: W.cardTitle,
    summary,
    rows: rows.map(({ after: _a, ...r }) => r),
    done,
    total,
    fraction: total ? done / total : 0,
    progress: fill('{n} / {t}', { n: num(done, lang), t: num(total, lang) }),
    url: 'imuslim://today/wird',
  }
}

/** «ختمتي»: the next portion and how many are done (reading/Ward.tsx). Pure on its input. */
export function khatmaOf(ward: Ward, lang: Lang, sura: (n: number) => string): WidgetKhatma {
  const W = WIRD[lang] ?? WIRD.en
  const list = portions(ward.days)
  const total = list.length
  const done = Math.min(ward.done, total)
  const k = list[Math.min(done, total - 1)]
  return {
    title: W.partKhatma,
    line: k ? rangeText(k.from, k.to, sura, lang) : '',
    done,
    total,
    fraction: total ? done / total : 0,
    progress: fill('{n} / {t}', { n: num(done, lang), t: num(total, lang) }),
    started: done > 0 || !!ward.since,
    url: 'imuslim://quran/ward',
  }
}

/** The marked days among the widgets' days (their civil dates in the place's zone), as the calendar marks them, with
 *  its words. The app may stay closed for weeks, so the first day the moon still decides (occasions/eid-rule.ts undecided;
 *  `readAt`: when the server's calendar was last read) is said to be the calendar's word alone, never «لا يُصام» nor «يُستحب»,
 *  and ends the list: what comes after it is not known yet either. An Eid is named there by its announcement alone (`eids`;
 *  none given: none announced); till then its day is «رؤية الهلال». Pure. */
export function fastingDays(days: { date: string; start: number }[], offset: number, lang: Lang, readAt: number | null, limit = 31, eids: Eids = { ...NO_EIDS, at: readAt }): WidgetFastDay[] {
  const s = FAST[lang] ?? FAST.en
  const out: WidgetFastDay[] = []
  for (const d of days.slice(0, limit)) {
    const [y, m, dd] = d.date.split('-').map(Number)
    const day = { y, m, d: dd }
    const waiting = undecided(day, offset, eids)
    // (one that waits has its name by the calendar)
    const f = fastDayYmd(day, offset, waiting ? { ...eids, at: undefined } : eids)
    const key = f && nameOf(f, new Date(Date.UTC(y, m - 1, dd, 12)).getUTCDay())
    const name = key ? s.names[key] : waiting ? s.heads.sighting : null
    const st = f && !waiting ? statusOf(f) : null
    if (name) out.push({ date: d.date, start: d.start, kind: (!waiting && f?.kind) || 'sighting', name, status: st ? s.status[st] : s.sighting })
    if (waiting) break
  }
  return out
}

/** The shortcuts widget's buttons: the cards and tiles with a page of their own (LIST.md), in this order. */
export function widgetLinks(lang: Lang): WidgetLink[] {
  const T = TODAY[lang] ?? TODAY.en
  const S = SHORTCUTS[lang] ?? SHORTCUTS.en
  const H = HOME[lang] ?? HOME.en
  const U = STRINGS[lang] ?? STRINGS.en
  const lesson = (id: 'prayer' | 'wudu') => (hasLesson(id) ? (LESSONS[id].title[lang] ?? LESSONS[id].title.en) : null)
  const one = (s: string) => s.replace(/\s*\n\s*/g, ' ')
  const links: (WidgetLink | null)[] = [
    { id: 'qibla', name: T.tools.qibla, url: 'imuslim://today/qibla', symbol: 'location.north.line' },
    lesson('prayer') ? { id: 'prayerLesson', name: lesson('prayer')!, url: 'imuslim://today/lesson/prayer', symbol: 'figure.stand' } : null,
    lesson('wudu') ? { id: 'wuduLesson', name: S.wuduLesson, url: 'imuslim://today/lesson/wudu', symbol: 'drop' } : null,
    { id: 'ask', name: S.ask, url: 'imuslim://ask', symbol: 'text.bubble' },
    { id: 'quran', name: S.quran, url: 'imuslim://quran', symbol: 'book' },
    // «المكتبة», the 32-language word the home tile uses (Home.tsx, decision 432 (1)), not «مكتبة العقيدة»
    { id: 'books', name: one(U.navLibrary), url: 'imuslim://books', symbol: 'books.vertical' },
    { id: 'starter', name: one(H.starterTitle).split(/[?؟]/)[0] + (lang === 'ar' || lang === 'ur' ? '؟' : '?'), url: 'imuslim://start/islam', symbol: 'sparkles' },
    { id: 'times', name: T.tools.times, url: 'imuslim://today/times', symbol: 'clock' },
  ]
  return links.filter((x): x is WidgetLink => !!x)
}

/** The widgets' look from «مظهر يومك» (imuslim.settings.v1 `look`; sky/look.ts). Pure on its input. 'classic' was
 *  «الأصلي»'s, removed with that look on 16 December (sky/look.ts RETIRED_LOOKS): every look now draws the sky. The
 *  value keeps its two names for the widgets' native side. */
export const widgetLookOf = (_stored: unknown): 'sky' | 'classic' => 'sky'
function storedLook(): unknown {
  try {
    return (JSON.parse(deviceStorage.getItem('imuslim.settings.v1') ?? '{}') as { look?: unknown }).look
  } catch {
    return undefined
  }
}

/** What of the block follows the place and the days alone, nothing read for it: the weather's place, the fasting days and the
 *  count to iftar. */
export const placeParts = (now: Date, lang: Lang, place: { lat: number; lng: number } | null, days: Pick<WidgetDay, 'date' | 'start' | 'weekday' | 'gregorianShort' | 'times'>[], hijriOffset: number, eids: Eids): Pick<WidgetMore, 'geo' | 'weather' | 'fasting' | 'iftar'> => ({
  geo: place ? { lat: round1(place.lat), lng: round1(place.lng) } : null,
  weather: place ? keptHours(place.lat, place.lng, now.getTime()) : null,
  fasting: fastingDays(days, hijriOffset, lang, eids.at ?? null, undefined, eids),
  iftar: widgetIftar(days, hijriOffset, loadSuhoorPrefs(), lang, { ...lastServerHijri(), eids }),
})

/** The block of the file (see the file's head). `days`: the widgets' days already built (their dates and starts). */
export async function buildMore(
  now: Date,
  lang: Lang,
  content: string,
  place: { lat: number; lng: number } | null,
  days: Pick<WidgetDay, 'date' | 'start' | 'weekday' | 'gregorianShort' | 'times'>[],
  hijriOffset: number,
  eids: Eids = NO_EIDS,
): Promise<WidgetMore> {
  const m = moreStrings(lang)
  const c = creditText(lang)
  const H = HOME_CARDS[lang] ?? HOME_CARDS.en
  const W = WIRD[lang] ?? WIRD.en
  const F = FAST[lang] ?? FAST.en
  const plan = loadPlan()
  const ward = readWard()
  // The sura names as the card has them (Arabic, from the app's copy); the number when they cannot be read.
  const suras = plan || ward ? await getSuras().catch(() => null) : null
  const sura = (n: number) => `⁨${suras?.find((x) => x.n === n)?.name ?? num(n, lang)}⁩`
  const iftarWords = IFTAR_WIDGET[lang] ?? IFTAR_WIDGET.en
  return {
    v: 1,
    look: widgetLookOf(storedLook()),
    names: { ...m.names, iftar: { name: iftarWords.name, desc: iftarWords.desc } },
    labels: {
      lastReading: m.lastReading,
      fastingNext: m.fastingNext,
      fastingNone: m.fastingNone,
      hifz: m.hifz,
      noPlan: m.noPlan,
      noKhatma: m.noKhatma,
      weather: c.states,
      weatherTitle: c.title,
      qudsi: (QUDSI[lang] ?? QUDSI.en).title,
      wird: W.cardTitle,
      khatma: W.partKhatma,
      fasting: F.noticeTitle,
      shareTitle: H.shareTitle,
      shareSub: H.shareSub,
      shareApp: H.shareApp,
    },
    ...placeParts(now, lang, place, days, hijriOffset, eids),
    qudsiDays: await qudsiWidgetDays(lang, content, now.getTime()).catch(() => []),
    wird: wirdOf(plan, localDay(now), plan ? duePages(now) : [], ward, lang, sura),
    khatma: khatmaOf(ward, lang, sura),
    links: widgetLinks(lang),
    share: { url: 'imuslim://card/shareAjr' },
    // add-on 0072-add264: under each dhikr outside Arabic, how to say it and its meaning (the content language's files)
    // add-on 0072-add279 §2: the morning, evening and night lists first, the adhkar page's own rows (offline in the app)
    adhkar: await (async () => {
      const say = await loadSayFiles(content).catch(() => null)
      const rows = await getAdhkar(MORNING_EVENING, content).then((r) => r.items, () => [])
      return adhkarBlock(lang, undefined, say, timeCats(rows, lang, say))
    })(),
  }
}
