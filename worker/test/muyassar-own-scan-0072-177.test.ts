// Decision 177: six or more words of the Muyassar's Arabic that are the wording of the ayah it explains, or of the four ayat on each side,
// with no declared quote (scripts/translate/muyassar-own-scan.mjs, and check.mjs --muyassar for a row, as a warning). The ha 34:1 shape
// «ما في السموات وما في الأرض» is the named case; made-up words stand for the others (not source texts).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { ownAyahRuns, neighbourhood, wordingRuns, declaredSpans, OWN_RADIUS, MIN_OWN_RUN } from '../../scripts/translate/muyassar-own-scan.mjs'
// @ts-expect-error a plain .mjs script
import { checkMuyassarRow, muyassarEntries, muyassarGlossaryTerms } from '../../scripts/translate/check.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const AYAT: Record<string, string> = {
  '34:1': 'الْحَمْدُ لِلَّهِ الَّذِي لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ وَلَهُ الْحَمْدُ فِي الْآخِرَةِ',
  '1:1': 'الف باء جيم دال هاء راء وقد زاي',
  '5:1': 'سين صاد ضاد',
  '5:2': 'طاء ظاء عين',
  '5:3': 'غين فاء قاف كاف لام ميم',
  '5:4': 'نون هاء',
  '5:5': 'حاء خاء ذال رام شين ثاء',
  '5:6': 'تاء راء مين نيم جيم همز',
  '6:1': 'سين نِعْمَتَ عين فاء قاف كاف لام ميم',
  '6:10': 'باء عِبَادِ جيم دال هاء راء زاي',
  '7:1': 'سين وقد الف باء جيم دال هاء',
  '7:2': 'عند الف باء جيم دال هاء',
  '7:4': 'قد الف باء جيم دال هاء',
  '7:3': 'الذين الف باء جيم دال هاء',
  '8:1': 'في الف باء جيم دال هاء',
  '8:10': 'لكم الف باء جيم دال هاء وقد زاي',
  '9:1': 'سين صاد ضاد طاء ظاء التي عين',
  '9:10': 'سين صاد ضاد طاء ظاء ونحن عين',
  '6:20': 'طاء أَن لَّا تاء ثاء خاء ذال',
}
const q = { ayahText: (ref: string) => AYAT[ref] }
const run = (ar: string, id: string, extra: Record<string, unknown> = {}) => ownAyahRuns({ id, ar, text: 'Text.', ...extra }, q) as { words: string[]; refs: string[] }[]

describe('decision 177: the explained ayah and the four on each side', () => {
  it('finds the ha 34:1 shape: its own wording, six words, with no declaration', () => {
    const ar = 'الذي له ملك ما في السموات وما في الأرض، والثناء التام في الآخرة'
    const found = run(ar, 'quran:34:1')
    expect(found).toHaveLength(1)
    expect(found[0].words.join(' ')).toBe('ما في السموات وما في الأرض')
    expect(found[0].refs).toEqual(['34:1 (own)'])
  })

  it('is quiet when the row declares the run: humanQuotes `ar`, partialQuotes, hadithQuotes or the Arabic bytes kept', () => {
    const ar = 'الذي له ملك ما في السموات وما في الأرض، والثناء التام'
    const span = 'ما في السموات وما في الأرض'
    expect(run(ar, 'quran:34:1', { humanQuotes: [{ kind: 'ayah', ref: '34:1', ar: 'مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ', span: true }] })).toEqual([])
    expect(run(ar, 'quran:34:1', { partialQuotes: [{ ref: '34:1', ar: span }] })).toEqual([])
    expect(run(ar, 'quran:34:1', { hadithQuotes: [{ kind: 'hadith', ar: span, source: 'HadeethEnc', hadith: '1', url: 'u' }] })).toEqual([])
    expect(run(ar, 'quran:34:1', { text: `Er sagte: ${span}.` })).toEqual([])
    // a declaration of another words does not hide it
    expect(run(ar, 'quran:34:1', { partialQuotes: [{ ref: '34:1', ar: 'الحمد لله الذي له' }] })).toHaveLength(1)
  })

  it('folds «السموات» and «السماوات» into one word, as the checker does', () => {
    for (const w of ['السموات', 'السماوات']) {
      const found = run(`له ملك ما في ${w} وما في الأرض والثناء`, 'quran:34:1')
      expect(found).toHaveLength(1)
      expect(found[0].words).toHaveLength(6)
    }
  })

  it("the checker's folds reach the run: the open taa (decision 99), the dropped final «ي» (77), «ألا» for «أن لا» (107)", () => {
    expect(run('قال نعمة عين فاء قاف كاف لام ثم', 'quran:6:1')[0].words).toHaveLength(6)
    expect(run('قال عبادي جيم دال هاء راء زاي ثم', 'quran:6:10')[0].words).toHaveLength(6)
    expect(run('قال طاء ألا تاء ثاء خاء ذال ثم', 'quran:6:20')[0].words).toHaveLength(6)
  })

  it('five words are no run; seven are one', () => {
    expect(MIN_OWN_RUN).toBe(6)
    expect(run('قال ما في السموات وما في ثم', 'quran:34:1')).toEqual([])
    expect(run('قال ما في السموات وما في الأرض وله ثم', 'quran:34:1')[0].words).toHaveLength(7)
  })

  it('decision 173: a particle in the sixth place, which opens a clause of the Muyassar, does not make a run', () => {
    // باء جيم دال هاء راء + «وقد» (the sixth, a particle): five words of the ayah, then the Muyassar's own «وقد» clause
    expect(run('قال باء جيم دال هاء راء وقد فعل', 'quran:1:1')).toEqual([])
    // a bare particle too («قد» of 2:247 «وقال لهم نبيهم إن الله قد أرسل»), and one that ends the text opens no clause: the run stands
    expect(run('قال الف باء جيم دال هاء راء ثم', 'quran:1:1')).toHaveLength(1)
    expect(run('قال باء جيم دال هاء راء وقد', 'quran:1:1')).toHaveLength(1)
    // the sixth is no particle: six words are a run; and with the particle after them (seven words) it is still one
    expect(run('قال الف باء جيم دال هاء راء فعل', 'quran:1:1')).toHaveLength(1)
    expect(run('قال باء جيم دال هاء راء وقد زاي', 'quran:1:1')[0].words).toHaveLength(7)
  })

  it('finds a run of a neighbour ayah up to four ayat away, and none from the fifth', () => {
    expect(OWN_RADIUS).toBe(4)
    const near = neighbourhood('quran:5:1', q) as { aya: number; d: number }[]
    expect(near.map((x) => x.aya)).toEqual([1, 2, 3, 4, 5])
    const from3 = run('قال غين فاء قاف كاف لام ميم ثم', 'quran:5:1')
    expect(from3).toHaveLength(1)
    expect(from3[0].refs).toEqual(['5:3 (±2)'])
    const from5 = run('قال حاء خاء ذال رام شين ثاء ثم', 'quran:5:1')
    expect(from5[0].refs).toEqual(['5:5 (±4)'])
    expect(run('قال تاء راء مين نيم جيم همز ثم', 'quran:5:1')).toEqual([])
    // the declared run of a neighbour is quiet
    expect(run('قال غين فاء قاف كاف لام ميم ثم', 'quran:5:1', { partialQuotes: [{ ref: '5:3', ar: 'غين فاء قاف كاف لام ميم' }] })).toEqual([])
  })

  it('a full stop inside one ayah does not cut a run (decisions 101, 106: 39:9, 2:214, 2:261); a comma never does', () => {
    // 5:3 «غين فاء قاف كاف لام ميم»: the stop falls between two words of one ayah, so the six words are one run
    const across = run('قال غين فاء قاف كاف لام. ميم ثم', 'quran:5:1')
    expect(across).toHaveLength(1)
    expect(across[0].words.join(' ')).toBe('غين فاء قاف كاف لام ميم')
    // two words, a question mark, four words (39:9: neither side reaches six)
    expect(run('قال غين فاء؟ قاف كاف لام ميم ثم', 'quran:5:1')[0].words).toHaveLength(6)
    expect(run('قال غين فاء قاف كاف لام، ميم ثم', 'quran:5:1')).toHaveLength(1)
  })

  it('a full stop at an ayah end cuts the run (53:29 «… إلا الحياة الدنيا. ذلك الذي …», «ذلك» of 53:30)', () => {
    // 5:5 ends «… شين ثاء» and 5:6 begins «تاء راء»: five words of 5:5, a stop, the next ayah's first word, then the Muyassar's own
    expect(run('قال خاء ذال رام شين ثاء. تاء قال', 'quran:5:5')).toEqual([])
    // with no stop the same words are one run across the two ayat
    expect(run('قال خاء ذال رام شين ثاء تاء قال', 'quran:5:5')[0].words).toHaveLength(6)
    // six words on one side of the stop stay a run of their own, and the stop is not crossed
    const left = run('قال حاء خاء ذال رام شين ثاء. تاء راء قال', 'quran:5:5')
    expect(left).toHaveLength(1)
    expect(left[0].words.join(' ')).toBe('حاء خاء ذال رام شين ثاء')
  })

  it('decision 101: an interjection between two dashes does not cut a run', () => {
    const found = run('قال غين فاء قاف -أيها الرسول- كاف لام ميم ثم', 'quran:5:1')
    expect(found).toHaveLength(1)
    expect(found[0].words.join(' ')).toBe('غين فاء قاف كاف لام ميم')
    // declared, it is quiet
    expect(run('قال غين فاء قاف -أيها الرسول- كاف لام ميم ثم', 'quran:5:1', { partialQuotes: [{ ref: '5:3', ar: 'غين فاء قاف' }, { ref: '5:3', ar: 'كاف لام ميم' }] })).toEqual([])
  })

  it('decision 173 (b): a sixth-place particle followed by the ayah\'s own next word (declared) is not dropped', () => {
    // «باء … راء وقد» is uncovered, and «وقد» hangs on the ayah's «زاي», which the row quotes: the six words stand
    const found = run('قال باء جيم دال هاء راء وقد زاي ثم', 'quran:1:1', { partialQuotes: [{ ref: '1:1', ar: 'زاي' }] })
    expect(found).toHaveLength(1)
    expect(found[0].words.join(' ')).toBe('باء جيم دال هاء راء وقد')
  })

  it('decision 182: a leading preposition governed by the Muyassar\'s word before it is left out (2:220 «فيما ينفعكم في الدنيا …»)', () => {
    // «قال» is the Muyassar's own word and governs «في»: the ayah's wording is the five words after it, no run
    expect(run('قال في الف باء جيم دال هاء', 'quran:8:1')).toEqual([])
    // at the start of the text or of a sentence it has no such head: the run stands
    expect(run('في الف باء جيم دال هاء', 'quran:8:1')).toHaveLength(1)
    expect(run('قال. في الف باء جيم دال هاء', 'quran:8:1')).toHaveLength(1)
    // seven words with one edge out are still six: a run
    expect(run('قال لكم الف باء جيم دال هاء وقد', 'quran:8:10')[0].words).toHaveLength(7)
  })

  it('decision 182: both edges at once (33:53 «وما ينبغي لكم أن تؤذوا رسول الله، ولا أن تتزوجوا»): seven words, five of them the ayah\'s', () => {
    expect(run('قال لكم الف باء جيم دال هاء وقد فعل', 'quran:8:10')).toEqual([])
    // the trailing particle followed by the ayah's own next word hangs on the ayah's wording: the run goes on, and stands
    expect(run('قال لكم الف باء جيم دال هاء وقد زاي فعل', 'quran:8:10')[0].words).toHaveLength(8)
  })

  it('decision 182: a leading particle, bare or joined, or a relative noun heads the ayah\'s own words and stays (3:84 «ولا نفرق», 60:1 «قد كفروا»)', () => {
    expect(run('قال وقد الف باء جيم دال هاء', 'quran:7:1')).toHaveLength(1)
    expect(run('قال قد الف باء جيم دال هاء', 'quran:7:4')).toHaveLength(1)
    expect(run('قال الذين الف باء جيم دال هاء', 'quran:7:3')).toHaveLength(1)
  })

  it('decision 182: an adverb at the edge is not excluded (33:5 «عند»)', () => {
    expect(run('قال عند الف باء جيم دال هاء', 'quran:7:2')).toHaveLength(1)
  })

  it('decision 182: a leading edge next to the row\'s declared words of the ayah is the ayah\'s, and stays', () => {
    // «سين» (the ayah's word before «وقد») is in the run; the row quoting «سين» leaves six words whose leading word follows the ayah's own
    expect(run('قال سين وقد الف باء جيم دال هاء', 'quran:7:1')[0].words).toHaveLength(7)
    const found = run('قال سين وقد الف باء جيم دال هاء', 'quran:7:1', { partialQuotes: [{ ref: '7:1', ar: 'سين' }] })
    expect(found).toHaveLength(1)
    expect(found[0].words.join(' ')).toBe('وقد الف باء جيم دال هاء')
  })

  it('decision 180 at the trailing edge: a relative noun heading the Muyassar\'s clause is left out (5:21 «… المقدسة التي وعد»)', () => {
    expect(run('قال سين صاد ضاد طاء ظاء التي وعد', 'quran:9:1')).toEqual([])
    expect(run('قال سين صاد ضاد طاء ظاء التي', 'quran:9:1')).toHaveLength(1)
  })

  it('decision 173 (b) at the trailing edge: «ونحن» opening the Muyassar\'s nominal clause is left out (3:84 «… منهم، ونحن لله وحده منقادون»)', () => {
    expect(run('قال سين صاد ضاد طاء ظاء ونحن منقادون', 'quran:9:10')).toEqual([])
    expect(run('قال سين صاد ضاد طاء ظاء ونحن عين', 'quran:9:10')[0].words).toHaveLength(7)
  })

  it('a run that crosses two ayat is read as one', () => {
    expect(wordingRuns('هاء وقد زاي ثم', 1, [], 6)).toEqual([])
    const crossing = run('قال نون هاء حاء خاء ذال رام', 'quran:5:4')
    expect(crossing[0].words.join(' ')).toBe('نون هاء حاء خاء ذال رام')
  })

  it('decision 115: a formula of blessing or glorifying between the ayah\'s words does not cut the run (5:75 «… مريم عليه السلام إلا رسول»)', () => {
    for (const f of ['عليه السلام', 'صلى الله عليه وسلم', 'عز وجل']) {
      const found = run(`قال نون هاء ${f} حاء خاء ذال رام`, 'quran:5:4')
      expect(found).toHaveLength(1)
      expect(found[0].words.join(' ')).toBe('نون هاء حاء خاء ذال رام')
    }
    // the formula still is no ayah word: five words around it are no run
    expect(run('قال نون هاء عليه السلام حاء خاء ثم', 'quran:5:4')).toEqual([])
  })

  it('declaredSpans reads the braces of the Muyassar and the marked spans only when the row names a partial quote by its ref', () => {
    expect(declaredSpans({ ar: 'قال {الف باء جيم (1:1)} ثم «دال هاء» وانتهى' }, q.ayahText).map((s: { words: string[] }) => s.words.join(' '))).toEqual(['الف باء جيم'])
    expect(declaredSpans({ ar: 'قال «دال هاء» وانتهى', partialQuotes: ['1:1'] }, q.ayahText).map((s: { words: string[] }) => s.words.join(' '))).toEqual(['دال هاء'])
  })

  it('check.mjs: the row gets a warning with the language, the ayah, the run and the file state, never an error', async () => {
    const AR = 'وقال الف باء جيم دال هاء راء وقد زاي لقومه.'
    const DE = ['Und er sagte zu seinem Volk etwas, das sie nicht verstanden und das sie ablehnten.']
    const gl = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/translate/glossary/de.json'), 'utf8'))
    const row = { id: 'quran:1:1', ar: AR, sentences: DE, text: DE[0], backSentences: ['And he said to his people something that they did not understand and that they rejected.'], backTranslation: 'And he said to his people something that they did not understand and that they rejected.', glossaryTerms: muyassarGlossaryTerms(AR, DE[0], muyassarEntries(gl)), mark: 'machine', label: 'ترجمة آلية', status: 'draft', reviewer: null }
    const ctx = (published: string | null) => ({ gl, source: () => AR, ayah: () => ({ ar: 'نص', en: null }), scope: new Set(['quran:1:1']), publishedText: () => published, quranScan: async () => ({ idx: new Map(), ayahText: q.ayahText, ownWordsOf: () => new Set<string>() }) })
    const draft = (await checkMuyassarRow(row, 'de', ctx(null))) as { errors: string[]; warnings: string[] }
    expect(draft.errors.join()).not.toMatch(/decision 177/)
    expect(draft.warnings.join()).toMatch(/de muyassar quran:1:1: «الف باء جيم دال هاء راء وقد زاي» \(8 words\) is wording of 1:1 \(own\).*decision 177\) \[not published\]/)
    const pub = (await checkMuyassarRow(row, 'de', ctx(DE[0]))) as { warnings: string[] }
    expect(pub.warnings.join()).toMatch(/decision 177\) \[published\]/)
    const declared = { ...row, partialQuotes: [{ ref: '1:1', ar: 'الف باء جيم دال هاء راء وقد زاي' }] }
    expect(((await checkMuyassarRow(declared, 'de', ctx(null))) as { warnings: string[] }).warnings.join()).not.toMatch(/decision 177/)
  })
})
