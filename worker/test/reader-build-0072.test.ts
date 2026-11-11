// The new reader (add-ons 0072-add129, 0072-add130 §1, 0072-add132): the page's slots (header, bismillah, ayah lines),
// the opening pages' printed proportions, the tanween unification before the letter-for-letter match, the 1439 print's
// palettes, the iPad spread, memorisation on ts-fsrs, search by word in the Complex's text, the strings, and what the
// build may and may not carry. Pure modules only; the pages themselves in web/e2e/reader-build-0072.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { pageSlots, slotCount, fitSize, spreadOf, OPENING } = await import('../../web/src/quran/mushaf/layout')
const { fitPage: fitFromPage } = await import('../../web/src/quran/mushaf/MushafPage')
const { matchPage, unifyTanween, unifyWords } = await import('../../web/src/quran/qcf-match')
const { v4Palette, SIMPLE_KEY, SIMPLE_NIGHT, EDITIONS, setEdition, setTajweedMode, setPaper, reloadMushafPrefs, getMushafPrefs } = await import('../../web/src/quran/mushaf/editions')
const hifz = await import('../../web/src/quran/mushaf/hifz-store')
const { letters, searchWords } = await import('../../web/src/quran/mushaf/search')
const { MUSHAF, MORE } = await import('../../web/src/quran/mushaf/strings')
const { NASHR, ABOUT, EDITION_FONTS } = await import('../../scripts/qf/mushaf-assets.mjs')

type W = { s: number; a: number; p: number; t: string; c: string; l: number; u: string | null; q: string | null }
const w = (s: number, a: number, p: number, l: number, t = 'word'): W => ({ s, a, p, t, c: String.fromCodePoint(0xfb51 + p), l, u: `u${a}.${p}`, q: `q${a}.${p}` })
/** An ayah of `n` words and its end mark, on line `l`. */
const ayah = (s: number, a: number, n: number, l: number) => [...Array.from({ length: n }, (_, i) => w(s, a, i + 1, l)), w(s, a, n + 1, l, 'end')]

describe('the page\'s slots (add129 §7, add132 §4)', () => {
  it('pages 1 and 2 have eight slots, every other page fifteen', () => {
    expect([1, 2, 3, 50, 604].map(slotCount)).toEqual([8, 8, 15, 15, 15])
  })
  it('al-Fatiha (page 1): its header on the line before its first ayah, and no bismillah of its own', () => {
    const words = [1, 2, 3, 4, 5, 6, 7].flatMap((a) => ayah(1, a, 3, a + 1))
    const s = pageSlots(1, words)
    expect(s[0]).toEqual({ line: 1, kind: 'header', sura: 1 })
    expect(s.slice(1).every((x) => x.kind === 'ayat')).toBe(true)
    expect(s.some((x) => x.kind === 'bismillah')).toBe(false)
  })
  it('a sura starting on line 3 (al Imran, page 50): header on 1, bismillah on 2', () => {
    const words = Array.from({ length: 13 }, (_, i) => ayah(3, i + 1, 4, i + 3)).flat()
    const s = pageSlots(50, words)
    expect(s.slice(0, 3).map((x) => x.kind)).toEqual(['header', 'bismillah', 'ayat'])
    expect(s.filter((x) => x.kind === 'ayat')).toHaveLength(13)
  })
  it('al-Tawba: a header and no bismillah', () => {
    const words = [...ayah(8, 75, 6, 1), ...Array.from({ length: 13 }, (_, i) => ayah(9, i + 1, 4, i + 3)).flat()]
    const s = pageSlots(187, words, undefined, (x) => (x === 8 ? 75 : 129))
    expect(s[1]).toEqual({ line: 2, kind: 'header', sura: 9 })
    expect(s.some((x) => x.kind === 'bismillah')).toBe(false)
  })
  it('a page that ends its sura with two empty lines: the next sura\'s header and bismillah at its foot', () => {
    const words = Array.from({ length: 13 }, (_, i) => ayah(54, 43 + i, 3, i + 1)).flat()
    const s = pageSlots(530, words, undefined, (x) => (x === 54 ? 55 : 78))
    expect(s.slice(13).map((x) => x)).toEqual([
      { line: 14, kind: 'header', sura: 55 },
      { line: 15, kind: 'bismillah', sura: 55 },
    ])
  })
  it('a page whose last ayah does not end its sura keeps its empty foot empty', () => {
    const words = Array.from({ length: 14 }, (_, i) => ayah(2, 10 + i, 3, i + 1)).flat()
    const s = pageSlots(4, words, undefined, () => 286)
    expect(s[14]).toEqual({ line: 15, kind: 'empty' })
  })
  it('a line much shorter than the widest is centred, not stretched', () => {
    const words = [...ayah(2, 1, 6, 1), ...ayah(2, 2, 1, 2)]
    const widths = new Map([
      [1, 900],
      [2, 300],
    ])
    const s = pageSlots(3, words, widths)
    expect(s[0]).toMatchObject({ kind: 'ayat', short: false })
    expect(s[1]).toMatchObject({ kind: 'ayat', short: true })
  })
})

describe('the fit: the ayah the largest text, no two lines touching', () => {
  const m = (words: W[], wd = 60, a = 70, d = 40) => new Map(words.map((x) => [x, { w: wd, a, d }]))
  it('a regular page: fifteen equal lines in the body, the widest at 0.97 of the measure, ≥ 3 px between inks', () => {
    const words = Array.from({ length: 15 }, (_, i) => ayah(3, i + 1, 9, i + 1)).flat()
    const slots = pageSlots(50, words)
    const f = fitFromPage(50, slots, m(words), 390, 760, true)
    expect(f.pitch).toBeCloseTo((760 - 48) / 15, 1)
    // 10 glyphs of 60 at 100 px: 600; 0.97 × 366 = 355 → 59.2 px, capped by the ink rule (pitch − 3) × 100 / 110.
    expect(f.size).toBeLessThanOrEqual(((f.pitch - 3) * 100) / 110 + 0.1)
    expect(f.opening).toBe(false)
  })
  it('the opening pages: the header at the measure, the lines at the printed pitch for its scale, the block centred', () => {
    const words = [1, 2, 3, 4, 5, 6, 7].flatMap((a) => ayah(1, a, 6, a + 1))
    const slots = pageSlots(1, words)
    const f = fitFromPage(1, slots, m(words, 120, 30, 20), 390, 796, true)
    const k = (0.97 * 366) / OPENING.hw
    expect(f.hw).toBe(Math.round(OPENING.hw * k))
    expect(f.pitch).toBeCloseTo(OPENING.pitch * k, 1)
    expect(f.top).toBeGreaterThan(100)
    expect(f.opening).toBe(true)
  })
  it('layout.fitPage is the page\'s fit width rule', () => {
    expect(fitSize([500, 1000], 366, 0.97)).toBeCloseTo(35.5, 1)
  })
})

describe('the letter-for-letter match, after the one approved unification (add123 §1)', () => {
  it('QF\'s open tanween is the Complex\'s, and nothing else changes', () => {
    expect(unifyTanween('مُّبِينٞ'.replace('ٞ', 'ٗ'))).toBe('مُّبِينٞ'.replace('ٞ', 'ࣰ'))
    expect(unifyTanween('aٞbٖ')).toBe('aࣱbࣲ')
    expect(unifyTanween('ٱلۡكِتَٰبُ')).toBe('ٱلۡكِتَٰبُ')
    expect(unifyTanween(null)).toBeNull()
  })
  it('a page differing only in the tanween\'s code points matches once unified, and not before', () => {
    const complex = ['\u0647\u062F\u0649\u08F1', '\u0644\u0644\u0645\u062A\u0642\u064A\u0646']
    const words = [
      { s: 2, a: 2, p: 1, t: 'word', c: 'x', l: 3, u: null, q: '\u0647\u062F\u0649\u065E' },
      { s: 2, a: 2, p: 2, t: 'word', c: 'y', l: 3, u: null, q: complex[1] },
      { s: 2, a: 2, p: 3, t: 'end', c: 'z', l: 3, u: '\u0662', q: '\u0662' },
    ]
    expect(matchPage(words, () => complex).ok).toBe(false)
    expect(matchPage(unifyWords(words), () => complex).ok).toBe(true)
    // A letter of difference still fails.
    expect(matchPage(unifyWords([{ ...words[0], q: '\u0647\u062F\u064A\u065E' }, ...words.slice(1)]), () => complex).ok).toBe(false)
  })
})

describe('the prints and their palettes (add129 §1, §5)', () => {
  it('three prints, 1439 first, only 1439 coloured; V4 takes V2\'s codes; the text view until a print is downloaded and chosen', () => {
    expect(EDITIONS.map((e) => [e.key, e.codes, e.tajweed, e.header])).toEqual([
      ['v4', 'v2', true, 'nashr'],
      ['v2', 'v2', false, 'name'],
      ['v1', 'v1', false, 'name'],
    ])
    expect(getMushafPrefs()).toEqual({ edition: 'text', tajweed: 'off', paper: 'cream', qcfText: false })
  })
  it('the palettes are the font\'s own: 3/4/5 plain and 0/1/2 coloured by paper; the simplified overrides only', () => {
    expect(v4Palette('off', 'cream')).toEqual({ base: 3, override: '14 transparent' })
    expect(v4Palette('off', 'night')).toEqual({ base: 4, override: '14 transparent' })
    expect(v4Palette('marifa', 'sepia')).toEqual({ base: 2 })
    const s = v4Palette('simple', 'white')
    expect(s.base).toBe(0)
    expect(s.override).toContain(`3 ${SIMPLE_KEY[0].color}`)
    expect(v4Palette('simple', 'night').override).toContain(`6 ${SIMPLE_NIGHT[1]}`)
  })
  it('the simplified key\'s colours reach 4.5 on their paper', () => {
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    }
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
      return (x + 0.05) / (y + 0.05)
    }
    for (const paper of ['#ffffff', '#f6f4ef', '#f4ecd8']) for (const k of SIMPLE_KEY) expect(ratio(k.color, paper), `${k.color} on ${paper}`).toBeGreaterThanOrEqual(4.5)
    for (const c of SIMPLE_NIGHT) expect(ratio(c, '#16130f'), c).toBeGreaterThanOrEqual(4.5)
    // The head line and the page number: the reader's muted ink on every paper.
    for (const [ink, paper] of [['#5e564a', '#ffffff'], ['#5e564a', '#f6f4ef'], ['#5a4c37', '#f4ecd8'], ['#b9ae9c', '#16130f']]) expect(ratio(ink, paper), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5)
  })
  it('the choices are kept with the reader\'s preferences', () => {
    setEdition('v1')
    setTajweedMode('simple')
    setPaper('night')
    const saved = JSON.parse(localStorage.getItem('imuslim.reader.v1')!)
    expect(saved).toMatchObject({ edition: 'v1', tajweedMode: 'simple', paper: 'night' })
    reloadMushafPrefs()
    expect(getMushafPrefs()).toEqual({ edition: 'v1', tajweed: 'simple', paper: 'night', qcfText: false })
    setEdition('v4')
    setTajweedMode('off')
    setPaper('cream')
  })
})

describe('the iPad spread (add130 §1.5): the mushaf opens from the right, the odd page on the right', () => {
  it('pairs (1, 2), (49, 50), (603, 604)', () => {
    expect(spreadOf(1)).toEqual([1, 2])
    expect(spreadOf(2)).toEqual([1, 2])
    expect(spreadOf(50)).toEqual([49, 50])
    expect(spreadOf(604)).toEqual([603, 604])
  })
})

describe('memorisation on ts-fsrs (add130 §1.1)', () => {
  it('the four answers come back in order: again soonest, easy latest; an answer puts the page in the plan', () => {
    const now = new Date('2026-11-04T08:00:00Z')
    const p = hifz.preview(50, now)
    const [again, hard, good, easy] = hifz.GRADES.map((g) => p[g].getTime())
    expect(again).toBeLessThanOrEqual(hard)
    expect(hard).toBeLessThanOrEqual(good)
    expect(good).toBeLessThan(easy)
    expect(hifz.isInPlan(50)).toBe(false)
    const due = hifz.rate(50, hifz.GRADES[2], now)
    expect(due.getTime()).toBe(good)
    expect(hifz.isInPlan(50)).toBe(true)
    // since 1.3 the cards are kept one key a juz, for iCloud (add-on 0072-add163 §٢.8; worker/test/wird-0072.test.ts)
    expect(JSON.parse(localStorage.getItem('imuslim.hifz.j03.v1')!).cards['50']).toBeTruthy()
  })
  it('the plan: due first; the due line shows on the day, hidden for that day with a tap; removing leaves nothing', () => {
    const now = new Date('2026-11-04T08:00:00Z')
    hifz.rate(3, hifz.GRADES[0], now)
    const later = new Date('2026-12-30T08:00:00Z')
    const plan = hifz.plan(later)
    expect(plan.due.map((x) => x.page).sort()).toEqual([3, 50])
    expect(hifz.dueLine(later)?.page).toBeDefined()
    hifz.dismissDueLine(later)
    expect(hifz.dueLine(later)).toBeNull()
    hifz.removeFromPlan(3)
    hifz.removeFromPlan(50)
    expect(hifz.plan(later)).toEqual({ due: [], later: [] })
  })
  it('ts-fsrs is the exact version reviewed (5.4.2, MIT), no algorithm of ours', () => {
    const pkg = JSON.parse(read('web/package.json')) as { dependencies: Record<string, string> }
    expect(pkg.dependencies['ts-fsrs']).toBe('5.4.2')
    expect(read('web/node_modules/ts-fsrs/LICENSE')).toMatch(/MIT License/)
    expect(read('web/src/quran/mushaf/hifz-store.ts')).toContain("from 'ts-fsrs'")
  })
})

describe('search by word, in the Complex\'s Hafs text (add130 §1.6)', () => {
  it('everyday spelling finds the Uthmani word: alifs, marks and hamza seats aside', () => {
    expect(letters('ٱلۡكِتَٰبُ')).toBe(letters('الكتاب'))
    expect(letters('ٱلۡقُرۡءَانَ')).toBe(letters('القرآن'))
    expect(letters('يَٰٓأَيُّهَا')).toBe(letters('يا أيها'.replace(' ', '')))
    expect(letters('رَحۡمَةٗ')).toBe(letters('رحمه'))
  })
  it('each hit is the ayah and its words (1-based), with the page; the count is of words', () => {
    const data = {
      suras: [
        { sura: 1, title: null, ayat: [{ aya: 1, words: ['بِسۡمِ', 'ٱللَّهِ'] }] },
        { sura: 2, title: null, ayat: [{ aya: 1, words: ['الٓمٓ'] }, { aya: 2, words: ['ذَٰلِكَ', 'ٱلۡكِتَٰبُ', 'لَا'] }] },
      ],
    } as never
    const r = searchWords(data, 'الكتاب')
    expect(r.total).toBe(1)
    expect(r.hits).toEqual([{ sura: 2, aya: 2, page: 2, words: [2] }])
    expect(searchWords(data, 'ك').hits).toEqual([])
  })
})

describe('the strings: ten languages, nothing Latin inside the Arabic', () => {
  it('every key in every language, none empty', () => {
    for (const table of [MUSHAF, MORE]) {
      const keys = Object.keys(table.ar)
      for (const lang of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) for (const k of keys) expect((table[lang] as Record<string, string>)[k], `${lang}.${k}`).toBeTruthy()
    }
  })
  it('the Arabic has no Latin letter', () => {
    for (const table of [MUSHAF, MORE]) for (const [k, v] of Object.entries(table.ar)) expect(/[A-Za-z]/.test(v.replace(/\{\w+\}/g, '')), k).toBe(false)
  })
})

describe('what the build carries', () => {
  it('the page fonts and the Complex\'s materials stay out of git (a public repository)', () => {
    const gi = read('web/.gitignore')
    expect(gi).toMatch(/^public\/qcf\/$/m)
    expect(gi).toMatch(/^public\/mushaf\/$/m)
  })
  it('the assets script takes QF\'s documented URLs, the program\'s two files by hash, and the «هذا المصحف الكريم» pages', () => {
    expect(EDITION_FONTS.v1.url(5)).toBe('https://verses.quran.foundation/fonts/quran/hafs/v1/woff2/p5.woff2')
    expect(EDITION_FONTS.v4.url(50)).toBe('https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p50.woff2')
    expect(Object.keys(NASHR)).toEqual(['hafs-souraframe.png', 'QCF4_QBSML.ttf'])
    expect(ABOUT.hafs).toEqual({ pdf: 'standard39-2.pdf', from: 608, to: 612 })
    expect(Object.keys(ABOUT)).not.toContain('bazzi')
  })
  it('no machine voice reads the Quran: the page\'s words are hidden from the screen reader; the ayah is its end mark', () => {
    const src = read('web/src/quran/mushaf/MushafPage.tsx')
    expect(src).toContain("{ 'aria-hidden': true }")
    expect(src).toContain('aria-label={ayahLabel(w.s, w.a)}')
    expect(src).not.toMatch(/speechSynthesis|speak\(/)
  })
  it('nothing of ours is drawn on the page: no frame, ornament or header of our own', () => {
    const src = read('web/src/quran/mushaf/MushafPage.tsx')
    expect(src).not.toMatch(/SuraHead|Ornaments'.*SuraHead|<svg/)
    // The 1439 header is the Complex's own frame, now read from the 1439 package (Talal, 5 Nov 2026).
    expect(src).toContain("useFrameUrl(e.header === 'nashr' && hasHeader)")
    expect(read('web/src/quran/mushaf/pages.ts')).toContain("extraBytes('v4', FRAME_PATH)")
  })
})
