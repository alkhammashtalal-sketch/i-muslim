// The iOS widgets' data (reply 0046). The app computes, the widgets show: this builds the file the widgets read from
// the App Group (web/ios/App/MuslimWidgets/WidgetData.swift is its contract), from the app's own engines and data:
//   - the prayer times of 60 days from prayer.ts (dayTimes, with the user's method and Asr setting), with the middle
//     and the last third of the night, each written as the times screen writes it (timeOf);
//   - the Hijri date of each day as the day card's disc writes it (hijriDisc), with the same Hijri offset as the card
//     and its occasion line (the user's and the global one; add-on 0071-add15 §3), and the Gregorian as the app does;
//   - the ayah of each day by the card's own rule (dailyAyah) with its text from the app (getAyah: offline in the app);
//   - the hadith of each day by the server's own rule (hadithOfDay, /api/today/days), Arabic as served;
//   - the tasbih's state and words (tasbih-model.ts) and today's adhkar counts (adhkar-model.ts).
//   - «اسم الله لليوم» and «من أقوال السلف» (add-on 0072-add10; widget-names.ts), each by the Riyadh date, and the six
//     states of the date card's sky by the day's prayer times (add-on 0071-add16), which the name widget's light follows.
// Nothing personal leaves the phone here: the requests are /api/today/days and the name of the day's own ones
// (/api/names/day, /api/passage, /api/adhkar/hadith), none of which carries a place.
// The widget's «+١» writes the tasbih back into the same file; the app reads it when it opens (syncWidgets).
import mawaqifData from '../../../data/mawaqif.json'
import { localizeData } from '../i18n/pack-core'
import { registerPlugin } from '@capacitor/core'
import type { Lang } from '../../../shared/api'
import { getAyah } from '../quran/api'
import { bundledDays } from '../v2/hadith/day-bundle'
import { addDays } from './add-days'
import { complexOf } from './widget-complex'
import { api } from '../api/base'
import { dayTimes, ymdIn, type DayTimes, type Ymd } from '../daily/prayer'
import { prayerWindows } from '../daily/prayer-window'
import { nowShortText } from '../v2/daily/prayer-now-text'
import { deviceZone, savedPlace, type Place } from '../daily/location'
import { isLang, langMeta, STRINGS } from '../i18n'
import { dailyAyah } from '../v2/home/daily-ayah'
import { hijriDisc } from '../v2/home/hijri-disc'
import { fill, gregorianText, num, timeOf } from '../v2/daily/format'
import { placeNameIn } from '../v2/daily/place'
import { totalOffset } from '../daily/hijri'
import { lastServerHijri, loadHijriOffset, loadPrayerPrefs, loadServerHijri, prayerOptions } from '../v2/daily/store'
import { knownEids } from '../occasions/eid-store'
import { civilOf, dayWord, mayBeFirst, NO_EIDS, type Eids } from '../occasions/eid-rule'
import { seasonWindows, type SeasonWindow } from '../occasions/season-windows'
import { occasionLook } from '../v2/occasions-art/look'
import { TODAY } from '../v2/daily/strings-today'
import { getAdhkar, getToolHadith } from '../v2/daily/api'
import { ADHKAR_SPLIT, countKey, loadCounts, MORNING_EVENING, partItems, type AdhkarPart as ListPart } from '../v2/daily/adhkar/adhkar-model'
import { loadTasbih, TASBIH_HADITHS, TASBIH_KEY, tasbihSteps, tasbihToday, tasbihWords } from '../v2/daily/tasbih/tasbih-model'
import { loadSayFiles } from '../v2/daily/mawaqif/say-load'
import { sayLine } from '../v2/daily/mawaqif/say-model'
import countsData from '../../../data/adhkar-counts.json'
import { isAndroid, platform } from './platform'
import { WIDGET_STRINGS, type WidgetKind } from './widget-strings'
import { joinOf, quoteNote } from '../v2/daily/arabic-marks'
import { ayahMeaning, nameWidgetDays, salafWidgetDays, type WidgetMeaning, type WidgetNameDay, type WidgetSalafDay } from './widget-names'
import { SKY_OF, type SkyState } from '../v2/home/sky-state'
import { deviceStorage } from '../storage/device'
import { isFridayYmd, sunanLine, sunanRowLabel, sunanRowName, type SunanPart } from '../v2/daily/sunan'
import { cardHijri, occasionWhen } from '../v2/home/occasions'
import { HOME } from '../v2/home/strings'
import { buildMore, placeParts, type WidgetMore } from './widget-more'
import { MAWAQIF_WIDGET } from './adhkar-order'


export const WIDGET_DAYS = 60
const DAY = 86_400_000

/** `sunan` (add-on 0072-add59): the line under the five prayers' names in the large times widget, its parts in reading
 *  order (the fard in lapis, the sunnahs before and after in dark gold) and the row's spoken label; none for sunrise,
 *  the middle of the night and the last third (web/src/v2/daily/sunan.ts). On a Friday (add-on 0072-add67 §1) Dhuhr's
 *  line is the Jumu'ah's, «الفرض ٢، بعدها ٤», and `name` the row's own name, «الجمعة», which the large times widget
 *  writes for the row (and its header, when Dhuhr is next) in place of the time's `name`, kept «الظهر» for the
 *  small and medium next-prayer widgets and the lock screen. */
export type WidgetTime = { key: string; name: string; at: number; text: string; prayer: boolean; sunan?: WidgetSunan }
export type WidgetSunan = { parts: SunanPart[]; sep: string; label: string; name?: string }
export type WidgetDay = {
  date: string
  start: number
  end: number
  weekday: string
  gregorian: string
  gregorianShort: string
  /** `withWeekday`: the weekday and the date as the sun path widget's manuscript footer writes it (hijriWeekdayText). */
  hijri: { day: string; month: string; year: string; text: string; withWeekday?: string }
  times: WidgetTime[]
  /** `meaning` (decision 17, decisions-1.3): the ayah's human meaning in the content language under the Arabic in the
   *  medium widget (QuranEnc or the Ayat archive as the reader serves it, else Sahih International), never a machine
   *  translation; absent in Arabic and when the app has none. */
  /** `uthmani` and `title` (add-on 0072-add167, decision 35): the King Fahd Complex's Uthmanic text of the ayah and its
   *  sura's title from the Complex's file the app carries (quran/uthmani.ts), which the widgets draw in the Complex's
   *  Hafs font they carry; absent where the file is not here (the widgets then draw `text`, as before). */
  ayah: { text: string; ref: string; url: string; meaning?: WidgetMeaning; uthmani?: string; title?: string } | null
  /** `meaning`: HadeethEnc's own row in the content language (decision 17); absent in Arabic and where it has none. */
  hadith: { text: string; grade: string; attribution: string; url: string; meaning?: WidgetMeaning } | null
  /** The date card's sky through the day (add-on 0071-add16): each state from its moment on, night from midnight, then
   *  fajr, morning (sunrise), dhuhr, asr, maghrib, and night again at isha. Empty with no place. */
  sky: WidgetSky[]
  /** The prayer state through the day (add-on 0072-add271 §1), from the one source (web/src/daily/prayer-window.ts),
   *  so the widgets read it and never compute a second one: each window from its moment until the next, cut at the
   *  day's midnights; `current` the prayer whose time it is (absent in the waits: sunrise → Dhuhr, midnight → Fajr),
   *  `line` the short line as the home writes it, and the span the lock screen's ring measures (`wait`: a wait). Empty
   *  with no place; absent in a file written before 1.3.2. */
  windows?: WidgetWindow[]
  /** The date card's occasion line (add-on 0071-add13 §3) for this day: «الأيام البيض · بعد يومين»; absent when
   *  there is none, and in a file written before 1.3.1 (the widget «اليوم», add-on 0072-add246 §2). */
  occasion?: string
}
export type WidgetSky = { state: SkyState; at: number }
export type WidgetWindow = { from: number; to: number; current?: string; line: string; barFrom: number; barTo: number; wait: boolean }
export type WidgetTasbih = { steps: { zikr: string; target: number; say?: string }[]; step: number; n: number; after: boolean; total: number; day: string; digits: string; changedByWidget?: boolean }
export type WidgetData = {
  v: 1
  lang: Lang
  rtl: boolean
  built: number
  place: { name: string; tz: string } | null
  labels: Omit<(typeof WIDGET_STRINGS)['ar'], 'names' | 'midnight' | 'lastThird' | 'morning' | 'evening' | 'of' | 'allAdhkar' | 'sunan'> & {
    names: Record<WidgetKind, { name: string; desc: string }>
    /** «أذكار المواقف»'s eight buttons (reply 0051): each situation's name as the app has it, and its link. */
    mawaqif: MawaqifButton[]
    /** «النص بالعربية» in the app's language, above a quoted text in Arabic outside the Arabic interface (the salaf
     *  saying; add-on 0072-add23 §4.7); null in Arabic. */
    quoteInArabic: string | null
  }
  days: WidgetDay[]
  tasbih: WidgetTasbih
  adhkar: { day: string; morning: AdhkarPart; evening: AdhkarPart }
  /** «اسم الله لليوم» from today on, by the Riyadh date (add-on 0072-add10 §1). */
  nameDays: WidgetNameDay[]
  /** «من أقوال السلف» from today on, by the Riyadh date, Arabic in every interface (add-on 0072-add10 §2). */
  salafDays: WidgetSalafDay[]
  /** The widgets added in 1.3.1 (add-on 0072-add246; widget-more.ts). */
  more?: WidgetMore
  /** When the widgets and the watch hang the occasion's small lantern or star (occasions/season-windows.ts); absent with «مظهر
   *  المناسبات» off, with no place, and in a build without VITE_OCC_WIDGETS: the widgets are then as they were. */
  season?: SeasonWindow[]
}
type AdhkarPart = { title: string; progress: string; none: string; fraction: number; url: string }
export type MawaqifButton = { id: string; name: string; url: string }

/** The widget's buttons in their order (reply 0051 §3); the last opens the grid of every situation. */
export { MAWAQIF_WIDGET }
export function mawaqifButtons(lang: Lang): MawaqifButton[] {
  return [
    ...MAWAQIF_WIDGET.map((id) => ({ id, name: mawaqifName(id, lang), url: `imuslim://mawaqif/${id}` })),
    { id: 'all', name: WIDGET_STRINGS[lang].allAdhkar, url: 'imuslim://today/adhkar' },
  ]
}
const mawaqifName = (id: string, lang: Lang) =>
  (localizeData('data/mawaqif.json', mawaqifData) as unknown as { situations: { id: string; name: Record<Lang, string> }[] }).situations.find((x) => x.id === id)!.name[lang]

/** The instant of 00:00 on a civil date in a time zone (offsets read from Intl; two passes cover a change that day). */
export function zonedMidnight(day: Ymd, timeZone: string): number {
  const offset = (at: number) => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(at)
    const v = (t: string) => Number(p.find((x) => x.type === t)?.value)
    return Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second')) - at
  }
  const utc = Date.UTC(day.y, day.m - 1, day.d)
  let at = utc - offset(utc)
  at = utc - offset(at)
  return at
}

const ymdText = (d: Ymd) => `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
const nextYmd = (d: Ymd): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d) + DAY)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
const prevYmd = (d: Ymd): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d) - DAY)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

function settings(): { lang: Lang; content: string } {
  try {
    const s = JSON.parse(deviceStorage.getItem('imuslim.settings.v1') ?? '{}') as { lang?: string; content?: string }
    const lang = isLang(s.lang) ? s.lang : 'ar'
    return { lang, content: typeof s.content === 'string' ? s.content : lang }
  } catch {
    return { lang: 'ar', content: 'ar' }
  }
}

/** The place's name in the interface language (1.3.2 item 2.3: a city picked in another language is named again). */
async function placeName(place: Place, lang: Lang): Promise<string> {
  return (await placeNameIn(place, lang).catch(() => place.name ?? null)) ?? ''
}

/** The hadith of each day from the server's own rule; null for every day when it cannot be reached. Asked once per
 *  Riyadh day (the server's day) and kept for three hours, not at every tasbih press that rewrites the file. */
let hadithMemo: { day: string; lang: string; at: number; map: Map<string, WidgetDay['hadith']> } | null = null
/** The hadith's meaning under it in the widget (decision 17): HadeethEnc's row in the content language as served. */
export function hadithMeaningOf(tr: { lang: string; text: string } | null | undefined, content: string): WidgetMeaning | undefined {
  if (content === 'ar' || !tr?.text?.trim() || tr.lang !== content) return undefined
  return { text: tr.text, lang: tr.lang, source: 'HadeethEnc' }
}
async function hadithDays(n: number, now: Date, content = 'ar'): Promise<Map<string, WidgetDay['hadith']>> {
  const day = new Date(now.getTime() + 3 * 3600_000).toISOString().slice(0, 10)
  const age = now.getTime() - (hadithMemo?.at ?? 0)
  if (hadithMemo && hadithMemo.day === day && hadithMemo.lang === content && age >= 0 && age < 3 * 3600_000) return hadithMemo.map
  const out = new Map<string, WidgetDay['hadith']>()
  try {
    // Arabic as before (the same request); another content language asks for HadeethEnc's row in it beside the Arabic
    // the app's own files first (v2/hadith/day-bundle.ts), the server's route where they are not there
    const own = await bundledDays(n, content, now.getTime())
    const r = own ? null : await fetch(api(`/api/today/days?n=${n}${content !== 'ar' ? `&lang=${encodeURIComponent(content)}` : ''}`))
    if (r && !r.ok) return out
    const j = (own ?? (await r!.json())) as { days: { day: string; hadith: { id: string; text: string; grade: string | null; attribution: string | null; tr?: { lang: string; text: string } } | null }[] }
    for (const d of j.days) {
      const meaning = d.hadith ? hadithMeaningOf(d.hadith.tr, content) : undefined
      out.set(d.day, d.hadith ? { text: d.hadith.text, grade: d.hadith.grade ?? '', attribution: d.hadith.attribution ?? '', url: `imuslim://hadith/${d.hadith.id}`, ...(meaning && { meaning }) } : null)
    }
    hadithMemo = { day, lang: content, at: now.getTime(), map: out }
  } catch {
    // Offline: the days keep the hadith they had (syncWidgets merges with the file already written).
  }
  return out
}

/** The ten digits the app writes in a language. */
export const digitsOf = (lang: Lang) => Array.from({ length: 10 }, (_, i) => num(i, lang)).join('')

/** What a build may wait for. As a rule each text until it comes. With `within` (ms; syncTimes below) no longer than that in
 *  all: what has not come is left as the file had it, and `onLate` says so. A text the page already has never waits on the
 *  clock (GRACE_MS). */
type Patience = { previous?: WidgetData | null; within?: number; onLate?: () => void }
const GRACE_MS = 50
function patience({ within, onLate }: Patience) {
  if (within === undefined) return <T,>(read: Promise<T>, _held: () => T): Promise<T> => read
  const end = performance.now() + within
  return async <T,>(read: Promise<T>, held: () => T): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const out = new Promise<null>((r) => (timer = setTimeout(() => r(null), Math.max(GRACE_MS, end - performance.now()))))
    const got = await Promise.race([read.then((v) => ({ v })), out]).finally(() => clearTimeout(timer))
    if (got) return got.v
    onLate?.()
    return held()
  }
}

export async function buildWidgetData(now = new Date(), opts: Patience = {}): Promise<WidgetData> {
  const wait = patience(opts)
  const { lang, content } = settings()
  const w = WIDGET_STRINGS[lang]
  const t = TODAY[lang]
  const place = savedPlace()
  const tz = place?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  // The method, Asr and the country's precaution minutes, as the times screen (add-on 0071-add15 §1).
  const popts = prayerOptions(loadPrayerPrefs(place))
  const hadiths = await wait(hadithDays(WIDGET_DAYS, now, content), () => new Map())
  // The card's offset (DayCard.tsx useHijriOffset): the widgets, the card and its line never disagree by a day.
  const server = await wait(loadServerHijri(), lastServerHijri).catch(() => lastServerHijri())
  const hijriOffset = totalOffset(loadHijriOffset(), server.offset)
  // The two Eids by the one rule (occasions/eid-rule.ts): sixty days are written ahead and each is read on its own day, so
  // «عيد الفطر · اليوم» and «غدًا» are written for the day the server announced and for no other.
  const eids = knownEids(server, place?.timeZone)
  const before = new Map((opts.previous?.days ?? []).map((d) => [d.date, d]))

  const days: WidgetDay[] = []
  const ayahs: Promise<unknown>[] = []
  let ymd = ymdIn(now, tz)
  // Each day's times with the day before and after it (the windows run from yesterday's Isha to tomorrow's Fajr).
  const timesOfDay = new Map<string, DayTimes>()
  const timesAt = (day: Ymd) => {
    const key = ymdText(day)
    if (!timesOfDay.has(key)) timesOfDay.set(key, dayTimes(place!, day, popts))
    return timesOfDay.get(key)!
  }
  for (let k = 0; k < WIDGET_DAYS; k++, ymd = nextYmd(ymd)) {
    const start = zonedMidnight(ymd, tz)
    const end = zonedMidnight(nextYmd(ymd), tz)
    const noon = new Date(start + 12 * 3600_000)
    const date = ymdText(ymd)
    const disc = hijriDisc(lang, noon, tz, hijriOffset)
    const times: WidgetTime[] = []
    const sky: WidgetSky[] = []
    const windows: WidgetWindow[] = []
    if (place) {
      const d = timesAt(ymd)
      const eid = dayWord(ymd, hijriOffset, eids)
      windows.push(...windowsOfDay(start, end, timesAt(prevYmd(ymd)), d, timesAt(nextYmd(ymd)), lang, tz, eid?.announced && eid.eid ? HOME[lang].occ.names[eid.eid] : null))
      const friday = isFridayYmd(ymd)
      const put = (key: string, name: string, at: Date, prayer: boolean) => {
        const text = timeOf(at, lang, tz)
        const line = sunanLine(key, lang, friday)
        const rowName = sunanRowName(key, name, lang, friday)
        const sunan = line && { parts: line.parts, sep: line.sep, label: sunanRowLabel(key, name, text, lang, friday), ...(rowName !== name && { name: rowName }) }
        times.push({ key, name, at: at.getTime(), text, prayer, ...(sunan && { sunan }) })
      }
      put('fajr', t.prayers.fajr, d.fajr, true)
      put('sunrise', t.prayers.sunrise, d.sunrise, false)
      put('dhuhr', t.prayers.dhuhr, d.dhuhr, true)
      put('asr', t.prayers.asr, d.asr, true)
      put('maghrib', t.prayers.maghrib, d.maghrib, true)
      put('isha', t.prayers.isha, d.isha, true)
      put('midnight', w.midnight, d.midnight, false)
      put('lastThird', w.lastThird, d.lastThird, false)
      sky.push(...skyOfDay(start, d))
    }
    // The ayah of the day by the card's rule, its text as the app has it; never shortened (the widget shows it whole
    // or invites to open it).
    // The sixty are asked together (the app's own copy of the Quran in the app, the server on the web).
    const pick = dailyAyah(noon.getTime())
    const index = days.length
    if (pick)
      ayahs.push(
        // the meaning in the content language with it (decision 17): the same passage as the reader's, asked with `ml`
        Promise.all([getAyah(pick.sura, pick.aya, lang === 'ar' ? undefined : content), complexOf(pick.sura, pick.aya)]).then(
          ([p, cx]) => {
            const a = p?.ayah
            if (!p || !a) return
            // As the day card writes it: the sura's name in Arabic, «Surah 2» otherwise (STRINGS.suraNum).
            const name = lang === 'ar' ? a.suraName : fill(STRINGS[lang].suraNum, { n: num(a.sura, lang) })
            const meaning = ayahMeaning(p, lang)
            days[index].ayah = { text: p.text, ref: `${name} • ${num(a.aya, lang)}`, url: `imuslim://quran/${a.sura}/${a.aya}`, ...(meaning && { meaning }), ...(cx && { uthmani: cx.text, ...(cx.title && { title: cx.title }) }) }
          },
          () => undefined,
        ),
      )
    days.push({
      date,
      start,
      end,
      weekday: gregorianText(noon, lang, { weekday: 'long' }, tz),
      gregorian: gregorianText(noon, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, tz),
      gregorianShort: gregorianText(noon, lang, { weekday: 'long', day: 'numeric', month: 'long' }, tz),
      hijri: (() => {
        const h = { day: disc?.day ?? '', month: disc?.month ?? '', year: disc?.year ?? '', text: disc?.full ?? '' }
        return { ...h, withWeekday: hijriWeekdayText(lang, gregorianText(noon, lang, { weekday: 'long' }, tz), h) }
      })(),
      ...occasionOf(lang, noon, hijriOffset, eids),
      times,
      ayah: before.get(date)?.ayah ?? null,
      hadith: hadiths.has(date) ? (hadiths.get(date) ?? null) : (before.get(date)?.hadith ?? null),
      sky,
      windows,
    })
  }

  await wait(Promise.all(ayahs), () => [])

  // The name of the day (its texts from the server, kept from the file when it cannot be reached) and the salaf saying.
  const nameDays = await wait(nameWidgetDays(now, lang, content, w.of, opts.previous?.nameDays ?? []), () => opts.previous?.nameDays ?? []).catch(() => opts.previous?.nameDays ?? [])
  const salafDays = salafWidgetDays(now)

  // The tasbih as the screen counts it; its words cut from the hadiths (offline in the app).
  const st = loadTasbih()
  const texts = await wait<(Awaited<ReturnType<typeof getToolHadith>> | null)[] | null>(Promise.all(TASBIH_HADITHS.map((id) => getToolHadith(id, content).catch(() => null))), () => null)
  const byId = Object.fromEntries((texts ?? []).filter(Boolean).map((r) => [r!.id, r!]))
  // (not come in time: the words the file had, for the same count)
  const heldSteps = !texts && opts.previous?.tasbih.after === st.after ? opts.previous.tasbih.steps : null
  const haveTexts = TASBIH_HADITHS.every((id) => byId[id])
  const words = haveTexts ? tasbihWords(byId) : []
  const stepsAfter = haveTexts ? tasbihSteps(byId) : []
  const free = st.word < words.length ? words[st.word] : st.custom
  // add-on 0072-add266: outside Arabic, each step's (or the word's) reading in the reader's letters (say-model.ts)
  const sayFiles = content !== 'ar' ? await wait<Awaited<ReturnType<typeof loadSayFiles>> | null>(loadSayFiles(content).catch(() => null), () => null) : null
  const sayOf = (k: string | null) => {
    const t = k && sayFiles ? sayLine(k, sayFiles).say?.text : undefined
    return t ? { say: t } : {}
  }
  const freeKey = st.word < words.length ? `tasbih:w${st.word}` : free ? null : 'tasbih:w0'
  const tasbih: WidgetTasbih = {
    steps: heldSteps ?? (st.after
      ? stepsAfter.map((x, i) => ({ zikr: x.label ?? x.words ?? '', target: x.count, ...sayOf(`tasbih:s${i}`) }))
      : [{ zikr: free || words[0] || '', target: st.limit, ...sayOf(freeKey) }]),
    step: st.after ? st.step : 0,
    n: st.n,
    after: st.after,
    total: st.total,
    day: st.day,
    digits: digitsOf(lang),
  }

  // Today's adhkar counts in «أذكار الصباح والمساء»: the hadiths there that carry a counter, and those done. With the
  // two lists (0048-add1 §ب, once reviewed) each part reads its own list and counts, and opens it.
  const counters = new Map((countsData as { counts: { id: string; count: number }[] }).counts.map((c) => [c.id, c.count]))
  const read = await wait<Awaited<ReturnType<typeof getAdhkar>>['items'] | null>(getAdhkar(MORNING_EVENING, content).then((r) => r.items, () => []), () => null)
  const items = read ?? []
  const counts = loadCounts()
  const part = (title: string, list: ListPart): AdhkarPart => {
    const mine = ADHKAR_SPLIT ? partItems(items, list) : items
    const withCount = mine.filter((h) => counters.has(h.id))
    const done = withCount.filter((h) => (counts[countKey(h.id, ADHKAR_SPLIT ? list : null)] ?? 0) >= counters.get(h.id)!).length
    const totalN = withCount.length
    return {
      title,
      progress: fill(w.of, { n: num(done, lang), t: num(totalN, lang) }),
      none: fill(w.of, { n: num(0, lang), t: num(totalN, lang) }),
      fraction: totalN ? done / totalN : 0,
      url: ADHKAR_SPLIT ? `imuslim://today/adhkar?part=${list}` : 'imuslim://today/adhkar',
    }
  }

  const { midnight: _m, lastThird: _l, morning, evening, of: _o, allAdhkar: _a, sunan: _s, names, ...labels } = w
  // (its texts not come in time: the file's own, with what follows the place and the days made now)
  const more = await wait<WidgetMore | undefined>(buildMore(now, lang, content, place, days, hijriOffset, eids).catch(() => undefined), () => (opts.previous?.more ? { ...opts.previous.more, ...placeParts(now, lang, place, days, hijriOffset, eids) } : undefined))
  // (the engine's own context, as occasion-store.ts gives it to the pages)
  const season: SeasonWindow[] | null =
    import.meta.env.VITE_OCC_WIDGETS === 'on' && place && occasionLook()
      ? seasonWindows(
          {
            now,
            timeZone: place.timeZone,
            offset: hijriOffset,
            config: server.occasions,
            times: (d) => {
              const t = timesAt(d)
              return { fajr: t.fajr.getTime(), maghrib: t.maghrib.getTime() }
            },
            named: eids.kingdom === undefined ? undefined : eids.named,
            phoneZone: deviceZone() ?? undefined,
          },
          WIDGET_DAYS,
        )
      : null
  return {
    v: 1,
    lang,
    rtl: langMeta(lang).dir === 'rtl',
    built: now.getTime(),
    place: place ? { name: await wait(placeName(place, lang), () => place.name ?? ''), tz } : null,
    labels: { ...labels, names, mawaqif: mawaqifButtons(lang), quoteInArabic: quoteNote(lang) },
    days,
    tasbih,
    adhkar: !read && opts.previous ? opts.previous.adhkar : { day: tasbihToday(), morning: part(morning, 'morning'), evening: part(evening, 'evening') },
    nameDays,
    salafDays,
    ...(more && { more }),
    ...(season && { season }),
  }
}

/** The day card's occasion line for a day (DayCard.tsx): the occasion that begins that day, else the next one, and
 *  how far it is, in the interface language. None where the Hijri calendar cannot be read. */
/** The day's windows of the prayer state (add-on 0072-add271 §1), cut at its midnights, each with its short line. `eid`: the name of
 *  the Eid the server announced for this day, which stands from sunrise to Dhuhr, when its own prayer is prayed, in the place of
 *  «لا صلاة مفروضة الآن», as the homes leave that line out (occasions-art/look.ts useEidMorning). */
export function windowsOfDay(start: number, end: number, yesterday: DayTimes, today: DayTimes, tomorrow: DayTimes, lang: Lang, tz: string, eid: string | null = null): WidgetWindow[] {
  return prayerWindows(yesterday, today, tomorrow)
    .filter((w) => w.to.getTime() > start && w.from.getTime() < end)
    .map((w) => ({
      from: Math.max(start, w.from.getTime()),
      to: Math.min(end, w.to.getTime()),
      ...(w.current && { current: w.current }),
      line: (w.period === 'after_sunrise' && eid) || nowShortText(w, lang, tz),
      barFrom: w.bar.from.getTime(),
      barTo: w.bar.to.getTime(),
      wait: w.bar.kind === 'wait',
    }))
}

/** The app's Latin-script languages (the 32 less the other scripts; uz is written in Cyrillic here, ku in Arabic). */
export const LATIN_HIJRI_LANGS: ReadonlySet<string> = new Set(['en', 'es', 'fr', 'id', 'ms', 'tr', 'az', 'bs', 'de', 'ha', 'it', 'pt', 'so', 'sw', 'tl', 'vi', 'yo'])

/** The weekday and the Hijri date in one line, for the sun path widget's manuscript footer (coordinator 7 Dec 19:40):
 *  in the Latin-script languages the weekday, a comma, then the day before the month, «Friday, 10 Jumada II 1448 AH».
 *  Where the locale's own date already starts with the day (de «10. Dschumada II 1448 AH», es «10 de jumada II de
 *  1448 AH») it is kept as written after «weekday, »; otherwise (en «Jumada II 10, 1448 AH», tr «Hicri 10 … 1448»,
 *  yo «AH 1448 Jumada II 10») the day, the month, the year, then the era the locale writes. Other scripts as before:
 *  the weekday, a space, the date. */
export function hijriWeekdayText(lang: string, weekday: string, h: { day: string; month: string; year: string; text: string }): string {
  if (!h.text) return weekday
  if (!LATIN_HIJRI_LANGS.has(lang) || !h.day || !h.month || !h.year) return `${weekday} ${h.text}`
  if (h.text.startsWith(h.day)) return `${weekday}, ${h.text}`
  // the era is what is left of the locale's date without its month, year and day (in that order: «1» is in «1448»)
  let era = h.text
  for (const t of [h.month, h.year, h.day]) era = era.replace(t, ' ')
  era = era.replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim()
  return `${weekday}, ${h.day} ${h.month} ${h.year}${era ? ` ${era}` : ''}`
}

export function occasionOf(lang: Lang, noon: Date, offset: number, eids: Eids = NO_EIDS): { occasion?: string } {
  try {
    const { occasion: occ, unsaid } = cardHijri(lang, noon, offset, eids)
    // where the home writes in the line's place that the announcement decides, a widget, with no room for that, counts to nothing
    if (unsaid) return {}
    // Arafah by the calendar alone, the server's word of the month not come when the file was written: a widget has no room for
    // the line that the announcement decides, so it is not named, today, tomorrow or in some days (occasions/eid-rule.ts `unsure`)
    if (occ?.occasion.key === 'arafah' && dayWord(addDays(civilOf(noon), occ.days), offset, eids)?.unsure) return {}
    // nor Ramadan on a first of it nobody has spoken of (`mayBeFirst`): a widget's day begins at midnight, and the day at its Fajr
    if (occ?.occasion.key === 'ramadan' && occ.days === 0 && mayBeFirst(civilOf(noon), offset, eids)) return {}
    const s = (HOME[lang] ?? HOME.en).occ
    return occ ? { occasion: joinOf(s.names[occ.occasion.key], occasionWhen(occ.days, s, lang)) } : {}
  } catch {
    return {}
  }
}

/** The sky's six states through one day, as adhan's currentPrayer reads them (sky-state.ts SKY_OF): none → night until
 *  Fajr, then each prayer's own state from its time, Isha → night. A moment that is not a valid time leaves the day
 *  without a sky (a polar day; the widget keeps its own look). */
export function skyOfDay(start: number, d: Pick<DayTimes, 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'>): WidgetSky[] {
  const six = [d.fajr, d.sunrise, d.dhuhr, d.asr, d.maghrib, d.isha]
  if (!six.every((t) => t instanceof Date && Number.isFinite(t.getTime()))) return []
  return [
    { state: SKY_OF.none, at: start },
    { state: SKY_OF.fajr, at: d.fajr.getTime() },
    { state: SKY_OF.sunrise, at: d.sunrise.getTime() },
    { state: SKY_OF.dhuhr, at: d.dhuhr.getTime() },
    { state: SKY_OF.asr, at: d.asr.getTime() },
    { state: SKY_OF.maghrib, at: d.maghrib.getTime() },
    { state: SKY_OF.isha, at: d.isha.getTime() },
  ]
}

type Bridge = {
  write(o: { json: string }): Promise<void>
  read(): Promise<{ json: string | null }>
  /** iOS: the adhkar widget's order (add-on 0072-add247 §1.4); not on Android. */
  adhkarOrder?(): Promise<{ order: string | null }>
}
const WidgetBridge = registerPlugin<Bridge>('WidgetBridge')

let busy: Promise<void> | null = null
let again = false
/** The builds, counted, and the last one written (writeOne). */
let begun = 0
let written = 0
/** What the file's times are made from: the place, its prayer settings, the language and the day. */
const madeFrom = () => JSON.stringify([savedPlace(), loadPrayerPrefs(savedPlace()), settings(), tasbihToday()])

/** The apps with widgets: the iPhone's (reply 0046) and Android's (reply 0067: the same file, read by the app's own
 *  widgets in web/android …/widget/, through its own WidgetBridge plugin, with the same write and read). */
const withWidgets = () => platform() === 'ios' || isAndroid()

/** One build and its write: what the widget counted read back first, then the file with the latest state. True when some of
 *  its texts did not come `within` (ms) and are the file's before it. */
async function writeOne(within?: number): Promise<boolean> {
  const mine = ++begun
  const from = madeFrom()
  const prev = await WidgetBridge.read().then((r) => (r.json ? (JSON.parse(r.json) as WidgetData) : null), () => null)
  // The widget's «+١»: its count becomes the screen's, for today.
  if (prev?.tasbih?.changedByWidget && prev.tasbih.day === tasbihToday()) {
    const st = loadTasbih()
    deviceStorage.setItem(TASBIH_KEY, JSON.stringify({ ...st, n: prev.tasbih.n, step: prev.tasbih.step, total: prev.tasbih.total, day: prev.tasbih.day }))
    window.dispatchEvent(new Event('muslim:tasbih'))
  }
  // The adhkar widget's order is the one the reader sets in the app (add-on 0072-add264, mawaqif/WidgetOrder.tsx);
  // the widget no longer writes one back (build 33 did, through the bridge's adhkarOrder).
  let late = false
  const data = await buildWidgetData(new Date(), { previous: prev, within, onLate: () => (late = true) })
  // One begun after this has written already, and the place or the settings are no longer this one's: its times stay.
  if (mine < written && from !== madeFrom()) return late
  written = Math.max(written, mine)
  await WidgetBridge.write({ json: JSON.stringify(data) })
  return late
}

/** In the iOS and Android apps: read back what the widget counted, then write the widgets' data again. Several calls in a row
 *  run one after the other, the last one with the latest state. */
export function syncWidgets(): Promise<void> {
  if (!withWidgets()) return Promise.resolve()
  if (busy) {
    again = true
    return busy
  }
  busy = (async () => {
    try {
      await writeOne()
    } catch {
      // The widgets keep the file they have.
    } finally {
      busy = null
      if (again) {
        again = false
        void syncWidgets()
      }
    }
  })()
  return busy
}

/** The times of the place and the days in the file now, for the alarms set from it (device.ts alarmsAfter; the review of 27 Dec): the
 *  texts, up to a hundred reads, held the alerts of a first open until a weak network had given each of them or let it
 *  go. They are waited for `within` ms; what is late keeps the file's, and the whole follows by itself (the native side sets
 *  the alarms again at each write). */
export async function syncTimes(within = 1500): Promise<void> {
  if (withWidgets() && (await writeOne(within).catch(() => true))) void syncWidgets()
}

let timer: ReturnType<typeof setTimeout> | null = null
/** After a change the widgets show (place, prayer settings, language, tasbih, adhkar): one sync a second later. */
export function requestWidgetSync() {
  if (!withWidgets()) return
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void syncWidgets(), 1000)
}
