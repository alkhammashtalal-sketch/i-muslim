// Add-on 0072-add247 §3: the stars' Arab and Muslim heritage (web/src/v2/home/sky/heritage/). Every line has its book,
// its printed page and the scan's leaf (nothing from memory); no astrology, no omen, nothing that ties rain to a star;
// wherever a line names the Moon's stations or a season, the hadith on the anwa' (HadeethEnc 65010) follows, its words
// as our data holds them; no god's or myth figure's name; Arabic alone in Arabic, English alone in English, both under
// add241's line elsewhere.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { catalog, type Names } from '../../web/src/v2/home/sky/engine/load'
import { MYTH_AR, MYTH_IAU, OMEN_NAME, planetCard, starCard } from '../../web/src/v2/home/sky/info'
import { LANG_REGISTRY } from '../../shared/langs'
import { HERITAGE_HIPS } from '../../web/src/v2/home/sky/heritage/heritage-hips'
import { FORBIDDEN_AR, FORBIDDEN_EN, hadithField, HERITAGE, HERITAGE_TEXT, heritageMailSubject, heritageOf, heritageView, KIND_ORDER, needsAnwaNote, pagesText, scanPage, type HeritageItem } from '../../web/src/v2/home/sky/heritage/heritage'

const ROOT = path.resolve(import.meta.dirname, '../..')
const SKY = path.join(ROOT, 'web/public/sky')
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(SKY, f), 'utf8'))
const ar2 = read('names-ar.json')
const names: Names = { ...read('names.json'), ar2 }
const cons = read('constellations.json')
const stars = catalog(read('stars.json'))
const src = { stars: '', names: names.source, cons: '' }

const entries = Object.entries(HERITAGE.stars)
const allItems: [string, HeritageItem][] = [...entries.flatMap(([hip, s]) => s.items.map((x) => [hip, x] as [string, HeritageItem])), ...HERITAGE.about.map((x) => ['about', x] as [string, HeritageItem])]
// the myth constellations' names (consMyth '*'), in Arabic and Latin, and the gods' names the sky already keeps out
const mythCons: string[] = ar2.consMyth['*']
const MYTH_WORDS = [...MYTH_IAU, ...MYTH_AR, ...mythCons.map((a) => ar2.constellations[a].ar as string), ...mythCons.map((a) => (cons.names[a]?.en ?? '') as string).filter(Boolean), 'Orion', 'Perseus', 'Andromeda', 'Hercules', 'Pegasus', 'Cassiopeia', 'Cepheus', 'Eridanus']

describe('every heritage line has its source and page', () => {
  it('twenty named stars, each with at least one line', () => {
    expect(entries.length).toBe(20)
    for (const [hip, s] of entries) expect(s.items.length, hip).toBeGreaterThan(0)
  })
  it('a known source, printed pages, the scan leaf of each page, and the words as printed', () => {
    for (const [hip, x] of allItems) {
      const at = `${hip} ${x.kind} ${x.en.slice(0, 30)}`
      expect(HERITAGE.sources[x.source], at).toBeTruthy()
      expect(x.pages.length, at).toBeGreaterThan(0)
      expect(x.leaves.length, at).toBe(x.pages.length)
      for (const p of [...x.pages, ...x.leaves]) expect(Number.isInteger(p) && p > 0, at).toBe(true)
      // the scan's leaves run past the printed pages (the plates and the front matter): never the same number
      for (let k = 0; k < x.pages.length; k++) expect(x.leaves[k] > x.pages[k], at).toBe(true)
      expect(x.quote.trim().length, at).toBeGreaterThan(10)
      expect(KIND_ORDER).toContain(x.kind)
    }
  })
  it('the source is the Hyderabad edition, with its scan', () => {
    const s = HERITAGE.sources.sufi1954
    expect(s.ar).toContain('صور الكواكب الثمانية والأربعين')
    expect(s.ar).toContain('دائرة المعارف العثمانية')
    expect(s.ar).toContain('١٩٥٤')
    expect(s.en).toContain('1954')
    expect(s.scan).toBe('https://archive.org/details/AAlexandrina-046441')
    expect(scanPage(s, 245)).toBe('https://archive.org/details/AAlexandrina-046441/page/n245/mode/1up')
  })
  it('the pages as the reader reads them', () => {
    expect(pagesText([154], 'ar')).toBe('ص ١٥٤')
    expect(pagesText([6, 7], 'ar')).toBe('ص ٦–٧')
    expect(pagesText([154, 92], 'ar')).toBe('ص ١٥٤، ٩٢')
    expect(pagesText([154], 'en')).toBe('p. 154')
    expect(pagesText([6, 7], 'fr')).toBe('pp. 6–7')
  })
})

describe('the Sharia caution', () => {
  it('no astrology, no omen and no rain in any heritage line, Arabic or English', () => {
    for (const [hip, x] of allItems) {
      expect(FORBIDDEN_AR.test(x.ar), `${hip} ${x.ar}`).toBe(false)
      expect(FORBIDDEN_EN.test(x.en), `${hip} ${x.en}`).toBe(false)
      expect(OMEN_NAME.test(x.ar), `${hip} ${x.ar}`).toBe(false)
    }
  })
  it('the forbidden words are caught', () => {
    expect(FORBIDDEN_AR.test('مطرنا بنوء كذا')).toBe(true)
    expect(FORBIDDEN_AR.test('قال المنجمون')).toBe(true)
    expect(FORBIDDEN_AR.test('من سعود النجوم')).toBe(true)
    expect(FORBIDDEN_EN.test('it brings rain')).toBe(true)
    expect(FORBIDDEN_EN.test('in astrology')).toBe(true)
  })
  it('a line that names the Moon’s stations or a season carries the hadith note', () => {
    for (const [hip, x] of allItems) {
      const seasonal = x.kind === 'season' || /منازل القمر|المنزل|الحرّ|البرد|المواسم/.test(x.ar)
      expect(!!x.anwa, `${hip} ${x.ar}`).toBe(seasonal)
    }
    expect(needsAnwaNote(heritageOf(57632))).toBe(true)
    expect(needsAnwaNote(heritageOf(11767))).toBe(false)
  })
  it('the hadith is HadeethEnc 65010, agreed upon and authentic, its words as our data holds them', () => {
    const h = HERITAGE.hadith
    expect(h.id).toBe('65010')
    expect(h.attribution.ar).toBe('متفق عليه')
    expect(h.attribution.en).toBe('Agreed upon')
    expect(h.grade.ar).toBe('صحيح')
    expect(h.grade.en).toBe('Authentic')
    // HadeethEnc's own attribution, grade and version in every built language (never translated by us)
    const built = LANG_REGISTRY.filter((e) => e.status === 'built').map((e) => e.code)
    for (const f of ['attribution', 'grade', 'version'] as const) expect(Object.keys(h[f]).sort(), f).toEqual([...built].sort())
    // the card's line: the reader's language as HadeethEnc writes it, Arabic in Arabic, English in English
    expect(hadithField(h.attribution, 'fr', heritageView('fr'))).toBe(h.attribution.fr)
    expect(hadithField(h.grade, 'ar', heritageView('ar'))).toBe('صحيح')
    expect(hadithField(h.grade, 'en', heritageView('en'))).toBe('Authentic')
    expect(h.ar).toContain('مُطِرْنَا بِفَضْلِ اللهِ وَرَحْمَتِهِ')
    expect(h.ar).toContain('بِنَوْءِ كَذَا وَكَذَا')
    const file = path.join(ROOT, 'data/processed/hadith.jsonl')
    if (!fs.existsSync(file)) return // data/processed is outside git; checked where it is present
    const rows = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.includes('"65010"')).map((l) => JSON.parse(l))
    expect(rows.find((r) => r.id === '65010' && r.lang === 'ar').hadeeth).toBe(h.ar)
    expect(rows.find((r) => r.id === '65010' && r.lang === 'en').hadeeth).toBe(h.en)
    for (const [lang, v] of Object.entries(h.attribution)) {
      const r = rows.find((x) => x.id === '65010' && x.lang === lang)
      expect([v, h.grade[lang as 'ar'], h.version[lang as 'ar']], lang).toEqual([r.attribution, r.grade, r.version])
    }
  })
  it('no god’s or myth figure’s name in any heritage line', () => {
    // whole words, the vowel marks set aside («ران» is a god's name, not the end of «الدبران»)
    const bare = (s: string) => s.replace(/[ً-ْٰ]/g, '')
    const word = (w: string, s: string) => new RegExp(`(^|[^\\u0621-\\u064A])${w}([^\\u0621-\\u064A]|$)`).test(bare(s))
    for (const [hip, x] of allItems) for (const w of MYTH_WORDS) {
      expect(word(w, x.ar), `${hip} «${w}» in ${x.ar}`).toBe(false)
      expect(new RegExp(`\\b${w}\\b`).test(x.en) && /^[A-Za-z ]+$/.test(w), `${hip} «${w}» in ${x.en}`).toBe(false)
    }
  })
})

describe('the stars and the card', () => {
  it('every entry is a named star of the sky, its IAU name as the data says, never an omen’s', () => {
    for (const [hip, s] of entries) {
      const nm = names.names[hip]
      expect(nm, hip).toBeTruthy()
      expect(nm.iau, hip).toBe(s.star)
      expect(nm.ar.length, hip).toBeGreaterThan(0)
      expect(OMEN_NAME.test(nm.ar), hip).toBe(false)
    }
  })
  it('no Latin letter inside the Arabic, and the English is English', () => {
    for (const [hip, x] of allItems) {
      expect(/[A-Za-z]/.test(x.ar), `${hip} ${x.ar}`).toBe(false)
      expect(/[؀-ۿ]/.test(x.en), `${hip} ${x.en}`).toBe(false)
    }
  })
  it('the star card carries the heritage of a star the book speaks of, and of no other', () => {
    const at = (hip: number) => stars.hip.indexOf(hip)
    for (const lang of ['ar', 'en', 'fr', 'ur'] as const) {
      expect(starCard(stars, at(21421), names, cons, src, lang).heritage).toEqual({ hip: 21421, lang })
      expect(starCard(stars, at(62434), names, cons, src, lang).heritage).toBeUndefined()
    }
    expect(planetCard({ id: 'mars', az: 120, alt: 30, mag: 1 } as Parameters<typeof planetCard>[0], 'ar').heritage).toBeUndefined()
    for (const [hip] of entries) expect(at(Number(hip)), hip).toBeGreaterThanOrEqual(0)
  })
  it('Arabic alone in Arabic, English alone in English, both under add241’s line elsewhere', () => {
    expect(heritageView('ar')).toEqual({ ar: true, en: false, pending: false })
    expect(heritageView('en')).toEqual({ ar: false, en: true, pending: false })
    expect(heritageView('fr')).toEqual({ ar: true, en: true, pending: true })
    expect(heritageView('ur')).toEqual({ ar: true, en: true, pending: true })
    expect(heritageMailSubject('fr', 21421)).toBe('Muslim · fr · star-heritage · HIP 21421')
  })
  it('the labels in Arabic and English, with the same keys, and in the strings file for the translators', () => {
    expect(Object.keys(HERITAGE_TEXT.ar)).toEqual(Object.keys(HERITAGE_TEXT.en))
    expect(Object.keys(HERITAGE_TEXT.ar.kinds)).toEqual(KIND_ORDER)
    for (const v of [...Object.values(HERITAGE_TEXT.ar.kinds), HERITAGE_TEXT.ar.title, HERITAGE_TEXT.ar.anwaTitle]) expect(/[A-Za-z]/.test(v)).toBe(false)
    const card = fs.readFileSync(path.join(ROOT, 'web/src/v2/home/sky/SkyCard.tsx'), 'utf8')
    expect(card.match(/<StarHeritage hip=\{card\.heritage\.hip\} lang=\{card\.heritage\.lang\} \/>/g)?.length).toBe(2)
    // the heritage loads only when a card shows it: lazy in the card, and the card's rules read only the list of stars
    expect(card).toContain("lazy(() => import('./heritage/StarHeritage')")
    expect(card).not.toMatch(/^import .*heritage\/StarHeritage/m)
    const info = fs.readFileSync(path.join(ROOT, 'web/src/v2/home/sky/info.ts'), 'utf8')
    expect(info).not.toMatch(/heritage\/heritage'|stars-heritage\.json/)
  })
  it('the card’s list of stars is the data’s', () => {
    expect([...HERITAGE_HIPS].map(String).sort()).toEqual(Object.keys(HERITAGE.stars).sort())
  })
})
