// Decision 154: the Prophet's wording that the Muyassar gives with no «رواه» (scripts/translate/muyassar-hadith-scan.mjs).
// Made-up Arabic, not a source text.
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { checkMuyassarRow, muyassarEntries } from '../../scripts/translate/check.mjs'
// @ts-expect-error a plain .mjs script
import { commonErrors, commonKeys, hadithIndex, hadithRuns, keptIn, quranKeys, runOpts, translatedRuns, wordsOf } from '../../scripts/translate/muyassar-hadith-scan.mjs'

const HADITH = [{ id: '900001', hadeeth: 'عن أبي هريرة رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم: «أكرموا ضيفكم قبل أن يأتيكم الغد وأحسنوا إليه»' }]
const idx = hadithIndex(HADITH)
const none = new Set<string>()

describe('hadith-wording scan', () => {
  it('finds a run of four words across a sentence boundary, with the diacritics and the folds off', () => {
    const runs = hadithRuns('قال المفسر. أَكْرِمُوا ضَيْفَكُمْ. قَبْلَ أن يأتيكم الغد، ثم قال غيره', idx, none)
    expect(runs).toHaveLength(1)
    expect(runs[0].ids).toEqual(['900001'])
    expect(runs[0].words.join(' ')).toBe('أكرموا ضيفكم قبل أن يأتيكم الغد')
  })
  it('does not count three words, nor a blessing formula', () => {
    expect(hadithRuns('أكرموا ضيفكم قبل', idx, none)).toEqual([])
    expect(hadithRuns('قال رسول الله صلى الله عليه وسلم', idx, none)).toEqual([])
    expect(wordsOf('عن أبي هريرة رضي الله عنه قال')).toContain('|')
  })
  it('leaves out a run that is in the Quran', () => {
    const q = quranKeys([{ text: 'أكرموا ضيفكم قبل أن يأتيكم' }])
    expect(hadithRuns('أكرموا ضيفكم قبل أن', idx, q)).toEqual([])
  })
  it('reports a run translated, not one kept in Arabic', () => {
    const ar = 'وفي الحديث أكرموا ضيفكم قبل أن يأتيكم الغد'
    expect(translatedRuns({ ar, text: 'Honour your guest before tomorrow comes.' }, idx, none).runs).toHaveLength(1)
    const kept = 'Dan Rasulullah berkata "أكرموا ضيفكم قبل أن يأتيكم الغد" (HadeethEnc 900001).'
    expect(translatedRuns({ ar, text: kept }, idx, none).runs).toEqual([])
    expect(keptIn({ words: ['أكرموا', 'ضيفكم'] }, kept)).toBe(true)
  })
  it('an exception needs a reason and a run to excuse', () => {
    const ar = 'أكرموا ضيفكم قبل أن يأتيكم'
    const row = { ar, text: 'Hormati tetamu.', hadithExceptions: [{ run: 'أكرموا ضيفكم قبل أن يأتيكم', reason: 'ordinary Arabic' }] }
    expect(translatedRuns(row, idx, none)).toEqual({ runs: [], unused: [] })
    expect(translatedRuns({ ...row, hadithExceptions: [{ run: 'أكرموا ضيفكم قبل أن يأتيكم' }] }, idx, none).runs).toHaveLength(1)
    expect(translatedRuns({ ...row, hadithExceptions: [{ run: 'كلام آخر هنا', reason: 'x' }] }, idx, none).unused).toEqual(['كلام آخر هنا'])
  })
  it('the checker: an error for a new row, a warning for a row published as it is', async () => {
    const ar = 'أكرموا ضيفكم قبل أن يأتيكم الغد.'
    const row = { id: 'quran:1:1', ar, sentences: ['Hormati tetamu kamu sebelum esok tiba.'], text: 'Hormati tetamu kamu sebelum esok tiba.', backSentences: ['Honour your guest before tomorrow comes.'], backTranslation: 'Honour your guest before tomorrow comes.', glossaryTerms: [], mark: 'machine', label: 'ترجمة آلية', status: 'draft', reviewer: null }
    const gl = { muyassar: { terms: {} } }
    const base = { gl, source: () => ar, ayah: () => ({ ar: 'x', en: 'y' }), scope: null, hadithScan: async () => ({ idx, quran: none }) }
    void muyassarEntries
    const fresh = await checkMuyassarRow(row, 'ms', { ...base, publishedText: () => null })
    expect(fresh.errors.some((e: string) => e.includes('decision 154'))).toBe(true)
    const pub = await checkMuyassarRow(row, 'ms', { ...base, publishedText: () => row.text })
    expect(pub.errors.some((e: string) => e.includes('decision 154'))).toBe(false)
    expect(pub.warnings.some((e: string) => e.includes('decision 154'))).toBe(true)
  })
})

// Review 30: the exclusions widened (made-up Arabic again, the Quran rows too).
describe('hadith-wording scan, review 30', () => {
  const H = [{ id: '900002', hadeeth: 'قال: «غفر الله لك ما سبق من أمرك، وكلمة الحق هي الباقية، فاذكروا الله عز وجل كثيرا يا قوم»' }]
  const ix = hadithIndex(H)
  it('the Quran keys run across the ayat of one sura, not across suras', () => {
    const q = quranKeys([{ text: 'وقالوا اذكروا', sura: 1 }, { text: 'الله عز يا قوم', sura: 1 }, { text: 'كثيرا يا قوم', sura: 2 }])
    expect(q.has('وقالوا اذكروا الله عز')).toBe(true)
    expect(q.has('عز يا قوم كثيرا')).toBe(false)
  })
  it('a Quran key is kept with the «و» or «ف» of its first word off', () => {
    const q = quranKeys([{ text: 'وكلمة الحق هي الباقية', sura: 1 }])
    expect(hadithRuns('إن كلمة الحق هي الباقية أبدا', ix, q)).toEqual([])
  })
  it('the formulas of glorifying Allah are breaks, whole words only', () => {
    expect(wordsOf('فاذكروا الله عز وجل كثيرا')).toEqual(['فاذكروا', 'الله', '|', 'كثيرا'])
    expect(wordsOf('قال الله تعالى لهم')).toEqual(['قال', 'الله', '|', 'لهم'])
    expect(wordsOf('السلام عليكم ورحمة الله وبركاته')).toEqual(['السلام', 'عليكم', 'ورحمه', 'الله', 'وبركاته'])
    expect(wordsOf('تعالى الله عما يقولون')).toEqual(['تعالى', 'الله', 'عما', 'يقولون'])
  })
  it("a run made only of the words of the ayat the text explains is the ayah's wording (ha 48:3)", () => {
    const ar = 'ثم ليغفر الله لك ما سبق من ذنبك'
    expect(hadithRuns(ar, ix, new Set())).toHaveLength(1)
    const ayahWords = new Set(wordsOf('ليغفر لك الله ما سبق من ذنبك'))
    expect(hadithRuns(ar, ix, new Set(), { ayahWords })).toEqual([])
  })
  it('the named common phrases: in every row, or in the rows of their ayat only', () => {
    const c = commonKeys([{ run: 'غفر الله لك ما سبق', reason: 'x' }, { run: 'وكلمة الحق هي الباقية', reason: 'y', ayahs: ['2:5'] }])
    const scan = { common: c }
    expect(translatedRuns({ id: 'quran:9:9', ar: 'غفر الله لك ما سبق', text: 'Diampuni.' }, ix, new Set(), scan).runs).toEqual([])
    expect(translatedRuns({ id: 'quran:2:5', ar: 'وكلمة الحق هي الباقية', text: 'Kalimah.' }, ix, new Set(), scan).runs).toEqual([])
    expect(translatedRuns({ id: 'quran:2:6', ar: 'وكلمة الحق هي الباقية', text: 'Kalimah.' }, ix, new Set(), scan).runs).toHaveLength(1)
    expect(runOpts('quran:2:5', scan).skip.size).toBe(3)
    expect(commonErrors([{ run: 'ثلاث كلمات فقط', reason: 'x' }, { run: 'أربع كلمات هنا الآن' }, { run: 'أربع كلمات هنا الآن', reason: 'z', ayahs: ['2'] }])).toHaveLength(3)
  })
  it('the list in the repository passes its own checks', async () => {
    const fs = await import('node:fs')
    const list = JSON.parse(fs.readFileSync(new URL('../../scripts/translate/muyassar-hadith-common.json', import.meta.url), 'utf8')).phrases
    expect(list.length).toBeGreaterThan(0)
    expect(commonErrors(list)).toEqual([])
  })
})

describe('Urdu keeps a hadith with its reference (review 30)', () => {
  it('the reference and its URL are the only Latin letters allowed', async () => {
    const ar = 'فدخلوا يزحفون على أستاههم، ثم قال غيره.'
    const url = 'https://hadeethenc.com/ar/browse/hadith/900001'
    const hq = [{ kind: 'hadith', ar: 'فدخلوا يزحفون على أستاههم', source: 'HadeethEnc', hadith: '900001', url }]
    const base = { gl: { muyassar: { terms: {} } }, source: () => ar, ayah: () => ({ ar: 'x', en: 'y' }), scope: null }
    const row = (text: string) => ({ id: 'quran:1:1', ar, sentences: [text], text, backSentences: ['Then he said.'], backTranslation: 'Then he said.', glossaryTerms: [], hadithQuotes: hq, mark: 'machine', label: 'ترجمة آلية', status: 'draft', reviewer: null })
    const ok = await checkMuyassarRow(row(`تو "فدخلوا يزحفون على أستاههم" (HadeethEnc 900001: ${url})، پھر کسی اور نے کہا۔`), 'ur', base)
    expect(ok.errors.filter((e: string) => /Latin/.test(e))).toEqual([])
    const bad = await checkMuyassarRow(row(`تو "فدخلوا يزحفون على أستاههم" (HadeethEnc 900001: ${url})، پھر Allah نے کہا۔`), 'ur', base)
    expect(bad.errors.some((e: string) => /Latin letters in Urdu: Allah/.test(e))).toBe(true)
  })
})
