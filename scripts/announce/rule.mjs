// The dates an announcement of the Supreme Court may carry (QUEUE 24 Dec 2026 23:42 item 8): the calendar's day (Umm
// al-Qura) or the day after it, nothing else, and nothing before the evening the crescent is looked for. No network and no
// file here: scripts/announce.mjs asks these before it shows or writes anything (worker/test/announce-1224.test.ts).

const DAY = 86_400_000
const UMALQURA = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })
const at = (date) => Date.parse(`${date}T12:00:00Z`)
const iso = (t) => new Date(t).toISOString().slice(0, 10)
export const addDays = (date, n) => iso(at(date) + n * DAY)

/** What is announced, each on the evening of the twenty-ninth of the month before: the first of Ramadan, the first of
 *  Shawwal, and the first of Dhul Hijjah, said by its Eid, the tenth. */
export const WHICH = Object.freeze({
  ramadan: Object.freeze({ month: 9, day: 1, before: 8, ar: 'أول رمضان' }),
  fitr: Object.freeze({ month: 10, day: 1, before: 9, ar: 'عيد الفطر' }),
  adha: Object.freeze({ month: 12, day: 10, before: 11, ar: 'عيد الأضحى' }),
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

/** The announcement an instant belongs to: the one whose day passed at most three days ago, else the next to come.
 *  `evening`: the calendar's twenty-ninth of the month before; `calendar`: the calendar's day; `next`: the day after. */
export function announcement(which, now) {
  const w = WHICH[which]
  if (!w) return null
  const today = riyadh(now).date
  for (let i = -3; i < 390; i++) {
    const calendar = addDays(today, i)
    const h = hijri(calendar)
    if (h.month !== w.month || h.day !== w.day) continue
    let evening = addDays(calendar, -w.day)
    while (hijri(evening).day !== 29) evening = addDays(evening, -1)
    return { which, key: `${h.year}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}`, evening, calendar, next: addDays(calendar, 1) }
  }
  return null
}

const TEXT = (date) => new Intl.DateTimeFormat('ar-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(at(date)))
export const dateText = TEXT

/** May this date be written now? `{ ok: true, of }`, or `{ ok: false, why }` in the words the person reads. */
export function check(which, date, now) {
  const w = WHICH[which]
  if (!w) return { ok: false, why: `اكتب واحدًا من: ${Object.keys(WHICH).join('، ')}` }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !Number.isFinite(at(date)) || iso(at(date)) !== date) return { ok: false, why: 'اكتب التاريخ هكذا: 2027-03-09' }
  const of = announcement(which, now)
  if (date !== of.calendar && date !== of.next)
    return { ok: false, of, why: `${w.ar} في التقويم ${TEXT(of.calendar)}، فلا يُقبل إلا هو أو ${TEXT(of.next)}. والمكتوب ${TEXT(date)}.` }
  const t = riyadh(now)
  if (t.date < of.evening || (t.date === of.evening && t.hour < 17)) return { ok: false, early: true, of, why: `ليلة الترائي مساء ${TEXT(of.evening)}، ولا إعلان قبلها.` }
  return { ok: true, of }
}
