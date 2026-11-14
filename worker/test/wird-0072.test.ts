// «يومك وحفظك» (add-ons 0072-add153, 0072-add154, 0072-add163 §٢, 0072-add165 §١; boards relay/w1/0072-review-queue/yomak-hifz/):
// - every hadith the screens show is copied byte for byte from its fixed file, wherever the file is: HadeethEnc's rows
//   (data/processed/hadith.jsonl) with their grade, attribution and the al-Bukhari and Muslim numbers of their
//   references; the Forty's numbers HadeethEnc lacks from IslamHouse's edition (its Word file's text); the khatma's
//   hadiths from Talal's file of sunnah.com pages; Ibn Rajab's words from shamela.ws's pages; none typed in the code;
//   no weak hadith in a plan; «حتى يكون هواه تبعًا» in the plan with Ibn Rajab's words on its grade;
// - the khatma: three days at the least in every plan the app makes, a month by default, seven suggested;
// - «حالي اليوم» and the fasts to make up as add154 §١ sets them (no general day of excuse, no fatwa text);
// - the plan's days cut at the ends of ayat, its pause, and the storage round trips (the plan, the review cards by juz,
//   the fasts' count in iCloud; «حالي اليوم» on the device only).
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'
// @ts-expect-error the build script is plain JavaScript
import * as BUILD from '../../scripts/wird/build-hadiths.mjs'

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

// verify.md §٣ and §٧ (relay/w1/0072-review-queue/yomak-hifz/verify.md): the 42, in their two parts, each in the
// Forty's order; HadeethEnc's by its number, IslamHouse's edition (item 5271) as «ih5271-<number in the Forty>»
const AGREED = ['66511', '66512', '66513', '66514', '66515', 'ih5271-8', '66517', '66520', 'ih5271-14', 'ih5271-15', '66527', '66533']
const OTHERS = ['ih5271-2', '66516', '66518', '66519', '65255', 'ih5271-16', '66521', '4302', '66522', '66523', '66524', '66525', '66526', 'ih5271-24', 'ih5271-25', '66540', '66529', '66530', '66510', '4307', '66531', '66532', 'ih5271-34', 'ih5271-35', 'ih5271-36', '66534', '4216', 'ih5271-40', '66535', 'ih5271-42']
const HE_IDS = [...AGREED, ...OTHERS].filter((id) => !id.startsWith('ih'))
const IH_TXT = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-forty/ar/ar_Forty_Nawawi_Hadith.doc.txt')
const TALAL = path.join(ROOT, 'data/sources/sunnah-0072/khatma-taahud.json')
const SHAMELA = path.join(ROOT, 'data/raw/staging-1.3/shamela-ibn-rajab')

describe('the hadiths: our rows, byte for byte (verify.md)', () => {
  it('the ids: «تعاهدوا» 5907, «أدومها» 66227, the three sources, the 42 of the Forty in two parts (12 agreed upon), 41 (66535) in', () => {
    expect(H.TAAHADU.id).toBe('5907')
    expect(H.ADWAMUHA.id).toBe('66227')
    expect(Object.fromEntries(Object.entries(S.SOURCES).map(([k, v]) => [k, v.id]))).toEqual({ travel: '65532', ill: '10951', hayd: '3449' })
    expect(FORTY.filter((f) => f.part === 'agreed').map((f) => f.id)).toEqual(AGREED)
    expect(FORTY.filter((f) => f.part === 'others').map((f) => f.id)).toEqual(OTHERS)
    expect(H.FORTY_IDS).toEqual([...AGREED, ...OTHERS])
    expect(H.FORTY_IDS).toContain('66535')
    expect(WIRD_HADITHS.outOfPlan).toEqual([])
    // each number of the Forty once, 1 to 42, each part in the Forty's order; HadeethEnc's by FORTY_NUMBER
    expect(FORTY.map((f) => f.n).sort((a, b) => a - b)).toEqual(Array.from({ length: 42 }, (_, i) => i + 1))
    for (const part of ['agreed', 'others']) {
      const ns = FORTY.filter((f) => f.part === part).map((f) => f.n)
      expect(ns).toEqual([...ns].sort((a, b) => a - b))
    }
    for (const f of FORTY) expect(f.source ? f.id : BUILD.FORTY_NUMBER[f.id]).toBe(f.source ? `ih5271-${f.n}` : f.n)
    // Ibn Rajab's additions in HadeethEnc's series are not an-Nawawi's 42
    for (const id of ['66536', '66537', '66538', '66541']) expect(H.FORTY_IDS).not.toContain(id)
  })

  it('the numbers as verify.md read them: «تعاهدوا» Muslim 791 with no al-Bukhari number; «أدومها» al-Bukhari 6465 and Muslim 783', () => {
    expect([H.TAAHADU.bukhari, H.TAAHADU.muslim, H.TAAHADU.attribution, H.TAAHADU.grade]).toEqual([null, 791, 'متفق عليه', 'صحيح'])
    expect([H.ADWAMUHA.bukhari, H.ADWAMUHA.muslim, H.ADWAMUHA.attribution]).toEqual([6465, 783, 'متفق عليه'])
    expect(Object.fromEntries(FORTY.filter((f) => f.part === 'agreed').map((f) => [f.id, [f.bukhari, f.muslim]]))).toEqual({
      '66511': [6953, 1907], '66512': [8, 16], '66513': [7454, 2643], '66514': [2697, 1718], '66515': [52, 1599], 'ih5271-8': [25, 22], '66517': [7288, 1337], '66520': [13, 45], 'ih5271-14': [6878, 1676], 'ih5271-15': [6018, 47], '66527': [2989, 720], '66533': [6491, 131],
    })
    // «تعاهدوا»: al-Bukhari's number from Talal's file (5033) beside Muslim's from HadeethEnc, as add163 §٢.3 has them
    expect(PENDING.taahaduBukhari).toBe(5033)
    expect(read('web/src/v2/wird/WirdPlan.tsx')).toContain('bukhari: TAAHADU.bukhari ?? PENDING.taahaduBukhari')
    // «أدومها» is shown up to the end of the answer: a slice of the row, ending «أَدْوَمُهَا وَإِنْ قَلَّ»»
    expect(H.ADWAMUHA.text.startsWith(H.ADWAMUHA.cut!)).toBe(true)
    expect(H.ADWAMUHA.cut!.endsWith('»')).toBe(true)
    expect(H.ADWAMUHA.cut).toContain('أَدْوَمُهَا')
  })

  it('no weak hadith in any plan: HadeethEnc’s are sahih or hasan, their grades as written (who graded them kept); the edition’s have no grade of ours', () => {
    for (const f of FORTY.filter((x) => !x.source)) {
      expect(f.grade).not.toMatch(/ضعيف|موضوع|منكر|باطل|لا أصل/)
      expect(f.grade === 'صحيح' || f.grade === 'حسن' || /^قال (النووي|الترمذي): حديث (حسن|صحيح)$/.test(f.grade), `${f.id} ${f.grade}`).toBe(true)
    }
    // IslamHouse's: no grade written by us (empty), its takhrij line as the edition prints it, credited with its link
    for (const f of FORTY.filter((x) => x.source)) {
      expect(f.grade, f.id).toBe('')
      expect(f.attribution, f.id).toMatch(/^رَوَاهُ /)
      expect(f.attribution).not.toMatch(/ضعيف|موضوع|منكر/)
      expect(f.source).toMatchObject({ name: 'IslamHouse.com', url: 'https://islamhouse.com/ar/books/5271/' })
      expect(f.tr).toEqual({})
    }
    expect(FORTY.filter((f) => f.source)).toHaveLength(12)
    expect(FORTY.find((f) => f.id === '66535')!.grade).toBe('قال النووي: حديث صحيح')
    expect(FORTY.find((f) => f.id === '4216')!.grade).toBe('قال النووي: حديث حسن')
    expect(FORTY.find((f) => f.id === '4302')!.grade).toBe('قال الترمذي: حديث حسن')
    // the agreed-upon part: both Sahihs' numbers; the others: not both
    for (const f of FORTY) expect(f.part === 'agreed').toBe(!!(f.bukhari && f.muslim))
  })

  it('the slots add165 fills: the khatma’s three hadiths and «تعاهدوا»’s al-Bukhari number from Talal’s file, Ibn Rajab’s words twice', () => {
    expect(PENDING.file).toBe('data/sources/sunnah-0072/khatma-taahud.json')
    expect(PENDING.sha256).toBe('13a2487e476849764f58e25dcdf77e6902c63dd4ef9608b744965640c714668a')
    expect(PENDING.khatma.map((h) => [h.book, h.number, h.source])).toEqual([
      ['صحيح البخاري', 5054, 'https://sunnah.com/bukhari:5054'],
      ['سنن أبي داود', 1394, 'https://sunnah.com/abudawud:1394'],
      ['جامع الترمذي', 2949, 'https://sunnah.com/tirmidhi:2949'],
    ])
    // the grades as the file writes them, with who graded
    expect(PENDING.khatma.map((h) => h.grade)).toEqual(['صحيح البخاري', 'صحيح (الألباني)', 'قَالَ أَبُو عِيسَى هَذَا حَدِيثٌ حَسَنٌ صَحِيحٌ'])
    expect(PENDING.fortyTotal).toBe(42)
    expect(PENDING.hadith41).toMatchObject({ id: '66535', n: 41, ibnRajab: { author: 'ابن رجب', book: 'جامع العلوم والحكم', volume: 3, page: 1146, url: 'https://shamela.ws/book/10443/1096#p2' } })
    expect(PENDING.ibnRajab).toMatchObject({ author: 'ابن رجب', book: 'لطائف المعارف', page: 171, url: 'https://shamela.ws/book/11363/169#p3' })
    // the khatma's place draws them; Ibn Rajab's words beside the hadith they are about
    const k = read('web/src/v2/wird/KhatmaHadiths.tsx')
    expect(k).toMatch(/if \(!PENDING\.khatma\.length\) return null/)
    expect(k).toContain('PENDING.ibnRajab')
    expect(read('web/src/v2/wird/Forty.tsx')).toContain('PENDING.hadith41.ibnRajab')
  })

  it.skipIf(!fs.existsSync(TALAL))('the khatma’s hadiths are Talal’s file’s, letter for letter, and its hash is the file’s', () => {
    const buf = fs.readFileSync(TALAL)
    expect(createHash('sha256').update(buf).digest('hex')).toBe(PENDING.sha256)
    const file = JSON.parse(buf.toString('utf8')).hadiths as { ref: string; url: string; matn: string; rawi: string; grade: string }[]
    for (const h of PENDING.khatma) {
      const f = file.find((x) => x.url === h.source)!
      expect([h.text, h.rawi, h.grade, `${h.book} ${h.number}`]).toEqual([f.matn, f.rawi, f.grade, f.ref])
    }
    expect(file.find((x) => x.url === 'https://sunnah.com/bukhari:5033')!.ref).toBe(`صحيح البخاري ${PENDING.taahaduBukhari}`)
  })

  it.skipIf(!fs.existsSync(path.join(SHAMELA, '10443-1096.html')) || !fs.existsSync(path.join(SHAMELA, '11363-169.html')))('Ibn Rajab’s words are shamela.ws’s pages’, letter for letter', () => {
    for (const [w, spec] of [[PENDING.hadith41.ibnRajab!, BUILD.IBN_RAJAB.hadith41], [PENDING.ibnRajab!, BUILD.IBN_RAJAB.times]] as const) {
      const html = fs.readFileSync(path.join(SHAMELA, spec.file), 'utf8')
      expect(w.text).toBe(BUILD.shamelaSlice(html, spec))
      // the page is the book's print page the slot names
      expect(html).toContain(`data-page-num="${w.page}"`)
    }
    // a sentence of his, not the whole page: from «تصحيح هذا الحديث» to «من وجوه»
    expect(PENDING.hadith41.ibnRajab!.text.length).toBeLessThan(60)
  })

  it.skipIf(!fs.existsSync(IH_TXT))('IslamHouse’s twelve are the edition’s text, line for line (honorifics written out), with its numbers', () => {
    const all = BUILD.ihHadiths(fs.readFileSync(IH_TXT, 'utf8')) as { n: number; title: string; text: string; takhrij: string }[]
    expect(all.length).toBe(50) // an-Nawawi's 42 and Ibn Rajab's eight additions
    const raw = fs.readFileSync(IH_TXT, 'utf8')
    for (const f of FORTY.filter((x) => x.source)) {
      const h = all.find((x) => x.n === f.n)!
      expect([f.title, f.text, f.attribution]).toEqual([h.title, h.text, h.takhrij])
      // every line, with the two glyphs back, is in the file as it is
      for (const line of [f.title, ...f.text.split('\n'), f.attribution]) {
        const back = line.replaceAll('رضي الله عنه', 'τ').replaceAll('صلى الله عليه وسلم', 'ρ')
        expect(raw.includes(back), `${f.id}: ${line.slice(0, 40)}`).toBe(true)
      }
      expect([f.bukhari, f.muslim]).toEqual(Object.values(BUILD.ihNumbers(h.takhrij)))
    }
  })

  it('no hadith is typed in the code: none of the texts, titles or cuts appears in a source file of web/src', () => {
    const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(dir, e.name)] : []))
    const all = files(path.join(ROOT, 'web/src')).map((f) => fs.readFileSync(f, 'utf8'))
    const texts = [H.TAAHADU.text, H.ADWAMUHA.text, H.ADWAMUHA.cut!, ...FORTY.flatMap((f) => [f.text, f.title]), ...PENDING.khatma.map((h) => h.text), PENDING.ibnRajab!.text, PENDING.hadith41.ibnRajab!.text]
    for (const t of texts) expect(all.some((src) => src.includes(t))).toBe(false)
    // the screens read them from the data files only
    for (const f of ['WirdPlan.tsx', 'FiveMinutes.tsx', 'Forty.tsx', 'KhatmaHadiths.tsx']) expect(read(`web/src/v2/wird/${f}`)).not.toMatch(/[ً-ْ]{2,}/)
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
    const ids = ['5907', '66227', '65532', '10951', '3449', ...HE_IDS]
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

    it('HadeethEnc’s 30 of the Forty: text, title, grade, attribution, numbers and each language’s title, grade and attribution are the rows’; all sahih or hasan by class', () => {
      for (const f of FORTY.filter((x) => !x.source)) {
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

    it('66535 «حتى يكون هواه تبعًا» in the plan: its grade as HadeethEnc writes it, Ibn Rajab’s words on it beside (add163 §٢.5)', () => {
      const ar = rows.get('66535')!.ar
      expect(ar.grade).toBe('قال النووي: حديث صحيح')
      expect(PENDING.hadith41.ibnRajab).not.toBeNull()
      expect(H.FORTY_IDS).toContain('66535')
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
    FS.addHadith('66536')
    FS.addHadith('99999')
    FS.addHadith('ih5271-43')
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
