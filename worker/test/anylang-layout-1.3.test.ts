// A world language as the interface (add-on 0072-add181 §3: «بخطها وأرقامها واتجاهها، وفحص كسر النص»): the layout
// rules of web/src/anylang/layout.ts for every language of the list, the digits and dates through digits.ts, and the
// overlay of pack-core.ts (English's tables read the world language's strings, English where it has none, and English
// again, exactly, once one of the 32 is chosen).
import { afterEach, describe, expect, it } from 'vitest'
import full from '../../shared/world-langs.json'
import type { WorldLangFull } from '../../shared/world-langs'

const WORLD_LANGS = full.langs as readonly WorldLangFull[]
import { layoutOf, rootAttrs, DRAWN_BY_UI_STACK, NO_SPACES } from '../../web/src/anylang/layout'
import { numberLocale, setWorldDigits, digitsIn } from '../../web/src/i18n/digits'
import { localizeData, registerPack, setOverlay, withPacks } from '../../web/src/i18n/pack-core'
import { anyText } from '../../web/src/anylang/overlay'
import { ANYLANG_EN, ANYLANG_TABLE_ID } from '../../web/src/anylang/strings'

afterEach(() => {
  setOverlay(null)
  setWorldDigits(null)
})

const RTL_SCRIPTS = new Set(['Arab', 'Hebr', 'Thaa', 'Nkoo', 'Syrc', 'Adlm', 'Rohg'])

describe('layout rules for every language of the list', () => {
  it('direction by the script, the system’s fonts for a script the interface stack does not draw, no-space scripts marked', () => {
    for (const w of WORLD_LANGS) {
      const l = layoutOf(w)
      expect(l.dir, w.code).toBe(RTL_SCRIPTS.has(w.script) ? 'rtl' : 'ltr')
      expect(l.systemFont, w.code).toBe(!DRAWN_BY_UI_STACK.has(w.script))
      expect(l.noSpaces, w.code).toBe(NO_SPACES.has(w.script))
      expect(l.tag, w.code).toBe(w.tag)
    }
    expect(layoutOf(WORLD_LANGS.find((w) => w.code === 'km')!)).toMatchObject({ dir: 'ltr', systemFont: true, noSpaces: true })
    expect(layoutOf(WORLD_LANGS.find((w) => w.code === 'ti')!)).toMatchObject({ dir: 'ltr', systemFont: true, noSpaces: false })
    expect(layoutOf(WORLD_LANGS.find((w) => w.code === 'sd')!)).toMatchObject({ dir: 'rtl', systemFont: false })
    expect(layoutOf(WORLD_LANGS.find((w) => w.code === 'dv')!)).toMatchObject({ dir: 'rtl', systemFont: true })
  })
  it('the root marks: none for the 32 (null layout), the script and the marks for a world language', () => {
    expect(Object.values(rootAttrs(null)).every((v) => v === null)).toBe(true)
    expect(rootAttrs(layoutOf(WORLD_LANGS.find((w) => w.code === 'km')!))).toEqual({ 'data-anylang-script': 'Khmr', 'data-anylang-font': 'system', 'data-anylang-nospace': '' })
    expect(rootAttrs(layoutOf(WORLD_LANGS.find((w) => w.code === 'to')!))).toEqual({ 'data-anylang-script': 'Latn', 'data-anylang-font': null, 'data-anylang-nospace': null })
  })
})

describe('digits and dates (digits.ts)', () => {
  it('English is English until a world language is chosen; then its tag and its own digits', () => {
    expect(numberLocale('en')).toBe('en')
    setWorldDigits({ tag: 'ne', numbering: 'deva' })
    expect(numberLocale('en')).toBe('ne-u-nu-deva')
    expect(new Intl.NumberFormat(numberLocale('en')).format(255)).toBe('२५५')
    expect(digitsIn('2:255', 'en')).toBe('२:२५५')
    setWorldDigits({ tag: 'to', numbering: 'latn' })
    expect(numberLocale('en')).toBe('to')
    expect(numberLocale('en', { ca: 'islamic-umalqura' })).toBe('to-u-ca-islamic-umalqura')
    setWorldDigits(null)
    expect(numberLocale('en')).toBe('en')
    expect(digitsIn('2:255', 'en')).toBe('2:255')
  })
  it('a tag this engine writes no dates in falls back to English’s, keeping the language’s digits', () => {
    setWorldDigits({ tag: 'zza', numbering: 'latn' })
    expect(numberLocale('en')).toBe('en')
    setWorldDigits({ tag: 'xyz', numbering: 'arabext' })
    expect(numberLocale('en')).toBe('en-u-nu-arabext')
  })
  it('the other languages are not touched by it', () => {
    setWorldDigits({ tag: 'ne', numbering: 'deva' })
    expect(numberLocale('ar')).toBe('ar-u-nu-arab')
    expect(numberLocale('fr')).toBe('fr')
  })
})

describe('the overlay (pack-core.ts)', () => {
  const T = withPacks('test/anylang#T', {
    ar: { a: 'أ', b: 'ب' },
    en: { a: 'A', b: 'B' },
    ur: { a: 'ا', b: 'ب' },
    id: { a: 'A1', b: 'B1' },
    ms: { a: 'A2', b: 'B2' },
    tr: { a: 'A3', b: 'B3' },
    fr: { a: 'A4', b: 'B4' },
    es: { a: 'A5', b: 'B5' },
    bn: { a: 'A6', b: 'B6' },
    hi: { a: 'A7', b: 'B7' },
  })
  const D = localizeData('test/anylang#D', { x: { ar: 'س', en: 'X' } })
  it('English’s tables read the world pack, English where a string has not arrived, and English again after', () => {
    expect(T.en).toEqual({ a: 'A', b: 'B' })
    registerPack('zz', { 'test/anylang#T': { a: 'ẑa' }, 'test/anylang#D': { x: 'ẑx' }, [ANYLANG_TABLE_ID]: { mark: 'ẑmark' } })
    setOverlay('zz')
    expect(T.en).toEqual({ a: 'ẑa', b: 'B' })
    expect(D.x.en).toBe('ẑx')
    expect(anyText('mark', 'en')).toBe('ẑmark')
    expect(anyText('inMyLang', 'en')).toBe(ANYLANG_EN.inMyLang)
    expect(T.fr).toEqual({ a: 'A4', b: 'B4' })
    setOverlay(null)
    expect(T.en).toEqual({ a: 'A', b: 'B' })
    expect(D.x.en).toBe('X')
    expect(anyText('mark', 'en')).toBe(ANYLANG_EN.mark)
    expect(anyText('mark', 'ar')).toBe('ترجمة آلية')
  })
  it('the same object for a language until a pack or the overlay changes (React’s memos keep their inputs)', () => {
    const a = T.en
    expect(T.en).toBe(a)
    setOverlay('zz')
    const b = T.en
    expect(b).not.toBe(a)
    expect(T.en).toBe(b)
  })
})
