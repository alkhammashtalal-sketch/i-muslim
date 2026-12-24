// Search by root (add-on 0072-add144 §2): the root key, the places' encoding, matching a source's words to the
// Complex's Hafs words (never forced), the corpus's file read, the two sources compared (agree, differ shown with both
// roots, a written decision, one source only, a count that differs), the search itself, its strings, the registry row
// and what the build carries. Since add-on 0072-add147 §2 the data is built from QUL alone while the corpus's file is
// not here: QUL's row, its line under the results, and the ayat whose words are split differently (`gaps`). Pure modules
// and small made-up inputs only; the page in web/e2e/roots-0072-add144.spec.ts.
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import registry from '../../data/sources.json'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { rootKey, rootLabel, encodePlaces, decodePlaces, placeOf, ayahOfPlace, wordOfPlace, matchWords } = await import('../../web/src/quran/mushaf/roots')
const { letters } = await import('../../web/src/quran/mushaf/letters')
const { searchRoot, searchWords } = await import('../../web/src/quran/mushaf/search')
const { ROOTS } = await import('../../web/src/quran/mushaf/root-strings')
const build = await import('../../scripts/ingest/roots-build.mjs')

const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const

// A made-up mushaf of two suras (the Complex's file has the same shape).
const MUSHAF = {
  suras: [
    { sura: 1, title: null, ayat: [{ aya: 1, words: ['بِسۡمِ', 'ٱللَّهِ', 'ٱلرَّحۡمَٰنِ', 'ٱلرَّحِيمِ'] }] },
    {
      sura: 2,
      title: null,
      ayat: [
        { aya: 1, words: ['الٓمٓ'] },
        { aya: 2, words: ['ذَٰلِكَ', 'ٱلۡكِتَٰبُ', 'لَا', 'رَيۡبَۛ', 'فِيهِۛ'] },
        { aya: 3, words: ['وَرَحۡمَةٞ', 'يَبۡنَؤُمَّ'] },
      ],
    },
  ],
}
const w = (form: string, root: string | null = null) => ({ form, root })

describe('the root key and its label', () => {
  it('spaces, marks and the hamza\'s seat do not matter: «ر ح م», «رحم» and «رَحِمَ» are one root', () => {
    expect(rootKey('ر ح م')).toBe('رحم')
    expect(rootKey('رَحِمَ')).toBe('رحم')
    expect(rootKey('قرأ')).toBe(rootKey('ق ر ا'))
    expect(rootKey('أمن')).toBe(rootKey('ا م ن'))
    expect(rootKey('سأل')).toBe('سال')
    expect(rootKey('هدى')).toBe('هدي')
    expect(rootLabel('رحم')).toBe('ر ح م')
  })
})

describe('the places and their encoding', () => {
  it('a place is the ayah\'s order and the word\'s number; the list is sorted, each once, and comes back the same', () => {
    const p = placeOf(6235, 128)
    expect([ayahOfPlace(p), wordOfPlace(p)]).toEqual([6235, 128])
    const places = [placeOf(5, 3), placeOf(0, 1), placeOf(5, 3), placeOf(6235, 1), placeOf(1, 12)]
    const enc = encodePlaces(places)
    expect(enc).toMatch(/^[0-9a-z,]+$/)
    expect(decodePlaces(enc)).toEqual([placeOf(0, 1), placeOf(1, 12), placeOf(5, 3), placeOf(6235, 1)])
    expect(decodePlaces('')).toEqual([])
  })
})

describe('a source\'s words matched to the Complex\'s (never forced)', () => {
  it('the same count: word for word, and the places whose letters differ are listed', () => {
    const m = matchWords(['ذَٰلِكَ', 'ٱلۡكِتَٰبُ'], ['ذَٰلِكَ', 'ٱلۡكِتَٰبِ'], letters)
    expect(m.sameCount).toBe(true)
    expect([...m.map]).toEqual([
      [1, 1],
      [2, 2],
    ])
    expect(m.unequal).toEqual([])
    expect(matchWords(['يَبۡنَؤُمَّ'], ['قَالَ'], letters).unequal).toEqual([1])
  })
  it('another count: only words with the same letters, in order; the rest is left unmatched', () => {
    // One word of ours written as two by the other source: neither of the two is given our word.
    const m = matchWords(['وَرَحۡمَةٞ', 'يَبۡنَؤُمَّ', 'لَا'], ['وَرَحۡمَةٞ', 'يَبۡنَؤُ', 'مَّ', 'لَا'], letters)
    expect(m.sameCount).toBe(false)
    expect([...m.map]).toEqual([
      [1, 1],
      [3, 4],
    ])
    expect(m.unmatched).toEqual([2])
  })
})

describe('the corpus\'s file (its documented format: LOCATION, FORM, TAG, FEATURES)', () => {
  const HEAD = ['#  Quranic Arabic Corpus (Version 0.4)', '#  Copyright (C) 2011 Kais Dukes', '#  License: GNU General Public License', 'LOCATION\tFORM\tTAG\tFEATURES']
  const ROWS = [
    '(1:1:1:1)\tbi\tP\tPREFIX|bi+',
    '(1:1:1:2)\tsomi\tN\tSTEM|POS:N|LEM:{som|ROOT:smw|M|GEN',
    '(1:1:2:1)\t{ll~ahi\tPN\tSTEM|POS:PN|LEM:{ll~ah|ROOT:Alh|GEN',
    '(1:1:3:1)\t{l\tDET\tPREFIX|Al+',
    '(1:1:3:2)\tr~aHoma`ni\tADJ\tSTEM|POS:ADJ|LEM:r~aHoma`n|ROOT:rHm|MS|GEN',
    '(2:2:1:1)\tlaA\tNEG\tSTEM|POS:NEG|LEM:laA|SP:<in~',
    '(2:2:2:1)\tqara>a\tV\tSTEM|POS:V|PERF|LEM:qara>a|ROOT:qr>|3MS',
  ]
  const FILE = [...HEAD, ...ROWS].join('\n')
  it('a word is its segments; its root is the ROOT feature, in Arabic letters; particles have none', () => {
    const c = build.parseCorpus(FILE)
    expect(c.get('1:1').map((x: { root: string | null }) => x.root)).toEqual(['سمو', 'اله', 'رحم'])
    expect(c.get('1:1')[0].form).toBe('بسم')
    expect(letters(c.get('1:1')[2].form)).toBe(letters('ٱلرَّحۡمَٰنِ'))
    expect(c.get('2:2').map((x: { root: string | null }) => x.root && rootKey(x.root))).toEqual([null, rootKey('ق ر ا')])
  })
  it('a word number missing inside an ayah stops the build', () => {
    expect(() => build.parseCorpus(FILE.replace('(2:2:1:1)', '(2:2:3:1)'))).toThrow(/2:2: a word number is missing/)
  })
  it('the file\'s own notice is kept word for word', () => {
    expect(build.corpusNotice(FILE)).toBe(HEAD.slice(0, 3).join('\n'))
  })
})

describe('the two sources compared (add144 §2)', () => {
  const base = new Map([
    ['1:1', [w('بِسۡمِ', 'سمو'), w('ٱللَّهِ', 'اله'), w('ٱلرَّحۡمَٰنِ', 'رحم'), w('ٱلرَّحِيمِ', 'رحم')]],
    ['2:1', [w('الٓمٓ')]],
    ['2:2', [w('ذَٰلِكَ'), w('ٱلۡكِتَٰبُ', 'كتب'), w('لَا'), w('رَيۡبَۛ', 'ريب'), w('فِيهِۛ')]],
    ['2:3', [w('وَرَحۡمَةٞ', 'رحم'), w('يَبۡنَؤُ', 'بني'), w('مَّ', 'امم')]],
  ])
  const other = new Map([
    ['1:1', [w('بِسۡمِ', 'س م و'), w('ٱللَّهِ', 'ا ل ه'), w('ٱلرَّحۡمَٰنِ', 'ر ح م'), w('ٱلرَّحِيمِ', 'ر ح م')]],
    ['2:1', [w('الٓمٓ')]],
    ['2:2', [w('ذَٰلِكَ'), w('ٱلۡكِتَٰبُ', 'ك ت ب'), w('لَا'), w('رَيۡبَۛ', 'ر و ب'), w('فِيهِۛ', 'ف ي ه')]],
    ['2:3', [w('وَرَحۡمَةٞ', 'ر ح م'), w('يَبۡنَؤُمَّ', 'ب ن ي')]],
  ])
  it('agree: under its root; differ: under both, marked, and listed; one source only: listed; a count that differs: reported', () => {
    const { roots, two, report } = build.buildRoots(MUSHAF.suras, base, other)
    expect(report.agree).toBe(6) // بسم الله الرحمن الرحيم الكتاب ورحمة
    expect(report.bothNone).toBe(3) // الم ذلك لا
    expect(report.differ).toEqual([
      { loc: '2:2:4', word: 'رَيۡبَۛ', base: 'ر ي ب', other: 'ر و ب' },
      { loc: '2:2:5', word: 'فِيهِۛ', base: null, other: 'ف ي ه' },
    ])
    expect(two).toEqual({ '2:2:4': ['ر ي ب', 'ر و ب'], '2:2:5': [null, 'ف ي ه'] })
    expect(roots.get('ريب')).toEqual([placeOf(2, 4)])
    expect(roots.get('روب')).toEqual([placeOf(2, 4)])
    expect(roots.get('رحم')).toEqual([placeOf(0, 3), placeOf(0, 4), placeOf(3, 1)])
    // 2:3: the corpus writes «يَبۡنَؤُمَّ» as two words; it is not given the corpus's root, only QUL's, and reported.
    expect(report.count.base).toEqual([{ ayah: '2:3', ours: 2, theirs: 3, unmatched: [{ w: 2, word: 'يَبۡنَؤُمَّ' }] }])
    expect(report.onlyOther).toEqual([{ loc: '2:3:2', word: 'يَبۡنَؤُمَّ', root: 'ب ن ي' }])
    expect(roots.get('بني')).toEqual([placeOf(3, 2)])
    expect(roots.has('امم')).toBe(false)
  })
  it('a written decision from a printed dictionary puts the word under that root alone', () => {
    const { roots, two, report } = build.buildRoots(MUSHAF.suras, base, other, [{ loc: '2:2:4', root: 'ر ي ب', by: 'المعجم المفهرس', page: '—' }])
    expect(two['2:2:4']).toBeUndefined()
    expect(roots.get('ريب')).toEqual([placeOf(2, 4)])
    expect(roots.has('روب')).toBe(false)
    expect(report.decided.map((d: { loc: string }) => d.loc)).toEqual(['2:2:4'])
  })
  it('the ayat with a word no source could be matched to are the data\'s gaps (add147 §2); one source filling it is no gap', () => {
    // Both sources: 2:3's second word is matched by QUL (other) though not by the corpus (base): no gap.
    expect(build.gapsOf(build.buildRoots(MUSHAF.suras, base, other).report)).toEqual([])
    // QUL alone, as today: it splits 2:3 into three words, so our second word has no root, and 2:3 is named.
    const qulAlone = new Map([...other, ['2:3', [w('وَرَحۡمَةٞ', 'ر ح م'), w('يَبۡنَؤُ', 'ب ن ي'), w('مَّ', 'ا م م')]]])
    const one = build.buildRoots(MUSHAF.suras, qulAlone, null)
    expect(one.report.unmatched).toEqual([{ loc: '2:3:2', word: 'يَبۡنَؤُمَّ' }])
    expect(build.gapsOf(one.report)).toEqual(['2:3:2'])
    // One source: its roots as it gives them, nothing marked as two.
    expect(one.two).toEqual({})
    expect(one.roots.get('روب')).toEqual([placeOf(2, 4)])
    expect(one.roots.get('رحم')).toEqual([placeOf(0, 3), placeOf(0, 4), placeOf(3, 1)])
    expect(one.roots.has('بني')).toBe(false)
  })
  it('a word in `exclude` (a conflict found against the dictionary, or a licence) is published under no root (add148 §1)', () => {
    const { roots, report } = build.buildRoots(MUSHAF.suras, base, other, [], [{ loc: '1:1:3', why: 'test', by: 'المعجم المفهرس' }])
    expect(roots.get('رحم')).toEqual([placeOf(0, 4), placeOf(3, 1)])
    expect(report.excluded).toEqual([{ loc: '1:1:3', word: 'ٱلرَّحۡمَٰنِ', base: 'ر ح م', other: 'ر ح م', why: 'test' }])
    expect(report.agree).toBe(5)
  })
  it('the decisions file is there: no decision yet; `exclude` holds only what add149 §2 found in conflict (roots-0072-add149.test.ts)', () => {
    const file = JSON.parse(read('scripts/ingest/roots-decisions.json'))
    expect(file.decisions).toEqual([])
    expect(file.exclude).toHaveLength(55)
  })
})

describe('the check sheet against «المعجم المفهرس» (add148 §1)', () => {
  it('a stratified sample across the mushaf (the middle word of each equal run), then every disputed word', async () => {
    const { sampleRoots } = await import('../../scripts/ingest/roots-sample.mjs')
    const one = build.buildRoots(MUSHAF.suras, new Map([...[['1:1', [w('بِسۡمِ', 'سمو'), w('ٱللَّهِ', 'اله'), w('ٱلرَّحۡمَٰنِ', 'رحم'), w('ٱلرَّحِيمِ', 'رحم')]], ['2:1', [w('الٓمٓ')]], ['2:2', [w('ذَٰلِكَ'), w('ٱلۡكِتَٰبُ', 'كتب'), w('لَا'), w('رَيۡبَۛ', 'ريب'), w('فِيهِۛ')]], ['2:3', [w('وَرَحۡمَةٞ', 'رحم'), w('يَبۡنَؤُ', 'بني'), w('مَّ', 'امم')]]] as [string, { form: string; root: string | null }[]][]]), null)
    const data = { roots: Object.fromEntries([...one.roots].map(([r, ps]) => [r, encodePlaces(ps)])), gaps: build.gapsOf(one.report) }
    const rows = sampleRoots(MUSHAF, data, 3)
    // 7 rooted words in the mushaf's order: runs of 7/3, their middles are the 2nd, 4th and 6th.
    expect(rows.map((r: { sura: number; aya: number; w: number; kind: string }) => `${r.kind} ${r.sura}:${r.aya}:${r.w}`)).toEqual(['stratified 1:1:2', 'stratified 1:1:4', 'stratified 2:2:4', 'gap 2:3:2'])
    expect(rows[3]).toMatchObject({ word: 'يَبۡنَؤُمَّ', root: '' })
    expect(rows[0]).toMatchObject({ word: 'ٱللَّهِ', root: 'ا ل ه' })
  })
})

describe('search by root', () => {
  const { roots, two } = build.buildRoots(
    MUSHAF.suras,
    new Map([
      ['1:1', [w('بِسۡمِ', 'سمو'), w('ٱللَّهِ', 'اله'), w('ٱلرَّحۡمَٰنِ', 'رحم'), w('ٱلرَّحِيمِ', 'رحم')]],
      ['2:1', [w('الٓمٓ')]],
      ['2:2', [w('ذَٰلِكَ'), w('ٱلۡكِتَٰبُ', 'كتب'), w('لَا'), w('رَيۡبَۛ', 'ريب'), w('فِيهِۛ')]],
      ['2:3', [w('وَرَحۡمَةٞ', 'رحم'), w('يَبۡنَؤُمَّ', 'بني')]],
    ]),
    new Map([
      ['1:1', [w('بِسۡمِ', 'س م و'), w('ٱللَّهِ', 'ا ل ه'), w('ٱلرَّحۡمَٰنِ', 'ر ح م'), w('ٱلرَّحِيمِ', 'ر ح م')]],
      ['2:1', [w('الٓمٓ')]],
      ['2:2', [w('ذَٰلِكَ'), w('ٱلۡكِتَٰبُ', 'ك ت ب'), w('لَا'), w('رَيۡبَۛ', 'ر و ب'), w('فِيهِۛ')]],
      ['2:3', [w('وَرَحۡمَةٞ', 'ر ح م'), w('يَبۡنَؤُمَّ', 'ب ن ي')]],
    ]),
  )
  const data = { v: 1 as const, text: 'x', sources: ['qac-0.4', 'qul'], roots: Object.fromEntries([...roots].map(([r, ps]) => [r, encodePlaces(ps)])), two }
  it('each hit is the ayah and its words of that root (1-based), with the page; the counts are of words and ayat', () => {
    const r = searchRoot(MUSHAF as never, data, 'ر ح م')
    expect(r.root).toBe('رحم')
    expect(r.hits).toEqual([
      { sura: 1, aya: 1, page: 1, words: [3, 4] },
      { sura: 2, aya: 3, page: 2, words: [1] },
    ])
    expect([r.total, r.ayat]).toEqual([3, 2])
    expect(searchRoot(MUSHAF as never, data, 'رَحِمَ').hits).toEqual(r.hits)
  })
  it('a word the two sources root differently is found under both, and marked', () => {
    expect(searchRoot(MUSHAF as never, data, 'ريب')).toMatchObject({ root: 'ريب', two: ['2:2:4'] })
    expect(searchRoot(MUSHAF as never, data, 'روب')).toMatchObject({ root: 'روب', two: ['2:2:4'] })
  })
  it('letters that are no root: the roots of the word typed, then the roots that begin with them', () => {
    expect(searchRoot(MUSHAF as never, data, 'الرحيم')).toMatchObject({ root: null, hits: [], suggest: ['رحم'] })
    expect(searchRoot(MUSHAF as never, data, 'رحمة').suggest).toEqual(['رحم'])
    expect(searchRoot(MUSHAF as never, data, 'ر ي').suggest).toEqual(['ريب'])
    expect(searchRoot(MUSHAF as never, data, 'ر').suggest).toEqual([])
    expect(searchRoot(MUSHAF as never, data, 'زلزل')).toMatchObject({ root: null, suggest: [] })
  })
  it('search by word is unchanged', () => {
    expect(searchWords(MUSHAF as never, 'الكتاب').hits).toEqual([{ sura: 2, aya: 2, page: 2, words: [2] }])
  })
})

describe('the strings: ten languages, nothing Latin inside the Arabic', () => {
  it('every key in every language, none empty, the same placeholders', () => {
    const keys = Object.keys(ROOTS.ar)
    for (const lang of LANGS)
      for (const k of keys) {
        const v = (ROOTS[lang] as Record<string, string>)[k]
        expect(v, `${lang}.${k}`).toBeTruthy()
        expect((v.match(/\{\w+\}/g) ?? []).sort(), `${lang}.${k}`).toEqual(((ROOTS.ar as Record<string, string>)[k].match(/\{\w+\}/g) ?? []).sort())
      }
  })
  it('no Latin letter in the Arabic or the Urdu; calm wording (no exclamation mark)', () => {
    for (const lang of ['ar', 'ur'] as const) for (const [k, v] of Object.entries(ROOTS[lang])) expect(/[A-Za-z]/.test(v.replace(/\{\w+\}/g, '')), `${lang}.${k}`).toBe(false)
    for (const lang of LANGS) for (const v of Object.values(ROOTS[lang])) expect(v).not.toMatch(/[!！]/)
  })
})

describe('the source in «المصادر والشكر» and what the build carries', () => {
  type Src = { id: string; group: string; flag?: string; termsUrl?: string; site?: string; fetched?: string[]; name: Record<string, string>; by: Record<string, string>; terms: Record<string, string>; take: Record<string, string> }
  const rows = registry.sources as unknown as Src[]
  const qac = rows.find((s) => s.id === 'qac')!
  const qul = rows.find((s) => s.id === 'qul-roots')!
  it('QUL is named with its terms and its resource, Arabic without Latin, and the two ayat left without a root (add147 §2)', () => {
    expect(qul.flag).toBe('roots')
    expect(qul.group).toBe('quran')
    expect(qul.termsUrl).toBe('https://qul.tarteel.ai/faq')
    expect(qul.site).toBe('https://qul.tarteel.ai/resources/morphology/76')
    expect(qul.fetched).toEqual(['2026-11-05'])
    for (const f of [qul.name, qul.by, qul.take, qul.terms]) expect(/[A-Za-z]/.test(f.ar), JSON.stringify(f.ar)).toBe(false)
    expect(qul.name.ar).toContain('المكتبة القرآنية الشاملة')
    expect(qul.name.en).toContain('QUL (Quranic Universal Library)')
    expect(qul.take.ar).toContain('الحجر ٧، والصافات ١٣٠')
    for (const l of LANGS) {
      expect(qul.take[l], l).toMatch(/(7|٧|۷).*(130|١٣٠|۱۳۰|১৩০)|(৭).*(১৩০)/)
      // No person's name anywhere in the row (CLAUDE.md §14).
      for (const f of [qul.name, qul.by, qul.take, qul.terms]) expect(f[l], l).not.toMatch(/Dukes|Kais|Leeds/)
    }
  })
  it('the corpus\'s row stays for the day its file arrives, shown only in a build whose data has the corpus', () => {
    expect(qac.flag).toBe('roots-qac')
    expect(qac.termsUrl).toBe('https://corpus.quran.com/download/')
    expect(qac.site).toBe('https://corpus.quran.com/')
    for (const f of [qac.name, qac.take, qac.terms]) expect(/[A-Za-z]/.test(f.ar)).toBe(false)
    const page = read('web/src/v2/sources/Sources.tsx')
    expect(page).toContain("x.flag === 'roots' || x.flag === 'roots-qac' ? rootsFrom(x.flag === 'roots' ? 'qul' : 'qac-0.4')")
    expect(page).toContain('Array.isArray(__ROOTS_DATA__) && __ROOTS_DATA__.includes(source)')
    expect(read('web/vite.config.ts')).toContain("__ROOTS_DATA__: JSON.stringify(rootsSources(path.resolve(here, 'public/roots/roots.json')))")
  })
  it('the data stays out of git and is kept for offline; the build makes it before tsc, from QUL when the corpus is not here', () => {
    expect(read('web/.gitignore')).toMatch(/^public\/roots\/$/m)
    expect(read('web/vite.config.ts')).toContain("url.pathname === '/roots/roots.json'")
    const pkg = JSON.parse(read('web/package.json')).scripts as Record<string, string>
    for (const k of ['build', 'build:native', 'build:native:android']) expect(pkg[k], k).toMatch(/&& node \.\.\/scripts\/ingest\/roots-build\.mjs --if-raw &&(?: node [^&]+ &&)* tsc -b &&/) // the prayers' check stands between them since 14 Dec (prayer-sequence-140)
    // Into a temporary file, so the test leaves web/public as it was.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roots-'))
    const out = path.join(dir, 'roots.json')
    const said = execFileSync('node', [path.join(ROOT, 'scripts/ingest/roots-build.mjs'), '--if-raw', '--qul-only', '--out', out], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    const here = fs.existsSync(path.join(ROOT, 'web/public/uthmani/hafs.json')) && fs.existsSync(path.join(path.dirname(build.CORPUS_FILE), '../qul-roots/114.json'))
    if (!here) {
      expect(said).toMatch(/^roots: not built; missing /)
      expect(fs.existsSync(out)).toBe(false)
      return
    }
    // The real data (main checkout): QUL alone, credited without a person's name, 1,642 roots, the two ayat named;
    // «أولات» (2 places), «مدين» (10) and «أولو / أولي» (43) left out by add149 §2, so 50,243 places of 50,298.
    const data = JSON.parse(fs.readFileSync(out, 'utf8'))
    expect(data.sources).toEqual(['qul'])
    expect(data.notice).toMatch(/^Word roots: QUL \(Quranic Universal Library\), Tarteel, https:\/\/qul\.tarteel\.ai\/resources\/morphology\/76/)
    expect(data.notice).not.toMatch(/Copyright|Dukes/)
    expect(Object.keys(data.roots)).toHaveLength(1642)
    // The words QUL splits differently: «لَّوۡمَا» (al-Hijr 7) and «إِلۡ» «يَاسِينَ» (as-Saffat 130).
    expect(data.gaps).toEqual(['15:7:1', '37:130:3', '37:130:4'])
    expect(data.two).toBeUndefined()
    expect(JSON.parse(fs.readFileSync(out.replace(/\.json$/, '.report.json'), 'utf8'))).toMatchObject({ roots: 1642, placed: 50243, excluded: 55, words: 77432 })
  }, 60_000)
  it('the result shows the Complex\'s word, never a source\'s text; the corpus is linked under the results', () => {
    const page = read('web/src/quran/mushaf/SearchPage.tsx')
    expect(page).toContain("const CORPUS_SITE = 'https://corpus.quran.com'")
    expect(page).toContain("const QUL_SITE = 'https://qul.tarteel.ai/resources/morphology/76'")
    expect(page).toContain("const withCorpus = rootsHere && roots.sources.includes('qac-0.4')")
    expect(page).toContain('data-testid="root-gaps"')
    expect(page).toContain('data!.suras[h.sura - 1].ayat[h.aya - 1]')
  })
})
