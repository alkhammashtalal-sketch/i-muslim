// Decision 154: the Prophet's wording that the Muyassar gives with no «رواه» (scripts/translate/muyassar-hadith-scan.mjs).
// Made-up Arabic, not a source text.
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { checkMuyassarRow, muyassarEntries } from '../../scripts/translate/check.mjs'
// @ts-expect-error a plain .mjs script
import { hadithIndex, hadithRuns, keptIn, quranKeys, translatedRuns, wordsOf } from '../../scripts/translate/muyassar-hadith-scan.mjs'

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
