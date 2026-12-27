// Item A2 of 1.3 (decisions-1.3 #78, #79 and #82): «معناه» reaches the reader. HadeethEnc's Arabic explanation and
// benefits translated by method 2 are published only where the independent review passed them and the checker still
// does (scripts/translate/publish-sharh-m2.mjs), one static file per hadith and language (web/public/sharh); the hadith
// page reads it (web/src/v2/hadith/sharh-m2-model.ts), the phone apps through /api/sharh (shared/app-files.ts); and the
// language-barrier audit counts it (scripts/audit/lang-barrier.mjs hadithPageClasses).
//   - the publish script: the latest verdict wins (verdicts2 over verdicts1), the checker refuses, nothing is replaced
//     or deleted without --replace, the row published is the one reviewed (--as-reviewed), and the file's shape;
//   - the page's model: paragraphs from `breaks`, the parts kept in Arabic, never in Arabic, a file not ours refused;
//   - the audit: sharh and benefits machine where published, the text understood from its published explanation;
//   - the files published in this checkout: each one the reviewed row as the checker passes it, with its route.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { analyse, checkSharhRow, rebuildText, sharhContext } from '../../scripts/translate/sharh-check.mjs'
// @ts-expect-error a plain .mjs script
import { buildRow } from '../../scripts/translate/sharh-m2.mjs'
// @ts-expect-error a plain .mjs script
import { arabicSpans, latestVerdicts, publishedRow, publishSharh, readVerdicts, replaceKeys, VERDICTS_DIR } from '../../scripts/translate/publish-sharh-m2.mjs'
// @ts-expect-error a plain .mjs script
import { audit, hadithPageClasses } from '../../scripts/audit/lang-barrier.mjs'
import { appFileOf, SHARH_LANGS } from '../../shared/app-files'
import { ALL_LANGS, METHOD2_REVIEWED_LANGS } from '../../shared/langs'
import { offlineRoute } from '../../web/src/native/offline-data'
import { readSharhFile, sentencePieces, sharhParagraphs, sharhShown, type SharhFile } from '../../web/src/v2/hadith/sharh-m2-model'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DATA = fs.existsSync(path.join(ROOT, 'data/processed/hadith.jsonl')) && fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))
const PUBLIC = path.join(ROOT, 'web/public/sharh')
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
type Any = Record<string, any>
const T = 900_000

// A made-up hadith and explanation (not source texts), as in sharh-m2-1.3.test.ts.
const ID = '999999'
const HADITH = 'عن رجل قال: قال النبي صلى الله عليه وسلم: «من صلى الصبح في جماعة كان في حفظ الله حتى يمسي».'
const SHARH = ['يخبر النبي صلى الله عليه وسلم أن من صلى الصبح في جماعة كان في حفظ الله حتى يمسي.', 'وقوله: «في حفظ الله» أي: في رعايته وعنايته. والمحافظة على هذا العمل من أسباب الخير الكثير في يومه كله.'].join('\n')
const HINTS = ['فضل صلاة الصبح في جماعة.', 'الحرص على الصلاة.']
const KEPT1 = 'من صلى الصبح في جماعة كان في حفظ الله حتى يمسي'
const KEPT2 = 'في حفظ الله'
const MORE = 'Keeping to this deed is among the causes of much good in his whole day.'
const EN = [`The Prophet ﷺ tells that «${KEPT1}».`, `His words «${KEPT2}» mean: in His care and protection.`, MORE]
const BACK = [`The Prophet ﷺ tells that «${KEPT1}» (kept in Arabic).`, `His words «${KEPT2}» (kept in Arabic) mean: in His care and protection.`, MORE]
const EN_B = ['The merit of the dawn prayer in congregation.', 'Keenness on the prayer.']

function ctxFor(lang: string) {
  const row = { id: ID, lang: 'ar', version: 'v1.7.0', hadeeth: HADITH, explanation: SHARH, hints: HINTS }
  return {
    gl: read(`scripts/translate/glossary/${lang}.json`),
    ar: (id: string) => (id === ID ? row : null),
    scope: new Map([[ID, ['sharh', 'benefits']]]),
    items: [{ id: ID, fields: ['sharh', 'benefits'], textShown: false }],
    meaning: () => '',
  }
}
async function rowsFor(lang = 'en') {
  const ctx = ctxFor(lang)
  const a = ctx.ar(ID)!
  const sharh = buildRow(ID, 'sharh', a, { s: EN, b: BACK }, await analyse(SHARH, ID, HADITH), ctx.gl) as Any
  const benefits = buildRow(ID, 'benefits', a, { s: EN_B, b: EN_B }, await analyse(HINTS, ID, HADITH), ctx.gl) as Any
  return { sharh, benefits, ctx }
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sharh-publish-'))
function draftDir(rows: Any[], lang = 'en') {
  const dir = tmp()
  fs.writeFileSync(path.join(dir, `${lang}.json`), JSON.stringify({ lang, set: 'sharh', rows, left: [] }))
  return dir
}
const v = (name: string, lines: [string, string, string][]) => ({ name, text: lines.map(([id, lang, verdict]) => JSON.stringify({ id, lang, verdict, reason: '…' })).join('\n') + '\n' })

describe('A2 publish: the verdicts', () => {
  it('the latest verdict of a row wins: verdicts2 over verdicts1 whatever the order given, and a later line in a file', () => {
    const files = [
      v('verdicts2-en.jsonl', [
        ['1:sharh', 'en', 'fail'],
        ['2:sharh', 'en', 'pass'],
      ]),
      v('verdicts1-en.jsonl', [
        ['1:sharh', 'en', 'pass'],
        ['2:sharh', 'en', 'fail'],
        ['3:sharh', 'en', 'fail'],
        ['3:sharh', 'en', 'pass'],
        ['4:benefits', 'en', 'pass'],
      ]),
    ]
    const m = latestVerdicts(files)
    expect(m.get('1:sharh|en').verdict).toBe('fail')
    expect(m.get('2:sharh|en').verdict).toBe('pass')
    expect(m.get('3:sharh|en').verdict).toBe('pass')
    expect(m.get('4:benefits|en')).toEqual({ verdict: 'pass', file: 'verdicts1-en.jsonl' })
    expect(() => latestVerdicts([v('verdicts1-en.jsonl', [['1:explanation', 'en', 'pass']])])).toThrow(/sharh\|benefits/)
    expect([...replaceKeys('en/3087\n# a note\nur/10622 # fixed\n')]).toEqual(['en/3087', 'ur/10622'])
    expect(() => replaceKeys('en/3087:sharh')).toThrow(/<lang>\/<hadith>/)
  })
})

describe.skipIf(!DATA)('A2 publish: the script', () => {
  it('publishes a row the latest verdict passes and the checker passes, in the file’s shape; the Arabic parts at their place', { timeout: T }, async () => {
    const { sharh, benefits, ctx } = await rowsFor()
    expect((await checkSharhRow(sharh, 'en', ctx)).errors).toEqual([])
    expect((await checkSharhRow(benefits, 'en', ctx)).errors).toEqual([])
    const dataDir = draftDir([sharh, benefits])
    const outDir = tmp()
    const verdicts = [v('verdicts1-en.jsonl', [[`${ID}:sharh`, 'en', 'fail'], [`${ID}:benefits`, 'en', 'pass']]), v('verdicts2-en.jsonl', [[`${ID}:sharh`, 'en', 'pass']])]
    const r = await publishSharh({ verdicts, dataDir, outDir, reviewedAt: '2026-11-15', ctxOf: async () => ctx })
    expect(r.written).toEqual([`en/${ID}`])
    expect(r.rows.en.sort()).toEqual([`${ID}:benefits`, `${ID}:sharh`])
    const f = JSON.parse(fs.readFileSync(path.join(outDir, 'en', `${ID}.json`), 'utf8'))
    expect(Object.keys(f)).toEqual(['hadith', 'lang', 'label', 'mark', 'source', 'reviewed_at', 'reviewer', 'rows'])
    expect(f).toMatchObject({ hadith: ID, lang: 'en', label: 'ترجمة آلية', mark: 'machine', source: { name: 'HadeethEnc', version: 'v1.7.0', url: `https://hadeethenc.com/ar/browse/hadith/${ID}` }, reviewed_at: '2026-11-15' })
    expect(Object.keys(f.rows)).toEqual(['sharh', 'benefits'])
    expect(Object.keys(f.rows.sharh)).toEqual(['id', 'sentences', 'breaks', 'keptMore', 'arabic'])
    expect(f.rows.sharh.sentences).toEqual(EN)
    expect(f.rows.sharh.breaks).toEqual([0, 1])
    expect(f.rows.sharh.arabic[2]).toEqual([])
    expect(f.rows.benefits.breaks).toEqual([0, 1])
    // the kept Arabic, exactly the hadith's words with their quotation marks (and ﷺ, Arabic script in an English line)
    const cut = (i: number) => f.rows.sharh.arabic[i].map(([a, b]: [number, number]) => f.rows.sharh.sentences[i].slice(a, b))
    expect(cut(0)).toEqual(['ﷺ', `«${KEPT1}»`])
    expect(cut(1)).toEqual([`«${KEPT2}»`])
    expect(f.rows.benefits.arabic).toEqual([[], []])
    // the page reads it as published
    expect(readSharhFile(f, ID, 'en')).not.toBeNull()
  })

  it('refuses what the checker refuses, and what the latest verdict fails; publishes nothing then', { timeout: T }, async () => {
    const { sharh, benefits, ctx } = await rowsFor()
    const bad = { ...benefits, sentences: ['The merit of the dawn prayer in congregation!', EN_B[1]] }
    const outDir = tmp()
    const verdicts = [v('verdicts1-en.jsonl', [[`${ID}:sharh`, 'en', 'pass'], [`${ID}:benefits`, 'en', 'pass']]), v('verdicts2-en.jsonl', [[`${ID}:sharh`, 'en', 'fail']])]
    const r = await publishSharh({ verdicts, dataDir: draftDir([sharh, bad]), outDir, reviewedAt: '2026-11-15', ctxOf: async () => ctx })
    expect(r.failed).toEqual([`${ID}:sharh|en`])
    expect(r.refused.map((x: Any) => x.key)).toEqual([`${ID}:benefits|en`])
    expect(r.refused[0].errors.join('\n')).toMatch(/exclamation|text is not/)
    expect(r.written).toEqual([])
    expect(fs.existsSync(path.join(outDir, 'en'))).toBe(false)
  })

  it('never replaces or deletes a file without --replace; with it, only our own file, and a row that no longer passes stays', { timeout: T }, async () => {
    const { sharh, benefits, ctx } = await rowsFor()
    const outDir = tmp()
    const both = [v('verdicts1-en.jsonl', [[`${ID}:sharh`, 'en', 'pass'], [`${ID}:benefits`, 'en', 'pass']])]
    const file = path.join(outDir, 'en', `${ID}.json`)
    await publishSharh({ verdicts: both, dataDir: draftDir([sharh, benefits]), outDir, reviewedAt: '2026-11-15', ctxOf: async () => ctx })
    const first = fs.readFileSync(file, 'utf8')
    // the same rows again: unchanged, not rewritten (not even its date)
    const again = await publishSharh({ verdicts: both, dataDir: draftDir([sharh, benefits]), outDir, reviewedAt: '2026-11-20', ctxOf: async () => ctx })
    expect(again.unchanged).toEqual([`en/${ID}`])
    expect(fs.readFileSync(file, 'utf8')).toBe(first)
    // a corrected row: left as it is without --replace
    const fixed = { ...sharh, sentences: [EN[0], `His words «${KEPT2}» mean: in His care and His protection.`, MORE] }
    fixed.text = rebuildText('sharh', fixed.sentences, fixed.breaks)
    expect((await checkSharhRow(fixed, 'en', ctx)).errors).toEqual([])
    const onlySharh = [v('verdicts1-en.jsonl', [[`${ID}:sharh`, 'en', 'pass'], [`${ID}:benefits`, 'en', 'fail']])]
    const left = await publishSharh({ verdicts: onlySharh, dataDir: draftDir([fixed, benefits]), outDir, reviewedAt: '2026-11-20', ctxOf: async () => ctx })
    expect(left.exists).toEqual([`en/${ID}`])
    expect(fs.readFileSync(file, 'utf8')).toBe(first)
    // a dry run with --replace writes nothing
    const dry = await publishSharh({ verdicts: onlySharh, dataDir: draftDir([fixed, benefits]), outDir, reviewedAt: '2026-11-20', dryRun: true, replace: new Set([`en/${ID}`]), ctxOf: async () => ctx })
    expect(dry.replaced).toEqual([`en/${ID}`])
    expect(fs.readFileSync(file, 'utf8')).toBe(first)
    // named in --replace: rewritten with the corrected row; the benefits (failing now) stay as they were, not deleted
    const rep = await publishSharh({ verdicts: onlySharh, dataDir: draftDir([fixed, benefits]), outDir, reviewedAt: '2026-11-20', replace: new Set([`en/${ID}`]), ctxOf: async () => ctx })
    expect(rep.replaced).toEqual([`en/${ID}`])
    const now = JSON.parse(fs.readFileSync(file, 'utf8'))
    expect(now.rows.sharh.sentences).toEqual(fixed.sentences)
    expect(now.rows.benefits).toEqual(JSON.parse(first).rows.benefits)
    expect(now.reviewed_at).toBe('2026-11-20')
    // a file there that is not ours is never rewritten, even when named
    fs.writeFileSync(file, JSON.stringify({ something: 'else' }))
    const not = await publishSharh({ verdicts: onlySharh, dataDir: draftDir([fixed, benefits]), outDir, reviewedAt: '2026-11-20', replace: new Set([`en/${ID}`]), ctxOf: async () => ctx })
    expect(not.replaceNotOurs).toEqual([`en/${ID}`])
    expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual({ something: 'else' })
  })

  it('writes nothing on a dry run, wants a date, and with --as-reviewed publishes only the row the reviewer read', { timeout: T }, async () => {
    const { sharh, benefits, ctx } = await rowsFor()
    const outDir = tmp()
    const both = [v('verdicts1-en.jsonl', [[`${ID}:sharh`, 'en', 'pass'], [`${ID}:benefits`, 'en', 'pass']])]
    const dry = await publishSharh({ verdicts: both, dataDir: draftDir([sharh, benefits]), outDir, reviewedAt: '2026-11-15', dryRun: true, ctxOf: async () => ctx })
    expect(dry.written).toEqual([`en/${ID}`])
    expect(fs.readdirSync(outDir)).toEqual([])
    await expect(publishSharh({ verdicts: both, dataDir: draftDir([sharh]), outDir, reviewedAt: 'today', ctxOf: async () => ctx })).rejects.toThrow(/YYYY-MM-DD/)
    const changed = { ...benefits, backSentences: ['The merit of the dawn prayer in a congregation.', EN_B[1]] }
    changed.backTranslation = changed.backSentences.join(' ')
    const r = await publishSharh({ verdicts: both, dataDir: draftDir([sharh, changed]), outDir, reviewedAt: '2026-11-15', ctxOf: async () => ctx, asReviewed: () => ({ rows: [sharh, benefits] }) })
    expect(r.notAsReviewed).toEqual([`${ID}:benefits|en`])
    expect(r.rows.en).toEqual([`${ID}:sharh`])
  })

  it('in a language written in Arabic letters, only what the row keeps is set apart as Arabic', () => {
    const row = {
      sentences: ['نبی ﷺ نے فرمایا «من صلى الصبح» اور یہ «إِنَّ الصَّفَا» ہے۔', 'یہ «من صلى الصبح» دوبارہ۔'],
      keptArabic: ['من صلى الصبح'],
      keptMore: [],
      ayahQuotes: [{ ar: 'إِنَّ الصَّفَا', sura: 2, aya: 158, whole: false, translit: 'إِنَّ الصَّفَا' }],
    }
    const spans = arabicSpans(row, 'ur')
    expect(spans.map((l: [number, number][], i: number) => l.map(([a, b]) => row.sentences[i].slice(a, b)))).toEqual([['«من صلى الصبح»', '«إِنَّ الصَّفَا»'], ['«من صلى الصبح»']])
    // in a Latin language, any Arabic script is set apart too, and a transliteration is not
    const fr = { sentences: ['Il a dit « من صلى » puis (innâ aṣ-ṣafâ) [2:158] ﷺ, et «قال: نعم.'], keptArabic: ['من صلى'], ayahQuotes: [{ whole: false, translit: 'innâ aṣ-ṣafâ' }] }
    // the French marks with their spaces go with the part; a mark with no pair does not
    expect(arabicSpans(fr, 'fr')[0].map(([a, b]: [number, number]) => fr.sentences[0].slice(a, b))).toEqual(['« من صلى »', 'ﷺ', 'قال: نعم'])
  })
})

describe('A2: the page’s model of a published file', () => {
  const file: SharhFile = {
    hadith: '65361',
    lang: 'en',
    label: 'ترجمة آلية',
    mark: 'machine',
    source: { name: 'HadeethEnc', version: 'v1.7.0', url: 'https://hadeethenc.com/ar/browse/hadith/65361' },
    reviewed_at: '2026-11-15',
    reviewer: 'independent model review',
    rows: {
      sharh: { id: '65361:sharh', sentences: ['He said «قال».', 'Then.', 'A new paragraph.'], breaks: [0, 2], keptMore: [], arabic: [[[9, 12]], [], []] },
      benefits: { id: '65361:benefits', sentences: ['One.', 'Two.'], breaks: [0, 1], keptMore: [], arabic: [[], []] },
    },
  }
  it('paragraphs from breaks, sentences joined by a space, the kept Arabic its own piece', () => {
    expect(sentencePieces('He said «قال».', [[9, 12]])).toEqual([
      { text: 'He said «', ar: false },
      { text: 'قال', ar: true },
      { text: '».', ar: false },
    ])
    const p = sharhParagraphs(file.rows.sharh!)
    expect(p.length).toBe(2)
    expect(p[0].map((x) => x.text).join('')).toBe('He said «قال». Then.')
    expect(p[1]).toEqual([{ text: 'A new paragraph.', ar: false }])
    expect(sharhParagraphs(file.rows.benefits!).map((x) => x[0].text)).toEqual(['One.', 'Two.'])
  })
  it('shown only under the Arabic, in the file’s language, never in Arabic', () => {
    expect(sharhShown('en', true, file, 'sharh')).toBe(file.rows.sharh)
    expect(sharhShown('en', false, file, 'sharh')).toBeNull() // a human explanation is shown instead
    expect(sharhShown('ar', true, { ...file, lang: 'ar' }, 'sharh')).toBeNull()
    expect(sharhShown('fr', true, file, 'benefits')).toBeNull()
    expect(sharhShown('en', true, null, 'benefits')).toBeNull()
  })
  it('refuses a file that is not ours: another hadith or language, not marked machine, a link elsewhere, spans out of place', () => {
    expect(readSharhFile(file, '65361', 'en')).not.toBeNull()
    expect(readSharhFile(file, '65362', 'en')).toBeNull()
    expect(readSharhFile(file, '65361', 'fr')).toBeNull()
    expect(readSharhFile({ ...file, mark: 'human' }, '65361', 'en')).toBeNull()
    expect(readSharhFile({ ...file, source: { ...file.source, url: 'https://example.com/x' } }, '65361', 'en')).toBeNull()
    const off = { ...file, rows: { sharh: { ...file.rows.sharh!, arabic: [[[9, 99]], [], []] as [number, number][][] } } }
    expect(readSharhFile(off, '65361', 'en')).toBeNull()
    const halfBad = { ...file, rows: { ...file.rows, benefits: { ...file.rows.benefits!, breaks: [1] } } }
    expect(readSharhFile(halfBad, '65361', 'en')!.rows).toEqual({ sharh: file.rows.sharh })
  })
})

describe('A2: the audit counts a published «معناه» (decision 82)', () => {
  const a = { explanation: true, hints: true }
  it('sharh and benefits machine where published and the page shows the Arabic; the text understood from the sharh', () => {
    expect(hadithPageClasses(a, null, null)).toEqual({ text: 'arabicOnly', via: 'hadith.text:arabic-sharh-for-method-2', sharh: 'arabicOnly', benefits: 'arabicOnly' })
    expect(hadithPageClasses(a, null, { sharh: true, benefits: true })).toEqual({ text: 'machine', via: 'hadith.text:understood-from-published-sharh', sharh: 'machine', benefits: 'machine' })
    // the benefits alone: the text is not understood from them
    expect(hadithPageClasses(a, null, { sharh: false, benefits: true })).toMatchObject({ text: 'arabicOnly', sharh: 'arabicOnly', benefits: 'machine' })
    // a language row with the text and no explanation: the text human, ours under the Arabic
    expect(hadithPageClasses(a, { text: true, explanation: false, hints: false }, { sharh: true, benefits: true })).toMatchObject({ text: 'human', via: null, sharh: 'machine', benefits: 'machine' })
    // a language row with its own explanation: human, and ours is not counted (not shown)
    expect(hadithPageClasses(a, { text: true, explanation: true, hints: true }, { sharh: true, benefits: true })).toEqual({ text: 'human', via: null, sharh: 'human', benefits: 'human' })
  })

  it.skipIf(!DATA)('in this checkout: each published sharh and benefits row counts machine, and each text with no row of its language', { timeout: T }, async () => {
    const r = (await audit({ ui: false })) as Any
    for (const l of fs.existsSync(PUBLIC) ? fs.readdirSync(PUBLIC) : []) {
      const files = fs.readdirSync(path.join(PUBLIC, l)).map((f) => JSON.parse(fs.readFileSync(path.join(PUBLIC, l, f), 'utf8')))
      const f = r.rows[l].hadith.fields
      // the 23 had no machine sharh or benefits before «معناه»: every machine one is a published row
      expect(f.sharh.machine, l).toBe(files.filter((x) => x.rows.sharh).length)
      expect(f.benefits.machine, l).toBe(files.filter((x) => x.rows.benefits).length)
      expect(f.text.machine, l).toBe(r.via[l]['hadith.text:understood-from-published-sharh'] ?? 0)
      expect(f.text.machine, l).toBeGreaterThan(0)
    }
  })
})

describe('A2: the files published in this checkout', () => {
  it('the route /api/sharh/:lang/:hadith stands for exactly these files, in the 23 reviewed languages', () => {
    // the 23 whose method-2 work is reviewed (EXPLAIN_LANGS was this list until add-on 0072-add178 §3.8 opened the 32)
    // 1.3.1: and the seven drafts of decision 8 whose rows were published after the Sonnet crossCheck (decision 169)
    // 27 Dec 2026: and Kurdish, with none yet, so that what is published later reaches the apps with no update: all 31 but Arabic
    expect([...SHARH_LANGS].sort()).toEqual([...METHOD2_REVIEWED_LANGS, 'am', 'ha', 'ml', 'ps', 'so', 'ta', 'yo', 'ku'].sort())
    expect([...SHARH_LANGS].sort()).toEqual(ALL_LANGS.filter((l) => l !== 'ar').sort())
    expect(appFileOf('/api/sharh/en/65361')).toBe('sharh/en/65361.json')
    for (const p of ['/api/sharh/ar/65361', '/api/sharh/ko/65361', '/api/sharh/en/065361', '/api/sharh/en/65361.json', '/api/sharh/en/..%2Fx', '/api/sharh/en', '/api/sharh/en/12345678'])
      expect(appFileOf(p), p).toBeNull()
    expect(offlineRoute(new URL('https://api.test/api/sharh/ur/65361'), [])).toEqual({ kind: 'file', rel: 'sharh/ur/65361.json' })
    for (const l of fs.existsSync(PUBLIC) ? fs.readdirSync(PUBLIC) : [])
      for (const f of fs.readdirSync(path.join(PUBLIC, l))) expect(appFileOf(`/api/sharh/${l}/${f.replace('.json', '')}`), `${l}/${f}`).toBe(`sharh/${l}/${f}`)
  })

  it.skipIf(!DATA || !fs.existsSync(path.join(ROOT, VERDICTS_DIR)))('each is the reviewed draft row as published, passed by its latest verdict and the checker', { timeout: T }, async () => {
    const latest = latestVerdicts(readVerdicts(path.join(ROOT, VERDICTS_DIR)))
    for (const l of fs.existsSync(PUBLIC) ? fs.readdirSync(PUBLIC) : []) {
      const drafts = new Map((read(`data/method2/sharh/${l}.json`).rows as Any[]).map((x) => [x.id, x]))
      const ctx = await sharhContext(l)
      for (const f of fs.readdirSync(path.join(PUBLIC, l))) {
        const file = read(`web/public/sharh/${l}/${f}`)
        expect(readSharhFile(file, f.replace('.json', ''), l), `${l}/${f}`).not.toBeNull()
        for (const [field, row] of Object.entries(file.rows as Record<string, Any>)) {
          expect(latest.get(`${row.id}|${l}`)?.verdict, `${l} ${row.id}`).toBe('pass')
          const draft = drafts.get(row.id)
          expect(row, `${l} ${row.id}`).toEqual(publishedRow(draft, l))
          expect(row.id).toBe(`${file.hadith}:${field}`)
          expect((await checkSharhRow(draft, l, ctx)).errors, `${l} ${row.id}`).toEqual([])
        }
      }
    }
  })
})
