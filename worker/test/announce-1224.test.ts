// scripts/announce.mjs, the Supreme Court's announcement on the app's server (QUEUE 24 Dec 2026 23:42 item 8): which dates
// it takes and when, that nothing is written before the live file, the app's words and the confirmation have passed, that
// the live file is read after it, and the way back; then the server's side of it (what it lays over its file, and what it
// refuses), and the app's own words for each of the three in Riyadh and in Karachi. No network, no Cloudflare: what reaches
// outside is given by the test.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain script, no types
import { args, changed, itsWords, run, SERVERS } from '../../scripts/announce.mjs'
// @ts-expect-error a plain script, no types
import { announcement, check, CHECKED_WORD, EARLY_WORD, knownZone, leftOut, namesOf, WHICH, zoneText } from '../../scripts/announce/rule.mjs'
import { announcedOf, announcedZones } from '../../shared/hijri-announced'
import { handleAppFiles } from '../src/app-files'
import { withAnnounced } from '../src/hijri-announced'
import { hijriFileAt } from '../src/hijri-file'
import type { Env } from '../src/index'

const at = (riyadh: string) => new Date(`${riyadh}:00+03:00`)
const RAMADAN = '1448-09-01'
const FITR = '1448-10-01'

describe('the dates of the three announcements of 1448', () => {
  it('knows each evening and each day, from this December on', () => {
    const now = at('2026-12-25T00:10')
    expect(announcement('ramadan', now)).toMatchObject({ key: RAMADAN, evening: '2027-02-06', calendar: '2027-02-08', next: '2027-02-09' })
    expect(announcement('fitr', now)).toMatchObject({ key: FITR, evening: '2027-03-08', calendar: '2027-03-09', next: '2027-03-10' })
    expect(announcement('adha', now)).toMatchObject({ key: '1448-12-10', evening: '2027-05-06', calendar: '2027-05-16', next: '2027-05-17' })
  })

  it('keeps to the same announcement through its own night, the day itself and three days after it, then goes to next year’s', () => {
    for (const t of ['2027-03-08T23:50', '2027-03-09T04:00', '2027-03-12T23:00']) expect(announcement('fitr', at(t)).key, t).toBe(FITR)
    expect(announcement('fitr', at('2027-03-13T00:10')).key).toBe('1449-10-01')
  })

  it('and Ramadan’s to the month’s end: its line numbers every day of it, and one typed wrong is put right or taken back on any of them', async () => {
    for (const t of ['2027-02-12T00:01', '2027-02-20T20:00', '2027-03-08T23:00']) {
      expect(announcement('ramadan', at(t)).key, t).toBe(RAMADAN)
      expect((await tool(['undo', 'ramadan'], { now: t, announced: { [RAMADAN]: '2027-02-09' }, typed: '2027-02-09' })).wrote, t).toEqual([{ env: 'next', value: {} }])
      expect((await tool(['ramadan', '2027-02-08'], { now: t, announced: { [RAMADAN]: '2027-02-09' }, typed: '2027-02-08' })).wrote, t).toEqual([{ env: 'next', value: { [RAMADAN]: '2027-02-08' } }])
    }
    expect(announcement('ramadan', at('2027-03-10T00:10')).key).toBe('1449-09-01')
  })

  it('takes the calendar’s day or the next, the day before it (for which the tool asks a word), and no other', () => {
    const night = at('2027-03-08T18:40')
    expect(check('fitr', '2027-03-09', night).ok).toBe(true)
    expect(check('fitr', '2027-03-10', night).ok).toBe(true)
    expect(check('fitr', '2027-03-08', night)).toMatchObject({ ok: true, of: { before: '2027-03-08' } })
    for (const d of ['2027-03-07', '2027-03-11', '2026-03-09', '2027-04-09']) expect(check('fitr', d, night), d).toMatchObject({ ok: false, why: expect.stringContaining('التقويم') })
    expect(announcement('ramadan', at('2027-02-06T18:00'))).toMatchObject({ before: '2027-02-07', month: 30 })
    for (const d of ['2027-02-06', '2027-02-10']) expect(check('ramadan', d, at('2027-02-06T18:00')).ok, d).toBe(false)
    for (const d of ['2027-05-14', '2027-05-18']) expect(check('adha', d, at('2027-05-06T18:00')).ok, d).toBe(false)
    for (const d of ['2027-02-30', '9-3-2027', '', undefined]) expect(check('fitr', d, night).ok, String(d)).toBe(false)
    expect(check('mawlid', '2027-03-09', night).ok).toBe(false)
  })

  it('takes none before the evening the crescent is looked for', () => {
    expect(check('fitr', '2027-03-09', at('2027-03-07T22:00'))).toMatchObject({ ok: false, early: true })
    expect(check('fitr', '2027-03-09', at('2027-03-08T16:59'))).toMatchObject({ ok: false, early: true })
    expect(check('fitr', '2027-03-09', at('2027-03-08T17:00')).ok).toBe(true)
    // the Eid of the sacrifice is announced ten days before it
    expect(check('adha', '2027-05-17', at('2027-05-06T19:00')).ok).toBe(true)
    expect(check('adha', '2027-05-17', at('2027-05-05T19:00')).ok).toBe(false)
  })

  it('a day before the calendar’s from the evening before its month: the twenty-ninth of Sha’ban, and for the Fitr and the Adha an evening before the calendar’s', () => {
    for (const [which, date, from] of [['ramadan', '2027-02-07', '2027-02-06'], ['fitr', '2027-03-08', '2027-03-07'], ['adha', '2027-05-15', '2027-05-05']] as const) {
      expect(check(which, date, at(`${from}T17:00`)).ok, which).toBe(true)
      expect(check(which, date, at(`${from}T16:59`)), which).toMatchObject({ ok: false, early: true })
    }
  })

  it('a Ramadan begun a day before the calendar’s has its twenty-ninth a day earlier: the Fitr is said from that evening, completed to thirty or not', () => {
    const early = () => '2027-02-07'
    for (const d of ['2027-03-08', '2027-03-09']) {
      expect(check('fitr', d, at('2027-03-07T17:00'), early).ok, d).toBe(true)
      expect(check('fitr', d, at('2027-03-07T16:59'), early), d).toMatchObject({ ok: false, early: true })
    }
    // on the calendar's day, or a day after it, nothing moves
    for (const began of ['2027-02-08', '2027-02-09', null]) expect(announcement('fitr', at('2027-03-01T12:00'), () => began).evening, String(began)).toBe('2027-03-08')
  })

  it('knows Ramadan and the two Eids alone', () => {
    expect(Object.keys(WHICH)).toEqual(['ramadan', 'fitr', 'adha'])
  })
})

type Held = Record<string, string | { date: string; zones?: string[]; early?: true }>
/** One run with everything outside it given: the live file, the answer to the question, what the writing does. */
async function tool(list: string[], o: { now?: string; announced?: Held | null; typed?: string | null; word?: string | null; checked?: string | null; writes?: boolean; lands?: boolean; says?: () => string } = {}) {
  const lines: string[] = []
  const wrote: { env: string; value: Held }[] = []
  const reads: string[] = []
  const asked: string[] = []
  let live: Held | null | undefined = o.announced === undefined ? {} : o.announced
  const code = await run(list, {
    now: at(o.now ?? '2027-03-08T18:40'),
    print: (s: string) => lines.push(s),
    wait: async () => {},
    live: async (url: string) => (reads.push(url), { offset: 0, ...(live ? { announced: live } : {}) }),
    say: async ({ announced, date, zone }: { announced: Held; date: string; zone?: string }) => o.says?.() ?? `SAYS ${date} ${JSON.stringify(announced)}${zone ? ` IN ${zone}` : ''}`,
    // the date first, then the word of a day before the calendar's; the word of a day that does not agree with what was announced
    // before it is asked for by its own name
    ask: async (q: string) => (asked.push(q), q.includes(CHECKED_WORD) ? (o.checked ?? null) : asked.length > 1 ? (o.word === undefined ? null : o.word) : o.typed === undefined ? '2027-03-09' : o.typed),
    write: async (env: string, value: Held) => {
      if (o.writes === false) return { ok: false, text: 'REFUSE: next is frozen (FREEZE_NEXT)' }
      wrote.push({ env, value })
      if (o.lands !== false) live = value
      return { ok: true, text: '' }
    },
  })
  return { code, out: lines.join('\n'), wrote, reads, asked }
}

describe('the tool', () => {
  it('shows, asks, writes and reads the live file, in that order', async () => {
    const r = await tool(['fitr', '2027-03-09'], { announced: { [RAMADAN]: '2027-02-08' } })
    expect(r.code).toBe(0)
    // what was announced before stays, and nothing else goes with it
    expect(r.wrote).toEqual([{ env: 'next', value: { [RAMADAN]: '2027-02-08', [FITR]: '2027-03-09' } }])
    expect(r.out).toMatch(/في التقويم[\s\S]*على الخادم الآن: لا إعلان[\s\S]*SAYS 2027-03-09[\s\S]*كُتب[\s\S]*✓ الملف الحي يقول[\s\S]*undo fitr/)
    expect(r.reads).toEqual([SERVERS.next, SERVERS.next])
  })

  it('writes nothing without the date typed again', async () => {
    for (const typed of ['', 'نعم', '2027-03-10', null]) {
      const r = await tool(['fitr', '2027-03-09'], { typed })
      expect([r.code, r.wrote.length], String(typed)).toEqual([1, 0])
    }
    // the workflow's own confirmation, given beforehand, is held to the same
    expect((await tool(['fitr', '2027-03-09', '--confirm', '2027-03-10'])).wrote).toEqual([])
    expect((await tool(['fitr', '2027-03-09', '--confirm', ''])).wrote).toEqual([])
    expect((await tool(['fitr', '2027-03-09', '--confirm', '2027-03-09'], { typed: null })).wrote).toHaveLength(1)
  })

  it('writes nothing for another date, before the evening, on a server that does not know the announcement, or when the app’s words cannot be shown', async () => {
    expect(await tool(['fitr', '2027-03-11'])).toMatchObject({ code: 1, wrote: [], reads: [] })
    // (before its evening by the calendar the server is asked for the first of Ramadan it holds, and nothing more)
    expect(await tool(['fitr', '2027-03-09'], { now: '2027-03-08T12:00' })).toMatchObject({ code: 1, wrote: [], asked: [] })
    expect(await tool(['fitr', '2027-03-09'], { now: '2027-03-07T18:00', announced: { [RAMADAN]: '2027-02-08' } })).toMatchObject({ code: 1, wrote: [], asked: [] })
    expect(await tool(['fitr', '2027-03-09'], { announced: null })).toMatchObject({ code: 1, wrote: [] })
    const broken = await tool(['fitr', '2027-03-09'], {
      says: () => {
        throw new Error('no module')
      },
    })
    expect(broken).toMatchObject({ code: 1, wrote: [] })
  })

  it('shows everything on any day with --show, and writes nothing', async () => {
    const r = await tool(['fitr', '2027-03-10', '--show'], { now: '2026-12-25T00:10' })
    expect(r).toMatchObject({ code: 0, wrote: [] })
    expect(r.out).toContain('SAYS 2027-03-10')
    // but not for a date the rule refuses
    expect((await tool(['fitr', '2027-03-12', '--show'], { now: '2026-12-25T00:10' })).code).toBe(1)
  })

  it('a day before the calendar’s: how long the month that ends becomes, the date again, then its word typed by hand; without the word nothing is written', async () => {
    const night = { now: '2027-02-06T19:00', typed: '2027-02-07' }
    const r = await tool(['ramadan', '2027-02-07'], { ...night, word: EARLY_WORD })
    expect(r).toMatchObject({ code: 0, wrote: [{ env: 'next', value: { [RAMADAN]: { date: '2027-02-07', early: true } } }] })
    expect(r.out).toMatch(/قبل يوم التقويم بيوم، وبه يكون شعبان 29 يومًا \(في التقويم 30\)\.\n/)
    expect(r.asked).toHaveLength(2)
    expect(r.asked[1]).toContain(EARLY_WORD)
    expect((await tool(['ramadan', '2027-02-07'], { ...night, word: ` ${EARLY_WORD.replace(' ', '  ')} ` })).wrote).toHaveLength(1)
    for (const word of [null, '', 'نعم', 'قبل', '2027-02-07']) {
      const no = await tool(['ramadan', '2027-02-07'], { ...night, word })
      expect([no.code, no.wrote.length], String(word)).toEqual([1, 0])
      expect(no.out).toContain(EARLY_WORD)
    }
    // a wrong date is stopped before the word is asked for; the calendar's day asks for none, nor has it the mark
    expect(await tool(['ramadan', '2027-02-07'], { ...night, typed: '2027-02-08', word: EARLY_WORD })).toMatchObject({ code: 1, wrote: [], asked: [expect.any(String)] })
    const plain = await tool(['ramadan', '2027-02-08'], { now: night.now, typed: '2027-02-08' })
    expect(plain).toMatchObject({ code: 0, wrote: [{ value: { [RAMADAN]: '2027-02-08' } }], asked: [expect.any(String)] })
    // the button's two, given beforehand, are held to the same
    const button = (...more: string[]) => tool(['ramadan', '2027-02-07', '--confirm', '2027-02-07', ...more], { now: night.now, typed: null })
    expect((await button('--early', EARLY_WORD)).wrote).toHaveLength(1)
    for (const more of [[], ['--early'], ['--early', ''], ['--early', 'yes']]) expect((await button(...more)).wrote, more.join(' ')).toEqual([])
    // shown alone it asks for nothing, and says the word the button's run will want (announce.yml `early`); the calendar's day has none
    const shown = (day: string) => tool(['ramadan', day, '--show'], { now: '2026-12-25T15:00' })
    expect(await shown('2027-02-07')).toMatchObject({ code: 0, wrote: [], asked: [], out: expect.stringContaining(EARLY_WORD) })
    expect((await shown('2027-02-08')).out).not.toContain(EARLY_WORD)
    // two days before it: refused, whatever is typed
    expect(await tool(['ramadan', '2027-02-06'], { ...night, typed: '2027-02-06', word: EARLY_WORD })).toMatchObject({ code: 1, wrote: [], reads: [] })
  })

  it('a Fitr that leaves Ramadan twenty-eight days is said to do so; after a Ramadan begun a day early it is twenty-nine', async () => {
    const fitr = (announced: Held, now: string, checked?: string) => tool(['fitr', '2027-03-08'], { announced, now, typed: '2027-03-08', word: EARLY_WORD, checked })
    const short = await fitr({ [RAMADAN]: '2027-02-08' }, '2027-03-07T19:00')
    expect(short.out).toMatch(/وبه يكون رمضان 28 يومًا \(في التقويم 29\)\. ولا يكون الشهر أقل من 29، فراجع نص الإعلان/)
    // (the announcement is the judge: with its two words it is written, the day before the calendar's and the twenty-eight days)
    expect([short.code, short.wrote.length]).toEqual([1, 0])
    expect((await fitr({ [RAMADAN]: '2027-02-08' }, '2027-03-07T19:00', CHECKED_WORD)).wrote).toHaveLength(1)
    const whole = await fitr({ [RAMADAN]: { date: '2027-02-07', early: true } }, '2027-03-07T19:00')
    expect(whole.out).toMatch(/وبه يكون رمضان 29 يومًا \(في التقويم 29\)\.\n/)
    expect(whole.wrote).toEqual([{ env: 'next', value: { [RAMADAN]: { date: '2027-02-07', early: true }, [FITR]: { date: '2027-03-08', early: true } } }])
    // completed to thirty instead, on the same evening: the calendar's day, and no word
    expect(await tool(['fitr', '2027-03-09'], { announced: { [RAMADAN]: { date: '2027-02-07', early: true } }, now: '2027-03-07T19:00' })).toMatchObject({ code: 0, wrote: [{ value: { [FITR]: '2027-03-09' } }], asked: [expect.any(String)] })
    // other countries added to it, and one taken back: the mark stays, and the word is not asked for again
    const held: Held = { [FITR]: { date: '2027-03-08', early: true } }
    const more = await tool(['fitr', '2027-03-08', '--zones', 'Asia/Kuwait'], { announced: held, now: '2027-03-07T20:00', typed: '2027-03-08' })
    expect(more).toMatchObject({ code: 0, wrote: [{ value: { [FITR]: { date: '2027-03-08', zones: ['Asia/Kuwait'], early: true } } }], asked: [expect.any(String)] })
    expect((await tool(['undo', 'fitr', '--zones', 'Asia/Kuwait'], { announced: more.wrote[0].value, now: '2027-03-07T20:00', typed: '2027-03-08' })).wrote[0].value).toEqual(held)
    expect((await tool(['undo', 'fitr'], { announced: held, now: '2027-03-07T20:00', typed: '2027-03-08' })).wrote[0].value).toEqual({})
  })

  it('a day that leaves a month of 28 or 31 days with one announced before it, on either side of the calendar’s: said, and written with its word alone', async () => {
    const early = (date: string) => ({ date, early: true as const })
    const cases: { list: string[]; now: string; announced: Held; word?: string; says: RegExp }[] = [
      { list: ['fitr', '2027-03-09'], now: '2027-03-08T19:00', announced: { [RAMADAN]: '2027-02-09' }, says: /تنبيه: المكتوب على الخادم أن أول رمضان الثلاثاء، 9 فبراير 2027، فيكون رمضان 28 يومًا، والشهر 29 أو 30\./ },
      { list: ['fitr', '2027-03-10'], now: '2027-03-08T19:00', announced: { [RAMADAN]: early('2027-02-07') }, says: /فيكون رمضان 31 يومًا/ },
      { list: ['fitr', '2027-03-08'], now: '2027-03-07T19:00', announced: { [RAMADAN]: '2027-02-08' }, word: EARLY_WORD, says: /فيكون رمضان 28 يومًا/ },
      { list: ['adha', '2028-05-05'], now: '2028-04-24T19:00', announced: { '1449-10-01': early('2028-02-25') }, says: /أن عيد الفطر الجمعة، 25 فبراير 2028، فيكون شوال وذو القعدة معًا 61 يومًا، والشهران من 58 إلى 60\./ },
      // the first put right after the second was written
      { list: ['ramadan', '2027-02-09'], now: '2027-03-08T21:00', announced: { [FITR]: '2027-03-09' }, says: /أن عيد الفطر الثلاثاء، 9 مارس 2027، فيكون رمضان 28 يومًا/ },
    ]
    for (const { list, now, announced, word, says } of cases) {
      const go = (checked: string | null) => tool(list, { now, announced, typed: list[1], word, checked })
      const yes = await go(` ${CHECKED_WORD} `)
      expect(yes.out, list.join(' ')).toMatch(says)
      expect([yes.code, yes.wrote.length, yes.asked.length], list.join(' ')).toEqual([0, 1, word ? 3 : 2])
      for (const no of [null, '', 'نعم', EARLY_WORD]) expect(await go(no), `${list.join(' ')} ${no}`).toMatchObject({ code: 1, wrote: [], out: expect.stringContaining(CHECKED_WORD) })
      // the button's, given beforehand, is held to the same; shown alone it asks for nothing and says the word
      const button = (...more: string[]) => tool([...list, '--confirm', list[1], ...(word ? ['--early', word] : []), ...more], { now, announced, typed: null })
      expect((await button('--checked', CHECKED_WORD)).wrote, list.join(' ')).toHaveLength(1)
      for (const more of [[], ['--checked'], ['--checked', 'yes']]) expect((await button(...more)).wrote, more.join(' ')).toEqual([])
      expect(await tool([...list, '--show'], { now, announced })).toMatchObject({ code: 0, wrote: [], asked: [], out: expect.stringContaining(`كلمة المراجعة: ${CHECKED_WORD}`) })
    }
    // once written, other countries are added and it is taken back with no word more
    const held: Held = { [RAMADAN]: '2027-02-09', [FITR]: '2027-03-09' }
    for (const list of [['fitr', '2027-03-09', '--zones', 'Asia/Kuwait'], ['undo', 'fitr']]) expect(await tool(list, { announced: held }), list.join(' ')).toMatchObject({ code: 0, wrote: [expect.anything()], asked: [expect.any(String)] })
    // days that agree have none of it: every one of 1448 and 1449 that leaves months of 29 or 30 days; and another year's is not asked
    const day = (d: string, k: number) => new Date(Date.parse(`${d}T12:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10)
    for (const [year, r, f, a] of [['1448', '2027-02-08', '2027-03-09', '2027-05-16'], ['1449', '2028-01-28', '2028-02-26', '2028-05-05']])
      for (const i of [-1, 0, 1])
        for (const j of [-1, 0, 1])
          for (const k of [-1, 0, 1]) {
            const [R, F, A] = [day(r, i), day(f, j), day(a, k)]
            const span = (x: string, y: string, n: number) => (Date.parse(y) - Date.parse(x)) / 86_400_000 - n
            const agree = [[span(R, F, 0), 1], [span(F, A, 9), 2], [span(R, A, 9), 3]].map(([d, m]) => d >= 29 * m && d <= 30 * m)
            const said = async (list: string[], announced: Held) => (await tool([...list, '--show'], { now: '2026-12-25T00:10', announced })).out.includes('تنبيه: المكتوب')
            if (year === '1448') expect(await said(['fitr', F], { [RAMADAN]: R }), `${R} ${F}`).toBe(!agree[0])
            const now = year === '1448' ? '2027-04-20T00:10' : '2028-04-20T00:10'
            const adha = async (announced: Held) => (await tool(['adha', A, '--show'], { now, announced })).out.includes('تنبيه: المكتوب')
            expect(await adha({ [`${year}-10-01`]: F }), `${F} ${A}`).toBe(!agree[1])
            expect(await adha({ [`${year}-09-01`]: R }), `${R} ${A}`).toBe(!agree[2])
          }
    expect((await tool(['adha', '2028-05-05', '--show'], { now: '2028-04-20T00:10', announced: { [RAMADAN]: '2027-02-09', [FITR]: '2027-03-09' } })).out).not.toContain('تنبيه')
  })

  it('takes an announcement back, and it alone', async () => {
    const both = { [RAMADAN]: '2027-02-08', [FITR]: '2027-03-09' }
    const r = await tool(['undo', 'fitr'], { announced: both, now: '2027-03-08T21:00' })
    expect(r.code).toBe(0)
    expect(r.wrote).toEqual([{ env: 'next', value: { [RAMADAN]: '2027-02-08' } }])
    expect(await tool(['undo', 'fitr'], { announced: both, typed: '2027-03-10' })).toMatchObject({ code: 1, wrote: [] })
    // the button's confirmation, given beforehand, is held to the date that goes
    expect(await tool(['undo', 'fitr', '--confirm', '2027-03-10'], { announced: both })).toMatchObject({ code: 1, wrote: [] })
    expect((await tool(['undo', 'fitr', '--confirm', '2027-03-09'], { announced: both, typed: null })).wrote).toHaveLength(1)
    expect(await tool(['undo', 'fitr'])).toMatchObject({ code: 1, wrote: [] })
  })

  it('changes nothing when the server says it already', async () => {
    expect(await tool(['fitr', '2027-03-09'], { announced: { [FITR]: '2027-03-09' } })).toMatchObject({ code: 0, wrote: [] })
  })

  it('says what the guard said when it refuses, and says when the live file does not follow', async () => {
    const frozen = await tool(['fitr', '2027-03-09'], { writes: false })
    expect(frozen.code).toBe(1)
    expect(frozen.out).toContain('FREEZE_NEXT')
    const late = await tool(['fitr', '2027-03-09'], { lands: false })
    expect(late).toMatchObject({ code: 1, wrote: [{ env: 'next' }] })
    expect(late.out).toMatch(/لم يتغير بعد دقيقتين[\s\S]*undo fitr/)
  })

  it('says the command’s error and not whose account it is: the runs on GitHub are read by anyone', () => {
    // (wrangler 4.147 on a refused key: the error, then «whoami»)
    const said = 'X [ERROR] A request to the Cloudflare API failed.\n  Authentication error [code: 10000]\n\nGetting User settings...\nYou are logged in with an Account API Token, associated with the account someone@example.com’s Account.\n'
    expect(itsWords(said)).toBe('X [ERROR] A request to the Cloudflare API failed.\n  Authentication error [code: 10000]')
    expect(itsWords('REFUSE: next is frozen (FREEZE_NEXT)\n')).toBe('REFUSE: next is frozen (FREEZE_NEXT)')
  })

  it('reaches the two servers it names and no other, the frozen live one never', async () => {
    expect(SERVERS).toEqual({ next: 'https://i-muslim-next.alkhammashtalal.workers.dev', v11: 'https://i-muslim-v11.alkhammashtalal.workers.dev' })
    expect((await tool(['fitr', '2027-03-09', '--env', 'v11'])).wrote[0].env).toBe('v11')
    // and it writes through the guard alone, which refuses next while it is frozen
    const src = fs.readFileSync(path.resolve(import.meta.dirname, '../../scripts/announce.mjs'), 'utf8')
    expect(src).toContain("spawnSync('bash', [path.join(ROOT, 'scripts/wr.sh'), 'secret', 'put', SECRET, '--env', env]")
    for (const bad of [['fitr', '2027-03-09', '--env', 'live'], ['fitr', '2027-03-09', '--env'], ['fitr', '2027-03-09', '--yes'], ['fitr'], [], ['undo'], ['fitr', '2027-03-09', 'x']]) expect(await tool(bad), bad.join(' ')).toMatchObject({ code: 2, wrote: [], reads: [] })
  })

  it('keeps the announcements in the order of their days', () => {
    expect(Object.keys(changed({ [FITR]: 'b' }, RAMADAN, 'a'))).toEqual([RAMADAN, FITR])
    expect(args(['fitr', '--show', '2027-03-09'])).toMatchObject({ words: ['fitr', '2027-03-09'], show: true })
  })
})

describe('other countries whose own authority announced the same day (--zones, QUEUE 25 Dec 2026 09:20 item 2)', () => {
  const ZONES = ['fitr', '2027-03-09', '--zones', 'Asia/Kuwait,Asia/Qatar']
  const KINGDOM = { [RAMADAN]: '2027-02-08', [FITR]: '2027-03-09' }
  it('added to the Kingdom’s announcement of that day, what was written before them kept, and what the first of them will read shown', async () => {
    const r = await tool(ZONES, { announced: KINGDOM })
    expect(r).toMatchObject({ code: 0, wrote: [{ env: 'next', value: { [RAMADAN]: '2027-02-08', [FITR]: { date: '2027-03-09', zones: ['Asia/Kuwait', 'Asia/Qatar'] } } }] })
    expect(r.out).toMatch(/بعد الكتابة: [^\n]*، ومعها Asia\/Kuwait \(الكويت\)، Asia\/Qatar \(قطر\)[\s\S]*IN Asia\/Kuwait[\s\S]*✓ الملف الحي يقول[^\n]*الكويت/)
    // a third, an hour later: beside the two
    const more = await tool(['fitr', '2027-03-09', '--zones', 'Asia/Bahrain, Asia/Kuwait'], { announced: r.wrote[0].value })
    expect(more.wrote[0].value[FITR]).toEqual({ date: '2027-03-09', zones: ['Asia/Kuwait', 'Asia/Qatar', 'Asia/Bahrain'] })
    // and once more: nothing to change
    expect(await tool(ZONES, { announced: r.wrote[0].value })).toMatchObject({ code: 0, wrote: [] })
  })
  it('not before the Kingdom’s is written, nor for another day than its own', async () => {
    const none = await tool(ZONES, { announced: { [RAMADAN]: '2027-02-08' } })
    expect(none).toMatchObject({ code: 1, wrote: [] })
    expect(none.out).toContain('يُكتب أولًا')
    const other = await tool(['fitr', '2027-03-10', '--zones', 'Asia/Kuwait'], { announced: KINGDOM, typed: '2027-03-10' })
    expect(other).toMatchObject({ code: 1, wrote: [] })
    expect(other.out).toMatch(/9 مارس[\s\S]*10 مارس/)
    // shown alone, on any day, as if the Kingdom's were written
    expect(await tool([...ZONES, '--show'], { now: '2026-12-25T00:10' })).toMatchObject({ code: 0, wrote: [] })
  })
  it('a country put by mistake is taken back alone, by either of its names, and what it will read is shown; the Kingdom’s stays, and the others', async () => {
    const held = { ...KINGDOM, [FITR]: { date: '2027-03-09', zones: ['Asia/Kuwait', 'Asia/Dhaka', 'Asia/Kolkata', 'Asia/Calcutta'] } }
    const r = await tool(['undo', 'fitr', '--zones', 'Asia/Dhaka,Asia/Calcutta'], { announced: held })
    expect(r).toMatchObject({ code: 0, wrote: [{ env: 'next', value: { [RAMADAN]: '2027-02-08', [FITR]: { date: '2027-03-09', zones: ['Asia/Kuwait'] } } }] })
    expect(r.out).toContain('IN Asia/Dhaka')
    // the last of them: the Kingdom's alone, as it was written first
    expect((await tool(['undo', 'fitr', '--zones', 'Asia/Kuwait'], { announced: r.wrote[0].value })).wrote[0].value).toEqual(KINGDOM)
    // one that is not there, another date typed, nothing announced: nothing is written
    expect(await tool(['undo', 'fitr', '--zones', 'Asia/Qatar'], { announced: held })).toMatchObject({ code: 1, wrote: [] })
    expect(await tool(['undo', 'fitr', '--zones', 'Asia/Kuwait'], { announced: held, typed: '2027-03-10' })).toMatchObject({ code: 1, wrote: [] })
    expect(await tool(['undo', 'fitr', '--zones', 'Asia/Kuwait'], { announced: {} })).toMatchObject({ code: 1, wrote: [] })
    // and the way back printed after they were added is theirs, not the Kingdom's
    expect((await tool(ZONES, { announced: KINGDOM })).out).toContain('undo fitr --zones Asia/Kuwait,Asia/Qatar')
  })
  it('a zone Intl does not know, an offset, a clock of no place, Ramadan and an empty list: refused before the server is asked', async () => {
    for (const z of ['Asia/Kuwaitt', 'Asia/Kuwait,+03:00', 'UTC', 'EST', 'Etc/GMT-3', 'asia/kuwait', 'Kuwait', 'Asia/KUWAIT']) expect(await tool(['fitr', '2027-03-09', '--zones', z], { announced: KINGDOM }), z).toMatchObject({ code: 1, wrote: [], reads: [] })
    expect(await tool(['ramadan', '2027-02-08', '--zones', 'Asia/Kuwait'], { now: '2027-02-06T19:00' })).toMatchObject({ code: 1, wrote: [], reads: [] })
    expect(await tool(['undo', 'ramadan', '--zones', 'Asia/Kuwait'], { now: '2027-02-08T19:00', announced: KINGDOM })).toMatchObject({ code: 1, wrote: [], reads: [] })
    for (const l of [['fitr', '2027-03-09', '--zones'], ['fitr', '2027-03-09', '--zones', ','], ['undo', 'fitr', '--zones']]) expect(await tool(l, { announced: KINGDOM }), l.join(' ')).toMatchObject({ code: 2, wrote: [], reads: [] })
  })
  it('the Kingdom’s command again keeps them; corrected to another day it is the Kingdom’s alone, and says so; «undo» takes all back', async () => {
    const held = { ...KINGDOM, [FITR]: { date: '2027-03-09', zones: ['Asia/Kuwait'] } }
    expect(await tool(['fitr', '2027-03-09'], { announced: held })).toMatchObject({ code: 0, wrote: [] })
    const moved = await tool(['fitr', '2027-03-10'], { announced: held, typed: '2027-03-10' })
    expect(moved).toMatchObject({ code: 0, wrote: [{ value: { [FITR]: '2027-03-10' } }] })
    expect(moved.out).toContain('فتُزال معه')
    expect((await tool(['undo', 'fitr'], { announced: held, now: '2027-03-08T21:00' })).wrote).toEqual([{ env: 'next', value: { [RAMADAN]: '2027-02-08' } }])
  })
  it('a place whose zone has two names by both, as a city’s row and a phone may write it; and the zones of a country left out are named', async () => {
    const r = await tool(['fitr', '2027-03-09', '--zones', 'Asia/Calcutta,Asia/Jakarta'], { announced: KINGDOM })
    expect(r.wrote[0].value[FITR]).toEqual({ date: '2027-03-09', zones: ['Asia/Kolkata', 'Asia/Calcutta', 'Asia/Jakarta'] })
    expect(r.out).toMatch(/تنبيه: إندونيسيا لها توقيتات أخرى لم تُكتب: [^\n]*Asia\/Makassar/)
    expect(r.out).not.toMatch(/تنبيه: الهند/)
    expect(leftOut(['Asia/Kuwait', 'Asia/Gaza'])).toEqual([{ name: expect.any(String), zones: ['Asia/Hebron'] }])
    expect([zoneText('Asia/Kuwait'), zoneText('Asia/Kolkata')]).toEqual(['Asia/Kuwait (الكويت)', 'Asia/Kolkata (الهند)'])
  })
  it('every place of the app’s list by the name a phone may answer with, which Intl gives here', () => {
    const { tz } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../web/public/geo/cities.json'), 'utf8')) as { tz: string[] }
    expect(tz.length).toBeGreaterThan(200)
    expect(tz.filter((z) => !namesOf(z).includes(new Intl.DateTimeFormat('en', { timeZone: z }).resolvedOptions().timeZone))).toEqual([])
  })
  it('the tool and the server know the same zones', () => {
    for (const z of [...Intl.supportedValuesOf('timeZone'), 'Asia/Kolkata', 'Asia/Yangon', 'Europe/Kyiv', 'Asia/Kuwaitt', '+03:00', 'UTC', 'Etc/GMT-3', 'asia/kuwait', 'EST', '']) if (z !== 'Asia/Riyadh') expect([z, announcedZones([z]).length === 1]).toEqual([z, knownZone(z)])
    // every place of the Muslim world, and the cities with a line in their name, are names the rule takes
    for (const z of ['Asia/Kuwait', 'Asia/Qatar', 'Asia/Bahrain', 'Asia/Dubai', 'Asia/Muscat', 'Asia/Aden', 'Asia/Amman', 'Asia/Gaza', 'Asia/Kuala_Lumpur', 'Africa/Cairo', 'Africa/Dar_es_Salaam', 'Africa/Porto-Novo', 'America/Argentina/Buenos_Aires', 'Europe/Istanbul']) expect(knownZone(z), z).toBe(true)
  })
})

describe('the server lays it over its file (src/hijri-announced.ts)', () => {
  const FILE = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/public/config/hijri.json'), 'utf8')
  const ADHA = '1448-12-10'
  type Sent = { offset: number; months: Record<string, number>; announced: Record<string, string>; occasions: Record<string, { on: boolean; date?: string; zones?: string[] }> }
  const sent = (value: object | string | undefined, t: string, file = FILE) =>
    JSON.parse(hijriFileAt(withAnnounced(file, typeof value === 'object' ? JSON.stringify(value) : value), Date.parse(`${t}:00+03:00`))) as Sent

  it('a day is judged as the tool judges it: the same two for each of the three, this year and the next ones, and the day before them with the mark alone', () => {
    for (const which of ['ramadan', 'fitr', 'adha'])
      for (const from of ['2026-12-25', '2027-06-01', '2028-06-01', '2029-06-01']) {
        const of = announcement(which, at(`${from}T12:00`))
        for (let k = -4; k <= 4; k++) {
          const day = new Date(Date.parse(`${of.calendar}T12:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10)
          const night = at(`${of.evening}T18:00`)
          expect([day, announcedOf(of.key, day, true) !== null]).toEqual([day, check(which, day, night).ok])
          expect([day, announcedOf(of.key, day) !== null]).toEqual([day, k === 0 || k === 1])
          for (const mark of [false, 'true', 1, undefined]) expect(announcedOf(of.key, day, mark) !== null, `${day} ${mark}`).toBe(k === 0 || k === 1)
        }
      }
    for (const [k, d] of [['1448-10-02', '2027-03-10'], ['1448-1-1', '2027-03-09'], [FITR, '2027-02-30'], [FITR, 20270309], [FITR, null], ['mawlid', '2027-03-09']] as const) expect(announcedOf(k, d), `${k} ${d}`).toBeNull()
  })

  it('with nothing announced the file is sent as it is deployed, and it says so', () => {
    for (const v of [undefined, '', '{}', 'not json', '[]', '"2027-03-09"', { [FITR]: '2027-03-19' }, { x: '2027-03-09' }]) expect(sent(v, '2027-03-08T20:00'), JSON.stringify(v)).toEqual(sent(undefined, '2027-03-08T20:00'))
    expect(JSON.parse(FILE).announced).toEqual({})
  })

  it('how long an Eid’s look stands and from when are the file’s own, kept under an announcement', () => {
    const f = JSON.parse(FILE) as { occasions: Record<string, object> }
    f.occasions.eidAdha = { on: false, switchAt: 'maghrib', days: 4 }
    expect(sent({ [ADHA]: '2027-05-16' }, '2027-05-15T20:00', JSON.stringify(f)).occasions.eidAdha).toEqual({ switchAt: 'maghrib', days: 4, on: true, date: '2027-05-16', zones: ['Asia/Riyadh'] })
    expect(sent({ [ADHA]: '2027-05-16' }, '2027-05-15T20:00').occasions.eidAdha).toEqual({ on: true, date: '2027-05-16', zones: ['Asia/Riyadh'] })
  })
  it('Ramadan names its month: 0 on the calendar’s day, −1 a day later', () => {
    expect(sent({ [RAMADAN]: '2027-02-08' }, '2027-02-06T20:00')).toMatchObject({ months: { '1448-09': 0 }, offset: 0, announced: { [RAMADAN]: '2027-02-08' } })
    expect(sent({ [RAMADAN]: '2027-02-09' }, '2027-02-08T20:00')).toMatchObject({ months: { '1448-09': -1 }, offset: -1 })
  })

  it('a day before the calendar’s with the tool’s mark: Ramadan 1, an Eid on that day; without the mark, or two days before it, nobody’s word', () => {
    const early = { [RAMADAN]: { date: '2027-02-07', early: true } }
    expect(sent(early, '2027-02-06T20:00')).toMatchObject({ months: { '1448-09': 1 }, offset: 1, announced: early })
    expect(sent({ ...early, [FITR]: { date: '2027-03-08', early: true } }, '2027-03-07T19:00')).toMatchObject({ occasions: { eidFitr: { on: true, date: '2027-03-08', zones: ['Asia/Riyadh'] } }, announced: { [FITR]: { date: '2027-03-08', early: true } } })
    expect(sent({ ...early, [FITR]: { date: '2027-03-08', early: true } }, '2027-03-07T18:40').occasions.eidFitr.on).toBe(false)
    // the month it makes of thirty, where the Eid is on the calendar's day
    expect(sent({ ...early, [FITR]: '2027-03-09' }, '2027-03-07T20:00').months).toEqual({ '1448-09': 1, '1448-10': 0 })
    for (const v of ['2027-02-07', { date: '2027-02-07' }, { date: '2027-02-07', early: 'true' }, { date: '2027-02-06', early: true }, { date: '2027-02-10', early: true }]) expect(sent({ [RAMADAN]: v }, '2027-02-06T20:00').announced, JSON.stringify(v)).toEqual({})
    // the mark on a day that needs none is not said back
    expect(sent({ [RAMADAN]: { date: '2027-02-08', early: true } }, '2027-02-06T20:00').announced).toEqual({ [RAMADAN]: '2027-02-08' })
    expect(sent({ [FITR]: { date: '2027-03-08', zones: ['Asia/Kuwait'], early: true } }, '2027-03-07T19:00').announced).toEqual({ [FITR]: { date: '2027-03-08', zones: ['Asia/Kuwait'], early: true } })
  })

  it('an Eid is on from seven in the evening before its day, for the Kingdom, and Ramadan completed to thirty is said at once', () => {
    const eid = { on: true, date: '2027-03-09', zones: ['Asia/Riyadh'] }
    expect(sent({ [FITR]: '2027-03-09' }, '2027-03-08T18:40').occasions.eidFitr).toEqual({ ...eid, on: false })
    expect(sent({ [FITR]: '2027-03-09' }, '2027-03-08T19:00').occasions.eidFitr).toEqual(eid)
    const completed = sent({ [RAMADAN]: '2027-02-08', [FITR]: '2027-03-10' }, '2027-03-08T20:00')
    expect(completed.occasions.eidFitr.on).toBe(false)
    expect(completed.months).toEqual({ '1448-09': 0, '1448-10': -1 })
    expect(sent({ [ADHA]: '2027-05-17' }, '2027-05-06T20:00')).toMatchObject({ months: { '1448-12': -1 }, occasions: { eidAdha: { on: false }, ramadan: { on: true } } })
  })

  it('with other countries of the same day: the Eid is on for the Kingdom and for them, and what the server did not know is not said back', () => {
    const value = { [RAMADAN]: { date: '2027-02-08', zones: ['Asia/Kuwait'] }, [FITR]: { date: '2027-03-09', zones: ['Asia/Kuwait', 'Asia/Kuwaitt', 7, 'Asia/Riyadh', 'Asia/Kuwait'] } }
    const file = sent(value, '2027-03-08T19:00')
    expect(file.occasions.eidFitr).toEqual({ on: true, date: '2027-03-09', zones: ['Asia/Riyadh', 'Asia/Kuwait'] })
    expect(file.announced).toEqual({ [RAMADAN]: '2027-02-08', [FITR]: { date: '2027-03-09', zones: ['Asia/Kuwait'] } })
    // the months go by the Kingdom's day as before, and an Eid of another day than its two is nobody's, whoever is named with it
    expect(file.months).toEqual(sent({ [RAMADAN]: '2027-02-08', [FITR]: '2027-03-09' }, '2027-03-08T19:00').months)
    expect(sent({ [FITR]: { date: '2027-03-12', zones: ['Asia/Kuwait'] } }, '2027-03-11T20:00').announced).toEqual({})
    for (const zones of [undefined, 'Asia/Kuwait', []]) expect(sent({ [FITR]: { date: '2027-03-09', zones } }, '2027-03-08T19:00').announced, String(zones)).toEqual({ [FITR]: '2027-03-09' })
  })

  it('is the later word: over a month and an Eid typed in the file, the rest of the file untouched; and taking it back leaves the file', () => {
    const typed = JSON.stringify({ ...JSON.parse(FILE), months: { '1448-10': -1, '1448-08': 1 }, occasions: { ...JSON.parse(FILE).occasions, eidFitr: { on: true, date: '2027-03-10', zones: ['Asia/Riyadh'] } } })
    const now = sent({ [FITR]: '2027-03-09' }, '2027-03-08T20:00', typed)
    expect(now.occasions.eidFitr.date).toBe('2027-03-09')
    expect(now.months['1448-08']).toBe(1)
    expect(now.months['1448-10'] ?? 0).toBe(0)
    expect(sent({}, '2027-03-08T20:00', typed)).toEqual(sent(undefined, '2027-03-08T20:00', typed))
    // of two years the latest Eid stands
    expect(sent({ [FITR]: '2027-03-09', '1449-10-01': announcement('fitr', at('2027-06-01T12:00')).calendar }, '2027-06-02T12:00').occasions.eidFitr.date).toMatch(/^2028-/)
  })

  it('answers so on both of its addresses, from the value written on the Worker', async () => {
    const env = (value?: string) => ({ ASSETS: { fetch: async () => new Response(FILE, { headers: { 'content-type': 'application/json' } }) }, HIJRI_ANNOUNCED: value }) as unknown as Env
    for (const url of ['https://x.dev/api/config/hijri?t=1', 'https://x.dev/config/hijri.json']) {
      const read = async (value?: string) => (await (await handleAppFiles(new Request(url), env(value), new URL(url)))!.json()) as Sent
      expect((await read(JSON.stringify({ [RAMADAN]: '2027-02-08' }))).announced).toEqual({ [RAMADAN]: '2027-02-08' })
      expect((await read()).announced).toEqual({})
    }
  })
})

describe('what the app will say (scripts/announce/say.ts), by the app’s own functions', () => {
  const ROOT = path.resolve(import.meta.dirname, '../..')
  const say = (TZ: string, what: object) => {
    const r = spawnSync(path.join(ROOT, 'worker/node_modules/.bin/vite-node'), [path.join(ROOT, 'scripts/announce/say.ts')], { cwd: path.join(ROOT, 'worker'), env: { ...process.env, TZ }, input: JSON.stringify(what), encoding: 'utf8' })
    expect(r.stderr).toBe('')
    return r.stdout.trimEnd().split('\n')
  }
  const fitr = (date: string) => ({ which: 'fitr', evening: '2027-03-08', date, announced: { [RAMADAN]: '2027-02-08', [FITR]: date } })

  it('the Eid tomorrow: named in Riyadh from its evening, in Karachi never', () => {
    const [name, evening, day] = say('Asia/Riyadh', fitr('2027-03-09'))
    expect(name).toBe('الرياض')
    expect(evening).toMatch(/٢٩ رمضان ١٤٤٨ هـ · عيد الفطر غدًا · غدًا عيد الفطر: لا يُصام · ولا منبّه سحور/)
    expect(day).toMatch(/١ شوال ١٤٤٨ هـ · عيد الفطر اليوم/)
    const karachi = say('Asia/Karachi', fitr('2027-03-09'))
    expect(karachi[0]).toBe('كراتشي')
    expect(karachi.join()).not.toContain('عيد الفطر')
    expect(karachi[2]).toContain('العبرة بالإعلان')
  }, 60_000)

  it('a country added: the Eid is said there as in the Kingdom, and in Karachi still not', () => {
    const what = { ...fitr('2027-03-09'), announced: { [RAMADAN]: '2027-02-08', [FITR]: { date: '2027-03-09', zones: ['Asia/Kuwait'] } } }
    const [name, evening, day] = say('Asia/Kuwait', what)
    expect(name).toBe('Asia/Kuwait (الكويت)')
    expect(evening).toMatch(/٢٩ رمضان ١٤٤٨ هـ · عيد الفطر غدًا · غدًا عيد الفطر: لا يُصام · ولا منبّه سحور/)
    expect(day).toMatch(/١ شوال ١٤٤٨ هـ · عيد الفطر اليوم/)
    expect(say('Asia/Kuwait', fitr('2027-03-09')).join()).not.toContain('عيد الفطر')
    expect(say('Asia/Karachi', what).join()).not.toContain('عيد الفطر')
  }, 60_000)

  it('Ramadan completed to thirty: the day between is fasted, with its suhoor, and the Eid is said the evening after', () => {
    const lines = say('Asia/Riyadh', fitr('2027-03-10'))
    expect(lines).toHaveLength(5)
    expect(lines[1]).toMatch(/٢٩ رمضان[\s\S]*ومنبّه السحور يرنّ قبل فجر الغد/)
    expect(lines[2]).toMatch(/9 مارس، ظهرًا: ٣٠ رمضان ١٤٤٨ هـ/)
    expect(lines[2]).not.toMatch(/عيد/)
    expect(lines[3]).toMatch(/9 مارس، ليلًا: ٣٠ رمضان ١٤٤٨ هـ · عيد الفطر غدًا/)
    expect(lines[4]).toMatch(/١ شوال ١٤٤٨ هـ · عيد الفطر اليوم/)
  }, 60_000)

  it('the Adha: the ten, Arafah and the day; and the first of Ramadan', () => {
    const adha = say('Asia/Riyadh', { which: 'adha', evening: '2027-05-06', date: '2027-05-17', announced: { '1448-12-10': '2027-05-17' } }).join('\n')
    expect(adha).toMatch(/8 مايو، ظهرًا: ١ ذو الحجة[\s\S]*16 مايو، ظهرًا: ٩ ذو الحجة ١٤٤٨ هـ · يوم عرفة اليوم[\s\S]*17 مايو، ظهرًا: ١٠ ذو الحجة ١٤٤٨ هـ · عيد الأضحى اليوم/)
    const ramadan = say('Asia/Riyadh', { which: 'ramadan', evening: '2027-02-06', date: '2027-02-08', announced: { [RAMADAN]: '2027-02-08' } }).join('\n')
    expect(ramadan).toMatch(/7 فبراير، ليلًا: ٣٠ شعبان[\s\S]*ومنبّه السحور يرنّ قبل فجر الغد[\s\S]*8 فبراير، ظهرًا: ١ رمضان ١٤٤٨ هـ · رمضان اليوم/)
  }, 60_000)

  it('Ramadan a day before the calendar’s: tomorrow, with its suhoor; and its twenty-ninth evening, with no word of the Eid yet, neither names nor denies it', () => {
    const early = { [RAMADAN]: { date: '2027-02-07', early: true } }
    const [, evening, day] = say('Asia/Riyadh', { which: 'ramadan', evening: '2027-02-06', date: '2027-02-07', announced: early })
    expect(evening).toMatch(/6 فبراير[^:]*: ٢٩ شعبان ١٤٤٨ هـ · رمضان غدًا[\s\S]*ومنبّه السحور يرنّ قبل فجر الغد/)
    expect(day).toMatch(/7 فبراير، ظهرًا: ١ رمضان ١٤٤٨ هـ · رمضان اليوم/)
    const waits = say('Asia/Riyadh', { which: 'fitr', evening: '2027-03-07', date: '2027-03-09', announced: early })
    expect(waits[1]).toMatch(/7 مارس[^:]*: ٢٩ رمضان ١٤٤٨ هـ · بلا اسم للعيد، وتحت التاريخ أن العبرة بالإعلان[\s\S]*ومنبّه السحور يرنّ قبل فجر الغد/)
    expect(waits[2]).toMatch(/8 مارس، ظهرًا: ٣٠ رمضان ١٤٤٨ هـ · بلا اسم للعيد/)
    const eid = say('Asia/Riyadh', { which: 'fitr', evening: '2027-03-07', date: '2027-03-08', announced: { ...early, [FITR]: { date: '2027-03-08', early: true } } })
    expect(eid[1]).toMatch(/٢٩ رمضان ١٤٤٨ هـ · عيد الفطر غدًا[\s\S]*ولا منبّه سحور/)
    expect(eid[2]).toMatch(/8 مارس، ظهرًا: ١ شوال ١٤٤٨ هـ · عيد الفطر اليوم/)
  }, 60_000)
})

describe('the way from a phone (.github/workflows/announce.yml)', () => {
  const yml = fs.readFileSync(path.resolve(import.meta.dirname, '../../.github/workflows/announce.yml'), 'utf8')
  const script = yml
    .slice(yml.indexOf('        run: |\n') + '        run: |\n'.length)
    .split('\n')
    .map((l) => l.slice(10))
    .join('\n')
  /** The step's own shell, the tool replaced by one that prints what it was given. */
  const step = (env: Record<string, string>) => {
    const r = spawnSync('bash', ['-e', '-c', `node() { shift; printf '[%s]' "$@"; }\n${script}`], { env: { PATH: process.env.PATH!, CLOUDFLARE_API_TOKEN: '', ...env }, encoding: 'utf8' })
    return { code: r.status, out: r.stdout, err: r.stderr }
  }

  it('runs by hand alone, reads the code alone, and holds no key', () => {
    expect(yml).toMatch(/^on:\n {2}workflow_dispatch:\n/m)
    // the button shows for a file on `main`, where there is no tool: the tool is taken from the branch the variable names
    expect(yml).toContain('ref: "${{ vars.ANNOUNCE_REF || github.ref }}"')
    expect(yml.indexOf('[ -f scripts/announce.mjs ]')).toBeGreaterThan(yml.indexOf('ANNOUNCE_REF ||'))
    expect(yml).not.toMatch(/^ {2}(push|pull_request|pull_request_target|schedule|issue_comment|repository_dispatch):/m)
    expect(yml).toMatch(/^permissions:\n {2}contents: read\n/m)
    // nothing typed is written into a command
    expect(script).not.toContain('${{')
    for (const u of yml.match(/uses: \S+/g)!) expect(u).toMatch(/@[0-9a-f]{40}$/)
  })

  it('shows without a key, stops before the tool when it would write without one, and passes the confirmation on', () => {
    expect(step({ WHICH: 'fitr', DATE: '2027-03-09', AGAIN: '' })).toMatchObject({ code: 0, out: '[fitr][2027-03-09][--show]' })
    expect(step({ WHICH: 'fitr', DATE: '2027-03-09', AGAIN: '2027-03-09' })).toMatchObject({ code: 1, out: '' })
    expect(step({ WHICH: 'fitr', DATE: '2027-03-09', AGAIN: '2027-03-09', CLOUDFLARE_API_TOKEN: 'x' }).out).toBe('[fitr][2027-03-09][--confirm][2027-03-09]')
    expect(step({ WHICH: 'undo fitr', DATE: '2027-03-09', AGAIN: '2027-03-09', CLOUDFLARE_API_TOKEN: 'x' }).out).toBe('[undo][fitr][--confirm][2027-03-09]')
    expect(step({ WHICH: 'fitr', DATE: '2027-03-09', AGAIN: '', ZONES: 'Asia/Kuwait, Asia/Qatar' }).out).toBe('[fitr][2027-03-09][--zones][Asia/Kuwait, Asia/Qatar][--show]')
    // a day before the calendar's: its word goes with it, one word of two
    expect(step({ WHICH: 'ramadan', DATE: '2027-02-07', AGAIN: '2027-02-07', EARLY: EARLY_WORD, CLOUDFLARE_API_TOKEN: 'x' }).out).toBe(`[ramadan][2027-02-07][--confirm][2027-02-07][--early][${EARLY_WORD}]`)
    // and the word of a day that does not agree with one before it
    expect(step({ WHICH: 'fitr', DATE: '2027-03-09', AGAIN: '2027-03-09', CHECKED: CHECKED_WORD, CLOUDFLARE_API_TOKEN: 'x' }).out).toBe(`[fitr][2027-03-09][--confirm][2027-03-09][--checked][${CHECKED_WORD}]`)
    // a date that is a command stays a word
    expect(step({ WHICH: 'fitr', DATE: '$(touch /tmp/x); 1', AGAIN: '' }).out).toBe('[fitr][$(touch /tmp/x); 1][--show]')
  })
})
