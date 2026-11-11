// «يومك وحفظك» (add-ons 0072-add153, 0072-add154, 0072-add163 §٢; boards relay/w1/0072-review-queue/yomak-hifz/):
// - every hadith the screens show is our row byte for byte (data/processed/hadith.jsonl, when present), with its grade,
//   attribution and the al-Bukhari and Muslim numbers of its references; none typed in the code; no weak hadith in a
//   plan; «حتى يكون هواه تبعًا» out of the plan; what waits for the coordinator's file has an empty slot;
// - the khatma: three days at the least in every plan the app makes, a month by default, seven suggested;
// - «حالي اليوم» and the fasts to make up as add154 §١ sets them (no general day of excuse, no fatwa text);
// - the plan's days cut at the ends of ayat, its pause, and the storage round trips (the plan, the review cards by juz,
//   the fasts' count in iCloud; «حالي اليوم» on the device only).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'

class MemStorage {
  m = new Map<string, string>()
  get length() {
    return this.m.size
  }
  key = (i: number) => [...this.m.keys()][i] ?? null
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
const mem = new MemStorage()
// before 1.3 the cards were in one key: the move to the keys by juz is checked below
mem.setItem('imuslim.hifz.v1', JSON.stringify({ v: 1, cards: { '50': { due: '2026-11-01T00:00:00.000Z', stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 1, learning_steps: 0, reps: 1, lapses: 0, state: 2 } }, dismissed: '2026-11-10' }))
vi.stubGlobal('localStorage', mem)

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const json = (f: string) => JSON.parse(read(f))

const M = await import('../../web/src/v2/wird/model')
const D = await import('../../web/src/v2/wird/days')
const H = await import('../../web/src/v2/wird/hadiths')
const S = await import('../../web/src/v2/wird/state-sources')
const { PENDING } = await import('../../web/src/v2/wird/pending')
const { CLOUD_KEYS } = await import('../../web/src/storage/cloud')
const { JUZ_KEYS, duePages, pageJuz } = await import('../../web/src/quran/mushaf/hifz-keys')
const HS = await import('../../web/src/quran/mushaf/hifz-store')
const FS = await import('../../web/src/v2/wird/forty-store')
const { WIRD } = await import('../../web/src/v2/wird/strings')
const { WIRD_PLAN } = await import('../../web/src/v2/wird/strings-plan')
const { SURA_AYAT, pageOf } = await import('../../web/src/v2/reading/meta')

const WIRD_HADITHS = json('web/src/v2/wird/wird-hadiths.json')
const FORTY = json('web/src/v2/wird/forty.json').forty as import('../../web/src/v2/wird/hadiths').FortyItem[]
const SOURCES = json('web/src/v2/wird/state-sources.json').sources as Record<string, import('../../web/src/v2/wird/state-sources').SourceRef>

// verify.md §١–٣ (relay/w1/0072-review-queue/yomak-hifz/verify.md): the ids, in their two parts
const AGREED = ['66511', '66512', '66513', '66514', '66515', '66517', '66520', '66527', '66533']
const OTHERS = ['4216', '4302', '4307', '65255', '66510', '66516', '66518', '66519', '66521', '66522', '66524', '66525', '66526', '66529', '66530', '66531', '66532', '66540']

describe('the hadiths: our rows, byte for byte (verify.md)', () => {
  it('the ids: «تعاهدوا» 5907, «أدومها» 66227, the three sources, the 27 of the Forty in two parts (9 agreed upon), 66535 out', () => {
    expect(H.TAAHADU.id).toBe('5907')
    expect(H.ADWAMUHA.id).toBe('66227')
    expect(Object.fromEntries(Object.entries(S.SOURCES).map(([k, v]) => [k, v.id]))).toEqual({ travel: '65532', ill: '10951', hayd: '3449' })
    expect(FORTY.filter((f) => f.part === 'agreed').map((f) => f.id)).toEqual(AGREED)
    expect(FORTY.filter((f) => f.part === 'others').map((f) => f.id)).toEqual(OTHERS)
    expect(H.FORTY_IDS).toEqual([...AGREED, ...OTHERS])
    expect(H.FORTY_IDS).not.toContain('66535')
    expect(WIRD_HADITHS.outOfPlan).toEqual(['66535'])
  })

  it('the numbers as verify.md read them: «تعاهدوا» Muslim 791 with no al-Bukhari number; «أدومها» al-Bukhari 6465 and Muslim 783', () => {
    expect([H.TAAHADU.bukhari, H.TAAHADU.muslim, H.TAAHADU.attribution, H.TAAHADU.grade]).toEqual([null, 791, 'متفق عليه', 'صحيح'])
    expect([H.ADWAMUHA.bukhari, H.ADWAMUHA.muslim, H.ADWAMUHA.attribution]).toEqual([6465, 783, 'متفق عليه'])
    expect(Object.fromEntries(FORTY.filter((f) => f.part === 'agreed').map((f) => [f.id, [f.bukhari, f.muslim]]))).toEqual({
      '66511': [6953, 1907], '66512': [8, 16], '66513': [7454, 2643], '66514': [2697, 1718], '66515': [52, 1599], '66517': [7288, 1337], '66520': [13, 45], '66527': [2989, 720], '66533': [6491, 131],
    })
    // «أدومها» is shown up to the end of the answer: a slice of the row, ending «أَدْوَمُهَا وَإِنْ قَلَّ»»
    expect(H.ADWAMUHA.text.startsWith(H.ADWAMUHA.cut!)).toBe(true)
    expect(H.ADWAMUHA.cut!.endsWith('»')).toBe(true)
    expect(H.ADWAMUHA.cut).toContain('أَدْوَمُهَا')
  })

  it('no weak hadith in any plan: the Forty are sahih or hasan by HadeethEnc, their grades as written (who graded them kept)', () => {
    for (const f of FORTY) {
      expect(f.grade).not.toMatch(/ضعيف|موضوع|منكر|باطل|لا أصل/)
      expect(f.grade === 'صحيح' || f.grade === 'حسن' || /^قال (النووي|الترمذي): حديث حسن$/.test(f.grade), `${f.id} ${f.grade}`).toBe(true)
    }
    expect(FORTY.find((f) => f.id === '4216')!.grade).toBe('قال النووي: حديث حسن')
    expect(FORTY.find((f) => f.id === '4302')!.grade).toBe('قال الترمذي: حديث حسن')
    // the agreed-upon part: both Sahihs' numbers; the others: not both
    for (const f of FORTY) expect(f.part === 'agreed').toBe(!!(f.bukhari && f.muslim))
  })

  it('what waits for the coordinator’s file is an empty slot: no text until it is copied from the file', () => {
    expect(PENDING.khatma).toEqual([])
    expect(PENDING.forty).toEqual([])
    expect(PENDING.taahaduBukhari).toBeNull()
    expect(PENDING.hadith41).toBeNull()
    expect(PENDING.ibnRajab).toBeNull()
    expect(PENDING.fortyTotal).toBe(42)
    expect(PENDING.sha256).toBe('818d8e175ce6d95d2490895d6255df5776aa7a14eb65641cb1a44beb035caafe')
    // the khatma's place draws nothing while the slot is empty
    expect(read('web/src/v2/wird/KhatmaHadiths.tsx')).toMatch(/if \(!PENDING\.khatma\.length\) return null/)
  })

  it('no hadith is typed in the code: none of the texts, titles or cuts appears in a source file of web/src', () => {
    const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(dir, e.name)] : []))
    const all = files(path.join(ROOT, 'web/src')).map((f) => fs.readFileSync(f, 'utf8'))
    const texts = [H.TAAHADU.text, H.ADWAMUHA.text, H.ADWAMUHA.cut!, ...FORTY.flatMap((f) => [f.text, f.title])]
    for (const t of texts) expect(all.some((src) => src.includes(t))).toBe(false)
    // the screens read them from the data files only
    for (const f of ['WirdPlan.tsx', 'FiveMinutes.tsx', 'Forty.tsx']) expect(read(`web/src/v2/wird/${f}`)).not.toMatch(/[ً-ْ]{2,}/)
  })

  it('two hadiths only on the plan’s screens: «تعاهدوا» on the setting (once), «أدومها» on the five minutes', () => {
    const plan = read('web/src/v2/wird/WirdPlan.tsx')
    expect(plan.match(/<HadithQuote /g)).toHaveLength(1)
    expect(plan).toMatch(/q=\{\{ \.\.\.TAAHADU/)
    // under the setting only (the <Setup> form), never on the plan once made
    const setup = plan.slice(plan.indexOf('function Setup()'), plan.indexOf('function DaysList'))
    expect(setup).toContain('<HadithQuote ')
    const five = read('web/src/v2/wird/FiveMinutes.tsx')
    expect(five.match(/<HadithQuote /g)).toHaveLength(1)
    expect(five).toContain('q={ADWAMUHA} text={ADWAMUHA.cut}')
    for (const f of ['WirdCard.tsx', 'SelfTest.tsx', 'Qada.tsx', 'TodayState.tsx']) expect(read(`web/src/v2/wird/${f}`)).not.toContain('<HadithQuote')
  })

  describe.skipIf(!HAS_HADITH)('against data/processed/hadith.jsonl', () => {
    const rows = new Map<string, Record<string, Record<string, string>>>()
    const ids = ['5907', '66227', '65532', '10951', '3449', '66535', ...AGREED, ...OTHERS]
    for (const line of hadithLinesOf(ids)) {
      const r = JSON.parse(line)
      if (!rows.has(r.id)) rows.set(r.id, {})
      rows.get(r.id)![r.lang] = r
    }
    const sahih = (ref: string, book: string) => {
      const at = ref.indexOf(book)
      const m = at < 0 ? null : ref.slice(at + book.length).match(/^\s*(?:\([^)]*\/[^)]*\)\s*)?\((\d+)\)/)
      return m ? Number(m[1]) : null
    }
    const checkTr = (id: string, tr: Record<string, Record<string, string>>, fields: string[]) => {
      for (const [lang, t] of Object.entries(tr)) {
        const row = rows.get(id)![lang]
        expect(row, `${id} ${lang}`).toBeTruthy()
        for (const f of fields) expect(t[f], `${id} ${lang} ${f}`).toBe(row[f])
        expect(row.hadeeth).not.toBe(rows.get(id)!.ar.hadeeth)
      }
    }

    it('5907 and 66227: the text, grade, attribution and numbers are the Arabic row’s; each translation is its language’s row', () => {
      for (const q of [H.TAAHADU, H.ADWAMUHA]) {
        const ar = rows.get(q.id)!.ar
        expect(q.text).toBe(ar.hadeeth)
        expect(q.grade).toBe(ar.grade)
        expect(q.attribution).toBe(ar.attribution)
        expect(q.bukhari).toBe(sahih(ar.reference, 'صحيح البخاري'))
        expect(q.muslim).toBe(sahih(ar.reference, 'صحيح مسلم'))
        checkTr(q.id, q.tr as never, ['hadeeth', 'grade', 'attribution'])
      }
      // «تفلتًا», as HadeethEnc words it (verify.md: not «تفصيًا»)
      expect(H.TAAHADU.text.replace(/[\u064B-\u0652]/g, '')).toContain('أشد تفلتا من الإبل')
      // the English of 5907 as verify.md copied it
      expect(H.TAAHADU.tr.en.hadeeth).toContain('Keep on reciting this Qur')
      expect([H.TAAHADU.tr.en.grade, H.TAAHADU.tr.en.attribution]).toEqual(['Authentic', 'Agreed upon'])
      // 66227 has no English in HadeethEnc: the Arabic is shown with a line saying so
      expect(H.ADWAMUHA.tr.en).toBeUndefined()
    })

    it('the three sources: the grade, attribution and numbers of their rows; no text kept', () => {
      for (const s of Object.values(SOURCES)) {
        const ar = rows.get(s.id)!.ar
        expect([s.grade, s.attribution, s.bukhari, s.muslim]).toEqual([ar.grade, ar.attribution, sahih(ar.reference, 'صحيح البخاري'), sahih(ar.reference, 'صحيح مسلم')])
        expect(Object.keys(s)).not.toContain('text')
        checkTr(s.id, s.tr as never, ['grade', 'attribution'])
      }
      expect([SOURCES.travel.bukhari, SOURCES.travel.muslim, SOURCES.ill.bukhari, SOURCES.ill.muslim, SOURCES.hayd.bukhari, SOURCES.hayd.muslim]).toEqual([350, 685, 1117, null, 321, 335])
    })

    it('the 27 of the Forty: text, title, grade, attribution, numbers and each language’s title, grade and attribution are the rows’; all sahih or hasan by class', () => {
      for (const f of FORTY) {
        const ar = rows.get(f.id)!.ar
        expect(f.text).toBe(ar.hadeeth)
        expect(f.title).toBe(ar.title)
        expect(f.grade).toBe(ar.grade)
        expect(f.attribution).toBe(ar.attribution)
        expect([f.bukhari, f.muslim]).toEqual([sahih(ar.reference, 'صحيح البخاري'), sahih(ar.reference, 'صحيح مسلم')])
        expect(['sahih', 'hasan']).toContain(ar.class)
        checkTr(f.id, f.tr as never, ['title', 'grade', 'attribution'])
      }
    })

    it('66535 «حتى يكون هواه تبعًا» is in our data without Ibn Rajab’s words, so it stays out of the plan (add163 §٢.5)', () => {
      const ar = rows.get('66535')!.ar
      expect(ar.grade).toBe('قال النووي: حديث صحيح')
      expect(PENDING.ibnRajab).toBeNull()
      expect(H.FORTY_IDS).not.toContain('66535')
    })
  })
})

describe('the khatma: three days at the least (add163 §٢.2)', () => {
  it('every length the app makes is three days or more, a month by default, seven suggested', () => {
    expect(M.KHATMA_MIN_DAYS).toBe(3)
    expect(M.KHATMA_DEFAULT_DAYS).toBe(30)
    expect(M.KHATMA_SUGGESTED_DAYS).toBe(7)
    expect([1, 2, 3, 0, -5, NaN, 7, 30, 604, 999].map(M.clampKhatmaDays)).toEqual([3, 3, 3, 3, 3, 30, 7, 30, 604, 604])
    const ward = read('web/src/v2/reading/Ward.tsx')
    expect(ward).toContain('const d = clampKhatmaDays(days)')
    expect(ward).toContain('const PRESETS = [KHATMA_DEFAULT_DAYS, KHATMA_SUGGESTED_DAYS, 15, 60]')
    expect(ward).toContain('disabled={ward.days <= KHATMA_MIN_DAYS}')
    expect(ward).not.toMatch(/Math\.max\(1, Math\.min\(604/)
  })

  it('a length of one or two days kept before 1.3 reads as three', async () => {
    mem.setItem('muslim.reading.v1', JSON.stringify({ bookmarks: [], notes: [], ward: { days: 1, done: 0, reminder: false }, favReciters: [] }))
    vi.resetModules()
    const R = await import('../../web/src/v2/reading/store')
    R.setWard({})
    expect(JSON.parse(mem.getItem('muslim.reading.v1')!).ward).toEqual({ days: 3, done: 0, reminder: false })
    mem.removeItem('muslim.reading.v1')
  })
})

describe('«حالي اليوم» and the fasts to make up (add154 §١)', () => {
  const day = '2026-11-11'
  it('four states, no general day of excuse; nothing asked of the five on menstruation or postnatal bleeding only', () => {
    expect(M.STATES).toEqual(['home', 'travel', 'ill', 'hayd'])
    expect(M.STATES.map(M.prayersAsked)).toEqual([true, true, true, false])
    // each state's source is its hadith (no fatwa text): travel 65532, ill 10951, menstruation or postnatal bleeding 3449
    expect(Object.fromEntries(Object.entries(M.STATE_SOURCE).map(([k, v]) => [k, S.SOURCES[v].id]))).toEqual({ travel: '65532', ill: '10951', hayd: '3449' })
    for (const lang of ['ar', 'en'] as const) {
      const all = JSON.stringify({ ...WIRD[lang], ...WIRD_PLAN[lang] })
      expect(all).not.toMatch(/عذر|excuse/i)
      expect(all).not.toContain('!')
    }
  })

  it('the state keeps each day until changed, or holds that day only; the travel marks are the day’s own', () => {
    let s = M.setState({ state: 'home', day: '', keep: true }, day, 'travel')
    expect(M.stateOn(s, day)).toEqual({ state: 'travel', how: [] })
    s = M.toggleHow(s, day, 'qasr')
    s = M.toggleHow(s, day, 'jam')
    expect(M.stateOn(s, day).how).toEqual(['qasr', 'jam'])
    expect(M.stateOn(s, '2026-11-12')).toEqual({ state: 'travel', how: [] })
    expect(M.stateOn({ ...s, keep: false }, '2026-11-12').state).toBe('home')
    s = M.toggleHow(s, day, 'qasr')
    expect(M.stateOn(s, day).how).toEqual(['jam'])
  })

  it('in Ramadan the four reasons add the day to the make-up once; the same reason again takes it back', () => {
    expect(M.FAST_REASONS).toEqual(['travel', 'ill', 'hayd', 'nifas'])
    let q: import('../../web/src/v2/wird/model').Qada = { owed: 0, made: 0 }
    let s: import('../../web/src/v2/wird/model').TodayState = { state: 'home', day: '', keep: true }
    ;({ qada: q, state: s } = M.fastNotToday(q, s, day, 'travel', 1448))
    expect(q).toEqual({ owed: 1, made: 0, year: 1448, shown: true })
    ;({ qada: q, state: s } = M.fastNotToday(q, s, day, 'hayd', 1448))
    expect(q.owed).toBe(1)
    expect(s.fast).toEqual({ day, reason: 'hayd' })
    ;({ qada: q, state: s } = M.fastNotToday(q, s, day, 'hayd', 1448))
    expect(q.owed).toBe(0)
    expect(s.fast).toBeUndefined()
    ;({ qada: q, state: s } = M.fastNotToday(q, s, '2026-11-12', 'ill', 1448))
    ;({ qada: q, state: s } = M.fastNotToday(q, s, '2026-11-13', 'nifas', 1448))
    expect(M.qadaLeft(q)).toBe(2)
    q = M.madeUp(q)
    expect(M.qadaLeft(q)).toBe(1)
    q = M.madeUp(q, true)
    expect(M.qadaLeft(q)).toBe(2)
    expect(M.adjustOwed({ owed: 2, made: 2 }, -1)).toEqual({ owed: 2, made: 2 })
    expect(M.adjustOwed({ owed: 2, made: 1 }, 1).owed).toBe(3)
    // after everything was made up, a new Ramadan's day starts the count for that Ramadan
    expect(M.fastNotToday({ owed: 3, made: 3, year: 1447 }, { state: 'home', day: '', keep: true }, day, 'ill', 1448).qada).toEqual({ owed: 1, made: 0, year: 1448, shown: true })
  })
})

describe('the plan: days cut at the ends of ayat (board B2)', () => {
  it('Al ‘Imran in five lines a day: contiguous, from 3:1 to 3:200, each day within five lines unless one ayah is longer', () => {
    const { from, to } = D.rangeOf({ kind: 'sura', n: 3 })
    expect([from, to]).toEqual([[3, 1], [3, 200]])
    const ends = D.planEnds(from, to, 5)
    expect(ends.at(-1)).toEqual([3, 200])
    let at: [number, number] = from
    for (const e of ends) {
      const lines = D.endLine(e) - D.startLine(at) + 1
      expect(lines <= 5 || (at[0] === e[0] && at[1] === e[1]), `${at} → ${e}: ${lines}`).toBe(true)
      at = M.next(e)
    }
    // the 1439 print: Al ‘Imran is pages 50–76
    expect([pageOf(3, 1), pageOf(3, 200)]).toEqual([50, 76])
  })

  it('a juz: Juz 30 from An-Naba’ 1 to An-Nas 6; a page a day takes about its pages', () => {
    const { from, to } = D.rangeOf({ kind: 'juz', n: 30 })
    expect([from, to]).toEqual([[78, 1], [114, 6]])
    const ends = D.planEnds(from, to, 15)
    expect(ends.at(-1)).toEqual([114, 6])
    // 23 pages with the surahs' headers and basmalas, which are not counted as lines memorised
    expect(ends.length).toBeGreaterThanOrEqual(17)
    expect(ends.length).toBeLessThanOrEqual(23)
    expect(D.rangeOf({ kind: 'juz', n: 1 })).toEqual({ from: [1, 1], to: [2, 141] })
    expect(SURA_AYAT[2]).toBe(286)
  })

  it('today’s portion, marked and unmarked the same day; the next waits where the reader stopped (no streak)', () => {
    let p = D.makePlan({ kind: 'sura', n: 67 }, 5, M.DEFAULT_AFTER, false, '2026-11-11')
    expect(M.todayPortion(p, '2026-11-11')).toMatchObject({ from: [67, 1], index: 0, marked: false })
    p = M.markToday(p, '2026-11-11', true)
    expect(M.todayPortion(p, '2026-11-11')).toMatchObject({ from: [67, 1], marked: true })
    expect(M.markToday(p, '2026-11-11', true)).toBe(p)
    // days later, the next portion is the one after, whatever days passed
    const t = M.todayPortion(p, '2026-11-20')!
    expect(t.from).toEqual(M.next(p.ends[0]))
    expect(M.markToday(p, '2026-11-11', false).done).toBe(0)
  })

  it('«أوقف الخطة أيامًا»: no reason asked; a day, three, a week or until resumed; the reviews move by the days paused', () => {
    expect(M.PAUSE_CHOICES).toEqual([1, 3, 7, 'resume'])
    const p = D.makePlan({ kind: 'sura', n: 67 }, 5, M.DEFAULT_AFTER, true, '2026-11-11')
    const q = M.pausePlan(p, '2026-11-11', 3, true)
    expect(q.pause).toEqual({ from: '2026-11-11', until: '2026-11-14', keepKhatma: true })
    expect(M.isPaused(q, '2026-11-13')).toBe(true)
    expect(M.todayPortion(q, '2026-11-13')).toBeNull()
    expect(M.isPaused(q, '2026-11-14')).toBe(false)
    const r = M.pausePlan(p, '2026-11-11', 'resume', false)
    expect(M.resumePlan(r, '2026-11-16')).toEqual({ plan: p, shift: 5 })
    expect(M.finishDay(p, '2026-11-11')).toBe(M.addDays('2026-11-11', p.ends.length - 1))
    // the pause sheet asks no reason
    expect(Object.keys(read('web/src/v2/wird/WirdPlan.tsx').match(/function PauseSheet[\s\S]*?\n}\n/)![0].match(/reason/gi) ?? {})).toHaveLength(0)
  })
})

describe('storage: the round trips, and what goes to iCloud (README «iCloud كما أوصيت»)', () => {
  it('the plan, «حالي اليوم» and the fasts’ count round-trip; a bad value reads as none', () => {
    const p = D.makePlan({ kind: 'juz', n: 30 }, 7, { new: 'fajr', review: 'maghrib', khatma: 'isha' }, true, '2026-11-11')
    M.savePlan(p)
    expect(M.loadPlan()).toEqual(p)
    M.savePlan(null)
    expect(mem.getItem(M.PLAN_KEY)).toBeNull()
    mem.setItem(M.PLAN_KEY, '{"v":2}')
    expect(M.loadPlan()).toBeNull()
    const s = { state: 'travel' as const, day: '2026-11-11', keep: false, how: ['qasr' as const] }
    M.saveTodayState(s)
    expect(M.loadTodayState()).toEqual(s)
    M.saveTodayState({ state: 'home', day: '2026-11-11', keep: true })
    expect(mem.getItem(M.TODAY_STATE_KEY)).toBeNull()
    M.saveQada({ owed: 4, made: 1, year: 1447, shown: true })
    expect(M.loadQada()).toEqual({ owed: 4, made: 1, year: 1447, shown: true })
    mem.setItem(M.QADA_KEY, '{"owed":-3,"made":9}')
    expect(M.loadQada()).toEqual({ owed: 0, made: 0 })
    M.saveQada({ owed: 0, made: 0 })
    expect(mem.getItem(M.QADA_KEY)).toBeNull()
  })

  it('iCloud: the plan, the hadiths’ cards, the fasts’ count and the review cards by juz; «حالي اليوم» stays on the device', () => {
    for (const k of ['muslim.wird.v1', 'muslim.wird.cards.v1', 'muslim.qada.v1', 'muslim.reading.v1', ...JUZ_KEYS]) expect(Object.keys(CLOUD_KEYS)).toContain(k)
    for (const k of ['muslim.today.state.v1', 'imuslim.hifz.v1', 'muslim.prayed.v1']) expect(Object.keys(CLOUD_KEYS)).not.toContain(k)
    expect(JUZ_KEYS).toHaveLength(30)
    expect([1, 21, 22, 41, 42, 581, 582, 604].map(pageJuz)).toEqual([1, 1, 2, 2, 3, 29, 30, 30])
  })

  it('the review cards move from the one key of 1.2 to the keys by juz on the first write; each value far under 64 KB', () => {
    // read from the old key before any write
    expect(HS.plan(new Date('2026-11-11')).due.map((x) => x.page)).toEqual([50])
    expect(duePages(new Date('2026-11-11'))).toEqual([50])
    HS.addPages([1, 22, 582, 50], new Date('2026-11-11T08:00:00Z'))
    expect(JSON.parse(mem.getItem('imuslim.hifz.v1')!)).toEqual({ v: 1, cards: {}, dismissed: '2026-11-10' })
    expect(Object.keys(JSON.parse(mem.getItem('imuslim.hifz.j01.v1')!).cards)).toEqual(['1'])
    expect(Object.keys(JSON.parse(mem.getItem('imuslim.hifz.j02.v1')!).cards)).toEqual(['22'])
    expect(Object.keys(JSON.parse(mem.getItem('imuslim.hifz.j03.v1')!).cards)).toEqual(['50'])
    expect(Object.keys(JSON.parse(mem.getItem('imuslim.hifz.j30.v1')!).cards)).toEqual(['582'])
    // page 50 kept its own schedule (due since 1 November); the new ones by FSRS's first step («حفظتها»: the same day's
    // recent review, as board A1's «بعد العصر · مراجعة قريبة»)
    expect(duePages(new Date('2026-11-11T08:00:00Z'))).toEqual([50])
    expect(duePages(new Date('2026-11-11T09:00:00Z'))).toEqual([50, 1, 22, 582])
    // the reviews move with a pause
    HS.shiftDue(3)
    expect(duePages(new Date('2026-11-11T09:00:00Z'))).toEqual([50])
    expect(duePages(new Date('2026-11-03T23:59:00Z'))).toEqual([])
    expect(duePages(new Date('2026-11-04T00:00:01Z'))).toEqual([50])
    expect(duePages(new Date('2026-11-14T09:00:00Z'))).toEqual([50, 1, 22, 582])
    // the self-test's «needs review» brings a page back today
    HS.reviewAgain(1, new Date('2026-11-11T09:00:00Z'))
    expect(duePages(new Date('2026-11-11T10:00:00Z'))).toContain(1)
    // a whole Mushaf of cards stays under 64 KB a juz
    const card = mem.getItem('imuslim.hifz.j01.v1')!.length
    expect(card * 25).toBeLessThan(64 * 1024)
  })

  it('the hadiths’ cards: only the plan’s hadiths can be added (none weak, none out of plan)', () => {
    FS.addHadith('66535')
    FS.addHadith('99999')
    expect(mem.getItem(FS.CARDS_KEY)).toBeNull()
    FS.addHadith('66511')
    expect(Object.keys(JSON.parse(mem.getItem(FS.CARDS_KEY)!).cards)).toEqual(['66511'])
    expect(FS.isDue('66511')).toBe(true)
    FS.rateHadith('66511', 3)
    expect(FS.isDue('66511')).toBe(false)
    FS.removeHadith('66511')
    expect(mem.getItem(FS.CARDS_KEY)).toBeNull()
  })
})

describe('the home: «وِردي اليوم» fills its reserved place, shown only with a plan', () => {
  it('the card is drawn at the «wird» slot, first after the date card; available only when a plan exists', async () => {
    const yd = read('web/src/v2/home/yourday/YourDay.tsx')
    expect(yd).toMatch(/case 'wird':\s*return <WirdCard \/>/)
    const names = read('web/src/v2/home/yourday/names.ts')
    expect(names).toMatch(/case 'wird':\s*return hasWirdPlan\(\)/)
    const { CARD_IDS } = await import('../../web/src/v2/home/yourday/model')
    expect(CARD_IDS[0]).toBe('wird')
    const { planStore, hasWirdPlan } = await import('../../web/src/v2/wird/stores')
    planStore.set(null)
    expect(hasWirdPlan()).toBe(false)
    planStore.set(D.makePlan({ kind: 'sura', n: 67 }, 5, M.DEFAULT_AFTER, false, '2026-11-11'))
    expect(hasWirdPlan()).toBe(true)
    planStore.set(null)
  })

  it('no counter, no streak, no exclamation mark in the words of the ten', () => {
    for (const t of [WIRD, WIRD_PLAN])
      for (const lang of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
        const all = JSON.stringify(t[lang])
        expect(all, lang).not.toMatch(/[!¡！]|streak|سلسلة/i)
      }
  })
})
