// The dates an announcement of the Supreme Court may carry (QUEUE 24 Dec 2026 23:42 item 8): the calendar's day (Umm
// al-Qura) or the day after it; or the day before it, with one more word typed by hand (`EARLY_WORD`; QUEUE 25 Dec 14:03 item
// 12: Sha'ban 1448 has thirty days in the calendar, so a crescent seen on its twenty-ninth makes the first of Ramadan Sunday 7
// February 2027, the day before the calendar's: the announcement is the judge, and the word guards against a slip of the hand).
// Nothing else, and nothing before the evening the crescent is looked for. No network and no file here: scripts/announce.mjs
// asks these before it shows or writes anything (worker/test/announce-1224.test.ts).

const DAY = 86_400_000
const UMALQURA = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })
const at = (date) => Date.parse(`${date}T12:00:00Z`)
const iso = (t) => new Date(t).toISOString().slice(0, 10)
export const addDays = (date, n) => iso(at(date) + n * DAY)

/** What is announced, each on the evening of the twenty-ninth of the month before: the first of Ramadan, the first of
 *  Shawwal, and the first of Dhul Hijjah, said by its Eid, the tenth. */
export const WHICH = Object.freeze({
  ramadan: Object.freeze({ month: 9, day: 1, last: 'شعبان', past: 29, ar: 'أول رمضان' }),
  fitr: Object.freeze({ month: 10, day: 1, last: 'رمضان', ar: 'عيد الفطر' }),
  adha: Object.freeze({ month: 12, day: 10, last: 'ذو القعدة', ar: 'عيد الأضحى' }),
})

/** The day, month and year of a date (YYYY-MM-DD) in Umm al-Qura. */
export function hijri(date) {
  const p = UMALQURA.formatToParts(new Date(at(date)))
  const n = (type) => Number.parseInt(p.find((x) => x.type === type)?.value ?? '', 10)
  return { day: n('day'), month: n('month'), year: n('year') }
}

/** The date in Riyadh at an instant, and its hour. */
export function riyadh(now) {
  const local = new Date(now.getTime() + 3 * 3_600_000).toISOString()
  return { date: local.slice(0, 10), hour: Number(local.slice(11, 13)) }
}

/** What is typed by hand, beside the date, for a day before the calendar's. */
export const EARLY_WORD = 'قبل التقويم'
export const saysEarly = (typed) => (typed ?? '').trim().replace(/\s+/g, ' ') === EARLY_WORD

/** The announcement an instant belongs to: the one whose day passed at most three days ago (`past`: Ramadan's to the month's end, for
 *  its line numbers every day of it, and may have to be put right or taken back on any of them), else the next to come.
 *  `evening`: the twenty-ninth of the month before, by the calendar, or for the Fitr by the first of Ramadan the server holds
 *  (`ramadanOf`): a Ramadan begun a day before the calendar's has its twenty-ninth a day earlier too; `calendar`: the calendar's
 *  day; `next`: the day after; `before`: the day before; `month`: the days of the month before, by the calendar. */
export function announcement(which, now, ramadanOf) {
  const w = WHICH[which]
  if (!w) return null
  const today = riyadh(now).date
  for (let i = -(w.past ?? 3); i < 390; i++) {
    const calendar = addDays(today, i)
    const h = hijri(calendar)
    if (h.month !== w.month || h.day !== w.day) continue
    const month = hijri(addDays(calendar, -w.day)).day
    let evening = addDays(calendar, -w.day - (month - 29))
    const began = which === 'fitr' ? ramadanOf?.(`${h.year}-09-01`) : null
    if (began && at(began) < at(addDays(evening, -28))) evening = addDays(began, 28)
    return { which, key: `${h.year}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}`, evening, calendar, next: addDays(calendar, 1), before: addDays(calendar, -1), month }
  }
  return null
}

// The other countries an Eid of the same day is also announced for (QUEUE 25 Dec 2026 09:20 item 2), by the names of their time zones,
// as the phones and the app's own list of cities write them.
const ZONE = /^[A-Z][a-z]+(?:\/[A-Z][a-z]+(?:[_-][A-Z]?[a-z]+)*){1,2}$/
/** Whether it is the name of a place's time zone that Intl knows («Asia/Kuwait»); not an offset or a clock of no place. */
export function knownZone(z) {
  if (typeof z !== 'string' || !ZONE.test(z) || z.startsWith('Etc/')) return false
  try {
    return !!new Intl.DateTimeFormat('en', { timeZone: z })
  } catch {
    return false
  }
}
/** The places whose zone has two names: a city's row has the first, some phones answer with the second. Whoever is told is known by both. */
const TWO_NAMES = [
  ['Asia/Kolkata', 'Asia/Calcutta'], ['Asia/Yangon', 'Asia/Rangoon'], ['Asia/Kathmandu', 'Asia/Katmandu'], ['Asia/Ho_Chi_Minh', 'Asia/Saigon'], ['Europe/Kyiv', 'Europe/Kiev'], ['Africa/Asmara', 'Africa/Asmera'],
  ['America/Indiana/Indianapolis', 'America/Indianapolis'], ['America/Kentucky/Louisville', 'America/Louisville'],
  ...['Buenos_Aires', 'Catamarca', 'Cordoba', 'Jujuy', 'Mendoza'].map((c) => [`America/Argentina/${c}`, `America/${c}`]),
]
export const namesOf = (z) => TWO_NAMES.find((pair) => pair.includes(z)) ?? [z]

const REGION = new Intl.DisplayNames('ar', { type: 'region' })
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
/** Every country's zones, by its two letters, as Intl has them. */
const COUNTRIES = LETTERS.flatMap((a) => LETTERS.map((b) => a + b)).flatMap((cc) => {
  const l = new Intl.Locale(`und-${cc}`)
  const zones = l.getTimeZones?.() ?? l.timeZones ?? []
  const name = REGION.of(cc)
  return zones.length && name && name !== cc && cc !== 'IL' ? [{ name, zones }] : []
})
const countryOf = (z) => COUNTRIES.find((c) => namesOf(z).some((n) => c.zones.includes(n)))
/** A zone in the words the person reads, its country beside it; and the zones of the same countries that were left out. */
export const zoneText = (z) => (countryOf(z) ? `${z} (${countryOf(z).name})` : z)
export const leftOut = (zones) => {
  const all = new Set(zones.flatMap(namesOf))
  return [...new Set(zones.map(countryOf).filter(Boolean))].map((c) => ({ name: c.name, zones: c.zones.filter((z) => !all.has(z)) })).filter((c) => c.zones.length)
}

const TEXT = (date) => new Intl.DateTimeFormat('ar-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(at(date)))
export const dateText = TEXT

/** What the person is told of a day before the calendar's: how long it makes the month that ends, by the first day of it the server
 *  holds or by the calendar's. Twenty-eight days are written too (the announcement is the judge), with that said first. */
export function earlyText(of, ramadanOf) {
  const w = WHICH[of.which]
  const began = of.which === 'fitr' ? ramadanOf?.(`${of.key.slice(0, 4)}-09-01`) : null
  const start = began ?? addDays(of.calendar, 1 - w.day - of.month)
  const days = Math.round((at(addDays(of.before, 1 - w.day)) - at(start)) / DAY)
  return `هذا اليوم قبل يوم التقويم بيوم، وبه يكون ${w.last} ${days} يومًا (في التقويم ${of.month}).${days < 29 ? ' ولا يكون الشهر أقل من 29، فراجع نص الإعلان قبل الكتابة.' : ''}`
}

/** What is typed by hand, beside the date, for a day that does not agree with one announced before it. */
export const CHECKED_WORD = 'راجعت البيان'
export const saysChecked = (typed) => (typed ?? '').trim().replace(/\s+/g, ' ') === CHECKED_WORD
/** The months between two of the three, by the first of the two, and how many days they may be. */
const BETWEEN = {
  'ramadan fitr': ['رمضان', 'والشهر 29 أو 30'],
  'fitr adha': ['شوال وذو القعدة معًا', 'والشهران من 58 إلى 60'],
  'ramadan adha': ['رمضان وشوال وذو القعدة معًا', 'والأشهر الثلاثة من 87 إلى 90'],
}
/** What the person is told of a day that leaves a month of 28 or 31 days with what the server holds of the same year (`heldOf`: the
 *  day announced under a key): one of the two was typed wrong, or the court put the first right. Empty where they agree. The announcement
 *  is the judge, so it is written all the same, once its word is typed. */
export function oddText(of, date, heldOf) {
  const two = (n) => String(n).padStart(2, '0')
  const names = Object.keys(WHICH)
  return names.flatMap((other) => {
    const held = other === of.which ? null : heldOf(`${of.key.slice(0, 4)}-${two(WHICH[other].month)}-${two(WHICH[other].day)}`)
    if (!held) return []
    const [a, b] = [[other, held], [of.which, date]].sort(([x], [y]) => names.indexOf(x) - names.indexOf(y))
    const [from, to] = [a, b].map(([which, day]) => at(addDays(day, 1 - WHICH[which].day)))
    const [days, months] = [Math.round((to - from) / DAY), WHICH[b[0]].month - WHICH[a[0]].month]
    if (days >= 29 * months && days <= 30 * months) return []
    const [name, may] = BETWEEN[`${a[0]} ${b[0]}`]
    return [`تنبيه: المكتوب على الخادم أن ${WHICH[other].ar} ${TEXT(held)}، فيكون ${name} ${days} يومًا، ${may}. راجع نص الإعلان، وما كُتب قبله.`]
  })
}

/** May this date be written now? `{ ok: true, of }`, or `{ ok: false, why }` in the words the person reads (`early`: the date is one
 *  it takes, and its evening has not come). The day before the calendar's is taken here, and the tool asks its word for it. */
export function check(which, date, now, ramadanOf) {
  const w = WHICH[which]
  if (!w) return { ok: false, why: `اكتب واحدًا من: ${Object.keys(WHICH).join('، ')}` }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !Number.isFinite(at(date)) || iso(at(date)) !== date) return { ok: false, why: 'اكتب التاريخ هكذا: 2027-03-09' }
  const of = announcement(which, now, ramadanOf)
  if (![of.before, of.calendar, of.next].includes(date))
    return { ok: false, of, why: `${w.ar} في التقويم ${TEXT(of.calendar)}، فلا يُقبل إلا هو أو ${TEXT(of.next)}، أو ${TEXT(of.before)} بكلمة تأكيد. والمكتوب ${TEXT(date)}.` }
  const t = riyadh(now)
  // (a day before the calendar's is said on the evening before its month begins)
  const evening = date === of.before && at(addDays(date, -w.day)) < at(of.evening) ? addDays(date, -w.day) : of.evening
  if (t.date < evening || (t.date === evening && t.hour < 17)) return { ok: false, early: true, of, why: `ليلة الترائي مساء ${TEXT(evening)}، ولا إعلان قبلها.` }
  return { ok: true, of }
}
