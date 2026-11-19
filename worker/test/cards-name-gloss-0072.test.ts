// The «هو الله» share cards outside Arabic (the coordinator's item after add-on 0072-add204, on add-on 0072-add177 §3د):
// under the name its pronunciation (on the cover, in the title's place under the name) and its short meaning (the set's
// first card, its pronunciation over it) in the reader's language, from the reviewed rows of data/names-i18n as the
// name's card shows them (NameGloss), «ترجمة آلية» on our meanings, a human one credited to its book; Arabic as before.
// And a script written without spaces (Thai) broken between its own words on a card's line.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { nameDeck, type NameDeckData } from '../../web/src/v2/cards/decks'
import { glossOf, type NamesI18nFile } from '../../web/src/v2/daily/names/name-i18n'
import { wrapText } from '../../web/src/v2/cards/draw'
import { sepOf } from '../../web/src/v2/daily/arabic-marks'

const ROOT = path.resolve(import.meta.dirname, '../..')
const file = (lang: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-i18n', `${lang}.json`), 'utf8')) as NamesI18nFile
const name = 'الوكيل'
const data: NameDeckData = { entry: { n: 0, name, ayah: null, hadith: null, meaningAyah: null, duas: [], quranOnly: false, tafsirOf: null }, count: 99, meaning: [], salaf: [] }

describe('the name gloss on the share cards', () => {
  it('Arabic: the set as before, no gloss even when one is given', () => {
    const g = glossOf(file('en'), 'en', name)!
    const d = nameDeck(data, [], 'ar', true, { ...g, mark: 'ترجمة آلية' })
    expect(d.title).toBe(`اسم الله ${name}`)
    expect(d.sections.some((s) => s.id === 'gloss')).toBe(false)
    expect(d.shamsaName).toBe(name)
  })
  for (const lang of ['en', 'ur', 'th'])
    it(`${lang}: the pronunciation under the name on the cover, the meaning first with its mark`, () => {
      const g = glossOf(file(lang), lang, name)
      expect(g, lang).not.toBeNull()
      const d = nameDeck(data, [], lang, true, { ...g!, mark: 'MT' })
      expect(d.shamsaName).toBe(name)
      expect(d.title).toBe(g!.pron)
      const s = d.sections[0]
      expect(s.id).toBe('gloss')
      expect(s.heading).toBe(g!.pron)
      const b = s.blocks[0]
      expect(b.kind).toBe('explain')
      if (b.kind !== 'explain') return
      expect(b.text).toBe(g!.meaning)
      expect(b.lang).toBe(lang)
      expect(b.dir).toBe(lang === 'ur' ? 'rtl' : 'ltr')
      expect(b.note).toBe(g!.machine ? 'MT' : undefined)
    })
  it('a human meaning credited to its book, never marked machine', () => {
    const d = nameDeck(data, [], 'en', true, { tag: 'en', arabicScript: false, pron: 'Al-Wakīl', meaning: 'A meaning.', machine: false, human: { book: 'A book', translator: 'A translator', url: 'https://example.org' }, mark: 'MT' })
    const b = d.sections[0].blocks[0]
    expect(b.kind).toBe('explain')
    if (b.kind !== 'explain') return
    expect(b.note).toBe(['A book', 'A translator'].join(sepOf('en')))
  })
  it('no gloss (nothing reviewed): the set as before', () => {
    const d = nameDeck(data, [], 'en', true, null)
    expect(d.title).toBe(`اسم الله ${name}`)
    expect(d.sections.some((s) => s.id === 'gloss')).toBe(false)
  })
})

describe('a script written without spaces on a card line', () => {
  // a measure of 10 px a letter: Thai's meaning of 90 letters at a line of 300 px
  const ctx = { font: '10px x', direction: 'ltr', measureText: (t: string) => ({ width: [...t].length * 10 }) } as unknown as CanvasRenderingContext2D
  it('Thai broken between its own words, every line within the width, nothing lost', () => {
    const t = glossOf(file('th'), 'th', name)!.meaning!
    const lines = wrapText(ctx, t, 300)
    expect(lines.length).toBeGreaterThan(2)
    for (const l of lines) expect([...l].length * 10, l).toBeLessThanOrEqual(300)
    expect(lines.join('').replace(/\s/g, '')).toBe(t.replace(/\s/g, ''))
  })
  it('a spaced script as before', () => {
    expect(wrapText(ctx, 'one two three four', 90)).toEqual(['one two', 'three', 'four'])
  })
})
