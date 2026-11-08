// Add-on 0072-add157 §1: all 99 names of «القواعد المثلى» (data/names.json) show in the app. Talal saw 96 because the
// card said «n من 96» and «كل الأسماء (96)»: it counted the reviewed file's 96 cards, on which the book's names were 93
// alone, two pairs together («القابض الباسط», «المقدم المؤخر») and الستير (not in the book's list), while الحفي and
// المحسن were in the appendix. Now the cards carry the 99 (scripts/names/add157-ninety-nine.mjs), each with its place;
// since add-on 0072-add158 §1.4 they are 99, with المانع after المحسن (worker/test/names-pair-158.test.ts).
import { describe, expect, it } from 'vitest'
import book from '../../data/names.json'
import daily from '../../data/names-daily.json'
import links from '../../data/names-links.json'
import type { Env } from '../src/index'
import { handleNamesDay, nameDayIndex, NAME_ENTRIES, NAMES_COUNT } from '../src/names-day'
import { numLabel } from '../../web/src/v2/daily/names/name-day-api'

type Card = (typeof daily.entries)[number] & { names: string[]; num: [number, number] | null }
const cards = daily.entries as Card[]
const env = { NAMES_READINGS: 'on' } as unknown as Env
const ar = (n: number) => new Intl.NumberFormat('ar-SA-u-nu-arab', { useGrouping: false }).format(n)

describe('the 99 names of «القواعد المثلى» on the cards (add-on 0072-add157 §1)', () => {
  it('the book lists 99 (81 from the Quran, 18 from the Sunnah), and every one is on exactly one card', () => {
    expect(book.names).toHaveLength(99)
    expect(book.names.filter((n) => n.from === 'quran')).toHaveLength(81)
    const onCards = cards.flatMap((c) => c.names)
    expect(onCards).toHaveLength(99)
    expect(new Set(onCards).size).toBe(99)
    expect([...onCards].sort()).toEqual(book.names.map((n) => n.name).sort())
  })

  it('99 cards: the 96 of the reviewed file keep their numbers and days, الحفي and المحسن are 97 and 98, المانع 99 (add158)', () => {
    expect(daily.count).toBe(99)
    expect(daily.cards).toBe(99)
    expect(cards.map((c) => c.n)).toEqual(Array.from({ length: 99 }, (_, k) => k + 1))
    expect(cards.slice(96).map((c) => c.name)).toEqual(['الحفي', 'المحسن', 'المانع'])
    expect(nameDayIndex('2026-11-08')).toBe(17)
    expect(daily.appendix.map((a) => a.name)).not.toEqual(expect.arrayContaining(['الحفي']))
    expect(daily.appendix.map((a) => a.n)).toEqual([100, 101, 102, 103])
  })

  it('each card’s place among the 99 follows the daily order, 1 to 99 with no gap; a pair takes two, الستير and المانع none', () => {
    let next = 1
    for (const c of cards) {
      if (!c.names.length) {
        expect(c.num, c.name).toBeNull()
        continue
      }
      expect(c.num, c.name).toEqual([next, next + c.names.length - 1])
      next += c.names.length
    }
    expect(next).toBe(100)
    const by = (name: string) => cards.find((c) => c.name === name)!
    expect(by('القابض الباسط')).toMatchObject({ names: ['القابض', 'الباسط'], num: [91, 92] })
    expect(by('المقدم المؤخر')).toMatchObject({ names: ['المقدم', 'المؤخر'], num: [93, 94] })
    expect(by('المتعال')).toMatchObject({ names: ['المتعالي'] })
    expect(by('الستير')).toMatchObject({ names: [], num: null })
    expect(by('المانع')).toMatchObject({ names: [], num: null })
  })

  it('الحفي and المحسن: their evidence of data/names.json, and Ibn ʿUthaymin’s own words on them, checked on shamela.ws', () => {
    const ev = (name: string) => book.names.find((n) => n.name === name)! as { quran?: { ayah: string }; sunnah?: { id: string } }
    const hafi = cards[96]
    expect(hafi).toMatchObject({ ayah: ev('الحفي').quran!.ayah, tafsirOf: 'quran:19:47', hadith: null, quranOnly: true })
    const muhsin = cards[97]
    expect(muhsin).toMatchObject({ hadith: ev('المحسن').sunnah!.id, ayah: null, quranOnly: false })
    const rows = links.links as { url: string; quote: string; status: number; found: boolean }[]
    for (const c of [hafi, muhsin]) {
      const q = [...c.readings.meaning.matchAll(/«([^»]+)»/g)].map((m) => m[1]).filter((x) => x !== 'القواعد المثلى')
      expect(q.length, c.name).toBe(1)
      expect(rows.find((r) => r.quote === q[0] && r.url === 'https://shamela.ws/book/8874/20')).toMatchObject({ status: 200, found: true })
    }
  })

  it('the server says 99: the day, the name’s page and «كل الأسماء» (count 99, cards 99, each with its place)', async () => {
    const get = async (p: string) => (await (await handleNamesDay(new Request(`https://x${p}`), env, new URL(`https://x${p}`)))!.json()) as Record<string, unknown>
    expect(NAMES_COUNT).toBe(99)
    expect(NAME_ENTRIES).toHaveLength(99)
    expect(await get('/api/names/day?day=2026-11-08')).toMatchObject({ count: 99, cards: 99 })
    expect(await get('/api/names/entry/97')).toMatchObject({ count: 99, entry: { name: 'الحفي', num: [98, 98] }, next: { n: 98, name: 'المحسن' } })
    const list = await get('/api/names/list')
    const entries = list.entries as { n: number; name: string; num: [number, number] | null }[]
    expect(list.count).toBe(99)
    // The list as the app numbers it: every number 1–99 is shown, on 99 rows (two pairs on one each, الستير and المانع none).
    const shown = entries.flatMap((e) => (e.num ? Array.from({ length: e.num[1] - e.num[0] + 1 }, (_, k) => e.num![0] + k) : []))
    expect(shown).toEqual(Array.from({ length: 99 }, (_, k) => k + 1))
  })

  it('the app’s label: «٩١–٩٢» for a pair, «٩٨» for one, none for الستير, the card number from an older server', () => {
    expect(numLabel({ n: 91, num: [91, 92] }, ar)).toBe('٩١–٩٢')
    expect(numLabel({ n: 97, num: [98, 98] }, ar)).toBe('٩٨')
    expect(numLabel({ n: 96, num: null }, ar)).toBeNull()
    expect(numLabel({ n: 5 }, ar)).toBe('٥')
  })
})
