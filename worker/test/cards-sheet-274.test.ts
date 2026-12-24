// Add-on 0072-add273 §4 (1.3.1's «شارك العلم», Talal's recording of 2 December 15:37):
// - the count by the language's plural rules: «١٠٠ بطاقة», not «١٠٠ بطاقات»; every finished language its own forms;
// - the sheet in <body>, never inside a page the finger turns;
// - every approved design offered at every size;
// - the name's page gives its card one data object per page.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { registerPack } from '../../web/src/i18n/pack-core'
import { countLine } from '../../web/src/v2/cards/strings'
import { PACK_LANGS, BASE_LANGS } from '../../shared/langs'

const web = (p: string) => fs.readFileSync(path.join(__dirname, '../../web', p), 'utf8')
for (const l of PACK_LANGS) registerPack(l, JSON.parse(web(`src/i18n/packs/${l}.json`)))
const ar = (n: number) => countLine('ar', n, new Intl.NumberFormat('ar-u-nu-arab').format(n))

describe('the count of cards (add-on 0072-add273 §4)', () => {
  it('Arabic: the counted noun by the last two digits', () => {
    expect(ar(1)).toBe('بطاقة واحدة')
    expect(ar(2)).toBe('بطاقتان')
    expect(ar(3)).toBe('٣ بطاقات')
    expect(ar(8)).toBe('٨ بطاقات')
    expect(ar(10)).toBe('١٠ بطاقات')
    expect(ar(11)).toBe('١١ بطاقة')
    expect(ar(16)).toBe('١٦ بطاقة')
    expect(ar(99)).toBe('٩٩ بطاقة')
    expect(ar(100)).toBe('١٠٠ بطاقة')
    expect(ar(101)).toBe('١٠١ بطاقة')
    expect(ar(103)).toBe('١٠٣ بطاقات')
    expect(ar(111)).toBe('١١١ بطاقة')
    expect(ar(200)).toBe('٢٠٠ بطاقة')
  })

  it('English and Russian: their own forms', () => {
    expect(countLine('en', 1, '1')).toBe('1 card')
    expect(countLine('en', 100, '100')).toBe('100 cards')
    expect(countLine('ru', 1, '1')).toBe('1 карточка')
    expect(countLine('ru', 3, '3')).toBe('3 карточки')
    expect(countLine('ru', 5, '5')).toBe('5 карточек')
    expect(countLine('ru', 21, '21')).toBe('21 карточка')
    expect(countLine('bs', 3, '3')).toBe('3 kartice')
    expect(countLine('de', 1, '1')).toBe('1 Karte')
  })

  it('every finished language: the number in the line, no placeholder left, each form its own language', () => {
    for (const l of [...BASE_LANGS, ...PACK_LANGS])
      for (const n of [1, 2, 3, 5, 11, 21, 100, 1_000_000]) {
        const line = countLine(l, n, `#${n}#`)
        expect(line, `${l} ${n}`).not.toMatch(/\{\w+\}/)
        if (!(l === 'ar' && n <= 2)) expect(line, `${l} ${n}`).toContain(`#${n}#`)
        if (l !== 'en') expect(line, `${l} ${n}`).not.toMatch(/\bcards?\b/)
      }
  })
})

describe('the sheet and the designs (add-on 0072-add273 §4)', () => {
  it('the cards sheet is a portal in <body>: a page turned by the finger never takes its touches', () => {
    expect(web('src/v2/cards/LazyCardsSheet.tsx')).toMatch(/return createPortal\(\s*<OnceOpened open=\{props\.open\}>[\s\S]*document\.body,?\s*\)/)
  })

  it('every approved design at every size: none filtered out, the square marks the three that do not suit it', () => {
    const s = web('src/v2/cards/CardsSheet.tsx')
    expect(s).toMatch(/const offered = STYLES\n/)
    expect(s).not.toMatch(/STYLES\.filter\(/)
    expect(s).toMatch(/if \(shape === 'square'\) for \(const st of NOT_SQUARE\) unfitStyles\.add\(st\)/)
    // never «٠ بطاقة» while the faces load
    // (add-on 0072-add276 §8: the count is of the cards kept, those left out on the whole screen not counted)
    expect(s).toMatch(/!chosen\.length \? s\.none : !pages\.length \? s\.making : final\.length \? countLine\(lang, final\.length, nf\.format\(final\.length\)\) : s\.none/)
  })

  it("the name's page gives its card one data object a page (not a new one at each render)", () => {
    const s = web('src/v2/daily/names/NamePage.tsx')
    expect(s).toMatch(/const data = useMemo\(\(\) => \(cur && !\('error' in cur\) && cur\.d \? \{ \.\.\.cur\.d, sunnah: cur\.sunnah \} : null\), \[cur\]\)/)
    expect(s).toMatch(/<NameCard mode="page" day=\{cur\.today\} parts=\{cur\.parts\} data=\{data \?\? /)
  })
})

describe('a pack made before «count» became a plural (add-on 0072-add273 §4)', () => {
  it('its one line is kept for every number, not English forms', async () => {
    const { withPacks, registerPack: reg } = await import('../../web/src/i18n/pack-core')
    const base = { en: { count: { one: '{n} card', other: '{n} cards' } } } as unknown as Parameters<typeof withPacks>[1]
    const t = withPacks<{ count: Record<string, string> }>('test#COUNT-274', base as never)
    reg('sw', { 'test#COUNT-274': { count: 'Kadi {n}' } } as never)
    expect((t as Record<string, { count: Record<string, string> }>).sw.count).toEqual({ other: 'Kadi {n}' })
  })
})
