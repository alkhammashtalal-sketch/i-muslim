// «حبر»'s first screens on the screen itself (all-pages-1224.md; design-system-ink.md §4), in Chrome on a build with the
// switches on: the times, the month, the adhkar's home on both of its choices, a list, a situation and the reading mode; the
// khatma, the goals, «المسلم الجديد» and a step of it, the choice of a prayer, and a step of the prayer, the wudu and the Hajj;
// the tasbih, the calendar, and the library on both of its tabs; «رمضان» in the month and before it, a season's page, an Eid's and
// Friday's, and «الخط والحجم»; the hadith and what is read of them, the salaf, the names, the saved, the search, the memorised
// pages, «خطتي» («رياض الصالحين», whose files a checkout has not, is ink-b6a-1224.spec.ts's); «اختبر حفظك», «كلمات القرآن», a step of
// the starting path, a book of the creed and «تحقّق بنفسك»; and of the Quran's reading, no page of the kit, its texts and its lines.
//   1 every text and every name for a screen reader that «مزخرف» shows is in «حبر», compared by the machine on the same
//     screen at the same moment (no list of strings here), in Arabic, English, German and Urdu, by day and by night;
//   2 the contrast of every text on what is really painted under it (the page shot without its letters): 4.5 and over;
//   3 at 320 points, at the phone's text size and at half as large again, in the longest languages: nothing wider than the
//     page, nothing cut, no word over another, nothing under the clock;
//   4 a control 44 to the finger; the head's title in the middle of the screen; the last thing to press above the floating
//     bar; the framed words centred by their ink;
//   5 «مزخرف» as it was: with OLD_URL (the same server on the commit before), the same DOM and the same pixels;
//   6–16 the review of the first screens; 17 the tasbih's number in the middle of its dial at every length; 18 a press counted
//     once, and where it should be; 34 the Quran's words on the lines, of the size and in the place that they have in «مزخرف»; 35 a
//     passage's own address; 36 the frame round the reading; 37 the words of the qibla's dial by their ink; 38 the way back from a reply; 39 what the day's portion opens;
//     40 «تراجع» after a bookmark taken off and a count begun again; 41 the sheets of «مزخرف» by night;
//     42 the touch of two buttons, 8 and more apart where the check of 25 December found less.
// The rest of §8 (a card in a card, 8 points between controls, letter-spacing, Latin) is ink-rules-140.spec.ts's.
// The letters of the reading mode, dhikr by dhikr in every language, are worker/test/ink-screens-1224.test.ts's.
//   cd web && VITE_THEME_INK=on VITE_ADHKAR_FOCUS=1 VITE_POLISH_TIMES=on VITE_POLISH_EMPTY=on … npx vite --port <p>
//   BASE_URL=http://127.0.0.1:<p> [OLD_URL=http://127.0.0.1:<q>] npx playwright test e2e/ink-screens-1224.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import counts from '../../data/adhkar-counts.json' with { type: 'json' }
import highlights from '../../data/adhkar-highlights.json' with { type: 'json' }
import split from '../../data/adhkar-split.json' with { type: 'json' }
import kaaba from './fixtures/answer-kaaba.json' with { type: 'json' }
import tasbih from '../../data/tasbih-after-prayer.json' with { type: 'json' }
import steps from '../src/starter/new-muslim/texts/base.json' with { type: 'json' }
import qudsi from '../../data/samples/qudsi-1.3.sample.json' with { type: 'json' }
import { RING_AYAH } from '../src/v2/welcome/ring-ayah'
import { farOff, inkCentred } from './helpers/ink'
import { HAVE_ROWS, hadithOut, workerRoutes } from './helpers/worker-data'
import { fromData } from './names-stub'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(900_000)

const AT = { day: '2026-12-15T13:05:00+03:00', night: '2026-12-15T21:38:00+03:00' } as const
/** The hours of «رمضان»'s own: before an iftar and after it, on the eighth of 1448; and a morning and a night of Sha'ban. */
const RAMADAN = { day: '2027-02-15T16:06:00+03:00', night: '2027-02-15T21:01:00+03:00' } as const
const SHABAN = { day: '2027-01-25T10:00:00+03:00', night: '2027-01-25T21:00:00+03:00' } as const
const PLACE = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'gps', country: 'SA' }
const NEW_MUSLIM = { 'imuslim.newmuslim.v1': { steps: ['shahada'], plan: { on: true, paused: false, day: 4, seen: [1, 2, 3] }, q: {} } }
/** Suras of two reciters on the phone, a third in the favourites, the download of the rest held. */
const RECITERS = {
  'muslim.reading.v1': { bookmarks: [], notes: [], ward: { days: 30, done: 4, reminder: false }, favReciters: [54, 123] },
  'imuslim.downloads.v1': { 54: Object.fromEntries(Array.from({ length: 36 }, (_, i) => [i + 1, 9_000_000])), 92: { 67: 9_000_000, 78: 9_000_000 } },
  'imuslim.downloads.queue.v1': { read: 54, left: Array.from({ length: 78 }, (_, i) => 37 + i), paused: true },
}
/** What /api/ask answers, by the kind of reply: the fixture of the answer's own spec, a referral and the apology. */
const REPLIES = {
  answer: kaaba,
  referral: { type: 'referral', level: 'C', message: 'هذا السؤال يحتاج فتوى من جهة مختصة', link: 'https://www.alifta.gov.sa' },
  abstain: { type: 'abstain', message: 'لم أجد نصًا في المصادر المعتمدة يطابق سؤالك، ولا أُنشئ نصوصًا من عندي.', link: 'https://www.alifta.gov.sa' },
} as const
let reply: keyof typeof REPLIES = 'answer'
/** Two questions asked before on this phone, one with its answer kept. */
const RECENT = {
  'muslim.ask.recent.v1': [
    { id: 'r0', q: 'لماذا يعبد المسلمون الكعبة؟', at: Date.parse('2026-12-15T10:00:00+03:00'), lang: 'ar', raw: JSON.stringify(kaaba) },
    { id: 'r1', q: 'ما هي أركان الإسلام؟', at: Date.parse('2026-12-10T10:00:00+03:00'), lang: 'ar' },
  ],
}
/** Five mosques round the place, as /api/mosques gives them (their names the board's): two of them kept on the phone. */
const MOSQUES = ([['m1', 'مسجد الرحمة', 15, 350], ['m2', 'جامع الإحسان', 200, 620], ['m3', 'مسجد التقوى', 300, 980], ['m4', 'مسجد النور', 322, 1400], ['m5', 'جامع الهدى', 72, 2100]] as const).map(([id, name, deg, m]) => ({
  id,
  name,
  street: null,
  lat: PLACE.lat + (m * Math.cos((deg * Math.PI) / 180)) / 111_320,
  lng: PLACE.lng + (m * Math.sin((deg * Math.PI) / 180)) / (111_320 * Math.cos((PLACE.lat * Math.PI) / 180)),
}))
const KEPT_MOSQUES = { 'muslim.mosques.v1': { mine: MOSQUES[0], jumua: MOSQUES[1], leave: { on: false, min: 10, prayers: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] } } }
/** A plan of a sura, its fifth day today, with the khatma beside it. */
const PLAN = {
  'muslim.wird.v1': { v: 1, what: { kind: 'sura', n: 78 }, lines: 5, after: { new: 'fajr', review: 'asr', khatma: 'isha' }, withKhatma: true, from: [78, 1], ends: [[78, 5], [78, 11], [78, 16], [78, 20], [78, 26], [78, 33], [78, 38], [78, 40]], done: 4, start: '2026-12-10' },
}
/** Two ayat and a note kept on this phone, and an answer. */
const KEPT = {
  'muslim.reading.v1': {
    bookmarks: [
      { sura: 2, aya: 255, first: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ', more: true, at: '2026-12-14T10:00:00Z' },
      { sura: 112, aya: 1, first: 'قُلْ هُوَ اللَّهُ أَحَدٌ', more: false, at: '2026-12-01T10:00:00Z' },
    ],
    notes: [{ sura: 1, aya: 5, first: 'إِيَّاكَ نَعْبُدُ', more: true, text: 'أراجع التفسير', at: '2026-12-10T10:00:00Z' }],
    ward: { days: 30, done: 4, reminder: false },
    favReciters: [],
  },
  'muslim.ask.saved.v1': RECENT['muslim.ask.recent.v1'].slice(0, 1),
}
/** A page of the Quran in the review's cards, so that «اختبر حفظك» has an ayah to ask. */
const HIFZ = { 'imuslim.hifz.v1': { v: 1, cards: { 1: { due: '2026-12-14T09:00:00.000Z', stability: 3, difficulty: 5, elapsed_days: 0, scheduled_days: 3, learning_steps: 0, reps: 1, lapses: 0, state: 2, last_review: '2026-12-10T09:00:00.000Z' } } } }
/** The Quran's reading on its text, as a phone with no print of it has it. */
const READING = { 'imuslim.reader.v1': { edition: 'text' } }
const SCREENS = [
  { key: 'times', route: '/today/times', on: '[data-testid="times-ink"]' },
  { key: 'month', route: '/today/month', on: '[data-testid="month-ink"]' },
  { key: 'adhkar', route: '/today/adhkar?part=mawaqif', on: '.ai .ai-grid' },
  { key: 'duas', route: '/today/adhkar?part=duas', on: '.ai .ik-list' },
  { key: 'list', route: '/today/adhkar?part=morning&view=list', on: '.al .tool-card' },
  { key: 'situation', route: '/mawaqif/travel', on: '.as .mq-box' },
  { key: 'dhikr', route: '/today/adhkar?part=morning', on: '.af .dhikr-box' },
  { key: 'ward', route: '/quran/ward', on: '[data-testid="ward-ink"]', store: { 'muslim.reading.v1': { bookmarks: [], notes: [], ward: { days: 30, done: 4, reminder: true, since: '2026-12-10T00:00:00Z' }, favReciters: [] } } },
  {
    key: 'goals',
    route: '/today/goals',
    on: '[data-testid="goals-ink"]',
    store: {
      'muslim.goals.v1': [{ id: 'g1', title: 'صلاة الفجر في المسجد', createdAt: '2026-11-20', doneDays: ['2026-12-02', '2026-12-03', '2026-12-15'], target: 40 }],
      'muslim.prayed.v1': { full: ['2026-12-02', '2026-12-03'], day: '2026-12-15', prayed: ['fajr'] },
    },
  },
  { key: 'newmuslim', route: '/today/newmuslim', on: '[data-testid="nm-ink"]', store: NEW_MUSLIM },
  { key: 'nmstep', route: '/today/newmuslim/shahada', on: '[data-testid="nm-ink-step"]', store: NEW_MUSLIM },
  { key: 'prayers', route: '/today/lesson/prayer', on: '.li .pm-card .ik-star' },
  { key: 'prayer', route: '/today/lesson/prayer?prayer=fajr&step=2', on: '[data-testid="li-foot"]' },
  { key: 'wudu', route: '/today/lesson/wudu?step=2', on: '[data-testid="li-foot"]' },
  { key: 'hajj', route: '/today/lesson/hajj?step=2', on: '[data-testid="li-foot"]' },
  { key: 'tasbih', route: '/today/tasbih', on: '.sb .sb-ring' },
  { key: 'calendar', route: '/today/calendar', on: '.cl .cl-grid' },
  { key: 'library', route: '/quran', on: '.lbi .lbi-suras' },
  { key: 'shelves', route: '/books', on: '.lbi .lbp-shelf' },
  { key: 'reciters', route: '/quran/reciters', on: '.rci .rci-row', store: RECITERS },
  { key: 'downloads', route: '/quran/downloads', on: '[data-testid="downloads-ink"]', store: RECITERS },
  { key: 'downloads0', route: '/quran/downloads', on: '.dli .dli-empty' },
  { key: 'language', route: '/language', on: '.lgi .lp-row' },
  { key: 'about', route: '/#about', on: '.abi .abi-page' },
  { key: 'sources', route: '/sources', on: '.sri .sr-row' },
  { key: 'mosques', route: '/today/mosques', on: '.mo [data-testid="mo-list"]', store: KEPT_MOSQUES },
  { key: 'around', route: '/today/mosques', on: '.mo .mo-loc', store: KEPT_MOSQUES, press: '[data-testid$="-tab-around"], [data-testid$="-dot-m2"]' },
  { key: 'qibla', route: '/today/qibla', on: '.qb .qb-dial svg' },
  { key: 'ask', route: '/ask', on: '.aq .aq-start', store: RECENT },
  { key: 'answer', route: '/ask', on: '#q', ask: 'answer' },
  { key: 'referral', route: '/ask', on: '#q', ask: 'referral' },
  { key: 'abstain', route: '/ask', on: '#q', ask: 'abstain' },
  { key: 'ramadan', route: '/today/ramadan', on: '.ri .ri-table', time: RAMADAN },
  { key: 'shaban', route: '/today/ramadan', on: '.ri .ri-table', time: SHABAN },
  { key: 'season', route: '/today/reminder/ashura', on: '.oi .tool-text' },
  { key: 'eid', route: '/today/reminder/eidFitr', on: '.oi .tool-text' },
  { key: 'friday', route: '/today/reminder/friday', on: '.oi .tool-text' },
  { key: 'display', route: '/quran/display', on: '.di .rdd-panel' },
  { key: 'hadith', route: '/hadith/4560', on: '.hdi .ik-framed' },
  { key: 'weak', route: '/hadith/65065', on: '.hdi .hd-frame.is-weak' },
  { key: 'forty', route: '/today/forty', on: '.fti .wd-forty-item', press: '.wd-forty-item:nth-child(2) > .wd-forty-head' },
  // (outside Arabic, with no reviewed translation in the stand-in's files: its one line)
  { key: 'qudsi', route: '/today/qudsi/1', on: '.qdi .ik-framed, .qdi .qd-none' },
  { key: 'salaf', route: '/today/salaf', on: '.sli .sli-row-t' },
  { key: 'names', route: '/today/names', on: '.nmi .nm-list' },
  { key: 'name', route: '/today/name/1', on: '.nci .nc-shamsa' },
  { key: 'saved', route: '/quran/saved', on: '.svi .ik-tabs', store: KEPT },
  { key: 'find', route: '/quran/search', on: '.sqi .ik-search' },
  { key: 'hifz', route: '/quran/hifz', on: '.hzi .ik-divider' },
  { key: 'translations', route: '/today/translations', on: '.tri .at-always' },
  { key: 'plan', route: '/today/wird', on: '.pli .pli-amounts' },
  { key: 'planday', route: '/today/wird', on: '.pli .pli-days', store: PLAN },
  { key: 'five', route: '/today/wirdfive', on: '.fvi .ik-framed', store: PLAN },
  { key: 'selftest', route: '/today/selftest', on: '.sti .sti-steps' },
  { key: 'selftest1', route: '/today/selftest', on: '.sti .ik-framed', store: HIFZ, still: true, press: '[data-testid="show-next"]' },
  { key: 'words', route: '/today/words', on: '.wdi .wdi-w' },
  { key: 'step', route: '/start/salah', on: '.ssi .ss-story' },
  { key: 'step1', route: '/start/islam', on: '.ssi .ss-q' },
  { key: 'book', route: '/book/usul', on: '.bki .segment', press: '.book-toc > summary' },
  { key: 'verify', route: '/verify', on: '.vfi .verify-case' },
] as const
/** The Quran's reading keeps its own elements in both looks and is no page of the kit (quran/SuraView.tsx, quran/mushaf/MushafReader.tsx):
 *  its texts are the first test's, its lines test 34's. */
const READER = [
  { key: 'reading', route: '/quran/1', on: '.is-reading .ayah, .is-reading .ayah-own', store: READING },
  { key: 'ayat', route: '/quran/2', on: '.is-reading .ayah-line, .is-reading .ayah', store: { 'imuslim.reader.v1': { edition: 'text', mode: 'ayah' } } },
  { key: 'options', route: '/quran/1', on: '.is-reading .ayah, .is-reading .ayah-own', store: READING, press: '[data-testid="reading-options"]' },
  { key: 'panel', route: '/quran/2/255', on: 'dialog[open] .rd-ayah-box', store: READING },
] as const
/** A name's page in «مزخرف» draws the approved card's own star between a line's parts (add-on 0072-add23 §4.4, a comma to a screen
 *  reader; v2-0072-names-add23.spec.ts): in «حبر», and on every other page in both looks, the comma. */
const ORNATE_STAR: readonly string[] = ['name']
type Screen = {
  key: string
  route: string
  on: string
  store?: Readonly<Record<string, unknown>>
  /** Pressed one after the other once the page is up, in either style: another part of the screen. */
  press?: string
  /** A question asked once the page is up, and the kind of reply it gets (REPLIES). */
  ask?: keyof typeof REPLIES
  /** What the page picks by chance is the same at every opening. */
  still?: boolean
  /** Its own day and night, where the page is about a time of the year. */
  time?: Readonly<Record<keyof typeof AT, string>>
}
/** INK_SCREENS_ONLY=month,adhkar: these alone, while one of them is drawn. */
const ONLY = (process.env.INK_SCREENS_ONLY ?? '').split(',').filter(Boolean)
const shown = SCREENS.filter((x) => !ONLY.length || ONLY.includes(x.key))
const read = READER.filter((x) => !ONLY.length || ONLY.includes(x.key))
/** INK_LANGS=ar,en: the first test in these alone, while one of them is drawn. */
const TONGUES = (process.env.INK_LANGS ?? 'ar,en,de,ur').split(',')
type Style = 'ink' | 'ornate'
const WEAK = fs
  .readFileSync(path.join(import.meta.dirname, '../../data/samples/hadith.sample.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l) as Record<string, unknown>)
  .find((r) => r.id === '65065' && r.lang === 'ar')!

/** The three lists where the tree has no rows: the repository's own reviewed segments and counts, for the look alone. */
const list = {
  category: '301',
  items: (split as { items: { id: string }[] }).items.map(({ id }) => {
    const segments = (highlights as { highlights: { id: string; segments: string[] }[] }).highlights.find((x) => x.id === id)?.segments ?? []
    const c = (counts as { counts: { id: string; count: number; evidence: string }[] }).counts.find((x) => x.id === id)
    return { id, title: null, text: segments.join(' … '), grade: 'صحيح', attribution: 'رواه مسلم', tier: '1', version: null, highlights: segments, count: c ? { n: c.count, evidence: c.evidence } : null }
  }),
}

/** The tasbih's hadiths likewise: the phrases the screen cuts from each (data/tasbih-after-prayer.json), for the look alone. */
const said: Record<string, string[]> = {}
for (const [id, phrase] of [...tasbih.words.map((w) => [w.id, w.phrase]), ...tasbih.steps.flatMap((x) => ('label' in x && x.label ? [[tasbih.id, x.phrase], [tasbih.id, x.label]] : [[tasbih.id, x.phrase]])), ...tasbih.alt.steps.map((x) => [tasbih.alt.id, x.phrase])]) (said[id] ??= []).push(phrase)
const one = (id: string) => ({ id, title: null, text: (said[id] ?? []).join(' … '), grade: 'صحيح', attribution: 'رواه مسلم', tier: '1', version: null, highlights: [], count: null })

/** A book of the creed as /api/book/<book> gives it, and a step's stories, from the repository's own samples, for the look alone. */
const lines = (f: string) => fs.readFileSync(path.resolve(import.meta.dirname, '../../data/samples', f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, string & number>)
function bookOf(key: string) {
  const rows = lines('aqeedah.sample.jsonl').filter((x) => x.id.startsWith(`aqeedah:${key}:`))
  const chapters: { title: string; segments: object[] }[] = []
  for (const x of rows) {
    if (chapters.at(-1)?.title !== x.chapter) chapters.push({ title: x.chapter, segments: [] })
    chapters.at(-1)!.segments.push({ id: x.id, chapter: x.chapter, page: x.page, pageEnd: x.page_end, text: x.text })
  }
  return rows.length ? { key, name: rows[0].book, chapters } : null
}
const storiesOf = (step: string) => ({ step, stories: lines('hadith.sample.jsonl').slice(0, 4).map((h) => ({ id: h.id, title: h.title, lang: h.lang, grade: h.grade, attribution: h.attribution })), chapters: [{ id: '1', title: 'صفة الصلاة' }, { id: '2', title: 'فضل الصلاة' }] })

let seeds = 0
async function open(page: Page, x: Screen, o: { style: Style; lang?: string; at?: keyof typeof AT; w?: number; h?: number; safe?: number; bottom?: number; text?: number; base?: string; place?: boolean; moves?: boolean }) {
  const { style, lang = 'ar', at = 'day', w = 390, h = 844, safe = 47, bottom = 34, text = 1, base = '', place = true, moves = false } = o
  // a press on what is not there says so, and does not wait for the whole test's time
  page.setDefaultTimeout(30_000)
  await page.setViewportSize({ width: w, height: h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: safe, bottom, left: 0, right: 0 } } as never)
  await page.emulateMedia({ reducedMotion: moves ? 'no-preference' : 'reduce' })
  await page.clock.setFixedTime(new Date((x.time ?? AT)[at]))
  if (!seeds) {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } }))
    await workerRoutes(page, undefined, { samples: true })
    // the weak hadith is in the repository's samples alone: the app's own rows (data/processed) hold none
    await page.route(/\/api\/hadith\/65065(\?|$)/, (r) => r.fulfill({ json: { ar: hadithOut(WEAK) } }))
    await page.route(/\/api\/mosques(\?|$)/, (r) => r.fulfill({ json: { mosques: MOSQUES } }))
    await page.route(/\/api\/names\//, (r) => {
      const x = fromData(new URL(r.request().url()))
      return r.fulfill({ status: x.status, json: x.body })
    })
    await page.route(/\/qudsi\/ar\.json$/, (r) => r.fulfill({ json: { v: 1, m: qudsi.m, epoch: '2026-01-01', source: {}, items: qudsi.rows.map((x) => ({ n: x.n, text: x.text, grade: x.grade, takhrij: x.takhrij, narrator: null, more: [] })), he: {} } }))
    await page.route(/\/api\/ask(\?|$)/, (r) => r.fulfill({ json: { ...REPLIES[reply], ...(reply === 'answer' ? { answer_lang: 'ar' } : {}) } }))
    await page.route(/\/api\/book\/[\w-]+(\?|$)/, (r) => {
      const b = bookOf(new URL(r.request().url()).pathname.split('/').pop()!)
      return b ? r.fulfill({ json: b }) : r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } })
    })
    if (!HAVE_ROWS) {
      // «كلمات القرآن» asks for Ar-Ra'd 17: its last words, as the welcome has them from our text (worker/test/welcome-0048.test.ts)
      await page.route(/\/api\/passage\/quran(:|%3A)13(:|%3A)17(\?|$)/, (r) => r.fulfill({ json: { id: 'quran:13:17', kind: 'ayah', text: RING_AYAH.text, ref: '', url: '', sura_name: RING_AYAH.suraName, page: 251, tafsir: [] } }))
      await page.route(/\/api\/starter\/[\w-]+\/stories(\?|$)/, (r) => r.fulfill({ json: storiesOf(new URL(r.request().url()).pathname.split('/').at(-2)!) }))
      await page.route(/\/api\/adhkar\/\d{1,4}(\?|$)/, (r) => r.fulfill({ json: list }))
      await page.route(/\/api\/adhkar\/hadith\/\d+(\?|$)/, (r) => r.fulfill({ json: one(new URL(r.request().url()).pathname.split('/').pop()!) }))
    }
  }
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
    ...(place ? { 'muslim.place.v1': JSON.stringify(PLACE) } : {}),
    'muslim.style.v1': JSON.stringify({ style, appearance: 'auto' }),
    // what this phone keeps for the screen itself
    ...Object.fromEntries(Object.entries(x.store ?? {}).map(([k, v]) => [k, JSON.stringify(v)])),
  }
  const n = ++seeds
  await page.addInitScript(
    ([s, n, px]) => {
      const root = () => document.documentElement && (document.documentElement.style.fontSize = px === 16 ? '' : `${px}px`)
      if (Number(sessionStorage.getItem('ink-seeded') ?? 0) <= n) {
        if (sessionStorage.getItem('ink-seeded') !== String(n)) {
          sessionStorage.setItem('ink-seeded', String(n))
          localStorage.clear()
          for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
        }
        root()
        document.addEventListener('DOMContentLoaded', root)
      }
    },
    [store, n, 16 * text] as const,
  )
  if (x.still) await page.addInitScript(() => (Math.random = () => 0.2))
  await page.goto('about:blank')
  await page.goto(base + x.route)
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.evaluate(() => document.fonts.ready)
  if (style === 'ink') await page.locator(x.on).first().waitFor()
  for (const sel of x.press?.split(', ') ?? []) await page.locator(sel).first().click()
  if (x.ask) {
    reply = x.ask
    await page.locator('#q').fill('لماذا يعبد المسلمون الكعبة؟')
    await page.locator('.send').click()
    await page.locator('.turn .card').first().waitFor()
  }
  await page.waitForTimeout(600)
  expect(await page.evaluate(() => document.documentElement.dataset.style), `${x.key}: the style`).toBe(style)
}
test.beforeEach(() => {
  seeds = 0
})
const toTop = (page: Page) => page.evaluate(() => document.querySelectorAll('.dt-screen').forEach((e) => (e.scrollTop = 0)))

/** What a page says: its runs of text and its names for a screen reader, the shell's two bars apart (a page of the Quran tab
 *  has its own head in «حبر», with the same title and the same way back; the language and the settings of the shell's bar over
 *  «هو الله» are where every page of «حبر» has them, on the home and in the settings); and all of it joined. */
const words = (page: Page, but = 'none') =>
  page.evaluate((but) => {
    // (a number's digits and what parts two of them may be «حبر»'s own, tests 20 and 26: here they are read alike; and a comma that ends a
    // run, as where the words of a name are kept on one line, v2/hadith/adab.tsx, is the comma it is in the whole; an ayah's reference is
    // «البقرة: ٢٥٥» in «حبر» wherever it is, the council of 25 December 2026, and «البقرة، ٢٥٥» on the ornate saved: alike too)
    const flat = (s: string) =>
      s
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
        .replace(/[\s\u00a0\u202f]+/g, ' ')
        .replace(/ [·✦] |، ?/g, ' · ')
        .replace(/([\p{L}\u2069]): (?=\d)/gu, '$1 · ')
        .trim()
    const runs: string[] = []
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let all = ''
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement
      if (!p || p.closest('script, style, noscript, .v2-nav, .column > .topbar, .polish-head > .ph-end') || p.closest(but)) continue
      all += n.textContent
      const s = flat(n.textContent ?? '')
      if (s && !/^[·،,✦|–—✕-]$/.test(s)) runs.push(s)
    }
    const names = [...document.body.querySelectorAll('[aria-label]')].filter((e) => !e.closest('.v2-nav, .column > .topbar, .polish-head > .ph-end') && !e.closest(but)).map((e) => flat(e.getAttribute('aria-label')!)).filter(Boolean)
    return { runs, names, all: `${flat(all)} \u0001 ${names.join(' \u0001 ')}` }
  }, but)

/** What the council of 24 Dec 2026 put elsewhere in «حبر» (its second list), by the ornate page's own elements: the plan's pause and its
 *  new start, at the end of its days (item 21; test 29), a month with no day fasted (11), a situation's dots, «١ من ١٢» in
 *  their place (14; test 28); and the app's own name over each reply, which the board of the answer has not (answer.png). And the
 *  hours in Ramadan's table, there without «ص/م», which their columns say (compared one by one in ink-b6b-1224.test.ts); the
 *  sentence of the time now with its end in its row, there «حتى ٢:٤٧» in the row and the sentence under them (11; test 25); how a
 *  dhikr is counted, said there of «تمّ», the one filled button (its first list, item 3; test 21); the small numbers round the ornate
 *  qibla's dial, which the board's has not (its third round, 11); and «خطتي»'s opening line, whose second sentence «حبر» says once, whole,
 *  under the plan's own lines (that round's 14; ink-b6a-1224.test.ts holds both sentences). */
const ELSEWHERE = '.qd text[font-size="11"], .gp-intro, [data-testid="tp-row-line"], #fx-hint, [data-testid="nm-plan-pause"], [data-testid="nm-plan-restart"], [data-testid="cp-fasted-count"], .mq-dots, .ak-who, [data-testid="ramadan-table"] [data-k]'
// (a test for each language and light: all of them in one ran out of its fifteen minutes on GitHub, runs 51784193899 and 51995730940)
for (const lang of TONGUES)
  for (const at of ['day', 'night'] as const)
    test(`1. every text and name of «مزخرف» is in «حبر», on every screen: ${lang}, by ${at}`, async ({ page }) => {
      // a browser with no voices that says so at once: this one said it a second and a half after a lesson's page was drawn (voice/speaker.ts),
      // and the line «Install a voice…» was read in one style and not yet in the other (run 52022653996). It is still compared.
      await page.addInitScript(() => {
        const s = window.speechSynthesis
        const add = s.addEventListener.bind(s) as (type: string, fn: (e: Event) => void) => void
        Object.defineProperty(s, 'getVoices', { value: () => [] })
        Object.defineProperty(s, 'addEventListener', { value: (type: string, fn: (e: Event) => void) => (type === 'voiceschanged' ? queueMicrotask(() => fn(new Event(type))) : add(type, fn)) })
      })
      const bad: string[] = []
      let said = 0
      for (const x of [...shown, ...read]) {
        await open(page, x, { style: 'ornate', lang, at })
        const was = await words(page, ELSEWHERE)
        await open(page, x, { style: 'ink', lang, at })
        const now = await words(page)
        said += was.runs.length
        for (const r of new Set([...was.runs, ...was.names])) if (!now.all.includes(r)) bad.push(`${x.key} ${lang} ${at}: «${r}»`)
      }
      expect(said, 'the ornate screens speak').toBeGreaterThan(ONLY.length ? 6 * ONLY.length : 500)
      expect(bad).toEqual([])
    })

/** Every text's contrast with the ground painted under it: the page shot with its letters clear, and under each word's own
 *  box the middle of that ground's lightness (a hairline or a star crossing it is not the ground). `within`: of the sheet on top alone. */
async function contrasts(page: Page, within?: string) {
  const tag = await page.addStyleTag({ content: '* { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important } svg text, svg tspan { fill: transparent !important }' })
  const ground = (await page.screenshot({ animations: 'disabled', caret: 'hide' })).toString('base64')
  await tag.evaluate((e) => e.remove())
  return page.evaluate(async ([src, within]) => {
    const im = new Image()
    im.src = `data:image/png;base64,${src}`
    await im.decode()
    const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(im, 0, 0)
    const k = im.width / innerWidth
    const lum = (r: number[]) => {
      const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r[0]) + 0.7152 * f(r[1]) + 0.0722 * f(r[2])
    }
    const top = within ? [...document.querySelectorAll(within)].pop()! : null
    const head = top ? top.getBoundingClientRect().top - 24 : (document.querySelector('.ik-head')?.getBoundingClientRect().bottom ?? 0)
    const foot = top ? innerHeight + 24 : Math.min(document.querySelector('.ik-foot')?.getBoundingClientRect().top ?? innerHeight, document.querySelector('.v2-nav:not(.is-hidden)')?.getBoundingClientRect().top ?? innerHeight)
    const out: { text: string; ratio: number; off: boolean }[] = []
    const walk = document.createTreeWalker(top ?? document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement
      if (!p || !n.textContent?.trim() || p.closest('.v2-nav, .sr-only, [inert]')) continue
      const s = getComputedStyle(p)
      if (s.visibility === 'hidden') continue
      const range = document.createRange()
      range.selectNodeContents(n)
      const r = range.getBoundingClientRect()
      // whole on the screen, and clear of the edges where the words melt
      const held = !!p.closest('.ik-head, .ik-foot')
      if (r.width < 4 || r.left < 0 || r.right > innerWidth || (held ? r.bottom > innerHeight : r.top < head + 24 || r.bottom > foot - 24)) continue
      // nor in the 34 points at a shelf's far side, where the books melt while there are more that way (library-ink.css .lbp-scroll)
      const row = p.closest('.lbp-scroll')?.getBoundingClientRect()
      if (row && (document.documentElement.dir === 'rtl' ? r.left < row.left + 34 : r.right > row.right - 34)) continue
      const [x, y, w, h] = [r.left * k, r.top * k, Math.max(1, r.width * k), Math.max(1, r.height * k)].map(Math.round)
      const d = g.getImageData(x, y, w, h).data
      const px: number[][] = []
      for (let i = 0; i < d.length; i += 4 * 7) px.push([d[i], d[i + 1], d[i + 2]])
      px.sort((a, b) => lum(a) - lum(b))
      const under = px[px.length >> 1]
      let alpha = 1
      for (let e: Element | null = p; e; e = e.parentElement) alpha *= Number(getComputedStyle(e).opacity)
      // (a word of a drawing, as the qibla's dial, has its colour in its fill)
      const m = ((p instanceof SVGElement ? s.fill : s.color).match(/[\d.]+/g) ?? []).map(Number)
      alpha *= m[3] ?? 1
      const ink = [0, 1, 2].map((i) => m[i] * alpha + under[i] * (1 - alpha))
      const [a, b] = [lum(ink), lum(under)].sort((u, v) => v - u)
      out.push({ text: `${p.tagName.toLowerCase()}.${(p.getAttribute('class') ?? '').split(' ')[0]} «${n.textContent.trim().slice(0, 24)}»`, ratio: (a + 0.05) / (b + 0.05), off: !!p.closest(':disabled') })
    }
    return out
  }, [ground, within] as const)
}
// (the day and the night each a test of its own: together they went past the quarter of an hour on GitHub's machine, 27 December 2026)
for (const at of ['day', 'night'] as const)
  test(`2. the contrast of every text with what is painted under it, by ${at}: 4.5 and over`, async ({ page }) => {
    const bad: string[] = []
    let n = 0
    for (const lang of ['ar', 'en'])
      for (const x of shown) {
        await open(page, x, { style: 'ink', at, lang })
        await toTop(page)
        for (let k = 0; k < 6; k++) {
          for (const t of await contrasts(page)) {
            n++
            // a control that cannot be pressed now is exempt (WCAG 1.4.3)
            if (t.ratio < 4.5) bad.push(`${x.key} ${lang} ${at}: ${t.text} ${t.ratio.toFixed(2)}`)
          }
          const more = await page.evaluate(() => {
            const e = document.querySelector<HTMLElement>('.ik-scroll')!
            const was = e.scrollTop
            e.scrollTop += e.clientHeight * 0.7
            return e.scrollTop > was + 1
          })
          if (!more) break
          await page.waitForTimeout(120)
        }
      }
    expect(n, 'texts measured').toBeGreaterThan(ONLY.length ? 20 : 600)
    expect([...new Set(bad)]).toEqual([])
  })

/** What is wrong with a narrow page: wider than the screen, a word past its edge outside a row that moves sideways, a word
 *  cut by its box, a word over another, a word under the clock. */
const narrow = (page: Page, safe: number) =>
  page.evaluate((safe) => {
    const out: string[] = []
    if (document.documentElement.scrollWidth > innerWidth) out.push(`the page is ${document.documentElement.scrollWidth} wide`)
    const main = document.querySelector('.ik-page')!
    const boxes: { n: Node; p: Element; r: DOMRect; s: string }[] = []
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement
      // (the tasbih's number, in its dial, and the words of the qibla's: a font's box is far taller than its digits; their own places are
      // tests 17's and 37's, by the ink)
      if (!p || !n.textContent?.trim() || p.closest('.sr-only, dialog, .ik-pinned, .sb-n, .qdi')) continue
      const cs = getComputedStyle(p)
      if (cs.visibility === 'hidden' || !p.checkVisibility()) continue
      // (heard, not seen: a part of the page that says the page's name again)
      if (p.clientWidth <= 1 && p.clientHeight <= 1 && cs.overflowX === 'hidden') continue
      // (a text folded to its first lines, with what opens it whole under it: its lines out of sight are over nothing)
      const fold = p.closest('.is-cut')?.getBoundingClientRect().bottom ?? Infinity
      const s = n.textContent.trim().replace(/\s+/g, ' ').slice(0, 28)
      const range = document.createRange()
      range.selectNodeContents(n)
      let side: Element | null = p
      while (side && !/(auto|scroll)/.test(getComputedStyle(side).overflowX)) side = side.parentElement
      const moves = !!side && side.scrollWidth > side.clientWidth + 1
      for (const r of range.getClientRects()) {
        if (r.width < 2 || r.top > fold - 2) continue
        if (!moves && (r.left < -0.5 || r.right > innerWidth + 0.5)) out.push(`past the edge: «${s}»`)
        if (r.top < safe - 1 && r.bottom > 0 && p.closest('.ik-head')) out.push(`under the clock: «${s}»`)
        boxes.push({ n, p, r, s })
      }
      // (a weekday's cell holds its short name unseen too, for the calendar's own measure: only the name shown is judged)
      const wide = p.querySelector(':scope > .cp-wd-measure') ? range.getBoundingClientRect().width : p.scrollWidth
      if ((cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') && wide > p.clientWidth + 1) out.push(`cut: «${s}»`)
    }
    // a word over another: their boxes share a width, and more than 0.45 of the lower one's height (a font's box is taller
    // than its letters)
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]]
        if (b.r.top > a.r.bottom || a.r.top > b.r.bottom) continue
        // (the last line of a folded text, which the engine gives twice: as it was, and with its «…»)
        if (a.n === b.n && a.r.top === b.r.top) continue
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
        // the head stands over the scroller, whose words are out of sight there
        if (!!a.p.closest('.ik-scroll') !== !!b.p.closest('.ik-scroll')) continue
        // (a spine's title runs down its cloth, its lines side by side: there the lines' width is what the height is here)
        const down = [a, b].every((x) => getComputedStyle(x.p).writingMode.startsWith('vertical'))
        if (down ? h > 2 && w > 0.45 * Math.min(a.r.width, b.r.width) : w > 2 && h > 0.45 * Math.min(a.r.height, b.r.height)) out.push(`one over the other: «${a.s}» «${b.s}»`)
      }
    return [...new Set(out)]
  }, safe)
for (const text of [1, 1.5])
  for (const lang of ['ar', 'de', 'ur', 'bn'])
    test(`3. at 320 points, in the longest languages, nothing cut, past the edge, or over another: ${lang}, the phone’s text ×${text}`, async ({ page }) => {
      const bad: string[] = []
      for (const x of shown) {
        await open(page, x, { style: 'ink', lang, text, w: 320, h: 568, safe: 20, bottom: 0 })
        for (const b of await narrow(page, 20)) bad.push(`${x.key} ${lang} ×${text}: ${b}`)
      }
      expect(bad).toEqual([])
    })

/** A control's place for the finger: its box, and what its ::after adds round it; one still short of 44 is asked for by the finger
 *  itself, 21.5 to each side of its middle (the tajweed's switch has its room in ::before). Links inside a line of text are
 *  exempt (WCAG 2.5.8). */
const small = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    for (const e of document.querySelectorAll<HTMLElement>('.ik-page :is(a[href], button, summary, input, [role="switch"])')) {
      if (!e.checkVisibility() || e.closest('dialog') || (e.matches('a') && getComputedStyle(e).display === 'inline')) continue
      const r = e.getBoundingClientRect()
      if (!r.width) continue
      let [w, h] = [r.width, r.height]
      const a = getComputedStyle(e, '::after')
      if (a.content !== 'none' && a.position === 'absolute' && a.width !== 'auto') {
        w = Math.max(w, parseFloat(a.width))
        h = Math.max(h, parseFloat(a.height))
      }
      if (w >= 43.5 && h >= 43.5) continue
      const were: [Element, number, number][] = []
      for (let u = e.parentElement; u; u = u.parentElement) were.push([u, u.scrollTop, u.scrollLeft])
      e.scrollIntoView({ block: 'center', behavior: 'instant' })
      const b = e.getBoundingClientRect(), [x, y] = [b.left + b.width / 2, b.top + b.height / 2]
      const its = ([dx, dy]: number[]) => e.contains(document.elementFromPoint(x + dx, y + dy))
      const answers = [[-21.75, 0], [21.75, 0], [0, -21.75], [0, 21.75]].every(its)
      for (const [u, top, left] of were) (u.scrollTop = top, u.scrollLeft = left)
      if (answers) continue
      out.push(`${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 24)} ${w.toFixed(0)}×${h.toFixed(0)}`)
    }
    return [...new Set(out)]
  })
/** Off the middle of its frame by its ink: 1.5 px on the Mac; on GitHub's Linux what is 4 px or more to one side (helpers/ink.ts farOff). */
const offCentre = async (page: Page, frame: Parameters<typeof inkCentred>[1]) => {
  const r = await inkCentred(page, frame, 'both')
  if (process.platform !== 'linux') return r.bad
  return farOff(r.bad)
}
test('4. 44 to the finger; the title in the middle; the end above the bar; the framed words centred by their ink', async ({ page }) => {
  const bad: string[] = []
  for (const lang of ['ar', 'en'])
    for (const x of shown) {
      await open(page, x, { style: 'ink', lang })
      await toTop(page)
      const at = `${x.key} ${lang}`
      for (const s of await small(page)) bad.push(`${at}: ${s}`)
      const t = await page.locator('.ik-title').first().evaluate((e) => {
        const g = document.createRange()
        g.selectNodeContents(e)
        const r = g.getBoundingClientRect()
        return { off: r.left + r.width / 2 - innerWidth / 2, top: r.top }
      })
      if (Math.abs(t.off) > 1) bad.push(`${at}: the title ${t.off.toFixed(1)} from the middle`)
      if (t.top < 47) bad.push(`${at}: the title under the clock, ${t.top.toFixed(1)}`)
      const frames = page.locator('.ik-page').locator('.ik-btn, .ik-chip, .ik-seg button, .ai-time .ik-star, .mq-stage, .mq-nx, .ni-md, .li .stage .cap, .li .stage .noface, .li .cd-make, .li .pm-mode-btn, .sb-sc').filter({ visible: true })
      // a text a frame is laid round is one piece (kit.css .ik-framed is a column): in two, a word stands on a line of its own
      // («شَيْءٍ ۖ» in a name's ayah, 27 December 2026)
      // (the frame's own drawing, art.tsx InkFramed, holds no word and has no height: it is no piece of the text)
      for (const b of await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.ik-page .ik-framed')]
          .filter((e) => e.checkVisibility() && /flex$/.test(getComputedStyle(e).display))
          .map((e) => [...e.childNodes].filter((k) => (k.nodeType === 3 ? !!k.textContent?.trim() : k instanceof HTMLSpanElement && !(k.classList.contains('ik-framed-art') && !k.textContent?.trim()) && !/^(absolute|fixed)$/.test(getComputedStyle(k).position))))
          .filter((k) => k.length > 1)
          .map((k) => `a framed text in ${k.length} pieces: ${k.map((x) => x.textContent?.trim().slice(0, 14)).join(' | ')}`),
      ))
        bad.push(`${at}: ${b}`)
      const some = await frames.count()
      for (let i = 0; i < Math.min(some, 14); i++) for (const b of await offCentre(page, frames.nth(i))) bad.push(`${at}: ${b}`)
      const end = await page.evaluate(() => {
        const sc = document.querySelector<HTMLElement>('.ik-scroll')!
        sc.scrollTop = sc.scrollHeight
        const nav = document.querySelector<HTMLElement>('.v2-nav:not(.is-hidden)')
        if (!nav || nav.style.visibility === 'hidden') return ''
        const last = [...document.querySelectorAll('.ik-main :is(a[href], button, summary)')].filter((e) => e.checkVisibility()).at(-1)
        return last && last.getBoundingClientRect().bottom > nav.getBoundingClientRect().top ? `behind the bar: ${last.textContent?.trim().slice(0, 24)}` : ''
      })
      if (end) bad.push(`${at}: ${end}`)
    }
  expect(bad).toEqual([])
})

/** The page's DOM as it was written: what a server or a build names by itself (the modules' addresses, React's own ids,
 *  the shell's build name) aside. */
const dom = (page: Page) => page.evaluate(() => document.body.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '').replace(/https?:\/\/(localhost|127\.0\.0\.1):\d+/g, '').replace(/([«_:]r[\w]*[»_:])/g, '#'))
/** How many pixels of two pictures differ by more than one step of 255: a step is the raster's own rounding of a blend, which
 *  comes and goes between two openings of one page. */
const apart = (page: Page, a: Buffer, b: Buffer) =>
  a.equals(b)
    ? Promise.resolve(0)
    : page.evaluate(
        async (two) => {
          const [x, y] = await Promise.all(
            two.map(async (src) => {
              const im = new Image()
              im.src = `data:image/png;base64,${src}`
              await im.decode()
              const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
              const g = c.getContext('2d', { willReadFrequently: true })!
              g.drawImage(im, 0, 0)
              return g.getImageData(0, 0, c.width, c.height).data
            }),
          )
          if (x.length !== y.length) return Infinity
          let n = 0
          for (let i = 0; i < x.length; i += 4) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 1) n++
          return n
        },
        [a.toString('base64'), b.toString('base64')],
      )
test('5. «مزخرف» as it was: the same DOM and the same pixels as the commit before', async ({ page }) => {
  test.skip(!process.env.OLD_URL, 'OLD_URL: the same server on the commit before')
  const bad: string[] = []
  // where a change is meant in both looks: INK_AT=day and INK_TRIES=1 read each page once, and INK_SCREENS_OUT gets every
  // piece of the DOM that went or came (ornate.txt), to be read beside what was meant
  const tries = Number(process.env.INK_TRIES ?? 3)
  const pieces: string[] = []
  for (const lang of (process.env.INK_LANGS ?? 'ar,en').split(','))
    for (const at of (process.env.INK_AT ?? 'day,night').split(',') as (keyof typeof AT)[])
      for (const x of shown) {
        // the ornate night lays its stars by what is on the page as they are drawn, so two openings of the same commit can
        // differ by a star: what changed is what differs at every one of three openings
        let found: string[] = []
        for (let k = 0; k < tries; k++) {
          found = []
          const shots: Buffer[] = []
          const doms: string[] = []
          for (const base of [process.env.OLD_URL!, '']) {
            await open(page, x, { style: 'ornate', lang, at, base })
            doms.push(await dom(page))
            shots.push(await page.screenshot({ animations: 'disabled', caret: 'hide' }))
          }
          if (doms[0] !== doms[1]) {
            const i = [...doms[0]].findIndex((c, j) => c !== doms[1][j])
            found.push(`${x.key} ${lang} ${at}: the DOM, from «${doms[0].slice(Math.max(0, i - 60), i + 60)}» to «${doms[1].slice(Math.max(0, i - 60), i + 60)}»`)
          }
          if (k === tries - 1) {
            const [was, now] = doms.map((d) => d.split(/(?=<)/))
            const left = [...now]
            const gone = was.filter((t) => {
              const i = left.indexOf(t)
              if (i >= 0) left.splice(i, 1)
              return i < 0
            })
            for (const t of gone) pieces.push(`${x.key} ${lang} ${at} - ${t.slice(0, 260)}`)
            for (const t of left) pieces.push(`${x.key} ${lang} ${at} + ${t.slice(0, 260)}`)
          }
          const n = await apart(page, shots[0], shots[1])
          if (n) found.push(`${x.key} ${lang} ${at}: ${n} pixels`)
          // INK_SCREENS_OUT=<dir>: the two pictures of what differed
          if (found.length && process.env.INK_SCREENS_OUT) {
            fs.mkdirSync(process.env.INK_SCREENS_OUT, { recursive: true })
            shots.forEach((b, i) => fs.writeFileSync(path.join(process.env.INK_SCREENS_OUT!, `${x.key}-${lang}-${at}-${k + 1}-${i ? 'now' : 'before'}.png`), b))
          }
          if (!found.length) break
          if (process.env.INK_SCREENS_ONLY) console.log(`opening ${k + 1}: ${found.join(' | ').slice(0, 300)}`)
        }
        bad.push(...found)
      }
  if (process.env.INK_SCREENS_OUT) fs.writeFileSync(path.join(process.env.INK_SCREENS_OUT, 'ornate.txt'), `${bad.length} pages differ\n${pieces.join('\n')}\n`)
  expect(bad).toEqual([])
})

/** The buttons of a page that are filled: the kit's, «شارك كبطاقة», and Android's under a situation. */
const filled = (page: Page) =>
  page.locator('.ik-btn, .ik-foot button, .cd-make, .mq-nx').evaluateAll((all) => all.filter((e) => e.checkVisibility() && Number(getComputedStyle(e).backgroundColor.match(/[\d.]+/g)![3] ?? 1) > 0.5).map((e) => e.getAttribute('data-testid')))

// ── The reading mode's own moves (the review of 1b8483695) ──
const reading = (hadith?: string, part = 'morning'): Screen => ({ key: `dhikr ${part}`, route: `/today/adhkar?part=${part}${hadith ? `&hadith=${hadith}` : ''}`, on: '.af .dhikr-box' })
const count = (page: Page) => page.getByTestId('focus-count')
/** A finger drawn across the page (no click comes after it, as on a phone). */
async function swipe(page: Page, from: { x: number; y: number }, dx: number) {
  const cdp = await page.context().newCDPSession(page)
  const send = (type: string, x?: number) => cdp.send('Input.dispatchTouchEvent' as never, { type, touchPoints: x === undefined ? [] : [{ x, y: from.y }] } as never)
  await send('touchStart', from.x)
  for (let k = 1; k <= 6; k++) await send('touchMove', from.x + (dx * k) / 6)
  await send('touchEnd')
}

test('6. a press on an ayah opens its sheet and counts nothing, nor does one inside the sheet; a press on the words counts', async ({ page }) => {
  await open(page, reading('6082'), { style: 'ink' })
  await page.locator('.af .ayah').first().waitFor()
  await expect(count(page)).toHaveAttribute('data-total', '3')
  await page.locator('.af .ayah').nth(1).click()
  const sheet = page.locator('dialog[open]').first()
  await expect(sheet).toBeVisible()
  await expect(count(page), 'the ayah itself').toHaveAttribute('data-n', '0')
  // on the sheet's own words, three times: as many as would end the dhikr
  for (let k = 0; k < 3; k++) await sheet.evaluate((d) => (d.querySelector('h2, p') ?? d).dispatchEvent(new MouseEvent('click', { bubbles: true })))
  await page.waitForTimeout(900)
  await expect(count(page), 'inside the sheet').toHaveAttribute('data-n', '0')
  await expect(page.getByTestId('focus-card')).toHaveAttribute('data-hadith', '6082')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await page.locator('.af .dhikr-basmala').first().click()
  await expect(count(page), 'the words round the ayat').toHaveAttribute('data-n', '1')
})

test('7. another list by its chip and back: the place reached in the first, and its end, are kept', async ({ page }) => {
  await open(page, reading(), { style: 'ink' })
  const of = page.getByTestId('focus-of')
  for (let k = 0; k < 5; k++) await page.getByTestId('focus-next').click()
  const at = await of.innerText()
  expect(at).toMatch(/٦/)
  await page.getByTestId('focus-chip-night').click()
  await expect(page.getByTestId('focus-chip-night')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.af .dhikr-box').first().waitFor()
  await page.getByTestId('focus-chip-morning').click()
  await expect(of).toHaveText(at)
  // to the end of it, and the same again
  while (!(await page.getByTestId('focus-end').isVisible())) await page.getByTestId('focus-next').click()
  await page.getByTestId('focus-chip-night').click()
  await page.locator('.af .dhikr-box').first().waitFor()
  await page.getByTestId('focus-chip-morning').click()
  await expect(page.getByTestId('focus-end')).toBeVisible()
})

test('8. the first press on a chip after a swipe is heard; a drag along the chips moves them, not the page', async ({ page }) => {
  await open(page, reading(), { style: 'ink' })
  const card = page.getByTestId('focus-card')
  const first = await card.getAttribute('data-hadith')
  const b = (await card.boundingBox())!
  await swipe(page, { x: 200, y: Math.min(560, b.y + 200) }, 130)
  await expect(card).not.toHaveAttribute('data-hadith', first!)
  // as a finger comes back down (Chrome itself takes a touch in the first moments after a swipe for its end, and on a busy
  // machine those moments are longer)
  await page.waitForTimeout(1000)
  const chip = (await page.getByTestId('focus-chip-night').boundingBox())!
  await page.touchscreen.tap(chip.x + chip.width / 2, chip.y + chip.height / 2)
  await expect(page.getByTestId('focus-chip-night')).toHaveAttribute('aria-pressed', 'true')
  const now = await card.getAttribute('data-hadith')
  await swipe(page, { x: 200, y: chip.y + chip.height / 2 }, 130)
  await page.waitForTimeout(300)
  await expect(card).toHaveAttribute('data-hadith', now!)
})

// ── The rest of that review ──
const at = (route: string, on: string): Screen => ({ key: route, route, on })
const WORDS = '.mq-card :is(.mq-box, .dhikr-box), .af-card .dhikr-box'

test('9. every sacred text in the frame, the ayat as the supplications; how it is read and what it means out of it', async ({ page }) => {
  const seen: string[] = []
  const whole: string[] = []
  const bad: string[] = []
  const look = async (name: string) => {
    const x = await page.evaluate((WORDS) => {
      const box = document.querySelector(WORDS)
      if (!box) return null
      const frames = [...document.querySelectorAll('.mq-card .ilm-frame-art, .af-card .ilm-frame-art')]
      const f = frames[0]?.getBoundingClientRect()
      const inside = (e: Element) => {
        const r = e.getBoundingClientRect()
        return !!f && r.width > 0 && r.left >= f.left && r.right <= f.right && r.top >= f.top && r.bottom <= f.bottom + 0.5
      }
      return {
        frames: frames.length,
        words: [...box.querySelectorAll('.ayah, .dhikr-sura-btn')].length + (box.matches('.dhikr-quran, .dhikr-suras') ? 0 : 1),
        held: [...(box.matches('.dhikr-quran, .dhikr-suras') ? box.querySelectorAll('.ayah, .dhikr-sura-btn') : [box.matches('.mq-box') ? (box.querySelector('.mq-words') ?? box) : box])].every(inside),
        meant: [...document.querySelectorAll('.dhikr-hisn, .dhikr-say')].filter((e) => e.checkVisibility()).map(inside),
      }
    }, WORDS)
    if (!x) return
    seen.push(name)
    // (a sura that is not in the tree's rows has its frame and no ayah yet)
    if (x.words) whole.push(name)
    if (x.frames !== 1 || !x.held) bad.push(`${name}: ${JSON.stringify(x)}`)
    if (x.meant.some(Boolean)) bad.push(`${name}: its meaning in the frame`)
  }
  for (const lang of ['ar', 'en']) {
    await open(page, at('/mawaqif/sleep', '.as .mq-box'), { style: 'ink', lang })
    for (let k = 0; k < 14; k++) {
      await page.waitForTimeout(500)
      await look(`sleep ${lang} ${await page.locator('.mq-card').getAttribute('data-hadith')}`)
      const next = page.getByTestId('mq-next')
      if (await next.isDisabled()) break
      await next.click()
    }
    for (const [part, id] of [['morning', '6082'], ['night', '6274'], ['night', '65260'], ['morning', '3008']]) {
      await open(page, reading(id, part), { style: 'ink', lang })
      await page.waitForTimeout(500)
      await look(`${part} ${lang} ${id}`)
    }
  }
  expect(seen.filter((x) => /6274|65260|6082/.test(x)).length, 'the ayat were looked at').toBeGreaterThanOrEqual(8)
  expect(whole.filter((x) => /65260|6082/.test(x)).length, 'with their words').toBeGreaterThanOrEqual(6)
  expect(bad).toEqual([])
})

test('10. the month wider than the screen: the days’ name stays over the days while the times move sideways', async ({ page }) => {
  for (const lang of ['de', 'ar']) {
    await open(page, SCREENS[1], { style: 'ink', lang, w: 375, h: 667, safe: 20, bottom: 0, text: lang === 'ar' ? 1.5 : 1 })
    const pin = page.getByTestId('month-pin')
    await expect(pin).toBeVisible()
    const read = () =>
      page.evaluate(() => {
        const name = document.querySelector('.mi-pin-row span')!.getBoundingClientRect()
        const day = [...document.querySelectorAll('.mi-table tbody th')].map((e) => e.getBoundingClientRect()).find((r) => r.top > 200)!
        return { name: [name.left, name.right].map(Math.round), day: [day.left, day.right].map(Math.round), moved: Math.abs(document.querySelector('.mi-scroll')!.scrollLeft) }
      })
    const before = await read()
    await page.locator('.mi-scroll').evaluate((e) => e.scrollBy({ left: getComputedStyle(e).direction === 'rtl' ? -150 : 150, behavior: 'instant' as ScrollBehavior }))
    await page.waitForTimeout(200)
    const after = await read()
    expect(after.moved, `${lang}: the times moved`).toBeGreaterThan(40)
    expect(after.name, lang).toEqual(before.name)
    expect(Math.abs(after.name[0] - after.day[0]) + Math.abs(after.name[1] - after.day[1]), `${lang}: over the days`).toBeLessThanOrEqual(2)
  }
})

test('11. «المواقف» from the reading mode, then back: the same list at the same dhikr', async ({ page }) => {
  await open(page, reading(undefined, 'evening'), { style: 'ink' })
  for (let k = 0; k < 2; k++) await page.getByTestId('focus-next').click()
  const was = await page.getByTestId('focus-of').innerText()
  await page.getByTestId('focus-chip-mawaqif').click()
  await expect(page.getByTestId('adhkar-ink')).toBeVisible()
  await page.getByTestId('ik-back').click()
  await expect(page.getByTestId('focus-chip-evening')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('focus-of')).toHaveText(was)
})

test('12. the head’s words 8 and more from the vines, by the ink: with no city yet, and with a long one; the openings of «عن التطبيق» and «المصادر», in even lines, 22 over the divider, at a large text too', async ({ page }) => {
  const bad: string[] = []
  const OPENS = ['about', 'sources'].map((k) => SCREENS.find((x) => x.key === k)!)
  for (const lang of ['ar', 'en', 'de', 'ur', 'bn'])
    for (const [x, o] of [
      [SCREENS[0], { place: false }],
      [SCREENS[0], { place: true }],
      ...OPENS.flatMap((x) => [[x, {}], [x, { w: 320, h: 568, safe: 20, bottom: 0, text: 1.5 }]] as const),
    ] as [Screen, { place?: boolean; w?: number; h?: number; safe?: number; bottom?: number; text?: number }][]) {
      const what = x === SCREENS[0] ? (o.place ? 'a long name' : 'no city') : `${x.key}${o.text ? ' ×1.5' : ''}`
      await open(page, x, { style: 'ink', lang, ...o })
      if (o.place) await page.locator('.ti-city').evaluate((e) => (e.textContent = 'المدينة المنورة'))
      if (x !== SCREENS[0]) {
        const r = await page.evaluate(async () => {
          const { inkBox } = (await import('/src/v2/ink-centre.ts' as string)) as typeof import('../src/v2/ink-centre')
          const box = document.querySelector('.ik-opening')!
          const words = box.lastElementChild!
          // the words of each line, by the place of each word
          const lines = new Map<number, number>()
          const walk = document.createTreeWalker(words, NodeFilter.SHOW_TEXT)
          for (let n = walk.nextNode(); n; n = walk.nextNode())
            for (const m of n.textContent!.matchAll(/\S+/g)) {
              const range = document.createRange()
              range.setStart(n, m.index)
              range.setEnd(n, m.index + m[0].length)
              const at = Math.round(range.getBoundingClientRect().top / 8)
              lines.set(at, (lines.get(at) ?? 0) + 1)
            }
          return { gap: document.querySelector('.ik-headpiece + .ik-divider')!.getBoundingClientRect().top - inkBox(words as HTMLElement)!.bottom, last: [...lines.entries()].sort((a, b) => a[0] - b[0]).at(-1)![1], lines: lines.size }
        })
        if (!o.text && Math.abs(r.gap - 23) > 4) bad.push(`${lang} ${what}: ${r.gap.toFixed(1)} over the divider`)
        if (r.lines > 1 && r.last < 2) bad.push(`${lang} ${what}: its last line is one word`)
      }
      const clip = (await page.locator('.ik-headpiece').boundingBox())!
      clip.height = Math.min(clip.height, (o.h ?? 844) - clip.y)
      // the art alone, the words alone, and neither: what differs from the last is each one's ink
      const shot = async (css: string) => {
        const tag = await page.addStyleTag({ content: `.ink-light { display: none !important } ${css}` })
        const b = await page.screenshot({ clip, animations: 'disabled', caret: 'hide' })
        await tag.evaluate((e) => e.remove())
        return b.toString('base64')
      }
      const NO_ART = '.ik-headpiece-art { visibility: hidden !important }'
      const NO_WORDS = '.ik-headpiece-in { visibility: hidden !important }'
      const near = await page.evaluate(
        async (shots) => {
          const [art, words, none] = await Promise.all(
            shots.map(async (src) => {
              const im = new Image()
              im.src = `data:image/png;base64,${src}`
              await im.decode()
              const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
              const g = c.getContext('2d', { willReadFrequently: true })!
              g.drawImage(im, 0, 0)
              return g.getImageData(0, 0, c.width, c.height)
            }),
          )
          const { width: W, height: H } = none
          const k = devicePixelRatio
          const ink = (d: ImageData, i: number) => Math.abs(d.data[i] - none.data[i]) + Math.abs(d.data[i + 1] - none.data[i + 1]) + Math.abs(d.data[i + 2] - none.data[i + 2]) > 60
          // each row's words: their outermost ink on the left and on the right of the middle; and the art nearest to them
          let least = Infinity
          for (let y = 0; y < H; y++) {
            let l = -1
            let r = -1
            for (let x = 0; x < W; x++)
              if (ink(words, (y * W + x) * 4)) {
                if (l < 0) l = x
                r = x
              }
            if (l < 0) continue
            for (let v = Math.max(0, y - 8 * k); v < Math.min(H, y + 8 * k); v++)
              for (let d = 0; d < 16 * k; d++) {
                const met = (l - d >= 0 && ink(art, (v * W + l - d) * 4)) || (r + d < W && ink(art, (v * W + r + d) * 4))
                if (!met) continue
                least = Math.min(least, Math.hypot(d, v - y) / k)
                break
              }
          }
          return least
        },
        [await shot(NO_WORDS), await shot(NO_ART), await shot(`${NO_WORDS} ${NO_ART}`)],
      )
      if (near < 8) bad.push(`${lang} ${what}: ${near.toFixed(1)}`)
    }
  expect(bad).toEqual([])
})

test('13. the adhkar that did not come: no card, 8 and more from the chips, and «try again»', async ({ page }) => {
  await open(page, reading(), { style: 'ink' })
  await page.route(/\/api\/adhkar\/\d{1,4}(\?|$)/, (r) => r.fulfill({ status: 500, body: '' }))
  await page.reload()
  const box = page.locator('.af .tool-card')
  await expect(box).toBeVisible()
  const x = await box.evaluate((e) => {
    const s = getComputedStyle(e)
    const chips = document.querySelector('.ik-chips .ik-chip')!.getBoundingClientRect()
    return { ground: s.backgroundColor, line: s.borderTopWidth, shadow: s.boxShadow, gap: e.querySelector('.tool-note')!.getBoundingClientRect().top - chips.bottom }
  })
  expect(x).toMatchObject({ ground: 'rgba(0, 0, 0, 0)', line: '0px', shadow: 'none' })
  expect(x.gap).toBeGreaterThanOrEqual(8)
  await expect(box.getByRole('button')).toBeVisible()
})

test('14. Android’s situation: one filled button, «تمّ» at its foot', async ({ page }) => {
  await page.addInitScript(() => {
    const answers: Record<string, Record<string, () => unknown>> = { AndroidShortcuts: { canPin: () => ({ value: true }) } }
    const w = window as unknown as { CapacitorCustomPlatform: unknown; Capacitor: unknown }
    w.CapacitorCustomPlatform = { name: 'android', plugins: {} }
    w.Capacitor = {
      PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })) })),
      nativePromise: async (p: string, m: string) => answers[p]?.[m]?.() ?? {},
      nativeCallback: () => 'cb',
    }
  })
  await open(page, SCREENS[5], { style: 'ink' })
  await expect(page.getByTestId('mq-copy-link')).toBeVisible()
  await expect(page.getByTestId('mq-pin')).toBeVisible()
  expect(await filled(page)).toEqual(['mq-done'])
})

test('15. before view transitions (iOS 15–17) the next dhikr comes in from its side, and nothing moves with less motion', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Document.prototype, 'startViewTransition', { configurable: true, value: undefined }))
  for (const moves of [true, false]) {
    await open(page, reading(), { style: 'ink', moves })
    await page.getByTestId('focus-next').click()
    const card = page.getByTestId('focus-card')
    await expect(card).toHaveAttribute('data-enter', moves ? 'left' : 'fade')
    expect(await card.evaluate((e) => getComputedStyle(e).animationName)).toBe(moves ? 'fx-in-left' : 'fx-fade')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll').toBe(true)
  }
})

test('16. the floating bar by night in «حبر» is the approved board’s warm white, its shape and its day as they were', async ({ page }) => {
  const read = async (style: Style, at: keyof typeof AT, x: Screen) => {
    await open(page, x, { style, at })
    const nav = page.locator('.v2-nav')
    const b = (await nav.boundingBox())!
    const png = await page.screenshot({ clip: b, animations: 'disabled' })
    // its ground: the colour most of it shows, the chosen word's pill apart
    const ground = await page.evaluate(async (src) => {
      const im = new Image()
      im.src = `data:image/png;base64,${src}`
      await im.decode()
      const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
      const g = c.getContext('2d')!
      g.drawImage(im, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const n = new Map<string, number>()
      for (let i = 0; i < d.length; i += 4) if (d[i] > 120) n.set(`${d[i]},${d[i + 1]},${d[i + 2]}`, (n.get(`${d[i]},${d[i + 1]},${d[i + 2]}`) ?? 0) + 1)
      return [...n].sort((x, y) => y[1] - x[1])[0][0].split(',').map(Number)
    }, png.toString('base64'))
    const s = await nav.evaluate((e) => {
      const c = getComputedStyle(e)
      return [c.borderRadius, c.padding, c.borderWidth, c.boxShadow, getComputedStyle(e.querySelector('a')!).fontSize, getComputedStyle(e.querySelector('a:not([aria-current])')!).color].join(' | ')
    })
    return { ground, box: [b.x, b.y, b.width, b.height].map(Math.round), s }
  }
  // (the reading page has no bar: App.tsx showNav)
  for (const x of [SCREENS[2], at('/books', '.v2-nav'), at('/quran', '.v2-nav')]) {
    const [night, was] = [await read('ink', 'night', x), await read('ornate', 'night', x)]
    for (const [i, v] of [242, 241, 237].entries()) expect(Math.abs(night.ground[i] - v), `${x.route}: ${night.ground}`).toBeLessThanOrEqual(2)
    expect({ box: night.box, s: night.s }, x.route).toEqual({ box: was.box, s: was.s })
  }
  const [day, was] = [await read('ink', 'day', SCREENS[2]), await read('ornate', 'day', SCREENS[2])]
  expect({ box: day.box, s: day.s }).toEqual({ box: was.box, s: was.s })
  // (92 % over its blur since item 12, tokens.css --bar)
  expect(await page.locator('.v2-nav').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgba(255, 255, 255, 0.92)')
  // the home has the ornate look in both styles, its bar too
  const [home, old] = [await read('ink', 'night', at('/', '.v2-nav')), await read('ornate', 'night', at('/', '.v2-nav'))]
  expect(home).toEqual(old)
})

/** The tasbih's saved count, set or read (muslim.tasbih.v1), the page told as the widget tells it. */
const tasbihCount = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('muslim.tasbih.v1') ?? '{}') as { n: number }).n)
const setCount = async (page: Page, n: number, limit: number) => {
  await page.evaluate(
    ([n, limit]) => {
      localStorage.setItem('muslim.tasbih.v1', JSON.stringify({ day: new Date().toLocaleDateString('en-CA'), total: n, word: 0, limit, n, custom: '', vibrate: false, after: false, step: 0 }))
      window.dispatchEvent(new Event('muslim:tasbih'))
    },
    [n, limit] as const,
  )
  await page.waitForTimeout(250)
}
const TASBIH = SCREENS.find((x) => x.key === 'tasbih')!
/** The box of what `hide` draws, read off the screen: the element shot with it and without it; in points of the page, from the element's corner. */
async function painted(page: Page, el: Locator, hide: string): Promise<{ l: number; r: number; t: number; b: number; w: number; h: number }> {
  const a = await el.screenshot({ animations: 'disabled' })
  const tag = await page.addStyleTag({ content: `${hide} { visibility: hidden }` })
  const b = await el.screenshot({ animations: 'disabled' })
  await tag.evaluate((e) => e.remove())
  return page.evaluate(
    async (two) => {
      const [x, y] = await Promise.all(
        two.map(async (src) => {
          const im = new Image()
          im.src = `data:image/png;base64,${src}`
          await im.decode()
          const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
          const g = c.getContext('2d', { willReadFrequently: true })!
          g.drawImage(im, 0, 0)
          return g.getImageData(0, 0, c.width, c.height)
        }),
      )
      const k = devicePixelRatio
      const box = { l: 1e9, r: -1, t: 1e9, b: -1 }
      for (let i = 0; i < x.data.length; i += 4)
        if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) > 200) {
          const [px, py] = [(i / 4) % x.width, Math.floor(i / 4 / x.width)]
          box.l = Math.min(box.l, px / k)
          box.r = Math.max(box.r, (px + 1) / k)
          box.t = Math.min(box.t, py / k)
          box.b = Math.max(box.b, (py + 1) / k)
        }
      return { ...box, w: box.r - box.l, h: box.b - box.t }
    },
    [a.toString('base64'), b.toString('base64')],
  )
}
test('17. the tasbih’s number: in the middle of its dial by its letters, inside the inner circle and clear of «من ٣٣», at every length; the lone «٠» a number and no button; «بعد الصلاة» whole over the bar', async ({ page }) => {
  test.skip(!!ONLY.length && !ONLY.includes('tasbih'), 'not the tasbih')
  const bad: string[] = []
  for (const lang of ['ar', 'en'])
    for (const [w, h, safe] of [[320, 568, 20], [390, 844, 47]] as const) {
      await open(page, TASBIH, { style: 'ink', lang, w, h, safe })
      for (const [n, limit] of [[0, 33], [7, 33], [33, 33], [100, 100], [1234, 0], [12345, 0]] as const) {
        await setCount(page, n, limit)
        // the letters' own box, read off the screen
        const box = await painted(page, page.locator('.sb-dial'), '.sb-n')
        const r = await page.evaluate((box) => {
          const d = document.querySelector('.sb-dial')!.getBoundingClientRect()
          const [mx, my] = [d.width / 2, d.height / 2]
          const inner = document.querySelectorAll('.sb-line')[1].getBoundingClientRect().width / 2
          const of = document.querySelector('.sb-of')
          const o = of && of.getBoundingClientRect().top + 4 - d.top - box.b
          return { w: box.w, h: box.h, x: (box.l + box.r) / 2 - mx, y: (box.t + box.b) / 2 - my, far: Math.max(...[box.l, box.r].flatMap((a) => [box.t, box.b].map((b) => Math.hypot(a - mx, b - my)))) / inner, gap: o ?? 99 }
        }, box)
        const at = `${lang} ${w} ${n}`
        if (Math.abs(r.x) > 1.5 || Math.abs(r.y) > 1.5) bad.push(`${at}: ${r.x.toFixed(1)}, ${r.y.toFixed(1)} from the middle`)
        if (r.far > 1) bad.push(`${at}: past the inner circle, ${r.far.toFixed(2)}`)
        if (r.gap < 1) bad.push(`${at}: ${r.gap.toFixed(1)} from the words under it`)
        // «٠» alone, on the board's size: 14 to 16 points of ink (31 read as a button that stops: the council's third round, 9)
        if (lang === 'ar' && w === 390 && n === 0 && (Math.max(r.w, r.h) > 16.5 || Math.min(r.w, r.h) < 13.5)) bad.push(`${at}: ${r.w} × ${r.h}`)
      }
      // 10: 12 from the line to «ابدأ» and 12 to its circles, and the four with their names over the floating bar
      if (w === 390) {
        await setCount(page, 0, 33)
        const row = await page.evaluate(() => {
          const at = (q: string) => document.querySelector(q)!.getBoundingClientRect()
          const last = Math.max(...[...document.querySelectorAll('.is-mini .sb-sw')].map((e) => e.getBoundingClientRect().bottom))
          return { over: at('.sb-after-row .ik-btn').top - at('.sb-after').top, under: at('.is-mini .sb-sc').top - at('.sb-after-row .ik-btn').bottom, clear: at('.v2-nav').top - last }
        })
        if (row.over < 12 || row.under < 12 || (lang === 'ar' && row.clear < 8)) bad.push(`${lang}: «بعد الصلاة» ${JSON.stringify(row)}`)
      }
    }
  expect(bad).toEqual([])
})
test('18. a press is counted once and where it should: on the page and the ring, in the focus mode anywhere but its buttons; never on a control, nor in a sheet', async ({ page }) => {
  test.skip(!!ONLY.length && !ONLY.includes('tasbih'), 'not the tasbih')
  await open(page, TASBIH, { style: 'ink' })
  await setCount(page, 5, 100)
  const presses: [string, () => Promise<unknown>, number][] = [
    ['the line under the ring', () => page.locator('.sb-hint').click(), 6],
    ['the ring', () => page.getByTestId('tasbih-ring').click(), 7],
    ['the words', () => page.getByTestId('tasbih-word').click(), 8],
    ['the focus mode opened', () => page.getByTestId('tasbih-focus-open').click(), 8],
    ['anywhere in it', () => page.getByTestId('tasbih-focus').click({ position: { x: 30, y: 200 } }), 9],
    ['its ring', () => page.locator('.sb-focus .sb-dial').click(), 10],
    ['closed', () => page.getByTestId('focus-end').click(), 10],
    ['the hadith’s source', () => page.locator('.sb-hadith .tool-source').click(), 10],
    ['in its sheet', () => page.locator('dialog[open] p').first().click(), 10],
    ['the sheet closed', () => page.keyboard.press('Escape'), 10],
    ['the vibration’s switch', () => page.locator('.sb .switch').click({ force: true }), 10],
  ]
  for (const [what, press, n] of presses) {
    await press()
    await page.waitForTimeout(250)
    expect(await tasbihCount(page), what).toBe(n)
  }
  await page.getByTestId('tasbih-chip').nth(1).click()
  expect(await tasbihCount(page), 'another dhikr: from nothing').toBe(0)
})

test('19. no star of the night on a page of «حبر»; none within 10 points of a letter in «مزخرف», on any screen, wherever it is scrolled', async ({ page }) => {
  const bad: string[] = []
  const stars = { ink: 0, ornate: 0 }
  // the screens of «حبر», and three it has not drawn yet, which stand on the same night: its gradient alone (the council's
  // second list, item 5: moved off the words, the stars had become a row under the phone's clock); in «مزخرف» the pages that
  // lay the widget's stars under their text (TimeLayers.tsx PageStars) and the name's page with its header
  const others = { ink: ['/today/qibla', '/sources', '/quran/112'], ornate: ['/today/qibla', '/today/name/1', '/today/salaf'] }
  for (const style of ['ink', 'ornate'] as const)
    for (const x of [...shown, ...(ONLY.length ? [] : others[style].map((r) => at(r, 'body')))])
      for (const [w, h, safe] of [[390, 844, 47]]) {
        await open(page, x, { style, at: 'night', w, h, safe, bottom: safe > 20 ? 34 : 0 })
        const look = () =>
          page.evaluate(() => {
            const round = (sel: string, grow = 1) =>
              [...document.querySelectorAll(sel)].map((c) => {
                const r = c.getBoundingClientRect()
                const d = (r.width * (grow - 1)) / 2
                return { left: r.left - d, right: r.right + d, top: r.top - d, bottom: r.bottom + d }
              })
            // a star of the widget's is drawn in one path: its light heart is 0.12 of it (sky-stars.ts STAR_HEART_RATIO)
            const dots = [
              ...round('body > .ink-light *'),
              ...round('.tl-stars circle, .nc-stars circle', 1 / 0.12),
              ...round('.tp-sky polygon[fill="#f4e3b5"], .tp-sky circle[fill="#fff3d0"]'),
            ].filter((r) => r.bottom > 0 && r.right > r.left && r.top < innerHeight)
            const near: string[] = []
            const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
            for (let n = walk.nextNode(); n; n = walk.nextNode()) {
              const p = n.parentElement
              if (!p || !n.textContent?.trim() || p.closest('.ink-light, script, style') || !p.checkVisibility()) continue
              const g = document.createRange()
              g.selectNodeContents(n)
              for (const r of g.getClientRects()) {
                // what a scroller has passed over its own edge is not drawn
                let [top, bottom] = [r.top, r.bottom]
                for (let sc: Element | null = p; sc; sc = sc.parentElement)
                  if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(sc).overflowY)) {
                    const b = sc.getBoundingClientRect()
                    top = Math.max(top, b.top)
                    bottom = Math.min(bottom, b.bottom)
                  }
                if (bottom <= top || r.width < 1 || bottom <= 0 || top >= innerHeight) continue
                for (const d of dots) {
                  const dx = Math.max(r.left - d.right, d.left - r.right, 0)
                  const dy = Math.max(top - d.bottom, d.top - bottom, 0)
                  if (Math.hypot(dx, dy) < 9.5) near.push(`${n.textContent.trim().slice(0, 16)} ${Math.hypot(dx, dy).toFixed(0)}`)
                }
              }
            }
            return { dots: dots.length, near: [...new Set(near)] }
          })
        for (let k = 0; k < 12; k++) {
          const r = await look()
          stars[style] += r.dots
          if (style === 'ink') break
          for (const n of r.near) bad.push(`${style} ${x.key} ${w}: ${n}`)
          const more = await page.evaluate(() => {
            const e = [...document.querySelectorAll<HTMLElement>('.ik-scroll, .dt-screen, main, .scroll')].find((y) => /(auto|scroll)/.test(getComputedStyle(y).overflowY) && y.scrollHeight > y.clientHeight + 1)
            const was = e?.scrollTop ?? 0
            // by steps that share no factor with a line's height, so every line meets every place
            if (e) e.scrollTop += e.clientHeight * 0.37 + 7
            return !!e && e.scrollTop > was + 1
          })
          if (!more) break
          await page.waitForTimeout(60)
        }
      }
  if (process.env.INK_SCREENS_OUT) {
    fs.mkdirSync(process.env.INK_SCREENS_OUT, { recursive: true })
    fs.writeFileSync(path.join(process.env.INK_SCREENS_OUT, 'stars.txt'), `${JSON.stringify(stars)}\n${[...new Set(bad)].join('\n')}\n`)
  }
  expect(stars.ink, 'a star on a page of «حبر»').toBe(0)
  if (!ONLY.length) expect(stars.ornate, 'and in «مزخرف»').toBeGreaterThan(20)
  expect([...new Set(bad)]).toEqual([])
})

/** The lines of a page where «·» or «✦» stands beside a number, or between two of them (a drawn star read as one); and every
 *  line, and every name for a screen reader, with a «✦» written in it (the second list, item 3). */
const parted = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    const D = '[\u0660-\u0669\u06f0-\u06f9]'
    const wrong = new RegExp(`${D}[^\\n]*[·✦][^\\n]*${D}|${D}\\s*[·✦]|[·✦]\\s*${D}`)
    const seen = new Set<Element>()
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      let e = n.parentElement
      if (!e || e.closest('script, style, .v2-nav') || !e.checkVisibility()) continue
      while (e && /^(inline|contents)$/.test(getComputedStyle(e).display)) e = e.parentElement
      if (!e || seen.has(e)) continue
      seen.add(e)
      const copy = e.cloneNode(true) as HTMLElement
      // (a star that style puts away is not in the line: «الإخلاص: ٢، مكية» in «حبر», where «مزخرف» has it for the comma)
      const stands = [...e.querySelectorAll('svg')].map((x) => x.checkVisibility())
      for (const [i, x] of [...copy.querySelectorAll('svg')].entries()) x.replaceWith(stands[i] && /star|sep/.test(x.getAttribute('class') ?? '') ? '✦' : '')
      const line = (copy.textContent ?? '').replace(/[\s\u00a0\u202f]+/g, ' ').trim()
      if ((line.length < 160 && wrong.test(line)) || /✦/.test(e.textContent ?? '')) out.push(line)
    }
    for (const e of document.querySelectorAll('[aria-label*="✦"], [title*="✦"]')) out.push(`named: ${e.getAttribute('aria-label') ?? e.getAttribute('title')}`)
    return [...new Set(out)]
  })
test('20. in the languages of the Arabic letter no «·» beside a number, which reads as a zero; and no «✦» written in any line', async ({ page }) => {
  const bad: string[] = []
  // Arabic in both looks; Urdu and Persian, whose lines come from the same words, in «حبر»
  for (const [lang, style] of [['ar', 'ink'], ['ar', 'ornate'], ['ur', 'ink'], ['fa', 'ink']] as const)
    for (const x of shown) {
      if (style === 'ornate' && ORNATE_STAR.includes(x.key)) continue
      await open(page, x, { style, lang })
      for (const l of await parted(page)) bad.push(`${x.key} ${lang} ${style}: ${l}`)
    }
  if (process.env.INK_SCREENS_OUT) {
    fs.mkdirSync(process.env.INK_SCREENS_OUT, { recursive: true })
    fs.writeFileSync(path.join(process.env.INK_SCREENS_OUT, 'separators.txt'), `${bad.join('\n')}\n`)
  }
  expect(bad).toEqual([])
})

// ── The council of 24 December 2026 (its items by their numbers) ──
test('21. item 3: one filled button under the dhikr; «تمّ» counts, says how many, and passes on; the arrow only passes over', async ({ page }) => {
  for (const when of ['day', 'night'] as const) {
    await open(page, reading('6082'), { style: 'ink', at: when })
    expect(await filled(page)).toEqual(['focus-count'])
    await expect(page.locator('.af-prog, .af-ring')).toHaveCount(0)
    await expect(page.getByTestId('focus-of')).toHaveText(/^[٠-٩]+ من [٠-٩]+$/)
    await expect(page.locator('#fx-hint')).toHaveText('اضغط تمّ بعد أن تقوله.')
    for (const n of ['٠', '١', '٢']) {
      await expect(count(page)).toContainText('تمّ')
      await expect(count(page)).toContainText(`${n} من ٣`)
      await count(page).click()
    }
    await expect(page.getByTestId('focus-card'), 'whole, so the next').not.toHaveAttribute('data-hadith', '6082')
    await page.getByTestId('focus-prev').click()
    await expect(page.getByTestId('focus-card')).toHaveAttribute('data-hadith', '6082')
    // said: the tick for the count, and another press goes on
    await expect(count(page)).not.toContainText('من')
    await expect(count(page).locator('svg')).toHaveCount(1)
  }
  await open(page, reading('6082'), { style: 'ink' })
  await page.getByTestId('focus-next').click()
  await expect(page.getByTestId('focus-card')).not.toHaveAttribute('data-hadith', '6082')
  await page.getByTestId('focus-prev').click()
  await expect(count(page), 'passed over, not counted').toHaveAttribute('data-n', '0')
})

test('22. item 4: the bar lights where the reader is, and nothing on a page of «اليوم»; in both looks', async ({ page }) => {
  const where = [['/', '/'], ['/quran', '/quran'], ['/books', '/quran'], ['/#about', '#about'], ['/today/adhkar?part=mawaqif', null], ['/today/tasbih', null], ['/today/names', null]] as const
  for (const style of ['ink', 'ornate'] as const)
    for (const [route, want] of where) {
      await open(page, at(route, 'body'), { style })
      await page.locator('.v2-nav').waitFor({ state: 'attached' })
      expect(await page.locator('.v2-nav a[aria-current="page"]').evaluateAll((es) => es.map((e) => e.getAttribute('href'))), `${style} ${route}`).toEqual(want ? [want] : [])
    }
})

test('23. item 8: the morning’s wording of 3008 says on the reading screen itself that the hadith has the evening’s; in both looks, in four languages', async ({ page }) => {
  const said: Record<string, RegExp> = { ar: /^الحديث بلفظ المساء، وهذا لفظه في الصباح$/, en: /evening wording/, ur: /شام/, de: /./ }
  for (const style of ['ink', 'ornate'] as const)
    for (const lang of Object.keys(said)) {
      await open(page, reading('3008'), { style, lang })
      await expect(page.getByTestId('focus-card')).toHaveAttribute('data-hadith', '3008')
      const line = page.getByTestId('focus-composed')
      await expect(line, `${style} ${lang}`).toHaveText(said[lang])
      // under the source, over nothing else of the dhikr's own words
      const [src, own] = await Promise.all([page.locator('.af-card .af-src, .fx-card .dhikr-src').first().boundingBox(), line.boundingBox()])
      expect(own!.y, `${style} ${lang}`).toBeGreaterThanOrEqual(src!.y + src!.height - 1)
    }
  // the evening's own wording needs no such line
  await open(page, reading('3008', 'evening'), { style: 'ink' })
  await expect(page.getByTestId('focus-composed')).toHaveCount(0)
  // and in the list, on the card itself and not in what it folds (the second list, item 1)
  const LIST = SCREENS.find((x) => x.key === 'list')!
  for (const style of ['ink', 'ornate'] as const)
    for (const lang of Object.keys(said)) {
      await open(page, LIST, { style, lang })
      const card = page.locator('[data-hadith="3008"]')
      const line = card.locator(':scope > .dhikr-src + .dhikr-composed')
      await expect(line, `the list, ${style} ${lang}`).toHaveText(said[lang])
      await line.scrollIntoViewIfNeeded()
      await expect(line).toBeInViewport()
      await expect(card.locator('.dhikr-more')).toHaveAttribute('aria-expanded', 'false')
      expect((await line.boundingBox())!.y, `the list, ${style} ${lang}`).toBeLessThan((await card.locator('.dhikr-more').boundingBox())!.y)
      await card.locator('.dhikr-more').click()
      await expect(card.locator('.dhikr-composed')).toHaveCount(1)
    }
})

test('24. item 10: as the calendar opens its three buttons are whole on the screen with their names, in months of five rows and of six', async ({ page }) => {
  const bad: string[] = []
  const seen = new Set<string>()
  for (const lang of ['ar', 'en', 'ur'])
    for (const [w, h, safe] of [[390, 844, 47], [402, 874, 59], [430, 932, 59], [440, 956, 62]]) {
      await open(page, SCREENS.find((x) => x.key === 'calendar')!, { style: 'ink', lang, w, h, safe })
      for (let k = 0; k < 9; k++) {
        const r = await page.evaluate(() => {
          // the floating bar where the page has one (a page of «اليوم» has none), else the foot of the phone's safe area
          const floor = document.querySelector('.v2-nav')?.getBoundingClientRect().top ?? innerHeight - 34
          const bottoms = [...document.querySelectorAll('.cl-act-t, .cl-act-v')].map((e) => {
            const g = document.createRange()
            g.selectNodeContents(e)
            return g.getBoundingClientRect().bottom
          })
          return { rows: document.querySelector<HTMLElement>('.cl-grid')!.dataset.rows!, over: Math.max(...bottoms) - floor }
        })
        seen.add(r.rows)
        if (r.over > 0) bad.push(`${lang} ${w}: ${r.rows} rows, ${r.over.toFixed(0)} under it`)
        await page.getByTestId('cl-next').click()
        await page.waitForTimeout(120)
      }
    }
  expect([...seen].sort()).toEqual(expect.arrayContaining(['5', '6']))
  expect(bad).toEqual([])
})

test('25. item 11: the end of the time now is said in its row, and the last line says it no second time; Isha’s and Asr’s keep theirs', async ({ page }) => {
  await open(page, SCREENS[0], { style: 'ink' })
  const line = page.getByTestId('prayer-now-line')
  await expect(line).toHaveText('وقت الظهر قائم')
  await expect(page.locator('.ti-row.is-current .ti-row-until')).toHaveText(/[٠-٩]+:[٠-٩]+/)
  await open(page, SCREENS[0], { style: 'ink', at: 'night' })
  await expect(line).toHaveText(/^وقت العشاء قائم — آخر الوقت المختار: .*[٠-٩]+:[٠-٩]+/)
})

test('26. item 12: in Arabic a source’s and a hadith’s number in Arabic digits, on every screen, in both looks', async ({ page }) => {
  const bad: string[] = []
  for (const style of ['ink', 'ornate'] as const)
    for (const x of shown) {
      await open(page, x, { style })
      for (const d of await page.locator('details:not([open]) > summary').all()) await d.click({ timeout: 1500 }).catch(() => undefined)
      await page.waitForTimeout(200)
      const found = await page.evaluate(() => {
        const out: string[] = []
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const e = n.parentElement
          // (the encyclopedia's explanation is its own text whole: an ayah's number that it writes inside it stays as written; so are the
          // cases of the challenge's package on «تحقّق بنفسك», its note on what is judged by hand, and the stored fatwa, shown letter for
          // letter: CLAUDE.md §2 and §3.4)
          if (!e || e.closest('script, style, [lang="en"], [dir="ltr"], textarea, .hd-ex, .dt-fatwa-text, .rm-footnotes, .verify-fields dd[lang="ar"], .verify-result [lang="ar"]') || !e.checkVisibility()) continue
          const text = (n.textContent ?? '').trim()
          // a run with a Latin letter keeps its own digits: «Book 2, Hadith 363», «mp3quran.net», a library's version
          const ours = text.replace(/[A-Za-z0-9@][A-Za-z0-9 .,:/_@()+-]*/g, (m) => (/[A-Za-z]/.test(m) ? '' : m))
          if (/[0-9]/.test(ours) && /[\u0600-\u06ff]/.test(text)) out.push(text.slice(0, 60))
        }
        return [...new Set(out)]
      })
      for (const l of found) bad.push(`${x.key} ${style}: ${l}`)
    }
  if (process.env.INK_SCREENS_OUT) fs.writeFileSync(path.join(process.env.INK_SCREENS_OUT, 'digits.txt'), `${bad.join('\n')}\n`)
  expect(bad).toEqual([])
})

// ── Its second list, by its own numbers ──
/** Where the frame's rule stands across a side, in points from the frame's own edge: at both corners, where it is the corner's
 *  picture, and in the middle, where it is the rule laid between them. */
async function rules(page: Page, of: string) {
  const f = page.locator(of).first()
  const box = (await f.boundingBox())!
  // whole device pixels round it, so nothing is moved by the cut
  const clip = { x: Math.floor(box.x) - 4, y: Math.floor(box.y) - 4, width: Math.ceil(box.width) + 9, height: Math.ceil(box.height) + 9 }
  const src = (await page.screenshot({ clip, animations: 'disabled', caret: 'hide' })).toString('base64')
  const own = await f.locator('.ilm-frame-art').evaluate((e) => ['--ilm-c', '--ilm-ch'].map((k) => parseFloat(getComputedStyle(e).getPropertyValue(k))))
  return page.evaluate(
    async ([src, x0, y0, w, h, cw, c, ch]) => {
      const im = new Image()
      im.src = `data:image/png;base64,${src}`
      await im.decode()
      const cv = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
      const g = cv.getContext('2d', { willReadFrequently: true })!
      g.drawImage(im, 0, 0)
      const k = im.width / cw
      const all = g.getImageData(0, 0, im.width, im.height).data
      const px = (x: number, y: number) => {
        const i = 4 * (Math.round(y) * im.width + Math.round(x))
        return [all[i], all[i + 1], all[i + 2]]
      }
      // across a side: `at` is the place along it, `d` the way in from its edge; what is not the ground's colour weighs
      const middle = (side: 't' | 'b' | 'r' | 'l', at: number) => {
        const point = (along: number, d: number): [number, number] => (side === 't' ? [x0 + along, y0 + d] : side === 'b' ? [x0 + along, y0 + h - d] : side === 'l' ? [x0 + d, y0 + along] : [x0 + w - d, y0 + along])
        let sum = 0
        let weight = 0
        for (let a = at; a < at + 3; a += 1 / k) {
          const ground = px(...(point(a, 8).map((v) => v * k) as [number, number]))
          for (let d = -1; d < 6; d += 1 / k) {
            const p = px(...(point(a, d).map((v) => v * k) as [number, number]))
            const v = Math.abs(p[0] - ground[0]) + Math.abs(p[1] - ground[1]) + Math.abs(p[2] - ground[2])
            if (v < 24) continue
            sum += v * d
            weight += v
          }
        }
        return weight ? sum / weight : NaN
      }
      return (['t', 'b', 'r', 'l'] as const).map((side) => {
        const [long, corner] = side === 't' || side === 'b' ? [w, c] : [h, ch]
        return { side, corners: [middle(side, corner - 6), middle(side, long - corner + 3)], rule: middle(side, long / 2 - 1) }
      })
    },
    [src, box.x - clip.x, box.y - clip.y, box.width, box.height, clip.width, own[0], own[1]] as const,
  )
}
test('27. item 12: the frame’s four rules and its corners’ on one line, at every height a text gives it and wherever it stands', async ({ page }) => {
  const bad: string[] = []
  // the frame of a text, and the small one of a short ayah
  for (const [when, step, of] of [['day', 'shahada', '.ik-frame:not(.is-small)'], ['night', 'shahada', '.ik-frame:not(.is-small)'], ['day', 'taharah', '.ik-frame.is-small']] as const) {
    await open(page, { ...SCREENS.find((x) => x.key === 'nmstep')!, route: `/today/newmuslim/${step}` }, { style: 'ink', at: when })
    const f = page.locator(of).first()
    await f.scrollIntoViewIfNeeded()
    const tall = Math.ceil((await f.boundingBox())!.height)
    for (const more of [0, 0.25, 0.5, 0.75])
      for (const down of [0, 0.25, 0.6]) {
        await f.evaluate((e, [a, b]) => Object.assign((e as HTMLElement).style, { boxSizing: 'border-box', height: `${a}px`, marginTop: `${12 + b}px` }), [tall + more, down])
        for (const x of await rules(page, of)) for (const c of x.corners) if (!(Math.abs(c - x.rule) <= 0.4)) bad.push(`${step} ${when} ${tall + more} +${down} ${x.side}: ${x.rule.toFixed(2)} beside ${c.toFixed(2)}`)
      }
  }
  expect(bad).toEqual([])
})

test('28. items 14 and 22: a situation’s foot is the dhikr’s own: «١ من ١٢», «تمّ» alone filled between the way back and the way on; after the last, where the reader came from', async ({ page }) => {
  for (const lang of ['ar', 'en'] as const) {
    await open(page, at('/today/adhkar?part=mawaqif', '.ai .ai-grid'), { style: 'ink', lang })
    await page.locator('.ai a[href="/mawaqif/travel"]').click()
    const [of, prev, next, done] = ['mq-of', 'mq-prev', 'mq-next', 'mq-done'].map((x) => page.getByTestId(x))
    const western = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    const where = async () => western(await of.innerText()).match(/\d+/g)!.map(Number)
    await expect(of).toBeVisible()
    const [first, n] = await where()
    expect([first, n > 8]).toEqual([1, true])
    if (lang === 'ar') await expect(of).toHaveText(/^١ من [٠-٩]+$/)
    expect(await filled(page), lang).toEqual(['mq-done'])
    await expect(page.locator('.mq-dots, .mq-prev')).toHaveCount(0)
    await expect(prev).toBeDisabled()
    // each 44 to the finger, whole on the screen, in the reading's direction
    const [a, b, c] = await Promise.all([prev, done, next].map(async (x) => (await x.boundingBox())!))
    for (const x of [a, b, c]) expect(Math.min(x.width, x.height)).toBeGreaterThanOrEqual(44)
    expect(lang === 'ar' ? a.x > b.x && b.x > c.x : a.x < b.x && b.x < c.x, lang).toBe(true)
    await next.click()
    expect(await where()).toEqual([2, n])
    await prev.click()
    expect(await where()).toEqual([1, n])
    for (let k = 1; k < n; k++) {
      await expect(next).toBeEnabled()
      await page.locator('.ik-scroll').evaluate((e) => (e.scrollTop = 160))
      await done.click()
      expect(await where()).toEqual([k + 1, n])
      expect(await page.locator('.ik-scroll').evaluate((e) => e.scrollTop), `${lang} ${k + 1}: read from its first word`).toBe(0)
    }
    await expect(next).toBeDisabled()
    await done.click()
    await expect(page.locator('.ai .ai-grid').first()).toBeVisible()
  }
})

test('29. item 21: under the plan’s button the day’s two moves alone; its pause and its new start at the end of its days, each undone within five seconds', async ({ page }) => {
  const plan = () => page.evaluate(() => JSON.parse(localStorage.getItem('imuslim.newmuslim.v1')!).plan)
  const toast = page.locator('.ik-toast')
  for (const [lang, when] of [['ar', 'day'], ['en', 'night']] as const) {
    await open(page, SCREENS.find((x) => x.key === 'newmuslim')!, { style: 'ink', lang, at: when })
    expect(await page.locator('[data-testid="nm-plan"] .ni-links > *').evaluateAll((es) => es.map((e) => e.getAttribute('data-testid')))).toEqual(['nm-plan-next', 'nm-plan-skip'])
    if (lang === 'ar') await expect(page.locator('[data-testid="nm-plan"] .ni-links')).toHaveText('أتممت اليومتخطَّ اليوم')
    expect(await filled(page)).toEqual(['nm-open-today'])
    const was = await plan()
    expect(was.day).toBe(4)
    const press = async (id: string) => {
      await page.getByTestId('nm-days-toggle').click()
      const sheet = page.locator('dialog[open]')
      await sheet.getByTestId(id).scrollIntoViewIfNeeded()
      await sheet.getByTestId(id).click()
      await expect(page.locator('dialog[open]')).toHaveCount(0)
    }
    for (const [id, now] of [['nm-plan-pause', { ...was, paused: true }], ['nm-plan-restart', { on: true, paused: false, day: 1, seen: [] }]] as const) {
      await press(id)
      expect(await plan(), id).toEqual(now)
      await expect(toast).toBeVisible()
      const undo = toast.getByTestId('look-toast-undo')
      const [r, t] = [(await undo.boundingBox())!, (await toast.boundingBox())!]
      expect(Math.min(r.width, r.height), `${id}: 44 to the finger`).toBeGreaterThanOrEqual(44)
      expect(t.x >= 0 && t.x + t.width <= 390 && t.y + t.height <= 844 - 34, `${id}: whole on the screen`).toBe(true)
      await expect(toast.locator('.look-toast-text')).not.toBeEmpty()
      await undo.click()
      expect(await plan(), `${id}, undone`).toEqual(was)
      await expect(toast).toHaveCount(0)
    }
    // and it goes by itself, the change kept
    await press('nm-plan-pause')
    await page.waitForTimeout(3500)
    await expect(toast).toBeVisible()
    await page.waitForTimeout(2500)
    await expect(toast).toHaveCount(0)
    expect((await plan()).paused).toBe(true)
    await expect(page.getByTestId('nm-plan-resume')).toBeVisible()
  }
})

test('30. item 23: «شارك كبطاقة» of a dhikr, a situation and a step opens its cards; a line, never a second filled button', async ({ page }) => {
  // (a dhikr of its own words: the ayat of another are not in a tree without the rows, and the button says so)
  for (const [x, id, one] of [[reading('3008'), 'focus-cards', 'focus-count'], [SCREENS.find((s) => s.key === 'situation')!, 'mq-cards', 'mq-done'], [SCREENS.find((s) => s.key === 'nmstep')!, 'nm-cards', 'nm-next']] as [Screen, string, string][])
    for (const when of ['day', 'night'] as const) {
      await open(page, x, { style: 'ink', at: when })
      const b = page.getByTestId(id)
      await b.scrollIntoViewIfNeeded()
      await expect(b).toHaveText('شارك كبطاقة')
      expect((await b.boundingBox())!.height, id).toBeGreaterThanOrEqual(42)
      expect(await filled(page), id).toEqual([one])
      await b.click()
      await expect(page.locator('dialog[open]'), `${id} ${when}`).toBeVisible({ timeout: 30_000 })
      // nothing was counted or turned by the press
      if (id === 'focus-cards') await expect(count(page)).toHaveAttribute('data-n', '0')
    }
})

test('31. item 19: the line of the time now ends its first half at the dash and keeps «آخر الوقت المختار» whole; no text ends on a line of one word', async ({ page }) => {
  for (const w of [320, 375, 390]) {
    await open(page, SCREENS[0], { style: 'ink', at: 'night', w, h: 844 })
    const whole = page.locator('.ti-now-line .ti-whole')
    await expect(whole).toHaveText('آخر الوقت المختار:')
    expect(await whole.evaluate((e) => e.getClientRects().length), `${w}`).toBe(1)
    expect(await page.locator('.ti-now-line').evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `${w}`).toBe(true)
  }
  // every text of more than six words that takes more than a line, on the four screens where one ended on a word alone
  const bad: string[] = []
  for (const key of ['list', 'prayers', 'goals', 'nmstep']) {
    await open(page, SCREENS.find((s) => s.key === key)!, { style: 'ink' })
    const found = await page.locator('.ik-main').evaluate((main) => {
      const out: string[] = []
      let seen = 0
      const look = (root: ParentNode) => {
        for (const e of root.querySelectorAll<HTMLElement>('*')) {
          if (e.shadowRoot) look(e.shadowRoot)
          // a block with words of its own, or whose words stand in inline boxes alone
          const own = getComputedStyle(e)
          if (!/^(block|list-item|flow-root)$/.test(own.display) || !e.textContent?.trim() || e.closest('.sr-only') || !e.checkVisibility()) continue
          if ([...e.querySelectorAll('*')].some((x) => !/^inline/.test(getComputedStyle(x).display) && getComputedStyle(x).position === 'static' && !/^(svg|path|circle|use|g|br)$/i.test(x.tagName))) continue
          const at: number[] = []
          const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            if (n.parentElement!.closest('.sr-only')) continue
            for (const m of n.textContent!.matchAll(/\S+/g)) {
              const r = document.createRange()
              r.setStart(n, m.index)
              r.setEnd(n, m.index + m[0].length)
              const b = r.getBoundingClientRect()
              if (b.width) at.push((b.top + b.bottom) / 2)
            }
          }
          if (at.length <= 6) continue
          seen++
          const foot = Math.max(...at)
          const tall = parseFloat(own.lineHeight) || 24
          if (at.some((y) => foot - y > tall / 2) && at.filter((y) => foot - y <= tall / 2).length < 2) out.push(`«…${e.textContent.trim().slice(-40)}»`)
        }
      }
      look(main)
      return { out, seen }
    })
    expect(found.seen, `${key}: its texts were read`).toBeGreaterThan(1)
    bad.push(...found.out.map((x) => `${key}: ${x}`))
  }
  expect(bad).toEqual([])
})

test('32. items 11 and 17: the calendar’s three shapes and their key; no line for a month with no day fasted, and a tab in the library under a gold line (8)', async ({ page }) => {
  const CAL = SCREENS.find((x) => x.key === 'calendar')!
  await open(page, CAL, { style: 'ink' })
  await expect(page.getByTestId('cp-fasted-count')).toHaveCount(0)
  const kinds = await page.locator('.cl-grid .cl-mk, .cl-key .cl-mk').evaluateAll((es) => [...new Set(es.map((e) => `${e.className} ${Math.round(e.getBoundingClientRect().width * 10) / 10}x${Math.round(e.getBoundingClientRect().height * 10) / 10} ${getComputedStyle(e).borderRadius} ${getComputedStyle(e).clipPath.slice(0, 7)}`))].sort())
  expect(kinds).toEqual(['cl-mk is-not 7x7 0px none', 'cl-mk is-one 8x1.6 1px none', 'cl-mk is-rec 6x6 0px polygon'])
  await open(page, { ...CAL, store: { 'muslim.myFasts.v1': { fasted: ['2026-12-14'], owed: 0, made: [] } } }, { style: 'ink' })
  await expect(page.getByTestId('cp-fasted-count')).toHaveText('هذا الشهر: ١')
  for (const when of ['day', 'night'] as const) {
    await open(page, SCREENS.find((x) => x.key === 'library')!, { style: 'ink', at: when })
    const tabs = await page.locator('.ik-tabs [role="tab"]').evaluateAll((es) => es.map((e) => [e.getAttribute('aria-selected'), getComputedStyle(e).backgroundColor, getComputedStyle(e).borderRadius, /inset$/.test(getComputedStyle(e).boxShadow)]))
    expect(tabs, when).toEqual([['true', 'rgba(0, 0, 0, 0)', '0px', true], ['false', 'rgba(0, 0, 0, 0)', '0px', false]])
  }
})

test('33. item 18: an ayah of a step in the Complex’s Hafs font, as the answer’s; the hadith under it in its own', async ({ page }) => {
  // the Complex's file is not in git: in its place our data's own words of the same ayat, for the face alone
  const own = Object.values(steps.ayat as Record<string, { sura: number; aya: number; text: string }>)
  const suras = Array.from({ length: 114 }, (_, i) => {
    const of = own.filter((a) => a.sura === i + 1)
    return { sura: i + 1, title: null, ayat: Array.from({ length: Math.max(0, ...of.map((a) => a.aya)) }, (_, k) => { const a = of.find((x) => x.aya === k + 1); return a ? { aya: a.aya, words: a.text.split(' ') } : null }) }
  })
  await page.route(/\/uthmani\/hafs\.json/, (r) => r.fulfill({ json: { key: 'hafs', suras } }))
  for (const when of ['day', 'night'] as const) {
    await open(page, SCREENS.find((x) => x.key === 'nmstep')!, { style: 'ink', at: when })
    const ayat = page.locator('.ni-ayah .ma')
    await expect(ayat).toHaveCount(2)
    for (const a of await ayat.all()) {
      await expect(a).toHaveAttribute('data-face', 'hafs')
      await page.waitForFunction(() => document.fonts.check("24px 'Mushaf Uthmani hafs'", 'ب'))
      const x = await a.evaluate((e) => ({ family: getComputedStyle(e).fontFamily, size: parseFloat(getComputedStyle(e).fontSize), drawn: (e.querySelector('[aria-hidden="true"]') as HTMLElement).textContent, heard: e.querySelector('.sr-only')!.textContent, id: e.getAttribute('data-ayah')! }))
      expect(x.family).toMatch(/^"?Mushaf Uthmani hafs/)
      const text = (steps.ayat as Record<string, { text: string }>)[x.id].text
      expect([x.drawn, x.heard]).toEqual([text, text])
      const hadith = await page.locator('.ni-hadith').first().evaluate((e) => [getComputedStyle(e).fontFamily, parseFloat(getComputedStyle(e).fontSize)] as const)
      expect(hadith[0]).not.toMatch(/Mushaf/)
      expect(x.size, 'the ayah is the largest text').toBeGreaterThan(hadith[1])
    }
  }
})

// ── The seventh batch: the Quran's reading ──
/** The Quran's words as they stand: each with its line and its place across it, its width, its face and its size; and of each block its
 *  width and how its lines are set. The ayah's marker is left out: it is ornament, drawn in each look's own way in the same box. */
const quranLines = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('dialog[open]') ?? document
    const all = [...root.querySelectorAll('.mushaf-text, .ayah-line, .basmala, .ayah-own, .sacred-reader, .is-reading .ayah')].filter((e) => e.getClientRects().length)
    return all
      .filter((e) => !all.some((o) => o !== e && o.contains(e)))
      .map((el) => {
        const c = getComputedStyle(el)
        const words: (string | number)[][] = []
        let top: number | null = null
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (n.parentElement!.closest('.mkp')) continue
          const s = getComputedStyle(n.parentElement!)
          for (const m of n.textContent!.matchAll(/\S+/g)) {
            const range = document.createRange()
            range.setStart(n, m.index)
            range.setEnd(n, m.index + m[0].length)
            const r = range.getBoundingClientRect()
            if (!r.width) continue
            top ??= r.top
            words.push([m[0], Math.round(r.top - top), Math.round(r.left), Math.round(r.width), s.fontSize, s.fontFamily])
          }
        }
        return { set: [c.lineHeight, c.textAlign, c.wordSpacing, c.letterSpacing, Math.round(el.getBoundingClientRect().width)].join(' '), words }
      })
  })
test('34. the Quran’s words in «حبر»: on the lines, of the face, of the size and in the place that they have in «مزخرف», in the page, by the ayah and in an ayah’s panel', async ({ page }) => {
  let n = 0
  for (const x of READER.filter((x) => x.key !== 'options'))
    for (const [lang, w, text] of [['ar', 390, 1], ['ar', 320, 1.5], ['en', 375, 1], ['ur', 440, 1]] as const) {
      const at = { lang, w, h: w === 320 ? 568 : 844, text }
      await open(page, x, { style: 'ornate', ...at })
      const was = await quranLines(page)
      await open(page, x, { style: 'ink', ...at })
      expect(await quranLines(page), `${x.key} ${lang} ${w} ×${text}`).toEqual(was)
      n += was.flatMap((b) => b.words).length
    }
  expect(n, 'the Quran’s words compared').toBeGreaterThan(300)
})
test('35. a passage’s own address opens its book at it, in both looks, and where the page of «حبر» comes after the book', async ({ page }) => {
  await page.route(/\/BookInk[.-]/, async (r) => {
    await new Promise((f) => setTimeout(f, 1500))
    await r.continue()
  })
  for (const style of ['ornate', 'ink'] as const) {
    await open(page, { key: 'passage', route: '/book/usul/aqeedah:usul:005', on: '.bki .segment' }, { style })
    await expect(page.locator('dialog[open]')).toBeVisible()
    const at = await page.locator('[id="s-aqeedah:usul:005"]').evaluate((e) => {
      const r = e.getBoundingClientRect()
      return [r.top, r.bottom, innerHeight / 2]
    })
    expect(at[0], `${style}: ${at}`).toBeLessThan(at[2])
    expect(at[1], `${style}: ${at}`).toBeGreaterThan(at[2])
  }
})
test('36. the frame round the reading: under the bar and over the recitation’s pill, the ayat between its sides, and no ink of theirs on its line at any place of the page, with the two bars and without', async ({ page }) => {
  let away = 0
  for (const [key, lang, w, h, text] of [['ayat', 'ar', 375, 667, 1], ['ayat', 'en', 390, 844, 1], ['reading', 'ar', 320, 568, 1.5]] as const) {
    const at = `${key} ${lang} ${w} ×${text}`
    await open(page, READER.find((x) => x.key === key)!, { style: 'ink', lang, w, h, text })
    const frame = page.getByTestId('reading-frame')
    await expect(frame).toBeVisible()
    for (const bars of ['on', 'off'] as const) {
      if (bars === 'off') {
        // read down until the bars go
        await page.locator('#main').evaluate((e) => (e.scrollTop = 40))
        await page.waitForTimeout(500)
        await page.mouse.move(w / 2, h / 2)
        for (let i = 0; i < 8 && (await page.locator('#main').getAttribute('data-bars')) === 'on'; i++) {
          await page.mouse.wheel(0, 60)
          await page.waitForTimeout(120)
        }
      }
      if ((await page.locator('#main').getAttribute('data-bars')) !== bars) continue // (a sura that fits the screen keeps its bars)
      if (bars === 'off') away++
      await page.waitForTimeout(400)
      const f = (await frame.boundingBox())!
      const col = (await page.locator('#main').boundingBox())!
      expect(Math.round(f.x - col.x), at).toBe(8)
      expect(Math.round(col.width - f.width), at).toBe(16)
      if (bars === 'on') {
        const [bar, pill] = [(await page.locator('.rdr-top').boundingBox())!, (await page.locator('.rdr-pill').boundingBox())!]
        expect(f.y - bar.y - bar.height, at).toBeCloseTo(26, 0)
        expect(pill.y - f.y - f.height, at).toBeCloseTo(10, 0)
      }
      // the words keep the margins they have always had: clear of the sides
      const words = await page.evaluate(() => {
        const r = [...document.querySelectorAll('.mushaf-text, .ayah-line, .ayah-own, .basmala')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect())
        return [Math.min(...r.map((b) => b.left)), Math.max(...r.map((b) => b.right))]
      })
      expect(words[0] - f.x, at).toBeGreaterThanOrEqual(8)
      expect(f.x + f.width - words[1], at).toBeGreaterThanOrEqual(8)
      // the strips of its two lines, with the ayat passing and with none: the same to the pixel
      const strips = async () => [await page.screenshot({ clip: { x: 0, y: f.y - (bars === 'on' ? 26 : 3), width: w, height: bars === 'on' ? 43 : 6 } }), await page.screenshot({ clip: { x: 0, y: f.y + f.height - 4, width: w, height: 7 } })]
      const hide = await page.addStyleTag({ content: '#main > * { visibility: hidden !important }' })
      const bare = await strips()
      await hide.evaluate((e) => (e as HTMLElement).remove())
      const top = await page.locator('#main').evaluate((e) => e.scrollTop)
      for (const by of [0, 9, 17, 26, 38, 51]) {
        await page.locator('#main').evaluate((e, y) => (e.scrollTop = y), top + by)
        await page.waitForTimeout(60)
        if ((await page.locator('#main').getAttribute('data-bars')) !== bars) break
        const seen = await strips()
        expect(seen[0].equals(bare[0]), `${at}, bars ${bars}, ${by} down: its upper line`).toBe(true)
        expect(seen[1].equals(bare[1]), `${at}, bars ${bars}, ${by} down: its lower line`).toBe(true)
      }
    }
  }
  expect(away, 'read with the bars gone').toBeGreaterThan(1)
  // «مزخرف» has none of it
  await open(page, READER.find((x) => x.key === 'ayat')!, { style: 'ornate' })
  await expect(page.getByTestId('reading-frame')).toHaveCount(0)
})
test('37. the qibla’s dial: the words of its heart in the middle by their ink, each side’s letter upright in the middle of the ring and 10 clear of the degrees; nothing past it, small or large', async ({ page }) => {
  test.skip(!!ONLY.length && !ONLY.includes('qibla'), 'not the qibla')
  const bad: string[] = []
  const x = SCREENS.find((s) => s.key === 'qibla')!
  for (const lang of ['ar', 'en', 'ur'])
    for (const [w, h, safe] of [[390, 844, 47], [320, 568, 20]] as const) {
      await open(page, x, { style: 'ink', lang, w, h, safe })
      const dial = page.getByTestId('qp-dial-v4')
      const { k, sides } = await dial.evaluate((e) => ({ k: e.getBoundingClientRect().width / 336, sides: [...e.querySelectorAll<SVGTextElement>(':scope > g > text')].filter((t) => !t.closest('[data-testid]')?.matches('g')).length }))
      expect(sides, `${lang} ${w}: the four sides`).toBe(4)
      const heart = await painted(page, dial, '.qdi [data-testid="qd-centre"] text')
      const [cx, cy] = [(heart.l + heart.r) / 2 / k - 168, (heart.t + heart.b) / 2 / k - 181]
      if (Math.abs(cx) > 2 || Math.abs(cy) > 1.2) bad.push(`${lang} ${w}: its heart ${cx.toFixed(1)}, ${cy.toFixed(1)}`)
      for (const [i, [px, py]] of ([[0, -146], [146, 0], [0, 146], [-146, 0]] as const).entries()) {
        await dial.evaluate((e, i) => [...e.querySelectorAll<SVGTextElement>(':scope > g > text')].filter((t) => !t.closest('[data-testid]')?.matches('g')).forEach((t, j) => t.classList.toggle('one', i === j)), i)
        const b = await painted(page, dial, '.qdi .one')
        const [lx, ly] = [(b.l + b.r) / 2 / k - 168, (b.t + b.b) / 2 / k - 181]
        if (Math.abs(lx - px) > 1.2 || Math.abs(ly - py) > 1.2) bad.push(`${lang} ${w}: side ${i} at ${lx.toFixed(1)}, ${ly.toFixed(1)}`)
        // its ink's nearest point to the middle, and the ticks' outer end at 128; its farthest, and the ring's lapis to 158
        const far = [b.l, b.r].flatMap((l) => [b.t, b.b].map((t) => Math.hypot(l / k - 168, t / k - 181)))
        const near = Math.hypot(Math.max(0, b.l / k - 168, 168 - b.r / k), Math.max(0, b.t / k - 181, 181 - b.b / k))
        if (near < 136 || Math.max(...far) > 157) bad.push(`${lang} ${w}: side ${i} from ${near.toFixed(1)} to ${Math.max(...far).toFixed(1)}`)
      }
    }
  expect(bad).toEqual([])
})
test('38. from a reply, of any kind, the way back is the first thing in the head and goes to the start of «اسأل», as the pen does; at the start there is none', async ({ page }) => {
  test.skip(!!ONLY.length && !ONLY.includes('answer'), 'not the answer')
  for (const [key, lang] of [['answer', 'ar'], ['referral', 'en'], ['abstain', 'ur']] as const) {
    await open(page, SCREENS.find((x) => x.key === key)!, { style: 'ink', lang })
    const [back, tongue, title] = await Promise.all(['aq-back', 'aq-lang', 'ik-head'].map(async (id) => (await page.getByTestId(id).boundingBox())!))
    expect(Math.min(back.width, back.height), key).toBeGreaterThanOrEqual(44)
    if (lang === 'en') expect(back.x + back.width, key).toBeLessThanOrEqual(tongue.x + 1)
    else expect(tongue.x + tongue.width, key).toBeLessThanOrEqual(back.x + 1)
    // «اسأل» still in the middle of the screen
    const h = (await page.locator('.ik-head .ik-title').boundingBox())!
    expect(Math.abs(h.x + h.width / 2 - (title.x + title.width / 2)), key).toBeLessThan(1)
    await page.getByTestId('aq-back').click()
    await expect(page.getByTestId('aq-start')).toBeVisible()
    await expect(page.getByTestId('aq-back')).toHaveCount(0)
  }
})
test('39. the day’s portion opens the reading at its ayah: the page of the sura, the ayah in sight, and no ayah’s panel over it (25 December 2026), from the plan and from the khatma, in both looks', async ({ page }) => {
  test.skip(!!ONLY.length && !ONLY.includes('planday') && !ONLY.includes('ward'), 'neither the plan nor the khatma')
  // two suras of the right number of ayat, their words one word of ours: no ayah is written here
  const AYAT: Record<string, number> = { 4: 176, 78: 40 }
  const sura = (n: string) => ({ n: Number(n), name: 'سورة', basmala: null, ayat: Array.from({ length: AYAT[n] }, (_, i) => ({ aya: i + 1, id: `quran:${n}:${i + 1}`, text: Array(9).fill('كلمة').join(' '), page: 1 })) })
  const at = { planday: [78, 21], ward: [4, 24] } as const
  for (const [key, name] of [['planday', 'افتح ورد اليوم'], ['ward', 'ابدأ ورد اليوم']] as const) {
    if (ONLY.length && !ONLY.includes(key)) continue
    for (const style of ['ink', 'ornate'] as const) {
      const x = SCREENS.find((s) => s.key === key)!
      await open(page, x, { style })
      await page.route(/\/api\/sura\/(4|78)(\?|$)/, (r) => r.fulfill({ json: sura(new URL(r.request().url()).pathname.split('/').pop()!) }))
      await page.getByRole('button', { name }).click()
      const [s, a] = at[key]
      const said = `${key} ${style}`
      await expect(page, said).toHaveURL(new RegExp(`/quran/${s}(\\?|$)`))
      const line = page.locator(`#a-${a}`)
      await expect(line, said).toBeVisible()
      const bar = await page.locator('.rdr-top').evaluate((e) => e.getBoundingClientRect().bottom)
      await expect.poll(() => line.evaluate((e) => e.getClientRects()[0].top), said).toBeLessThan(bar + 120)
      expect(await line.evaluate((e) => e.getClientRects()[0].top), said).toBeGreaterThan(bar)
      await expect(page.locator('dialog[open]'), said).toHaveCount(0)
    }
  }
})
test('40. a bookmark taken off and a count begun again are put back by «تراجع» for five seconds, clear of what stands at the foot; the next press of the count takes it away', async ({ page }) => {
  const toast = page.locator('.ik-toast')
  const undo = toast.getByTestId('look-toast-undo')
  const whole = async (at: string, over: string) => {
    const [t, u, f] = [(await toast.boundingBox())!, (await undo.boundingBox())!, (await page.locator(over).first().boundingBox())!]
    expect(Math.min(u.width, u.height), `${at}: 44 to the finger`).toBeGreaterThanOrEqual(44)
    expect(t.x >= 0 && t.x + t.width <= 390, `${at}: whole on the screen`).toBe(true)
    expect(t.y + t.height, `${at}: 8 over what stands at the foot`).toBeLessThanOrEqual(f.y - 8)
  }
  if (!ONLY.length || ONLY.includes('saved')) {
    await open(page, SCREENS.find((x) => x.key === 'saved')!, { style: 'ink' })
    const kept = () => page.evaluate(() => (JSON.parse(localStorage.getItem('muslim.reading.v1')!) as { bookmarks: unknown[] }).bookmarks)
    const was = await kept()
    expect(was).toHaveLength(2)
    await page.locator('.svi-x').first().click()
    await expect(page.locator('.svi-x')).toHaveCount(1)
    await expect(toast.locator('.look-toast-text')).toHaveText('حُذفت العلامة')
    await whole('saved', '.v2-nav')
    await undo.click()
    await expect(page.locator('.svi-x')).toHaveCount(2)
    expect(await kept()).toEqual(was)
    await expect(toast).toHaveCount(0)
    // and it goes by itself, the change kept
    await page.locator('.svi-x').last().click()
    await page.waitForTimeout(3500)
    await expect(toast).toBeVisible()
    await page.waitForTimeout(2500)
    await expect(toast).toHaveCount(0)
    expect(await kept()).toEqual(was.slice(0, 1))
  }
  if (!ONLY.length || ONLY.includes('tasbih')) {
    await open(page, SCREENS.find((x) => x.key === 'tasbih')!, { style: 'ink' })
    const count = () => page.evaluate(() => (JSON.parse(localStorage.getItem('muslim.tasbih.v1')!) as { n: number }).n)
    for (const [where, ring, reset, foot] of [['the page', '.sb .sb-dial', 'tasbih-reset', '.v2-nav'], ['the focus', '.sb-focus .sb-dial', 'focus-reset', '.sb-fbar']] as const) {
      if (where === 'the focus') await page.getByTestId('tasbih-focus-open').click()
      const dial = page.locator(ring).last()
      const from = await count()
      for (let i = 0; i < 3; i++) await dial.click()
      expect(await count(), where).toBe(from + 3)
      await page.getByTestId(reset).click()
      expect(await count(), where).toBe(0)
      await expect(toast.locator('.look-toast-text')).toHaveText('صُفّر العدّ')
      await whole(where, foot)
      await undo.click()
      expect(await count(), `${where}, undone`).toBe(from + 3)
      await page.getByTestId(reset).click()
      await expect(toast).toBeVisible()
      await dial.click()
      await expect(toast, `${where}: the new count begun`).toHaveCount(0)
      expect(await count(), where).toBe(1)
      // nothing counted: nothing to put back
      await page.getByTestId(reset).click()
      await undo.click()
      await page.getByTestId(reset).click()
      await expect(toast).toBeVisible()
      await page.waitForTimeout(5400)
      await page.getByTestId(reset).click()
      await expect(toast, `${where}: at zero already`).toHaveCount(0)
    }
  }
})
test('41. by night a sheet opened from a page of «مزخرف» is read as by day: its paper is the day’s, and so is its ink', async ({ page }) => {
  // (a page's own night ink reached the sheets drawn inside it: cream on ivory, 1.1 to 1.7:1, 25 December 2026)
  const rows = [
    ['times', '[data-testid="tp-forbidden-open"]'],
    ['times', '[data-testid="times-explain-open"]'],
    ['goals', '[data-testid="goal-add"]'],
    ['mosques', '[data-testid="mp-leave-options"]'],
    ['ramadan', '[data-testid="khatma-open"]'],
    ['name', '[data-testid="name-book"]'],
    ['dhikr', '[data-testid="focus-more"] >> dialog.fx-sheet .dhikr-more >> dialog.fx-sheet .tool-source'],
  ] as const
  for (const [key, presses] of rows.filter(([key]) => !ONLY.length || ONLY.includes(key))) {
    await open(page, SCREENS.find((x) => x.key === key)!, { style: 'ornate', at: 'night' })
    for (const sel of presses.split(' >> ')) await page.locator(sel).first().click()
    await expect(page.locator('dialog.sheet[open]')).toBeVisible()
    await page.waitForTimeout(400)
    const said = await contrasts(page, 'dialog.sheet[open]')
    expect(said.length, `${key} ${presses}: its words`).toBeGreaterThan(3)
    // (a button that cannot be pressed yet is exempt, WCAG 1.4.3: «أضف» with no name written)
    expect(said.filter((t) => t.ratio < 4.5 && !t.off).map((t) => `${t.text} ${t.ratio.toFixed(2)}`), `${key} ${presses}`).toEqual([])
  }
})
test('42. from the touch of a button to the next one’s 8 and more, where they stood nearer (25 December 2026), at four widths', async ({ page }) => {
  // (the rows of a list, with a hairline between them, touch by design: the reciters’, the riwayat’s)
  const rows = [
    ['name', '.nd-nav a, a.nd-all'],
    ['reciters', '.rci-row:nth-of-type(-n + 4) > button'],
    ['situation', '.mq-stage'],
    ['dhikr', '.af-acts button'],
    ['wudu', '.li-bare .src a, .li-bare summary'],
    ['mosques', '.mo-row .mo-star, .mo-row .mo-go'],
  ] as const
  const bad: string[] = []
  for (const [key, of] of rows.filter(([key]) => !ONLY.length || ONLY.includes(key)))
    for (const lang of ['ar', 'en']) {
      await open(page, SCREENS.find((x) => x.key === key)!, { style: 'ink', lang })
      for (const w of [320, 360, 390, 440]) {
        await page.setViewportSize({ width: w, height: 844 })
        await page.waitForTimeout(300)
        const near = await page.evaluate((of) => {
          const all = [...document.querySelectorAll(of)].filter((e) => e.checkVisibility()).map((e) => {
            const [r, own, s] = [e.getBoundingClientRect(), getComputedStyle(e), getComputedStyle(e, '::after')]
            // what a pseudo-element adds round it is its touch too
            const more = s.content !== 'none' && s.position === 'absolute' && s.pointerEvents !== 'none' && own.position !== 'static'
            const [x, y] = more ? [parseFloat(s.left), parseFloat(s.top)] : [0, 0]
            return { e, l: Math.min(r.left, r.left + x), t: Math.min(r.top, r.top + y), r: Math.max(r.right, r.left + x + (more ? parseFloat(s.width) : 0)), b: Math.max(r.bottom, r.top + y + (more ? parseFloat(s.height) : 0)) }
          })
          const out: string[] = []
          for (const [i, a] of all.entries())
            for (const b of all.slice(i + 1)) {
              if (a.e.className === b.e.className && a.e.matches('.rci-pick')) continue
              const [dx, dy] = [Math.max(a.l - b.r, b.l - a.r), Math.max(a.t - b.b, b.t - a.b)]
              if (Math.max(dx, dy) < 7.95) out.push(`${a.e.className || a.e.tagName} | ${b.e.className || b.e.tagName}: ${Math.max(dx, dy).toFixed(1)}`)
            }
          return { n: all.length, out }
        }, of)
        expect(near.n, `${key} ${lang}`).toBeGreaterThan(1)
        bad.push(...near.out.map((x) => `${key} ${lang} ${w} ${x}`))
      }
    }
  expect(bad).toEqual([])
})

test('43. a tile of «الأذكار» parts a word only between two syllables, and only one wider than its column, in every language with spaces and an alphabet (the Android walk of 27 December 2026)', async ({ page, browserName }) => {
  const x = SCREENS.find((s) => s.key === 'adhkar')!
  const bad: string[] = []
  let parted = 0
  // (WebKit parts the words of the first six by its own rules, with no mark of the place in the text)
  const own = ['en', 'fr', 'de', 'it', 'pt', 'ru']
  for (const lang of [...(browserName === 'webkit' ? [] : own), 'ms', 'tl', 'sw', 'so', 'az', 'uz', 'ku', 'ar', 'fa', 'ur', 'ps', 'tr', 'id', 'es'])
    for (const w of [360, 375, 390, 412, 430]) {
      await open(page, x, { style: 'ink', lang, w })
      const r = await page.evaluate(() => {
        const out: string[] = []
        const range = document.createRange()
        let n = 0
        for (const t of document.querySelectorAll<HTMLElement>('.ai-grid .ai-tile-t')) {
          const column = t.parentElement!.clientWidth
          const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT)
          for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
            const box = (i: number) => (range.setStart(node!, i), range.setEnd(node!, i + 1), range.getBoundingClientRect())
            for (const m of node.data.matchAll(/[^\s/]{2,}/g)) {
              const word = m[0].replace(/\u00ad/g, '')
              let wide = 0
              let line = box(m.index).top
              for (let i = m.index; i < m.index + m[0].length; i++) {
                if (node.data[i] === '\u00ad') continue
                const b = box(i)
                wide += b.width
                if (b.top < line + 4) continue
                line = b.top
                if (/[\u00ad-]/.test(node.data[i - 1])) n++
                else out.push(`«${node.data.slice(m.index, i)} | ${node.data.slice(i, m.index + m[0].length)}»`)
              }
              if (line > box(m.index).top + 4 && !word.includes('-') && wide < column - 1) out.push(`«${word}» parted, ${wide.toFixed(1)} in ${column}`)
            }
          }
        }
        return { out, n }
      })
      parted += r.n
      bad.push(...r.out.map((l) => `${lang} ${w}: ${l}`))
    }
  if (process.env.INK_SCREENS_OUT) {
    fs.mkdirSync(process.env.INK_SCREENS_OUT, { recursive: true })
    fs.writeFileSync(path.join(process.env.INK_SCREENS_OUT, 'tiles.txt'), `${parted} parted\n${bad.join('\n')}\n`)
  }
  expect(bad).toEqual([])
  expect(parted, 'some were parted, at their place').toBeGreaterThan(0)
})
