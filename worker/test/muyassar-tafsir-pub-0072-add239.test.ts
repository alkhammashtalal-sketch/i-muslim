// add239 §1: the checker rules for the held tafsir rows, and the Hausa «¡» hold of the publisher.
//   (a) Amharic: a hadith's Latin reference («HadeethEnc N» and its URL) in the translation itself is allowed; any other Latin letter is not;
//   (b) two human quotes of consecutive ayat (the end of one, the start of the next) cover together a run that goes across them;
//   (c) one Muyassar text shared by several ayat is one row each (the fan-out of muyassar-m2.mjs add), checked and published alike;
//   (d) QuranEnc's own Hausa (hausa_gummi 1.2.2) writes «Ƙ» as «¡»: a row that carries it is held, never corrected.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { checkMuyassarRow, muyassarEntries, muyassarGlossaryTerms, withoutHadith } from '../../scripts/translate/check.mjs'
// @ts-expect-error a plain .mjs script
import { humanQuoteSpans, quotedRun, crossSuraRuns, quranRunIndex } from '../../scripts/translate/muyassar-quran-scan.mjs'
// @ts-expect-error a plain .mjs script
import { HELD_CHARS, publishMuyassar } from '../../scripts/translate/publish-muyassar-m2.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))

describe('add239 §1.2: Amharic and a hadith reference', () => {
  const ar = 'وقال أهل القرية لبعضهم في استهزاء وتمرد على الأمر: حبة في شعرة، فاعلموا جميعًا أن الله غفور رحيم لمن تاب إليه وأصلح عمله وأناب.'
  const HQ = { kind: 'hadith', ar: 'حبة في شعرة', source: 'HadeethEnc', hadith: '65268', url: 'https://hadeethenc.com/ar/browse/hadith/65268', ref: 'HadeethEnc 65268' }
  const c0 = { gl: read('scripts/translate/glossary/am.json'), source: () => ar, ayah: () => null, scope: new Set(['quran:1:1']), meaning: () => '' }
  const c = { ...c0, gl: { ...c0.gl, muyassar: { terms: { 'm.allah': { ar: 'الله', render: 'አላህ' } } } } }
  const row = (s: string, extra: Record<string, unknown> = {}) => ({
    id: 'quran:1:1', ar, sentences: [s], text: s, backSentences: ['They said: "a grain in a hair", and Allah is forgiving and merciful.'],
    backTranslation: 'They said: "a grain in a hair", and Allah is forgiving and merciful.', glossaryTerms: ['m.allah'], mark: 'machine', label: 'ترجمة آلية', status: 'draft', reviewer: null, ...extra,
  })
  const ref = 'HadeethEnc 65268: https://hadeethenc.com/ar/browse/hadith/65268'
  it('allows the reference of a kept hadith, and nothing else Latin', async () => {
    const ok = `አሉም፦ "حبة في شعرة" (${ref})፤ አላህም መሐሪና አዛኝ ነው።`
    expect(((await checkMuyassarRow(row(ok, { hadithQuotes: [HQ] }), 'am', c)) as { errors: string[] }).errors).toEqual([])
    const bad = `አሉም፦ "حبة في شعرة" (${ref})፤ Allah መሐሪና አዛኝ ነው።`
    expect(((await checkMuyassarRow(row(bad, { hadithQuotes: [HQ] }), 'am', c)) as { errors: string[] }).errors.join()).toMatch(/Latin letters in Amharic: Allah/)
  })
  it('still refuses a Latin reference the row does not declare', async () => {
    const s = `አሉም፦ "حبة في شعرة" (${ref})፤ አላህም መሐሪና አዛኝ ነው።`
    expect(((await checkMuyassarRow(row(s), 'am', c)) as { errors: string[] }).errors.join()).toMatch(/Latin letters in Amharic/)
  })
})

describe('add239 §1.3: a run across two ayat, quoted by a quote of each', () => {
  const rows = [
    { sura: 37, aya: 22, text: 'احشروا الذين ظلموا وأزواجهم وما كانوا يعبدون' },
    { sura: 37, aya: 23, text: 'من دون الله فاهدوهم إلى صراط الجحيم' },
  ]
  const idx = quranRunIndex(rows)
  const ayahText = (r: string) => rows.find((x) => `${x.sura}:${x.aya}` === r)?.text
  const q = (ref: string, ar: string) => ({ kind: 'ayah', ref, sura: 37, aya: Number(ref.split(':')[1]), ar, span: true })
  const ar = 'وأنكروا ما كانوا يعبدون من دون الله وقالوا'
  const runsWith = (quotes: unknown[]) => {
    const spans = humanQuoteSpans(quotes, ayahText)
    return crossSuraRuns(ar, '16:27', idx, { quoted: spans.map((s: { words: string[] }) => ({ words: s.words, edge: [] })) })
  }
  it('finds the run when it is not quoted, or only one half of it is', () => {
    expect(runsWith([])).toHaveLength(1)
    expect(runsWith([q('37:22', 'وما كانوا يعبدون')])).toHaveLength(1)
    expect(runsWith([q('37:23', 'من دون الله')])).toHaveLength(1)
  })
  it('lets the end of one ayah and the start of the next quote it together', () => {
    expect(runsWith([q('37:22', 'وما كانوا يعبدون'), q('37:23', 'من دون الله')])).toEqual([])
  })
  it('does not join a quote that is not at the end of its ayah, or two ayat that are not side by side', () => {
    expect(runsWith([q('37:22', 'احشروا الذين'), q('37:23', 'من دون الله')])).toHaveLength(1)
    expect(humanQuoteSpans([q('37:22', 'وما كانوا يعبدون'), q('37:23', 'من دون الله')], ayahText)).toHaveLength(3)
    expect(humanQuoteSpans([q('37:22', 'وما كانوا يعبدون'), { ...q('37:24', 'من دون الله'), aya: 24 }], (r: string) => (r === '37:24' ? 'من دون الله' : ayahText(r)))).toHaveLength(2)
  })
})

describe('add239 §1.1: the Hausa «¡» of the source is held, not published and not corrected', () => {
  it('names ha only', () => {
    expect(Object.keys(HELD_CHARS)).toEqual(['ha'])
    expect(HELD_CHARS.ha.test('Rãnar ¡iyãma')).toBe(true)
    expect(HELD_CHARS.ha.test('Rãnar Ƙiyãma')).toBe(false)
    expect(HELD_CHARS.ha.test('“¦ammãni ga Ubangijĩna')).toBe(true) // Gummi's broken «Ɗ» (ha 18:23–24)
    expect(HELD_CHARS.ha.test('Ɗammãni ga Ubangijĩna')).toBe(false)
  })
  it('no published explain file carries «¦» (any language) or a Hausa «¡» (Spanish «¡» is punctuation)', () => {
    const dir = path.join(ROOT, 'web/public/explain')
    const bad = fs.readdirSync(dir).flatMap((l) => (fs.statSync(path.join(dir, l)).isDirectory() ? fs.readdirSync(path.join(dir, l)).map((f) => `${l}/${f}`) : []))
      .filter((f) => (f.startsWith('ha/') ? /[¡¦]/ : /¦/).test(fs.readFileSync(path.join(dir, f), 'utf8')))
    expect(bad).toEqual([])
  })
  const dataDir = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR ?? '/tmp'), 'held-'))
  it('holds a row with «¡» and leaves the others to the checker', async () => {
    const mk = (id: string, text: string) => ({ id, text })
    fs.writeFileSync(path.join(dataDir, 'ha.json'), JSON.stringify({ rows: [mk('quran:16:92', 'a Rãnar ¡iyãma'), mk('quran:1:1', 'ok')] }))
    const res = await publishMuyassar({ verdicts: JSON.stringify({ pass: ['quran:16:92|ha', 'quran:1:1|ha'] }), dataDir, outDir: path.join(dataDir, 'out'), reviewedAt: '2026-11-22', dryRun: true, ctxOf: async () => ({ source: () => null, scope: null }) })
    expect(res.held).toEqual(['quran:16:92|ha'])
    expect(res.written).toEqual([])
    expect(res.refused.map((x: { key: string }) => x.key)).toEqual(['quran:1:1|ha']) // not held: the checker has its say
  })
})

describe('add239 §1.3-1.4: the held rows, one per ayah of a shared Muyassar text, all checked', () => {
  const have = fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))
  it.skipIf(!have)('ha 16:27 and 16:28, ha 10:1 to 15:1, am 2:59 and so 2:220 pass the checker with their shared text alike', async () => {
    const { muyassarContext } = await import('../../scripts/translate/check.mjs' as string)
    const want: Record<string, string[]> = { ha: ['16:27', '16:28', '10:1', '11:1', '12:1', '15:1'], am: ['2:59'], so: ['2:220'] }
    for (const [lang, ids] of Object.entries(want)) {
      const ctx = await muyassarContext(lang)
      const rows = new Map<string, { id: string; text: string }>(read(`data/method2/muyassar/${lang}.json`).rows.map((r: { id: string }) => [r.id, r]))
      for (const id of ids) {
        const r = rows.get(`quran:${id}`)
        expect(r, `${lang} ${id}`).toBeTruthy()
        expect(((await checkMuyassarRow(r, lang, ctx)) as { errors: string[] }).errors).toEqual([])
      }
    }
    const ha = read('data/method2/muyassar/ha.json').rows
    const t = (id: string) => ha.find((r: { id: string }) => r.id === `quran:${id}`).text
    expect(t('16:27')).toBe(t('16:28'))
    expect(new Set(['10:1', '11:1', '12:1', '15:1'].map(t)).size).toBe(1)
  })
})
