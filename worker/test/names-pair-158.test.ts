// Add-on 0072-add158 §1.4 (Talal, 8 November 12:46): «المعطي» and «المانع» are two cards, the count stays 99, and each
// carries the line «يقرنهما السعدي» with its source. المعطي kept its card (93); المانع is card 99, after المحسن, not in
// the list of «القواعد المثلى» (so no place among the 99, like الستير); each carries `pair`, the other card and al-Saʿdi's
// words that pair them, verbatim from «تفسير أسماء الله الحسنى» ص234 with its link (scripts/names/add158-pair.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import daily from '../../data/names-daily.json'
import links from '../../data/names-links.json'
import quotedFile from '../../data/names-quoted.json'
import { PAIR_QUOTE } from '../../scripts/names/add158-pair.mjs'
import { ALL_LANGS, BASE_LANGS } from '../../shared/langs'
import { NAME_CARD } from '../../web/src/v2/daily/names/strings-name-card'
import type { Env } from '../src/index'
import { handleNamesDay, nameDayIndex, NAME_ENTRIES, NAMES_COUNT } from '../src/names-day'

type Pair = { n: number; name: string; quote: typeof PAIR_QUOTE }
type Card = { n: number; name: string; names: string[]; num: [number, number] | null; ayah: string | null; hadith: string | null; meaningAyah: string | null; duas: unknown[]; quranOnly: boolean; tafsirOf: string | null; pair?: Pair }
const cards = daily.entries as unknown as Card[]
const PACKS = path.resolve(import.meta.dirname, '../../web/src/i18n/packs')
const by = (name: string) => cards.find((c) => c.name === name)!
const on = { NAMES_READINGS: 'on' } as unknown as Env
const off = {} as unknown as Env
const get = async (e: Env, p: string) => (await (await handleNamesDay(new Request(`https://x${p}`), e, new URL(`https://x${p}`)))!.json()) as Record<string, unknown>

describe('«المعطي» and «المانع», two cards, each with «يقرنهما السعدي» (add-on 0072-add158 §1.4)', () => {
  it('المانع is card 99, after المحسن, in no place among the 99 (not in the book’s list); the count stays 99 and no card moved', () => {
    expect(daily.count).toBe(99)
    expect(NAMES_COUNT).toBe(99)
    expect(cards).toHaveLength(99)
    expect(cards.map((c) => c.name).slice(96)).toEqual(['الحفي', 'المحسن', 'المانع'])
    expect(by('المعطي')).toMatchObject({ n: 93, names: ['المعطي'], num: [95, 95] })
    expect(by('المانع')).toMatchObject({ n: 99, names: [], num: null })
    // The cards 1–98 keep their days: today is still card 18, and المانع comes on the 99th day of the round.
    expect(nameDayIndex('2026-11-08')).toBe(17)
    expect(nameDayIndex('2027-01-28')).toBe(98)
  })

  it('المانع has no evidence of its own in our data, as المعطي has none: no ayah, hadith, tafsir or dua by the name', () => {
    for (const c of [by('المعطي'), by('المانع')]) expect(c, c.name).toMatchObject({ ayah: null, hadith: null, meaningAyah: null, duas: [], quranOnly: true, tafsirOf: null })
  })

  it('each of the two carries the other and al-Saʿdi’s words that pair them, verbatim with his book, page and link; no other card has a pair', () => {
    expect(by('المعطي').pair).toEqual({ n: 99, name: 'المانع', quote: PAIR_QUOTE })
    expect(by('المانع').pair).toEqual({ n: 93, name: 'المعطي', quote: PAIR_QUOTE })
    expect(cards.filter((c) => c.pair).map((c) => c.name)).toEqual(['المعطي', 'المانع'])
    expect(PAIR_QUOTE).toMatchObject({ by: 'عبد الرحمن بن ناصر السعدي', attribution: 'qala', book: 'تفسير أسماء الله الحسنى', ref: 'ص234', url: 'https://shamela.ws/book/10090/109#p4' })
    expect(PAIR_QUOTE.text).toContain('لا ينبغي أن يثني على الله بها إلا كل واحد منها مع الآخر')
    // Its link opened and the page holds the words (scripts/names/check-quote-links.mjs).
    const rows = links.links as { url: string; quote: string; status: number; found: boolean }[]
    expect(rows.find((r) => r.url === PAIR_QUOTE.url && r.quote === PAIR_QUOTE.text)).toMatchObject({ status: 200, found: true })
  })

  it('المانع has its three parts from the scholars’ quoted words, al-Saʿdi’s entry «المانع» first', () => {
    const q = (quotedFile.entries as unknown as Record<string, { name: string; meaning: { kind: string; quotes?: { url: string; text: string }[] }[]; easy: unknown[]; deep: unknown[] }>)['99']
    expect(q.name).toBe('المانع')
    expect(q.meaning[0].quotes![0]).toMatchObject({ url: 'https://shamela.ws/book/10090/109#p5' })
    expect(q.meaning[0].quotes![0].text).toContain('ويمنعها من يشاء بحكمته ورحمته')
    expect(q.easy.length).toBeGreaterThanOrEqual(2)
    expect(q.deep.length).toBeGreaterThanOrEqual(3)
  })

  it('the server: `pair` beside the readings on both cards while NAMES_READINGS is on, never inside `entry`, never off, never on another card', async () => {
    for (const [n, other] of [
      [93, { n: 99, name: 'المانع' }],
      [99, { n: 93, name: 'المعطي' }],
    ] as const) {
      const r = await get(on, `/api/names/entry/${n}`)
      expect(r.pair).toEqual({ ...other, quote: PAIR_QUOTE })
      expect(r.entry).not.toHaveProperty('pair')
      expect(r.quoted).toBeTruthy()
      const o = await get(off, `/api/names/entry/${n}`)
      expect(o).not.toHaveProperty('pair')
      expect(o.entry).not.toHaveProperty('pair')
    }
    expect(await get(on, '/api/names/entry/94')).not.toHaveProperty('pair')
    // The day of المانع: the same pair on the home card.
    expect((await get(on, '/api/names/day?day=2027-01-28')).pair).toEqual({ n: 93, name: 'المعطي', quote: PAIR_QUOTE })
    // The neighbours round the order: after المحسن comes المانع, after المانع the first card.
    expect(await get(off, '/api/names/entry/99')).toMatchObject({ prev: { n: 98, name: 'المحسن' }, next: { n: 1, name: 'الصمد' } })
    expect(NAME_ENTRIES[98].name).toBe('المانع')
  })

  it('the line’s label and the way to the other card in every language of the app, {name} kept: the ten in the module, the later ones in their packs', () => {
    expect(NAME_CARD.ar.pairedBy).toBe('يقرنهما السعدي')
    const own = (lang: string) => {
      if ((BASE_LANGS as readonly string[]).includes(lang)) return NAME_CARD[lang as keyof typeof NAME_CARD]
      const pack = JSON.parse(fs.readFileSync(path.join(PACKS, `${lang}.json`), 'utf8'))
      return pack['web/src/v2/daily/names/strings-name-card.ts#NAME_CARD'] as { pairedBy: string; pairOpen: string }
    }
    for (const lang of ALL_LANGS) {
      const s = own(lang)
      expect(s.pairedBy, lang).toBeTruthy()
      expect(s.pairOpen, lang).toContain('{name}')
      if (lang !== 'en') expect(s.pairedBy, lang).not.toBe(NAME_CARD.en.pairedBy)
    }
  })
})
