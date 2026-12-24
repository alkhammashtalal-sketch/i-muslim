// The Ramadan page's new sections (Ramadan 1.4.0; QUEUE 24 December 11:43 item 4; r140/spec.md §2–§5): «عند الإفطار»'s
// hours, the arc of the fast, the suhoor alarm's next ring, the khatma card and its sheet, the Maghrib notification's
// page, and the words in the 32 languages. With a fake clock and the app's own prayer times; no drawing here.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())
afterAll(() => vi.unstubAllGlobals())

const M = await import('../../web/src/v2/daily/ramadan/parts/model')
const T = await import('../../web/src/v2/daily/ramadan/parts/text')
const { COUNT_AR, RAMADAN_PARTS } = await import('../../web/src/v2/daily/ramadan/parts/strings')
const { TODAY } = await import('../../web/src/v2/daily/strings-today')
const { HOME } = await import('../../web/src/v2/home/strings')
const { fill, plural } = await import('../../web/src/v2/daily/format')
const K = await import('../../web/src/v2/ramadan/khatma')
const S = await import('../../web/src/native/suhoor')
const { tapUrl, IFTAR_URL } = await import('../../web/src/native/iftar-tap')
const { reminderOf } = await import('../../web/src/daily/goal-reminders')
const { portions } = await import('../../web/src/v2/reading/meta')
const { LANG_REGISTRY } = await import('../../shared/langs')
type Goal = import('../../web/src/daily/goals').Goal
type Lang = import('../../shared/api').Lang
type Ward = import('../../web/src/v2/reading/store').Ward

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const LANGS = LANG_REGISTRY.map((l) => l.code) as Lang[]
const MIN = 60_000
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const OPTS = { method: 'UmmAlQura', asr: 'shafi' } as const
const riyadh = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+03:00`)
const fast = (at: Date, offset = 0, occasions = {}) => M.fastToday(RIYADH, at, offset, OPTS, occasions)
const ward = (days: number, done: number): Ward => ({ days, done, reminder: false }) as unknown as Ward

describe('«عند الإفطار»: from Asr to Isha on the days of Ramadan', () => {
  it('Ramadan 1448 begins on 8 February 2027: nothing the day before, every day to 8 March, nothing after', () => {
    expect(fast(riyadh('2027-02-07', '17:50'))).toBeNull()
    for (const d of ['2027-02-08', '2027-02-20', '2027-03-08']) expect(fast(riyadh(d, '12:00')), d).not.toBeNull()
    expect(fast(riyadh('2027-03-09', '12:00'))).toBeNull()
  })
  it('open at the Asr adhan, folded at the Isha adhan, and folded in the morning', () => {
    const t = fast(riyadh('2027-02-20', '12:00'))!
    const at = (d: Date, ms = 0) => M.iftarOpen(t, new Date(d.getTime() + ms))
    expect([at(t.asr, -1), at(t.asr), at(t.maghrib), at(t.isha, -1), at(t.isha), at(t.fajr)]).toEqual([false, true, true, true, false, false])
    expect(M.iftarOpen(null, t.maghrib)).toBe(false)
  })
  it('the last day’s iftar is Ramadan’s, though Shawwal’s night begins at that Maghrib', () => {
    const t = fast(riyadh('2027-03-08', '18:20'))!
    expect(M.iftarOpen(t, new Date(t.maghrib.getTime() + 5 * MIN))).toBe(true)
  })
  it('after the announcement: the offset moves the days, and the server’s switch takes them away', () => {
    expect(fast(riyadh('2027-02-07', '12:00'), 1)).not.toBeNull()
    expect(fast(riyadh('2027-02-08', '12:00'), -1)).toBeNull()
    expect(fast(riyadh('2027-02-20', '12:00'), 0, { ramadan: { on: false } })).toBeNull()
  })
  it('without a place nothing opens by the hour', () => {
    expect(M.fastToday(null, riyadh('2027-02-20', '17:00'), 0, OPTS, {})).toBeNull()
  })
  it('Isha is Ramadan’s own by Umm al-Qura: two hours after Maghrib', () => {
    const t = fast(riyadh('2027-02-20', '12:00'))!
    expect(Math.round((t.isha.getTime() - t.maghrib.getTime()) / MIN)).toBe(120)
  })
})

describe('the arc from Fajr to Maghrib', () => {
  it('0 at the Fajr adhan, a half at its middle, none before it or from the Maghrib adhan', () => {
    const t = fast(riyadh('2027-02-20', '12:00'))!
    const mid = new Date((t.fajr.getTime() + t.maghrib.getTime()) / 2)
    expect(M.fastPassed(t, t.fajr)).toBe(0)
    expect(M.fastPassed(t, mid)).toBeCloseTo(0.5, 6)
    expect(M.fastPassed(t, new Date(t.fajr.getTime() - 1))).toBeNull()
    expect(M.fastPassed(t, t.maghrib)).toBeNull()
    expect(M.fastPassed(null, mid)).toBeNull()
  })
})

describe('«منبّه السحور»: the next ring', () => {
  const next = (now: Date, prefs: Partial<typeof S.SUHOOR_DEFAULTS> = {}) =>
    M.suhoorNext(S.suhoorSlots({ place: RIYADH, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs: { ...S.SUHOOR_DEFAULTS, on: true, ...prefs }, now }), now, RIYADH.timeZone)
  it('the evening before: tomorrow, 45 minutes before that day’s Fajr adhan', () => {
    const n = next(riyadh('2027-02-19', '21:00'))!
    expect(n).toMatchObject({ inDays: 1, day: { y: 2027, m: 2, d: 20 } })
    expect(n.fajr.getTime() - n.at.getTime()).toBe(45 * MIN)
  })
  it('after midnight: today; once it has rung: tomorrow', () => {
    expect(next(riyadh('2027-02-20', '01:00'))!.inDays).toBe(0)
    expect(next(riyadh('2027-02-20', '05:00'))!.inDays).toBe(1)
  })
  it('turned on in December: the first day of Ramadan, by its date and not «tomorrow»', () => {
    const n = next(riyadh('2026-12-24', '17:00'))!
    expect(n.day).toEqual({ y: 2027, m: 2, d: 8 })
    expect(n.inDays).toBe(46)
  })
  it('off: none', () => expect(next(riyadh('2027-02-19', '21:00'), { on: false })).toBeNull())
})

describe('«ختمة رمضان»', () => {
  const span = K.ramadanSpan('2027-02-08', 0, {})!
  const begin = (count: number, today = '2027-02-08', w = ward(30, 0), fresh = true) => {
    const s = K.ramadanSpan(today, 0, {})!
    const plan = M.planFor(s, count)
    return { span: s, goals: K.withKhatmaGoal([], s, 'ختمة رمضان', today, '21:30'), ward: { ...w, ...K.startKhatma(w, plan, fresh) } as Ward }
  }
  it('one, two or three; fewer when the days left would leave a khatma under three days', () => {
    expect(M.countsOffered(29)).toEqual([1, 2, 3])
    expect([M.countsOffered(9), M.countsOffered(8), M.countsOffered(5), M.countsOffered(1)]).toEqual([[1, 2, 3], [1, 2], [1], [1]])
  })
  it('no plan before «ابدأ الخطة», whatever «وردي» holds', () => {
    expect(M.khatmaCard(span, [], ward(30, 12))).toEqual({ kind: 'none' })
    expect(M.khatmaCard(null, [], ward(30, 0))).toEqual({ kind: 'none' })
  })
  it('the count chosen comes back from the plan, from the first day and from the middle of the month', () => {
    for (const today of ['2027-02-08', '2027-02-18', '2027-02-24'])
      for (const n of M.countsOffered(K.ramadanSpan(today, 0, {})!.left)) {
        const b = begin(n, today)
        const c = M.khatmaCard(b.span, b.goals, b.ward)
        expect(c, `${today} ${n}`).toMatchObject({ kind: 'running', count: n, every: M.planFor(b.span, n).every, done: 0 })
        // and later in the month, though fewer days are left then
        expect(M.khatmaCard(K.ramadanSpan('2027-03-01', 0, {}), b.goals, b.ward)).toMatchObject({ count: n })
      }
  })
  it('today’s portion is whole pages of the Mushaf, from the first to the last of them', () => {
    const b = begin(1)
    const c = M.khatmaCard(b.span, b.goals, b.ward)
    if (c.kind === 'none') throw new Error('no plan')
    expect(c.portion).toMatchObject({ from: [1, 1], first: 1 })
    expect(c.portion!.last).toBeGreaterThanOrEqual(c.portion!.first)
    expect(c.pages * c.every).toBeGreaterThanOrEqual(604)
    const end = M.khatmaCard(b.span, b.goals, { ...b.ward, done: portions(b.ward.days).length - 1 } as Ward)
    expect(end.kind === 'running' && end.portion!.last).toBe(604)
  })
  it('read to its end: finished, with no portion', () => {
    const b = begin(3)
    const c = M.khatmaCard(b.span, b.goals, { ...b.ward, done: 99 } as Ward)
    expect(c).toMatchObject({ kind: 'finished', portion: null })
    if (c.kind !== 'none') expect(c.done).toBe(c.total)
  })
  it('a khatma under way may go on from its place; begun afresh it starts at the first page', () => {
    expect([M.wardRunning(ward(30, 0)), M.wardRunning(ward(30, 12)), M.wardRunning(ward(30, 30))]).toEqual([false, true, false])
    const on = begin(1, '2027-02-08', ward(30, 12), false)
    const c = M.khatmaCard(on.span, on.goals, on.ward)
    expect(c.kind === 'running' && c.portion!.first).toBeGreaterThan(200)
    expect(begin(1, '2027-02-08', ward(30, 12), true).ward.done).toBe(0)
  })
  it('the reminder: after Isha on every day left, in five-minute steps, and 21:30 without a place', () => {
    const at = M.remindAt(RIYADH, span, '2027-02-08', OPTS)
    expect(at).toMatch(/^2[0-3]:[0-5][05]$/)
    for (let i = 0; i < span.days; i++) {
      const t = fast(new Date(riyadh('2027-02-08', '12:00').getTime() + i * 86_400_000))!
      const isha = new Intl.DateTimeFormat('en-GB', { timeZone: RIYADH.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t.isha)
      expect(at > isha, `${i}: ${isha}`).toBe(true)
    }
    expect(M.remindAt(null, span, '2027-02-08', OPTS)).toBe('21:30')
    // the far north: never past half past eleven
    expect(M.remindAt({ lat: 64.1466, lng: -21.9426, timeZone: 'Atlantic/Reykjavik' }, span, '2027-02-08', { method: 'MuslimWorldLeague', asr: 'shafi' }) <= '23:30').toBe(true)
  })
  it('its hour shows only while it rings; turned off, the goal and its marks stay', () => {
    const b = begin(1)
    const on = M.khatmaCard(b.span, b.goals, b.ward)
    expect(on.kind !== 'none' && on.remind).toEqual(['21:30'])
    const quiet = M.quietKhatmaGoal([{ id: 'x', title: 'x', createdAt: '', doneDays: [] } as unknown as Goal, ...b.goals], 1448)
    expect(quiet).toHaveLength(2)
    expect(reminderOf(quiet[1])?.on).toBe(false)
    const off = M.khatmaCard(b.span, quiet, b.ward)
    expect(off.kind !== 'none' && off.remind).toBeNull()
  })
})

describe('the Maghrib notification opens the iftar in Ramadan', () => {
  const day = (d: number, m = 2) => ({ y: 2027, m, d })
  it('on its days alone, by the date and the switch the phone has when it is tapped', () => {
    expect(tapUrl('/today/times', 'maghrib', day(8), 0, {})).toBe(IFTAR_URL)
    expect(tapUrl('/today/times', 'maghrib', day(8, 3), 0, {})).toBe(IFTAR_URL)
    for (const [d, offset, occ] of [[day(7), 0, {}], [day(9, 3), 0, {}], [day(8), -1, {}], [day(20), 0, { ramadan: { on: false } }]] as const) expect(tapUrl('/today/times', 'maghrib', d, offset, occ)).toBe('/today/times')
  })
  it('no other alert', () => {
    for (const k of ['isha', 'asr', 'fajr', 'preMaghrib', 'iqamaMaghrib', 'goal', undefined]) expect(tapUrl('/today/times', k, day(20), 0, {})).toBe('/today/times')
  })
  it('the listener uses it, and the page reads its address', () => {
    expect(read('web/src/native/device.ts')).toContain('go(tapUrl(url, extra?.kind,')
    expect(IFTAR_URL.startsWith('/today/ramadan?part=iftar')).toBe(true)
    expect(read('web/src/v2/daily/ramadan/parts/RamadanParts.tsx')).toContain("get('part') === 'iftar'")
  })
})

describe('the words', () => {
  it('every key in the 32 languages, with the same slots as the Arabic', () => {
    const slots = (v: unknown): string => [...new Set([...JSON.stringify(v).matchAll(/\{\w+\}/g)].map((m) => m[0]))].sort().join()
    const keys = Object.keys(RAMADAN_PARTS.ar) as (keyof typeof RAMADAN_PARTS.ar)[]
    expect(LANGS).toHaveLength(32)
    for (const l of LANGS) for (const k of keys) {
      const v = RAMADAN_PARTS[l][k]
      expect(v, `${l}.${k}`).toBeTruthy()
      expect(slots(v), `${l}.${k}`).toBe(slots(RAMADAN_PARTS.ar[k]))
      if (l !== 'ar') expect(JSON.stringify(v), `${l}.${k}`).not.toBe(JSON.stringify(RAMADAN_PARTS.ar[k]))
    }
  })
  it('«عند الإفطار», never «دعاء الإفطار» (the encyclopedia’s own explanation of 65511)', () => {
    expect(RAMADAN_PARTS.ar.iftarTitle).toBe('عند الإفطار')
    for (const l of LANGS) expect(JSON.stringify(RAMADAN_PARTS[l]), l).not.toMatch(/دعاء الإفطار|دعائے افطار|\bdua\b|\bdu'?a\b/i)
  })
  it('the minutes and what is left, in good Arabic', () => {
    const on = (min: 15 | 30 | 45 | 60 | 90) => T.withBi(fill(RAMADAN_PARTS.ar.suhoorOn, { d: S.minutesText(min, 'ar') }))
    expect(on(45)).toBe('قبل الفجر بـ٤٥ دقيقة')
    expect(on(60)).toBe('قبل الفجر بساعة')
    const left = (min: number) => T.timeLeft(min * MIN, 'ar', TODAY.ar)
    expect(left(155)).toMatch(/^ساعتان و/)
    expect(left(2)).toBe('دقيقتان')
    expect(left(102)).toBe('ساعة و٤٢ دقيقة')
  })
  it('a line that begins with a day begins with a capital where the language has them', () => {
    for (const l of LANGS) {
      const line = T.sentenceStart(fill(RAMADAN_PARTS[l].next, { day: HOME[l].occ.tomorrow, time: '4:24', fajr: '5:09' }), l)
      const c = [...line][0]
      expect(c, `${l}: ${line}`).toBe(c.toLocaleUpperCase(l))
      expect(line).toContain('4:24')
    }
    expect(T.sentenceStart('iyi', 'tr')).toBe('İyi')
  })
  it('the plan’s lines in each language’s own plural, and the counts as words in Arabic', () => {
    for (const l of LANGS) for (const n of [1, 2, 3, 21]) for (const k of ['planLine', 'pagesDay'] as const) expect(plural(RAMADAN_PARTS[l][k], n, l, { d: 'x' }), `${l}.${k} ${n}`).not.toMatch(/undefined|\{n\}/)
    expect(COUNT_AR).toHaveLength(3)
  })
  it('the hour of a reminder on the phone’s clock', () => {
    expect(T.hourText('21:30', 'en')).toMatch(/^9:30/)
    expect(T.hourText('21:30', 'ar')).toMatch(/٩:٣٠/)
  })
})

describe('one place for each thing', () => {
  const page = read('web/src/v2/daily/ramadan/RamadanPage.tsx')
  const premium = read('web/src/v2/polish/times/RamadanPremium.tsx')
  it('both designs draw the same sections, in the same order, over the same table', () => {
    for (const s of [page, premium]) expect(s.match(/<RamadanParts /g)).toHaveLength(1)
    const parts = read('web/src/v2/daily/ramadan/parts/RamadanParts.tsx')
    const at = ['<IftarSection open', '<Rows skin', '<KhatmaSection card'].map((x) => parts.indexOf(x))
    expect(at).toEqual([...at].sort((a, b) => a - b))
    expect(Math.min(...at)).toBeGreaterThan(0)
  })
  it('the iftar’s words come from the situations’ data, never written in the page', () => {
    const parts = read('web/src/v2/daily/ramadan/parts/RamadanParts.tsx')
    expect(parts).toContain("situation('iftar')")
    expect(parts).not.toMatch(/ذهب الظم|65511"|hadeethenc\.com/)
  })
  it('the alarm changes only through applySuhoor, and the Hijri offset only through saveHijriOffset, each from a tap', () => {
    const s = read('web/src/native/SuhoorSettings.tsx')
    expect(s.match(/applySuhoor\(/g)).toHaveLength(1)
    expect(s).toContain('.applySuhoor(at, lang)')
    // a tap over one still being set is kept, never dropped
    expect(s).toContain('const was = want.current ?? saved\n    want.current = { ...was, ...change(was) }')
    expect(s).not.toMatch(/if \(busy\) return/)
    expect(s).not.toContain('saveSuhoorPrefs')
    const h = read('web/src/v2/daily/HijriAdjust.tsx')
    expect(h.match(/saveHijriOffset\(/g)).toHaveLength(1)
    expect(read('web/src/v2/daily/Calendar.tsx')).toContain("import { OffsetChoices } from './HijriAdjust'")
    expect(read('web/src/v2/daily/Calendar.tsx')).not.toContain('function OffsetChoices')
  })
  it('the settings carry both rows in both designs; the alarm in the app only', () => {
    for (const f of ['web/src/components/Sheets.tsx', 'web/src/v2/polish/settings/SettingsPremium.tsx']) {
      expect(read(f), f).toContain('<SuhoorSettings lang={lang} />')
      expect(read(f), f).toContain('<HijriSettings lang={lang} />')
    }
    expect(read('web/src/native/SuhoorSettings.tsx')).toContain("if (platform() === 'web') return null")
  })
})
