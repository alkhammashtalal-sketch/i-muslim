// Decision 177: six or more words of the Muyassar's Arabic that are the wording of the ayah it explains, or of the four ayat on each side,
// with no declared quote (scripts/translate/muyassar-own-scan.mjs, and check.mjs --muyassar for a row, as a warning). The ha 34:1 shape
// «ما في السموات وما في الأرض» is the named case; made-up words stand for the others (not source texts).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { ownAyahRuns, neighbourhood, wordingRuns, wholeAyahRuns, declaredSpans, OWN_RADIUS, MIN_OWN_RUN, MIN_WHOLE } from '../../scripts/translate/muyassar-own-scan.mjs'
// @ts-expect-error a plain .mjs script
import { checkMuyassarRow, muyassarEntries, muyassarGlossaryTerms } from '../../scripts/translate/check.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
// Without data/processed (GitHub's runners: gate-web.yml) these tests skip, as the other data tests do (add-on 0072-add260).
const HAVE_QURAN = fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))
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
  '15:1': 'سين صاد ضاد طاء ظاء ما أنا عين',
}
const q = { ayahText: (ref: string) => AYAT[ref] }
const run = (ar: string, id: string, extra: Record<string, unknown> = {}) => ownAyahRuns({ id, ar, text: 'Text.', ...extra }, q) as { words: string[]; refs: string[] }[]

describe('decision 177: the explained ayah and the four on each side', () => {
  it('finds the ha 34:1 shape: its own wording, with no declaration', () => {
    const ar = 'الذي له ملك ما في السموات وما في الأرض، والثناء التام في الآخرة'
    const found = run(ar, 'quran:34:1')
    expect(found).toHaveLength(1)
    // decision 200 (a): «ملك», a noun the Muyassar inserts between «له» and «ما» (as «من [جانب] الشجرة»), does not cut the run: eight ayah words
    expect(found[0].words.join(' ')).toBe('الذي له ما في السموات وما في الأرض')
    expect((found[0] as unknown as { text: string }).text).toBe('الذي له ملك ما في السموات وما في الأرض')
    expect(found[0].refs).toEqual(['34:1 (own)'])
  })

  it('is quiet when the row declares the run: humanQuotes `ar`, partialQuotes, hadithQuotes or the Arabic bytes kept', () => {
    // decision 224 (a): with «الذي له [ملك]» before them the six declared words leave «الذي له» undeclared, reported (below)
    const ar = 'وملك ما في السموات وما في الأرض، والثناء التام'
    const span = 'ما في السموات وما في الأرض'
    expect(run(ar, 'quran:34:1', { humanQuotes: [{ kind: 'ayah', ref: '34:1', ar: 'مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ', span: true }] })).toEqual([])
    expect(run(ar, 'quran:34:1', { partialQuotes: [{ ref: '34:1', ar: span }] })).toEqual([])
    expect(run(ar, 'quran:34:1', { hadithQuotes: [{ kind: 'hadith', ar: span, source: 'HadeethEnc', hadith: '1', url: 'u' }] })).toEqual([])
    expect(run(ar, 'quran:34:1', { text: `Er sagte: ${span}.` })).toEqual([])
    // a declaration of another words does not hide it
    expect(run(ar, 'quran:34:1', { partialQuotes: [{ ref: '34:1', ar: 'الحمد لله الذي له' }] })).toHaveLength(1)
    const rest = run(`الذي له ملك ${span}، والثناء التام`, 'quran:34:1', { partialQuotes: [{ ref: '34:1', ar: span }] }) as unknown as Run[]
    expect(rest.map((r) => r.text)).toEqual(['الذي له'])
    expect(rest[0].why).toEqual(['partial'])
  })

  it('folds «السموات» and «السماوات» into one word, as the checker does', () => {
    for (const w of ['السموات', 'السماوات']) {
      const found = run(`له ملك ما في ${w} وما في الأرض والثناء`, 'quran:34:1')
      expect(found).toHaveLength(1)
      expect(found[0].words).toHaveLength(7)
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

  it('finds a run of a neighbour ayah up to four ayat away, and (decision 196) from the fifth on too', () => {
    expect(OWN_RADIUS).toBe(4)
    const near = neighbourhood('quran:5:1', q) as { aya: number; d: number }[]
    expect(near.map((x) => x.aya)).toEqual([1, 2, 3, 4, 5])
    const from3 = run('قال غين فاء قاف كاف لام ميم ثم', 'quran:5:1')
    expect(from3).toHaveLength(1)
    expect(from3[0].refs).toEqual(['5:3 (±2)'])
    const from5 = run('قال حاء خاء ذال رام شين ثاء ثم', 'quran:5:1')
    expect(from5[0].refs).toEqual(['5:5 (±4)'])
    const from6 = run('قال تاء راء مين نيم جيم همز ثم', 'quran:5:1') as unknown as { refs: string[]; why: string[] }[]
    expect(from6).toHaveLength(1)
    expect(from6[0].refs).toEqual(['5:6 (±5)'])
    expect(from6[0].why).toEqual(['distance'])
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

  it.skipIf(!HAVE_QURAN)('check.mjs: the row gets a warning with the language, the ayah, the run and the file state, never an error', async () => {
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

// Decision 201 (b): the gaps the scan closed. The ayat are the source's text (source أ) and the Muyassar's words are short excerpts of its text for
// the named rows; the ayat between 6:137 and 6:151, and between 9:55 and 9:85, are made-up fillers.
const REAL: Record<string, string> = {
  '2:76': 'وَإِذَا لَقُوا الَّذِينَ آمَنُوا قَالُوا آمَنَّا وَإِذَا خَلَا بَعْضُهُمْ إِلَىٰ بَعْضٍ قَالُوا أَتُحَدِّثُونَهُم بِمَا فَتَحَ اللَّهُ عَلَيْكُمْ لِيُحَاجُّوكُم بِهِ عِندَ رَبِّكُمْ ۚ أَفَلَا تَعْقِلُونَ',
  '2:61': 'وَإِذْ قُلْتُمْ يَا مُوسَىٰ لَن نَّصْبِرَ عَلَىٰ طَعَامٍ وَاحِدٍ فَادْعُ لَنَا رَبَّكَ يُخْرِجْ لَنَا مِمَّا تُنبِتُ الْأَرْضُ',
  '28:53': 'وَإِذَا يُتْلَىٰ عَلَيْهِمْ قَالُوا آمَنَّا بِهِ إِنَّهُ الْحَقُّ مِن رَّبِّنَا إِنَّا كُنَّا مِن قَبْلِهِ مُسْلِمِينَ',
  '28:30': 'فَلَمَّا أَتَاهَا نُودِيَ مِن شَاطِئِ الْوَادِ الْأَيْمَنِ فِي الْبُقْعَةِ الْمُبَارَكَةِ مِنَ الشَّجَرَةِ أَن يَا مُوسَىٰ إِنِّي أَنَا اللَّهُ رَبُّ الْعَالَمِينَ',
  '7:204': 'وَإِذَا قُرِئَ الْقُرْآنُ فَاسْتَمِعُوا لَهُ وَأَنصِتُوا لَعَلَّكُمْ تُرْحَمُونَ',
  '27:43': 'وَصَدَّهَا مَا كَانَت تَّعْبُدُ مِن دُونِ اللَّهِ ۖ إِنَّهَا كَانَتْ مِن قَوْمٍ كَافِرِينَ',
  '27:64': 'أَمَّن يَبْدَأُ الْخَلْقَ ثُمَّ يُعِيدُهُ وَمَن يَرْزُقُكُم مِّنَ السَّمَاءِ وَالْأَرْضِ',
  '13:27': 'قُلْ إِنَّ اللَّهَ يُضِلُّ مَن يَشَاءُ وَيَهْدِي إِلَيْهِ مَنْ أَنَابَ',
  '5:45': 'وَكَتَبْنَا عَلَيْهِمْ فِيهَا أَنَّ النَّفْسَ بِالنَّفْسِ وَالْعَيْنَ بِالْعَيْنِ وَالْأَنفَ بِالْأَنفِ وَالْأُذُنَ بِالْأُذُنِ وَالسِّنَّ بِالسِّنِّ وَالْجُرُوحَ قِصَاصٌ',
  '3:179': 'مَّا كَانَ اللَّهُ لِيَذَرَ الْمُؤْمِنِينَ عَلَىٰ مَا أَنتُمْ عَلَيْهِ حَتَّىٰ يَمِيزَ الْخَبِيثَ مِنَ الطَّيِّبِ ۗ وَمَا كَانَ اللَّهُ لِيُطْلِعَكُمْ عَلَى الْغَيْبِ وَلَٰكِنَّ اللَّهَ يَجْتَبِي مِن رُّسُلِهِ مَن يَشَاءُ ۖ فَآمِنُوا بِاللَّهِ وَرُسُلِهِ ۚ وَإِن تُؤْمِنُوا وَتَتَّقُوا فَلَكُمْ أَجْرٌ عَظِيمٌ',
  '4:3': 'وَإِنْ خِفْتُمْ أَلَّا تُقْسِطُوا فِي الْيَتَامَىٰ فَانكِحُوا مَا طَابَ لَكُم مِّنَ النِّسَاءِ مَثْنَىٰ وَثُلَاثَ وَرُبَاعَ ۖ فَإِنْ خِفْتُمْ أَلَّا تَعْدِلُوا فَوَاحِدَةً أَوْ مَا مَلَكَتْ أَيْمَانُكُمْ ۚ ذَٰلِكَ أَدْنَىٰ أَلَّا تَعُولُوا',
  '54:9': 'كَذَّبَتْ قَبْلَهُمْ قَوْمُ نُوحٍ فَكَذَّبُوا عَبْدَنَا وَقَالُوا مَجْنُونٌ وَازْدُجِرَ',
  '6:137': 'وَكَذَٰلِكَ زَيَّنَ لِكَثِيرٍ مِّنَ الْمُشْرِكِينَ قَتْلَ أَوْلَادِهِمْ شُرَكَاؤُهُمْ لِيُرْدُوهُمْ',
  '6:151': 'وَلَا تَقْتُلُوا النَّفْسَ الَّتِي حَرَّمَ اللَّهُ إِلَّا بِالْحَقِّ ۚ ذَٰلِكُمْ وَصَّاكُم بِهِ لَعَلَّكُمْ تَعْقِلُونَ',
}
for (let k = 138; k <= 150; k++) REAL[`6:${k}`] = `ملء${k} حشو${k} سطر${k}`
REAL['9:55'] = 'فَلَا تُعْجِبْكَ أَمْوَالُهُمْ وَلَا أَوْلَادُهُمْ ۚ إِنَّمَا يُرِيدُ اللَّهُ لِيُعَذِّبَهُم بِهَا فِي الْحَيَاةِ الدُّنْيَا وَتَزْهَقَ أَنفُسُهُمْ وَهُمْ كَافِرُونَ'
for (let k = 56; k <= 84; k++) REAL[`9:${k}`] = `ملء${k} حشو${k} سطر${k}`
REAL['9:85'] = 'وَلَا تُعْجِبْكَ أَمْوَالُهُمْ وَأَوْلَادُهُمْ ۚ إِنَّمَا يُرِيدُ اللَّهُ أَن يُعَذِّبَهُم بِهَا فِي الدُّنْيَا وَتَزْهَقَ أَنفُسُهُمْ وَهُمْ كَافِرُونَ'
const real = { ayahText: (ref: string) => REAL[ref] }
type Run = { words: string[]; refs: string[]; text: string; inserted: string[][]; why: string[] }
const scan = (ar: string, id: string, extra: Record<string, unknown> = {}) => ownAyahRuns({ id, ar, text: 'Text.', ...extra }, real) as Run[]
const fake = (ar: string, id: string) => ownAyahRuns({ id, ar, text: 'Text.' }, q) as Run[]

describe('decision 201 (b): the runs the scan did not see', () => {
  it('a dropped or added opening «و»/«ف» (decisions 92, 178): de 2:76 «إذا لقوا …», de 2:61 «فقلتم: يا موسى …»', () => {
    const r61 = scan('وأصابكم الضيق والملل، فقلتم: يا موسى لن نصبر على طعام ثابت لا يتغير مع الأيام', 'quran:2:61')
    expect(r61).toHaveLength(1)
    expect(r61[0].text).toBe('فقلتم يا موسى لن نصبر على طعام')
    expect(r61[0].why).toEqual(['conj'])
    // only at the run's first word: inside a run «و»/«ف» stay a difference
    expect(fake('قال غين وفاء قاف كاف لام ميم ثم', 'quran:5:1')).toEqual([])
    // the row that quotes the ayah's «وإذا لقوا الذين آمنوا قالوا» and «آمنا» (its `ar` with the ayah's «و») declares the run
    const ar76 = 'هؤلاء اليهود إذا لقوا الذين آمنوا قالوا بلسانهم: آمنَّا بدينكم ورسولكم المبشَّر به في التوراة'
    const hq = (ar: string) => ({ kind: 'ayah', ref: '2:76', ar, span: true })
    expect(scan(ar76, 'quran:2:76', { humanQuotes: [hq('وَإِذَا لَقُوا الَّذِينَ آمَنُوا قَالُوا'), hq('آمَنَّا')] })).toEqual([])
  })

  it('one or two inserted words do not cut a run, which is counted by the ayah words (decisions 198 (b), 200 (a), 201 (c), 203 (b))', () => {
    // de 2:76: «إذا لقوا الذين آمنوا قالوا [بلسانهم] آمنا», the dropped «و» and an inserted word: six ayah words
    const r76 = scan('هؤلاء اليهود إذا لقوا الذين آمنوا قالوا بلسانهم: آمنَّا بدينكم ورسولكم المبشَّر به في التوراة', 'quran:2:76')
    expect(r76).toHaveLength(1)
    expect(r76[0].words.join(' ')).toBe('إذا لقوا الذين آمنوا قالوا آمنا')
    expect(r76[0].inserted).toEqual([['بلسانهم']])
    expect(r76[0].why.sort()).toEqual(['conj', 'inserted'])
    // 28:53 «من [عند] ربنا» (198 (b))
    const r53 = scan('قالوا: صدَّقنا به، وعملنا بما فيه، إنه الحق من عند ربنا، إنا كنا من قبل نزوله مسلمين موحدين', 'quran:28:53')
    expect(r53).toHaveLength(1)
    // decision 218 (a): «من قبل[ه] [نزوله] مسلمين», the ayah's pronoun named by the Muyassar's noun, goes on
    expect(r53[0].text).toBe('إنه الحق من عند ربنا إنا كنا من قبل نزوله مسلمين')
    expect(r53[0].words).toHaveLength(9)
    // 28:30 «من [جانب] الشجرة» (200 (a))
    const r30 = scan('في البقعة المباركة من جانب الشجرة: أن يا موسى إني أنا الله رب العالمين، وأن ألق عصاك', 'quran:28:30')
    expect(r30).toHaveLength(1)
    expect(r30[0].text).toBe('في البقعة المباركة من جانب الشجرة أن يا موسى إني أنا الله رب العالمين')
    expect(r30[0].inserted).toEqual([['جانب']])
    // two words; and a run with an insertion is still declared by quotes on its two sides
    expect(fake('قال غين فاء قاف زيد عمرو كاف لام ميم ثم', 'quran:5:1')[0].words.join(' ')).toBe('غين فاء قاف كاف لام ميم')
    expect(ownAyahRuns({ id: 'quran:5:1', ar: 'قال غين فاء قاف زيد كاف لام ميم ثم', text: 'T.', partialQuotes: [{ ref: '5:3', ar: 'غين فاء قاف' }, { ref: '5:3', ar: 'كاف لام ميم' }] }, q)).toEqual([])
  })

  it('what an insertion may not be: three words, a particle or preposition (115: «قل [لهم] إن الله»), a relative noun (202 (c)), across a stop or an ayah end', () => {
    expect(fake('قال غين فاء قاف زيد عمرو بكر كاف لام ميم ثم', 'quran:5:1')).toEqual([])
    expect(fake('قال غين فاء قاف قد كاف لام ميم ثم', 'quran:5:1')).toEqual([])
    expect(fake('قال غين فاء قاف زيد. كاف لام ميم ثم', 'quran:5:1')).toEqual([])
    // 5:4 ends «نون هاء» and 5:5 begins «حاء»: the Muyassar's word between two ayat is its own
    expect(fake('قال نون هاء زيد حاء خاء ذال رام', 'quran:5:4')).toEqual([])
    expect(scan('قل لهم: إن الله يضل مَن يشاء من المعاندين عن الهداية', 'quran:13:27')).toEqual([])
    expect(scan('واسألهم من الذي ينشئ الخلق ثم يعيده، ومَن الذي يرزقكم من السماء بإنزال المطر', 'quran:27:64')).toEqual([])
    // the Muyassar weaving its words all through the ayah's (5:45 «النفس [تقتل] بالنفس، والعين [تفقأ] بالعين …») was silenced here by the
    // one-in-three ratio; decision 210 reports it whole as a 'chain', a warning the reviewer judges (see the decision 210 tests below)
    const r45 = scan('وفرضنا عليهم في التوراة أن النفس تُقْتَل بالنفس، والعين تُفْقَأ بالعين، والأنف يُجْدَع بالأنف، والأذُن تُقْطع بالأذُن، والسنَّ تُقْلَعُ بالسنِّ', 'quran:5:45')
    expect(r45).toHaveLength(1)
    expect(r45[0].why).toContain('chain')
  })

  it('an undashed vocative inside a run does not cut it (decision 196: 7:204 «فاستمعوا له أيها الناس وأنصتوا»)', () => {
    const r = scan('وإذا قرئ القرآن فاستمعوا له أيها الناس وأنصتوا، لتعقلوه رجاء أن يرحمكم الله به.', 'quran:7:204')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('وإذا قرئ القرآن فاستمعوا له أيها الناس وأنصتوا')
    expect(r[0].words).toHaveLength(6)
    expect(r[0].why).toEqual(['vocative'])
    // «يا أيها …» is three words, still one vocative
    expect(fake('قال غين فاء قاف يا أيها الناس كاف لام ميم ثم', 'quran:5:1')).toHaveLength(1)
  })

  it('a pronoun the Muyassar restores does not cut a run (decision 203 (a): 27:43 «ما كانت تعبده من دون الله»); a written «ة» is no pronoun', () => {
    const r = scan('ومَنَعَها عن عبادة الله وحده ما كانت تعبده مِن دون الله تعالى، إنها كانت كافرة', 'quran:27:43')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('ما كانت تعبده من دون الله إنها كانت')
    expect(r[0].why).toEqual(['pronoun'])
    expect(fake('قال سين نعمته عين فاء قاف كاف ثم', 'quran:6:1')[0].why).toEqual(['pronoun'])
    expect(fake('قال غين فاء قافة كاف لام ميم ثم', 'quran:5:1')).toEqual([])
  })

  it('the whole sura is read, not only four ayat on each side (decision 196: 6:137 «النفس التي حرم الله [قتلها] إلا بالحق», 6:151)', () => {
    const ar = 'ليوقعوا هؤلاء الآباء في الهلاك بقتل النفس التي حرم الله قتلها إلا بالحق، وليخلطوا عليهم دينهم'
    const r = scan(ar, 'quran:6:137')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('النفس التي حرم الله قتلها إلا بالحق')
    expect(r[0].refs).toEqual(['6:151 (±14)'])
    expect(r[0].why.sort()).toEqual(['distance', 'inserted'])
    expect(neighbourhood('quran:6:137', real, Infinity)).toHaveLength(15)
    // review 31 on a farther ayah: the Muyassar restating its own ayah within two word edits is not a quote of the farther one (9:55 «… أن يعذبهم
    // بها في الحياة الدنيا» is its own «ليعذبهم بها في الحياة الدنيا», though 9:85 says «أن يعذبهم بها في [الحياة] الدنيا»)
    expect(scan('إنما يريد الله أن يعذبهم بها في الحياة الدنيا بالتعب في تحصيلها', 'quran:9:55')).toEqual([])
    // decision 218 (a): with the words before it, «أموال[هم] [هؤلاء المنافقين]» makes the explained ayah's own run, named by it first
    const r55 = scan('فلا تعجبك -أيها النبي- أموال هؤلاء المنافقين ولا أولادهم، إنما يريد الله أن يعذبهم بها في الحياة الدنيا بالتعب في تحصيلها', 'quran:9:55')
    expect(r55).toHaveLength(1)
    expect(r55[0].refs[0]).toBe('9:55 (own)')
    expect(r55[0].why).toContain('referent')
  })

  it('decision 184 holds with the new reading: the edges are read on the ayah words, and a run under six after them is none', () => {
    // a preposition governed by the Muyassar's word before it, then five ayah words with one inserted: five, no run
    expect(fake('قال في الف باء زيد جيم دال هاء', 'quran:8:1')).toEqual([])
    // a particle opening the Muyassar's clause at the trailing edge, after five ayah words with one inserted: no run
    expect(fake('قال باء جيم زيد دال هاء راء وقد فعل', 'quran:1:1')).toEqual([])
    expect(fake('قال باء جيم زيد دال هاء راء وقد زاي', 'quran:1:1')[0].words).toHaveLength(7)
  })
})

// Decisions 206 and 207. The ayat of 26 and 27:15 are the source's text (source أ), and the Muyassar's words are its text for those ayat, whole or
// in excerpts (the Hausa 77–79 review, and pt 27:15 of the decision 204 review); the ayat of suras 10–14 are made-up.
const R206: Record<string, string> = {
  '26:124': 'إِذْ قَالَ لَهُمْ أَخُوهُمْ هُودٌ أَلَا تَتَّقُونَ',
  '26:125': 'إِنِّي لَكُمْ رَسُولٌ أَمِينٌ',
  '26:126': 'فَاتَّقُوا اللَّهَ وَأَطِيعُونِ',
  '26:127': 'وَمَا أَسْأَلُكُمْ عَلَيْهِ مِنْ أَجْرٍ ۖ إِنْ أَجْرِيَ إِلَّا عَلَىٰ رَبِّ الْعَالَمِينَ',
  '26:137': 'إِنْ هَٰذَا إِلَّا خُلُقُ الْأَوَّلِينَ',
  '26:138': 'وَمَا نَحْنُ بِمُعَذَّبِينَ',
  '26:139': 'فَكَذَّبُوهُ فَأَهْلَكْنَاهُمْ ۗ إِنَّ فِي ذَٰلِكَ لَآيَةً ۖ وَمَا كَانَ أَكْثَرُهُم مُّؤْمِنِينَ',
  '26:142': 'إِذْ قَالَ لَهُمْ أَخُوهُمْ صَالِحٌ أَلَا تَتَّقُونَ',
  '26:143': 'إِنِّي لَكُمْ رَسُولٌ أَمِينٌ',
  '26:217': 'وَتَوَكَّلْ عَلَى الْعَزِيزِ الرَّحِيمِ',
  '26:218': 'الَّذِي يَرَاكَ حِينَ تَقُومُ',
  '26:219': 'وَتَقَلُّبَكَ فِي السَّاجِدِينَ',
  '26:225': 'أَلَمْ تَرَ أَنَّهُمْ فِي كُلِّ وَادٍ يَهِيمُونَ',
  '26:226': 'وَأَنَّهُمْ يَقُولُونَ مَا لَا يَفْعَلُونَ',
  '27:15': 'وَلَقَدْ آتَيْنَا دَاوُودَ وَسُلَيْمَانَ عِلْمًا ۖ وَقَالَا الْحَمْدُ لِلَّهِ الَّذِي فَضَّلَنَا عَلَىٰ كَثِيرٍ مِّنْ عِبَادِهِ الْمُؤْمِنِينَ',
  '10:1': 'سين صاد ضاد طاء ظاء أفلا عين',
  '11:1': 'سين ۖ صاد ضاد',
  '11:2': 'طاء ظاء عين غين',
  '11:3': 'حاء خاء دال راء زاي كاف',
  '12:1': 'سين صاد ضاد',
  '12:6': 'طاء ظاء عين',
  '13:1': 'في طاء ظاء عين',
  '13:2': 'طاء ظاء عين ألا',
  '14:1': 'طاء ظاء عين',
  '14:2': 'ملء حشو سطر',
  '14:3': 'طاء ظاء عين',
}
for (let k = 2; k <= 5; k++) R206[`12:${k}`] = `ملء${k} حشو${k} سطر${k} زيد${k}`
const r206 = { ayahText: (ref: string) => R206[ref] }
const scan206 = (ar: string, id: string, extra: Record<string, unknown> = {}) => ownAyahRuns({ id, ar, text: 'Text.', ...extra }, r206) as Run[]
const M124 = 'إذ قال لهم أخوهم هود: ألا تخشون الله فتخلصوا له العبادة؟ إني مرسَل إليكم لهدايتكم وإرشادكم، حفيظ على رسالة الله، أبلِّغها لكم كما أمرني ربي، فخافوا عقاب الله وأطيعوني فيما جئتكم به من عند الله. وما أطلب منكم على إرشادكم إلى التوحيد أيَّ نوع من أنواع الأجر، ما أجري إلا على رب العالمين.'

describe('decision 206 (a): «ألا» and «أفلا» opening the Muyassar\'s clause drop from a run\'s last word', () => {
  it('26:124–127 «إذ قال لهم أخوهم هود: ألا تخشون …», and 26:142 «… أخوهم صالح ألا تخشون»: five words, no run', () => {
    for (const id of ['quran:26:124', 'quran:26:125', 'quran:26:126', 'quran:26:127']) expect(scan206(M124, id)).toEqual([])
    expect(scan206('إذ قال لهم أخوهم صالح: ألا تخشون عقاب الله، فتُفرِدونه بالعبادة؟', 'quran:26:142')).toEqual([])
    // followed by the ayah's own next word, «ألا» is the ayah's and the run stands (the whole ayah, seven words)
    expect(scan206('إذ قال لهم أخوهم صالح: ألا تتقون الله', 'quran:26:142')[0].words).toHaveLength(7)
  })

  it('«أفلا» as well; inside a run it stays («تعبدونها من دون الله أفلا تعقلون», 21:66)', () => {
    expect(scan206('قال سين صاد ضاد طاء ظاء أفلا تتفكرون', 'quran:10:1')).toEqual([])
    expect(scan206('قال سين صاد ضاد طاء ظاء أفلا عين ثم', 'quran:10:1')[0].words).toHaveLength(7)
  })
})

describe('decision 206 (b): a whole ayah of three words or more that the Muyassar restates', () => {
  it('the Hausa 77–79 rows: 26:138 «وما نحن بمعذبين», 26:218 «الذي يراك حين تقوم», 26:226 «وأنهم يقولون ما لا يفعلون»', () => {
    expect(MIN_WHOLE).toBe(3)
    const r138 = scan206('وقالوا: ما هذا الذي نحن عليه إلا دين الأولين وعاداتهم، وما نحن بمعذبين على ما نفعل مما حَذَّرْتنا منه من العذاب.', 'quran:26:138')
    expect(r138).toHaveLength(1)
    expect(r138[0].text).toBe('وما نحن بمعذبين')
    expect(r138[0].refs).toEqual(['26:138 (own)'])
    expect(r138[0].why).toEqual(['whole'])
    // the row of 26:137 shares the text: 26:138 is its neighbour
    expect(scan206('وقالوا: ما هذا الذي نحن عليه إلا دين الأولين وعاداتهم، وما نحن بمعذبين على ما نفعل.', 'quran:26:137')[0].refs).toEqual(['26:138 (±1)'])
    const r218 = scan206('وفَوِّضْ أمرك إلى الله العزيز الذي لا يغالَب ولا يُقْهَر، الرحيم الذي لا يخذل أولياءه، وهو الذي يراك حين تقوم للصلاة وحدك في جوف الليل', 'quran:26:218')
    expect(r218.map((r) => r.text)).toEqual(['الذي يراك حين تقوم'])
    const r226 = scan206('ألم تر - أيها النبي - أنهم يذهبون كالهائم على وجهه، وأنهم يقولون ما لا يفعلون، يبالغون في مدح أهل الباطل', 'quran:26:226')
    expect(r226.map((r) => r.text)).toEqual(['وأنهم يقولون ما لا يفعلون'])
    expect(r226[0].words).toHaveLength(5)
  })

  it('a three-word ayah the Muyassar does not restate whole is quiet (26:126 «فاتقوا الله وأطيعون» for «فخافوا عقاب الله وأطيعوني»)', () => {
    expect(scan206(M124, 'quran:26:126')).toEqual([])
    // two of its three words are no whole ayah either
    expect(scan206('قال سين صاد ثم', 'quran:12:1')).toEqual([])
    expect(scan206('قال سين صاد زيد ثم', 'quran:12:1')).toEqual([])
  })

  it('up to two inserted words, under the same rules: a particle or preposition cuts, three words cut, a stop cuts', () => {
    expect(scan206('قال سين زيد صاد ضاد ثم', 'quran:12:1')[0].inserted).toEqual([['زيد']])
    expect(scan206('قال سين زيد عمرو صاد ضاد ثم', 'quran:12:1')[0].text).toBe('سين زيد عمرو صاد ضاد')
    expect(scan206('قال سين زيد صاد عمرو ضاد ثم', 'quran:12:1')).toHaveLength(1)
    expect(scan206('قال سين زيد صاد عمرو ضاد بكر ثم', 'quran:12:1')[0].words).toHaveLength(3)
    expect(scan206('قال سين زيد عمرو بكر صاد ضاد ثم', 'quran:12:1')).toEqual([])
    expect(scan206('قال سين زيد صاد عمرو بكر ضاد ثم', 'quran:12:1')).toEqual([])
    expect(scan206('قال سين لهم صاد ضاد ثم', 'quran:12:1')).toEqual([])
    expect(scan206('قال سين قد صاد ضاد ثم', 'quran:12:1')).toEqual([])
    expect(scan206('قال سين زيد. صاد ضاد ثم', 'quran:12:1')).toEqual([])
    // two shorter runs that touch are not one whole ayah when «و» differs between them (6:85 «… وإلياس، وكل هؤلاء الأنبياء من الصالحين»)
    expect(scan206('قال حاء خاء دال وراء زاي كاف ثم', 'quran:11:3')).toEqual([])
    expect(scan206('قال حاء خاء دال راء زاي كاف ثم', 'quran:11:3')).toHaveLength(1)
    expect(scan206('قال وطاء ظاء عين غين ثم', 'quran:11:2')[0].why).toEqual(['conj', 'whole'])
  })

  it('the ayah\'s stop marks are no words; its edges are read as a run\'s (decisions 182, 184, 206 (a))', () => {
    expect(scan206('قال سين صاد ضاد ثم', 'quran:11:1')[0].text).toBe('سين صاد ضاد')
    // a leading preposition governed by the Muyassar's word before it is the Muyassar's: the ayah is not restated whole
    expect(scan206('قال في طاء ظاء عين', 'quran:13:1')).toEqual([])
    expect(scan206('في طاء ظاء عين', 'quran:13:1')[0].words).toHaveLength(4)
    // a trailing «ألا» that opens the Muyassar's clause, likewise
    expect(scan206('قال طاء ظاء عين ألا تخشون', 'quran:13:2')).toEqual([])
    expect(scan206('قال طاء ظاء عين ألا', 'quran:13:2')[0].words).toHaveLength(4)
  })

  it('read among the explained ayat and the four on each side, not farther (12:6 is five from 12:1)', () => {
    expect(scan206('قال طاء ظاء عين ثم', 'quran:12:2')[0].refs).toEqual(['12:6 (±4)'])
    expect(scan206('قال طاء ظاء عين ثم', 'quran:12:1')).toEqual([])
    expect(wholeAyahRuns('قال طاء ظاء عين ثم', 12, neighbourhood('quran:12:1', r206, Infinity))).toEqual([])
  })

  it('declared, it is quiet: an `ar` that says it (the human text\'s footnote mark does not matter, decision 74), a partial quote, the Arabic bytes kept', () => {
    const ar = 'وقالوا: وما نحن بمعذبين على ما نفعل.'
    expect(scan206(ar, 'quran:26:138', { humanQuotes: [{ kind: 'ayah', ref: '26:138', ar: 'وَمَا نَحْنُ بِمُعَذَّبِينَ', text: 'E não seremos castigados.[1]', span: true }] })).toEqual([])
    expect(scan206(ar, 'quran:26:138', { partialQuotes: [{ ref: '26:138', ar: 'وما نحن بمعذبين' }] })).toEqual([])
    expect(scan206(ar, 'quran:26:138', { text: 'انہوں نے کہا: وما نحن بمعذبين' })).toEqual([])
    // a quote of other words does not hide it
    expect(scan206(ar, 'quran:26:138', { partialQuotes: [{ ref: '26:137', ar: 'إن هذا إلا خلق الأولين' }] })).toHaveLength(1)
    // a quote of a part of it leaves the rest undeclared, and the run says which words (ms 3:87 quotes all but «أولئك»)
    const part = scan206('قال طاء ظاء عين غين ثم', 'quran:11:2', { partialQuotes: [{ ref: '11:2', ar: 'ظاء عين غين' }] }) as (Run & { undeclared?: string[] })[]
    expect(part).toHaveLength(1)
    expect(part[0].undeclared).toEqual(['طاء'])
    expect((scan206(ar, 'quran:26:138')[0] as Run & { undeclared?: string[] }).undeclared).toBeUndefined()
  })

  it('two ayat with the same words: the nearer one names the run (109:3 and 109:5)', () => {
    expect(scan206('قال طاء ظاء عين ثم', 'quran:14:3')[0].refs).toEqual(['14:3 (own)'])
  })

  it('a whole ayah inside a run of six or more is that run, reported once', () => {
    const found = scan206('قال إذ قال لهم أخوهم صالح ألا تتقون ثم', 'quran:26:142')
    expect(found).toHaveLength(1)
    expect(found[0].why).toEqual([])
  })
})

describe('decision 207 (a): a preposition joined to its noun between two adjacent ayah words is an inserted word', () => {
  it('pt 27:15 «… الذي فضلنا بهذا على كثير من عباده المؤمنين»: one run of ten ayah words', () => {
    const r = scan206('ولقد آتينا داود وسليمان علمًا فعملا به، وقالا الحمد لله الذي فضَّلنا بهذا على كثير من عباده المؤمنين. وفي الآية دليل على شرف العلم، وارتفاع أهله.', 'quran:27:15')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('وقالا الحمد لله الذي فضلنا بهذا على كثير من عباده المؤمنين')
    expect(r[0].words).toHaveLength(10)
    expect(r[0].inserted).toEqual([['بهذا']])
  })

  it('two joined words («بالله ورسوله») do not cut; a bare preposition with its pronoun («به») does, and at the run\'s edge the phrase is the Muyassar\'s', () => {
    expect(fake('قال غين فاء قاف بالله ورسوله كاف لام ميم ثم', 'quran:5:1')[0].inserted).toEqual([['بالله', 'ورسوله']])
    expect(fake('قال غين فاء قاف للناس كاف لام ميم ثم', 'quran:5:1')[0].inserted).toEqual([['للناس']])
    expect(scan206('وقالا الحمد لله الذي فضلنا به على كثير من عباده المؤمنين', 'quran:27:15')).toEqual([])
    // 200 (b): five ayah words, then «بهذا» at the edge with the Muyassar's own word after it
    expect(scan206('وقالا الحمد لله الذي فضلنا بهذا العلم', 'quran:27:15')).toEqual([])
  })
})

// Decisions 210 and 212. 3:179 and 4:3 are the source's text (source أ) with excerpts of the Muyassar's text for them (de 3:179, de 4:3 and 54:9); the
// ayah of 15:1 and the words around it are made-up.
describe('decision 210: inserted words past the one-in-three ratio, and «و» for the ayah\'s «ف»', () => {
  it('de 3:179 «وإن تؤمنوا [إيمانا صادقا] وتتقوا [ربكم بطاعته] فلكم أجر عظيم»: reported whole, with `why` \'chain\'', () => {
    const r = scan('فآمنوا بالله ورسوله، وإن تؤمنوا إيمانًا صادقًا وتتقوا ربكم بطاعته، فلكم أجر عظيم عند الله.', 'quran:3:179')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('وإن تؤمنوا إيمانا صادقا وتتقوا ربكم بطاعته فلكم أجر عظيم')
    expect(r[0].words).toHaveLength(6)
    expect(r[0].inserted).toEqual([['إيمانا', 'صادقا'], ['ربكم', 'بطاعته']])
    expect(r[0].why.sort()).toEqual(['chain', 'inserted'])
    // under the ratio a run is no chain
    expect(fake('قال غين فاء قاف زيد كاف لام ميم ثم', 'quran:5:1')[0].why).toEqual(['inserted'])
    // each insertion is still at most two words that leave the structure unchanged: three words, or a particle, cut as before
    expect(scan('وإن تؤمنوا إيمانًا صادقًا حقًا وتتقوا ربكم بطاعته، فلكم أجر عظيم عند الله.', 'quran:3:179')).toEqual([])
    expect(scan('وإن تؤمنوا إيمانًا صادقًا وتتقوا لهم، فلكم أجر عظيم عند الله.', 'quran:3:179')).toEqual([])
    // a chain whose inserted word another reading takes as the ayah's (54:9 «قومك [قوم] نوح …» beside «قوم نوح …») is the worse reading: the
    // straight run stands, as before decision 210
    const r9 = scan('كذَّبت قبل قومك -أيها الرسول- قوم نوح فكذَّبوا عبدنا نوحًا، وقالوا: هو مجنون، وانتهروه', 'quran:54:9')
    expect(r9.map((r) => r.text)).toEqual(['قوم نوح فكذبوا عبدنا نوحا وقالوا هو مجنون'])
    expect(r9[0].why).toEqual(['inserted'])
    // the undeclared piece of a chain keeps the label while it holds an inserted word, though it is under the ratio alone (12:100)
    const ar = 'قال الف زيد عمرو باء جيم بكر خالد دال هاء راء وقد زاي ثم'
    expect((fake(ar, 'quran:1:1')[0] as Run).why.sort()).toEqual(['chain', 'inserted'])
    const piece = ownAyahRuns({ id: 'quran:1:1', ar, text: 'T.', partialQuotes: [{ ref: '1:1', ar: 'الف' }] }, q) as Run[]
    expect(piece.map((r) => r.text)).toEqual(['باء جيم بكر خالد دال هاء راء وقد زاي'])
    expect(piece[0].why.sort()).toEqual(['chain', 'inserted'])
    // declared on its sides, it is quiet
    const pq = ['وإن تؤمنوا', 'وتتقوا', 'فلكم أجر عظيم'].map((ar) => ({ ref: '3:179', ar }))
    expect(scan('وإن تؤمنوا إيمانًا صادقًا وتتقوا ربكم بطاعته، فلكم أجر عظيم عند الله.', 'quran:3:179', { partialQuotes: pq })).toEqual([])
  })

  it('de 4:3 «فاتركوهن وانكحوا ما طاب لكم من النساء» for the ayah\'s «فانكحوا»: a run, with `why` \'waw-fa\'', () => {
    const r = scan('وإن خفتم ألا تعدلوا في يتامى النساء اللاتي تحت أيديكم، فاتركوهن وانكحوا ما طاب لكم من النساء من غيرهن', 'quran:4:3')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('وانكحوا ما طاب لكم من النساء')
    expect(r[0].why).toEqual(['waw-fa'])
    // inside a run too: «ف» written for the ayah's «و» does not cut it
    const inside = scan('قال: ما طاب لكم من النساء مثنى فثلاث ورباع', 'quran:4:3')
    expect(inside).toHaveLength(1)
    expect(inside[0].text).toBe('ما طاب لكم من النساء مثنى فثلاث ورباع')
    expect(inside[0].why).toEqual(['waw-fa'])
    // an added «و» inside a run is still a difference (decision 201 (b)), and the swap is only of «و» and «ف»
    expect(fake('قال غين وفاء قاف كاف لام ميم ثم', 'quran:5:1')).toEqual([])
  })
})

describe('decision 212: a bare adverb with its pronoun cuts; «ما أنا» drops from a run\'s end', () => {
  it('(a) «لديهم», «معه» between two adjacent ayah words cut the run as «لهم» does (decision 115)', () => {
    for (const w of ['لديهم', 'معه', 'عندنا']) expect(fake(`قال غين فاء قاف ${w} كاف لام ميم ثم`, 'quran:5:1')).toEqual([])
    expect(fake('قال غين فاء قاف لهم كاف لام ميم ثم', 'quran:5:1')).toEqual([])
    // a noun is still an inserted word, and a bare adverb at the leading edge still stays (decision 182, 33:5 «عند»)
    expect(fake('قال غين فاء قاف زيد كاف لام ميم ثم', 'quran:5:1')).toHaveLength(1)
    expect(run('قال عند الف باء جيم دال هاء', 'quran:7:2')).toHaveLength(1)
  })

  it('(c) «ما أنا» opening the Muyassar\'s clause at the run\'s end drops, both words, as «ونحن» does (decision 184)', () => {
    // seven words, «ما أنا» out: five, no run
    expect(run('قال سين صاد ضاد طاء ظاء ما أنا بقائل', 'quran:15:1')).toEqual([])
    expect(run('قال سين صاد ضاد طاء ظاء وما أنا بقائل', 'quran:15:1')).toEqual([])
    // at the end of the text it opens no clause, and followed by the ayah's own next word it is the ayah's: the run stands
    expect(run('قال سين صاد ضاد طاء ظاء ما أنا', 'quran:15:1')[0].words).toHaveLength(7)
    expect(run('قال سين صاد ضاد طاء ظاء ما أنا عين ثم', 'quran:15:1')[0].words).toHaveLength(8)
  })
})

// Decisions 214 and 218. The ayat of suras 4, 5 and 24 are the source's text (source أ), and the Muyassar's words are excerpts of its text for them
// (the review of German batch 47 and of Hausa 88–90); the ayat of suras 16 and 17 are made-up. The declared quotes of 5:12 and 5:100 are the
// `ar` of the published de rows' humanQuotes.
const R214: Record<string, string> = {
  '4:165': 'رُّسُلًا مُّبَشِّرِينَ وَمُنذِرِينَ لِئَلَّا يَكُونَ لِلنَّاسِ عَلَى اللَّهِ حُجَّةٌ بَعْدَ الرُّسُلِ ۚ وَكَانَ اللَّهُ عَزِيزًا حَكِيمًا',
  '5:12': '۞ وَلَقَدْ أَخَذَ اللَّهُ مِيثَاقَ بَنِي إِسْرَائِيلَ وَبَعَثْنَا مِنْهُمُ اثْنَيْ عَشَرَ نَقِيبًا ۖ وَقَالَ اللَّهُ إِنِّي مَعَكُمْ ۖ لَئِنْ أَقَمْتُمُ الصَّلَاةَ وَآتَيْتُمُ الزَّكَاةَ وَآمَنتُم بِرُسُلِي وَعَزَّرْتُمُوهُمْ وَأَقْرَضْتُمُ اللَّهَ قَرْضًا حَسَنًا لَّأُكَفِّرَنَّ عَنكُمْ سَيِّئَاتِكُمْ وَلَأُدْخِلَنَّكُمْ جَنَّاتٍ تَجْرِي مِن تَحْتِهَا الْأَنْهَارُ ۚ فَمَن كَفَرَ بَعْدَ ذَٰلِكَ مِنكُمْ فَقَدْ ضَلَّ سَوَاءَ السَّبِيلِ',
  '5:54': 'يَا أَيُّهَا الَّذِينَ آمَنُوا مَن يَرْتَدَّ مِنكُمْ عَن دِينِهِ فَسَوْفَ يَأْتِي اللَّهُ بِقَوْمٍ يُحِبُّهُمْ وَيُحِبُّونَهُ أَذِلَّةٍ عَلَى الْمُؤْمِنِينَ أَعِزَّةٍ عَلَى الْكَافِرِينَ يُجَاهِدُونَ فِي سَبِيلِ اللَّهِ وَلَا يَخَافُونَ لَوْمَةَ لَائِمٍ ۚ ذَٰلِكَ فَضْلُ اللَّهِ يُؤْتِيهِ مَن يَشَاءُ ۚ وَاللَّهُ وَاسِعٌ عَلِيمٌ',
  '5:85': 'فَأَثَابَهُمُ اللَّهُ بِمَا قَالُوا جَنَّاتٍ تَجْرِي مِن تَحْتِهَا الْأَنْهَارُ خَالِدِينَ فِيهَا ۚ وَذَٰلِكَ جَزَاءُ الْمُحْسِنِينَ',
  '5:100': 'قُل لَّا يَسْتَوِي الْخَبِيثُ وَالطَّيِّبُ وَلَوْ أَعْجَبَكَ كَثْرَةُ الْخَبِيثِ ۚ فَاتَّقُوا اللَّهَ يَا أُولِي الْأَلْبَابِ لَعَلَّكُمْ تُفْلِحُونَ',
  '5:104': 'وَإِذَا قِيلَ لَهُمْ تَعَالَوْا إِلَىٰ مَا أَنزَلَ اللَّهُ وَإِلَى الرَّسُولِ قَالُوا حَسْبُنَا مَا وَجَدْنَا عَلَيْهِ آبَاءَنَا ۚ أَوَلَوْ كَانَ آبَاؤُهُمْ لَا يَعْلَمُونَ شَيْئًا وَلَا يَهْتَدُونَ',
  '5:119': 'قَالَ اللَّهُ هَٰذَا يَوْمُ يَنفَعُ الصَّادِقِينَ صِدْقُهُمْ ۚ لَهُمْ جَنَّاتٌ تَجْرِي مِن تَحْتِهَا الْأَنْهَارُ خَالِدِينَ فِيهَا أَبَدًا ۚ رَّضِيَ اللَّهُ عَنْهُمْ وَرَضُوا عَنْهُ ۚ ذَٰلِكَ الْفَوْزُ الْعَظِيمُ',
  '24:20': 'وَلَوْلَا فَضْلُ اللَّهِ عَلَيْكُمْ وَرَحْمَتُهُ وَأَنَّ اللَّهَ رَءُوفٌ رَّحِيمٌ',
  '24:28': 'فَإِن لَّمْ تَجِدُوا فِيهَا أَحَدًا فَلَا تَدْخُلُوهَا حَتَّىٰ يُؤْذَنَ لَكُمْ ۖ وَإِن قِيلَ لَكُمُ ارْجِعُوا فَارْجِعُوا ۖ هُوَ أَزْكَىٰ لَكُمْ ۚ وَاللَّهُ بِمَا تَعْمَلُونَ عَلِيمٌ',
  '16:1': 'سين صاد أفلا ضاد طاء ظاء عين',
  '16:2': 'أولم سين صاد ضاد طاء ظاء',
  '17:1': 'سين صاد فيها ضاد طاء ظاء',
  '17:2': 'سين صاد ضاد ۚ طاء ظاء عين',
}
const r214 = { ayahText: (ref: string) => R214[ref] }
const scan214 = (ar: string, id: string, extra: Record<string, unknown> = {}) => ownAyahRuns({ id, ar, text: 'Text.', ...extra }, r214) as Run[]
const runs214 = (ar: string, id: string, n = MIN_OWN_RUN) => wordingRuns(ar, Number(id.split(':')[0]), neighbourhood(`quran:${id}`, r214, Infinity), n) as Run[]

// Decision 241 (c) unifies 207 (a), 212 (a) and 214 (a): the preposition with its pronoun the Muyassar adds cuts wherever it stands. These two
// were runs under the first reading of 214 (a) («a complement of the inserted word»), and are not now.
describe('decision 214 (a) as decision 241 (c) reads it: a preposition with its pronoun the Muyassar adds cuts, after an inserted word too', () => {
  it('de 5:54 «وسوف يأتي الله بقوم [خير منهم] يحبهم ويحبونه»: «منهم» cuts, four and two words', () => {
    expect(scan214('فلن يضروا الله شيئًا، وسوف يأتي الله بقوم خير منهم يُحِبُّهم ويحبونه، رحماء بالمؤمنين أشدَّاء على الكافرين', 'quran:5:54')).toEqual([])
    // with a noun there it is one run of six ayah words
    const r = scan214('فلن يضروا الله شيئًا، وسوف يأتي الله بقوم صالحين يُحِبُّهم ويحبونه، رحماء بالمؤمنين', 'quran:5:54')
    expect(r.map((x) => x.text)).toEqual(['وسوف يأتي الله بقوم صالحين يحبهم ويحبونه'])
  })

  it('4:165 «حجة [يعتذرون بها] بعد [إرسال] الرسل. وكان الله عزيزا»: «بها» cuts, and five words are left', () => {
    expect(scan214('أرسلت رسلا إلى خلقي مبشرين بثوابي، ومنذرين بعقابي؛ لئلا يكون للبشر حجة يعتذرون بها بعد إرسال الرسل. وكان الله عزيزًا.', 'quran:4:165')).toEqual([])
    // decision 244 (b): «[في ملكه]», a bare preposition with its noun, does not cut: «حكيما» makes six, «بها» still cuts before them
    const r = scan214('أرسلت رسلا إلى خلقي مبشرين بثوابي، ومنذرين بعقابي؛ لئلا يكون للبشر حجة يعتذرون بها بعد إرسال الرسل. وكان الله عزيزًا في ملكه، حكيمًا في تدبيره.', 'quran:4:165')
    expect(r.map((x) => x.text)).toEqual(['بعد إرسال الرسل وكان الله عزيزا في ملكه حكيما'])
  })

  it('a preposition and pronoun the Muyassar adds alone, first or second, cut (decision 115); so does a bare preposition after the word', () => {
    expect(scan214('وسوف يأتي الله بقوم منهم يحبهم ويحبونه، رحماء', 'quran:5:54')).toEqual([])
    expect(scan214('وسوف يأتي الله بقوم منهم خير يحبهم ويحبونه، رحماء', 'quran:5:54')).toEqual([])
    expect(scan214('وسوف يأتي الله بقوم خير من يحبهم ويحبونه، رحماء', 'quran:5:54')).toEqual([])
    expect(fake('قال غين فاء قاف زيد لهم كاف لام ميم ثم', 'quran:5:1')).toEqual([])
    expect(fake('قال غين فاء قاف لهم زيد كاف لام ميم ثم', 'quran:5:1')).toEqual([])
    expect(fake('قال غين فاء قاف الله لهم كاف لام ميم ثم', 'quran:5:1')).toEqual([])
    expect(fake('قال غين فاء قاف فعملا به كاف لام ميم ثم', 'quran:5:1')).toEqual([])
    // one word that is no preposition keeps the run
    expect(fake('قال غين فاء قاف زيد كاف لام ميم ثم', 'quran:5:1')).toHaveLength(1)
  })
})

describe('decision 214 (b): the moved interrogative hamza folds as «و»/«ف» do', () => {
  it('5:104 «أيقولون ذلك ولو كان آباؤهم لا يعلمون شيئا» for the ayah\'s «أولو كان …»: six ayah words, with `why` \'hamza\'', () => {
    const r = scan214('قالوا: يكفينا ما ورثناه عن آبائنا من قول وعمل، أيقولون ذلك ولو كان آباؤهم لا يعلمون شيئًا أي: لا يفهمون حقًّا ولا يعرفونه، ولا يهتدون إليه؟', 'quran:5:104')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('ولو كان آباؤهم لا يعلمون شيئا')
    expect(r[0].why).toEqual(['hamza'])
    // the row's `ar` with the ayah's «أولو» declares it (decision 187)
    expect(scan214('أيقولون ذلك ولو كان آباؤهم لا يعلمون شيئًا أي: لا يفهمون', 'quran:5:104', { humanQuotes: [{ kind: 'ayah', ref: '5:104', ar: 'أولو كان آباؤهم لا يعلمون شيئا', span: true }] })).toEqual([])
  })

  it('«فلا» for «أفلا» inside a run, «ولم» for «أولم» at its start; the hamza with its «و» dropped is no fold', () => {
    const inside = scan214('قال سين صاد فلا ضاد طاء ظاء ثم', 'quran:16:1')
    expect(inside.map((r) => r.text)).toEqual(['سين صاد فلا ضاد طاء ظاء'])
    expect(inside[0].why).toEqual(['hamza'])
    expect(scan214('أغفلوا ولم سين صاد ضاد طاء ظاء ثم', 'quran:16:2')[0].words).toHaveLength(6)
    expect(scan214('أغفلوا لم سين صاد ضاد طاء ظاء ثم', 'quran:16:2')).toEqual([])
  })
})

describe('decisions 214 (c) and 218 (a): a noun of one or two words in place of the ayah\'s pronoun keeps the run whole', () => {
  it('24:28 «فإن لم تجدوا في[ها] [بيوت الآخرين] أحدا فلا تدخلوها حتى»', () => {
    const r = scan214('فإن لم تجدوا في بيوت الآخرين أحدًا فلا تدخلوها حتى يوجد مَن يأذن لكم', 'quran:24:28')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('فإن لم تجدوا في بيوت الآخرين أحدا فلا تدخلوها حتى')
    expect(r[0].words).toHaveLength(8)
    expect(r[0].inserted).toEqual([['بيوت', 'الآخرين']])
    expect(r[0].why.sort()).toEqual(['inserted', 'referent'])
  })

  it('5:12 «… جنات تجري من تحت[ها] [قصورها] الأنهار»: the run goes on past «تحت»; the published de quotes declare it', () => {
    const ar = 'وأنفقتم في سبيلي، لأكفِّرنَّ عنكم سيئاتكم، ولأدْخِلَنَّكُم جناتٍ تجري من تحت قصورها الأنهار، فمن جحد هذا الميثاق منكم فقد عدل عن طريق الحق'
    const r = scan214(ar, 'quran:5:12')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('لأكفرن عنكم سيئاتكم ولأدخلنكم جنات تجري من تحت قصورها الأنهار فمن')
    expect(r[0].inserted).toEqual([['قصورها']])
    expect(r[0].why.sort()).toEqual(['inserted', 'referent'])
    const hq = ['لأكفرن عنكم سيئاتكم ولأدخلنكم جنات تجري من تحتها', 'الأنهار'].map((x) => ({ kind: 'ayah', ref: '5:12', ar: x, span: true }))
    expect(scan214(ar, 'quran:5:12', { humanQuotes: hq })).toEqual([])
  })

  it('5:85 and 5:119 are read whole too, and are five ayah words: no run (5:119\'s leading «لهم» follows the Muyassar\'s «وأعمالهم», decision 182)', () => {
    const a85 = 'وطلبهم أن يكونوا مع القوم الصالحين، جنات تجري من تحت أشجارها الأنهار، ماكثين فيها لا يخرجون منها'
    expect(runs214(a85, '5:85', 5).map((r) => r.text)).toEqual(['جنات تجري من تحت أشجارها الأنهار'])
    expect(scan214(a85, 'quran:5:85')).toEqual([])
    const a119 = 'وصدقهم في نياتهم وأقوالهم وأعمالهم، لهم جنات تجري من تحت قصورها الأنهار، ماكثين فيها أبدًا'
    expect(runs214(a119, '5:119').map((r) => r.text)).toEqual(['لهم جنات تجري من تحت قصورها الأنهار'])
    expect(scan214(a119, 'quran:5:119')).toEqual([])
  })

  it('a long relative clause in its place still cuts (24:20 «ولولا فضل الله على[كم] [من وقع في حديث الإفك] ورحمته»), and so do three words', () => {
    const a20 = 'ولولا فَضْلُ الله على مَن وقع في حديث الإفك ورحمته بهم، وأن الله يرحم عباده المؤمنين رحمة واسعة'
    expect(scan214(a20, 'quran:24:20')).toEqual([])
    expect(runs214(a20, '24:20', 5)).toEqual([])
    expect(scan214('قال سين صاد في زيد عمرو بكر ضاد طاء ظاء ثم', 'quran:17:1')).toEqual([])
    expect(scan214('قال سين صاد في زيد عمرو ضاد طاء ظاء ثم', 'quran:17:1')[0].why.sort()).toEqual(['inserted', 'referent'])
  })

  it('the pronoun dropped with no noun in its place is no fold (the Muyassar\'s own phrase)', () => {
    expect(scan214('قال سين صاد في ضاد طاء ظاء ثم', 'quran:17:1')).toEqual([])
  })
})

describe('decision 214 (d): an interjection, two inserted words and a sentence edge together (5:100)', () => {
  const A100 = 'والمال الحرام لا يساوي الحلال، ولو أعجبك -أيها الإنسان- كثرة الخبيث وعدد أهله. فاتقوا الله يا أصحاب العقول الراجحة باجتناب الخبائث'

  it('de 5:100 «ولو أعجبك [-أيها الإنسان-] كثرة الخبيث [وعدد أهله]. فاتقوا الله»: six ayah words before the edge «يا»', () => {
    const r = scan214(A100, 'quran:5:100')
    expect(r).toHaveLength(1)
    // the review counts six, «يا» out at the edge (decisions 184, 222 (d)); the run's words still show it
    expect(r[0].text).toBe('ولو أعجبك أيها الإنسان كثرة الخبيث وعدد أهله فاتقوا الله يا')
    expect(r[0].words).toHaveLength(7)
    expect(r[0].inserted.map((g) => g.join(' '))).toContain('وعدد أهله')
    expect(r[0].why).toContain('inserted')
    // the published de row's two quotes declare it
    const hq = ['ولو أعجبك كثرة الخبيث', 'فاتقوا الله'].map((x) => ({ kind: 'ayah', ref: '5:100', ar: x, span: true }))
    expect(scan214(A100, 'quran:5:100', { humanQuotes: hq })).toEqual([])
  })

  it('the inserted words may end at a full stop only where the ayah itself pauses (its «ۚ»); elsewhere a stop still cuts', () => {
    expect(scan214('قال سين صاد ضاد زيد. طاء ظاء عين ثم', 'quran:17:2')).toHaveLength(1)
    expect(scan214('قال سين صاد زيد. ضاد طاء ظاء عين ثم', 'quran:17:2')).toEqual([])
    expect(fake('قال غين فاء قاف زيد. كاف لام ميم ثم', 'quran:5:1')).toEqual([])
  })
})

// Decisions 223 and 224. The ayat are the source's text (source أ), and the Muyassar's words are its text for them, whole or in excerpts (the
// Hausa 91 review, the German batch 48 review and the fourth ms round); the declared quotes are the `ar` of the de rows of batch 48 as drafted
// before the review fixed them (2a2886b83), of the de rows as published after it, and of the ms rows of round 4 (0781945f6). The ayah of 18:1 and
// the words around it are made-up.
const R224: Record<string, string> = {
  '5:115': 'قَالَ اللَّهُ إِنِّي مُنَزِّلُهَا عَلَيْكُمْ ۖ فَمَن يَكْفُرْ بَعْدُ مِنكُمْ فَإِنِّي أُعَذِّبُهُ عَذَابًا لَّا أُعَذِّبُهُ أَحَدًا مِّنَ الْعَالَمِينَ',
  '6:59': '۞ وَعِندَهُ مَفَاتِحُ الْغَيْبِ لَا يَعْلَمُهَا إِلَّا هُوَ ۚ وَيَعْلَمُ مَا فِي الْبَرِّ وَالْبَحْرِ ۚ وَمَا تَسْقُطُ مِن وَرَقَةٍ إِلَّا يَعْلَمُهَا وَلَا حَبَّةٍ فِي ظُلُمَاتِ الْأَرْضِ وَلَا رَطْبٍ وَلَا يَابِسٍ إِلَّا فِي كِتَابٍ مُّبِينٍ',
  '6:62': 'ثُمَّ رُدُّوا إِلَى اللَّهِ مَوْلَاهُمُ الْحَقِّ ۚ أَلَا لَهُ الْحُكْمُ وَهُوَ أَسْرَعُ الْحَاسِبِينَ',
  '6:84': 'وَوَهَبْنَا لَهُ إِسْحَاقَ وَيَعْقُوبَ ۚ كُلًّا هَدَيْنَا ۚ وَنُوحًا هَدَيْنَا مِن قَبْلُ ۖ وَمِن ذُرِّيَّتِهِ دَاوُودَ وَسُلَيْمَانَ وَأَيُّوبَ وَيُوسُفَ وَمُوسَىٰ وَهَارُونَ ۚ وَكَذَٰلِكَ نَجْزِي الْمُحْسِنِينَ',
  '6:85': 'وَزَكَرِيَّا وَيَحْيَىٰ وَعِيسَىٰ وَإِلْيَاسَ ۖ كُلٌّ مِّنَ الصَّالِحِينَ',
  '6:89': 'أُولَٰئِكَ الَّذِينَ آتَيْنَاهُمُ الْكِتَابَ وَالْحُكْمَ وَالنُّبُوَّةَ ۚ فَإِن يَكْفُرْ بِهَا هَٰؤُلَاءِ فَقَدْ وَكَّلْنَا بِهَا قَوْمًا لَّيْسُوا بِهَا بِكَافِرِينَ',
  '6:91': 'وَمَا قَدَرُوا اللَّهَ حَقَّ قَدْرِهِ إِذْ قَالُوا مَا أَنزَلَ اللَّهُ عَلَىٰ بَشَرٍ مِّن شَيْءٍ ۗ قُلْ مَنْ أَنزَلَ الْكِتَابَ الَّذِي جَاءَ بِهِ مُوسَىٰ نُورًا وَهُدًى لِّلنَّاسِ ۖ تَجْعَلُونَهُ قَرَاطِيسَ تُبْدُونَهَا وَتُخْفُونَ كَثِيرًا ۖ وَعُلِّمْتُم مَّا لَمْ تَعْلَمُوا أَنتُمْ وَلَا آبَاؤُكُمْ ۖ قُلِ اللَّهُ ۖ ثُمَّ ذَرْهُمْ فِي خَوْضِهِمْ يَلْعَبُونَ',
  '6:110': 'وَنُقَلِّبُ أَفْئِدَتَهُمْ وَأَبْصَارَهُمْ كَمَا لَمْ يُؤْمِنُوا بِهِ أَوَّلَ مَرَّةٍ وَنَذَرُهُمْ فِي طُغْيَانِهِمْ يَعْمَهُونَ',
  '6:130': 'يَا مَعْشَرَ الْجِنِّ وَالْإِنسِ أَلَمْ يَأْتِكُمْ رُسُلٌ مِّنكُمْ يَقُصُّونَ عَلَيْكُمْ آيَاتِي وَيُنذِرُونَكُمْ لِقَاءَ يَوْمِكُمْ هَٰذَا ۚ قَالُوا شَهِدْنَا عَلَىٰ أَنفُسِنَا ۖ وَغَرَّتْهُمُ الْحَيَاةُ الدُّنْيَا وَشَهِدُوا عَلَىٰ أَنفُسِهِمْ أَنَّهُمْ كَانُوا كَافِرِينَ',
  '23:40': 'قَالَ عَمَّا قَلِيلٍ لَّيُصْبِحُنَّ نَادِمِينَ',
  '57:20': 'اعْلَمُوا أَنَّمَا الْحَيَاةُ الدُّنْيَا لَعِبٌ وَلَهْوٌ وَزِينَةٌ وَتَفَاخُرٌ بَيْنَكُمْ وَتَكَاثُرٌ فِي الْأَمْوَالِ وَالْأَوْلَادِ ۖ كَمَثَلِ غَيْثٍ أَعْجَبَ الْكُفَّارَ نَبَاتُهُ ثُمَّ يَهِيجُ فَتَرَاهُ مُصْفَرًّا ثُمَّ يَكُونُ حُطَامًا ۖ وَفِي الْآخِرَةِ عَذَابٌ شَدِيدٌ وَمَغْفِرَةٌ مِّنَ اللَّهِ وَرِضْوَانٌ ۚ وَمَا الْحَيَاةُ الدُّنْيَا إِلَّا مَتَاعُ الْغُرُورِ',
  '23:64': 'حَتَّىٰ إِذَا أَخَذْنَا مُتْرَفِيهِم بِالْعَذَابِ إِذَا هُمْ يَجْأَرُونَ',
  '23:95': 'وَإِنَّا عَلَىٰ أَن نُّرِيَكَ مَا نَعِدُهُمْ لَقَادِرُونَ',
  '23:103': 'وَمَنْ خَفَّتْ مَوَازِينُهُ فَأُولَٰئِكَ الَّذِينَ خَسِرُوا أَنفُسَهُمْ فِي جَهَنَّمَ خَالِدُونَ',
  '18:1': 'الف باء جيم دال هاء راء وقد زاي سين',
  '19:1': 'سين صاد ضاد طاء',
}
const r224 = { ayahText: (ref: string) => R224[ref] }
type Run224 = Run & { undeclared?: string[] }
const scan224 = (ar: string, id: string, extra: Record<string, unknown> = {}) => ownAyahRuns({ id, ar, text: 'Text.', ...extra }, r224) as Run224[]
const hq224 = (ref: string, ...ars: string[]) => ({ humanQuotes: ars.map((ar) => ({ kind: 'ayah', ref, ar, span: true })) })
const M62 = 'ثم أعيد هؤلاء المتوفون إلى الله تعالى مولاهم الحق. ألا له القضاء والفصل يوم القيامة بين عباده وهو أسرع الحاسبين.'
const M84 = 'ومننَّا على إبراهيم عليه السلام بأن رزقناه إسحاق ابنًا ويعقوب حفيدًا، ووفَّقنا كلا منهما لسبيل الرشاد، وكذلك وفَّقنا للحق نوحًا -من قبل إبراهيم وإسحاق ويعقوب- وكذلك وفَّقنا للحق من ذرية نوح داود وسليمان وأيوب ويوسف وموسى وهارون عليهم السلام، وكما جزينا هؤلاء الأنبياء لإحسانهم نجزي كل محسن.'
const M130 = 'قال هؤلاء المشركون من الإنس والجن: شَهِدْنا على أنفسنا بأن رسلك قد بلغونا آياتك، وأنذرونا لقاء يومنا هذا، فكذبناهم، وخدعت هؤلاء المشركين زينةُ الحياة الدنيا، وشهدوا على أنفسهم أنهم كانوا جاحدين وحدانية الله تعالى ومكذبين لرسله عليهم السلام.'

describe('decision 223 (a): a whole ayah the Muyassar restates in another order', () => {
  const M95 = 'وإننا لَقادرون على أن نريك ما نَعِدُهم من العذاب.'
  it('23:95 «وإننا لقادرون على أن نريك ما نعدهم» for «وإنا على أن نريك ما نعدهم لقادرون»: reported as a whole ayah', () => {
    const r = scan224(M95, 'quran:23:95')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('وإننا لقادرون على أن نريك ما نعدهم')
    expect(r[0].refs).toEqual(['23:95 (own)'])
    expect(r[0].why.sort()).toEqual(['reordered', 'whole'])
    expect(r[0].undeclared).toBeUndefined()
  })

  it('declared whole (the ms row of round 4 quotes the ayah), it is quiet; a quote of a part leaves the rest undeclared', () => {
    expect(scan224(M95, 'quran:23:95', hq224('23:95', 'وَإِنَّا عَلَىٰ أَن نُّرِيَكَ مَا نَعِدُهُمْ لَقَادِرُونَ'))).toEqual([])
    const part = scan224(M95, 'quran:23:95', hq224('23:95', 'على أن نريك ما نعدهم'))
    expect(part).toHaveLength(1)
    expect(part[0].undeclared).toEqual(['وإنا', 'لقادرون'])
  })

  it('more than one moved word, a missing word, or a word between is no restatement', () => {
    expect(scan224('وإننا لقادرون على نريك أن ما نعدهم من العذاب.', 'quran:23:95')).toEqual([])
    expect(scan224('وإننا لقادرون على أن نريك ما من العذاب.', 'quran:23:95')).toEqual([])
    // with a word between, the six words after «لقادرون حقا» are a run of decision 201 (c), not a reordering
    expect(scan224('وإننا لقادرون حقا على أن نريك ما نعدهم من العذاب.', 'quran:23:95').map((r) => r.why)).toEqual([['inserted']])
    // the same order is the whole ayah of decision 206 (b), not a reordering
    expect(scan224('قال: وإننا على أن نريك ما نعدهم لقادرون', 'quran:23:95')[0].why).not.toContain('reordered')
  })
})

describe('decision 223 (b): a «و» the Muyassar adds after an inserted word folds', () => {
  const M103 = 'ومن قَلَّتْ حسناته في الميزان، ورجحت سيئاته، وأعظمها الشرك، فأولئك هم الذين خابوا وخسروا أنفسهم، في نار جهنم خالدون.'
  it('23:103 «فأولئك [هم] الذين [خابوا] وخسروا أنفسهم في [نار] جهنم خالدون»: seven ayah words', () => {
    const r = scan224(M103, 'quran:23:103')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('فأولئك هم الذين خابوا وخسروا أنفسهم في نار جهنم خالدون')
    expect(r[0].words).toHaveLength(7)
    expect(r[0].inserted).toEqual([['هم'], ['خابوا'], ['نار']])
    expect(r[0].why).toContain('conj-after')
    // the ms row of round 4 declares it
    expect(scan224(M103, 'quran:23:103', hq224('23:103', 'فَأُولَٰئِكَ الَّذِينَ', 'خَسِرُوا أَنفُسَهُمْ فِي جَهَنَّمَ خَالِدُونَ'))).toEqual([])
  })

  it('with no inserted word before it an added «و» inside a run is still a difference', () => {
    expect(scan224('قال: فأولئك الذين وخسروا أنفسهم في جهنم خالدون', 'quran:23:103')).toEqual([])
  })
})

describe('decision 224 (a): a run is covered only when every ayah word of it is declared', () => {
  it('de 6:62 as drafted: «إلى الله مولاهم الحق» quoted, «ألا له» after the stop translated: reported', () => {
    const r = scan224(M62, 'quran:6:62', hq224('6:62', 'إلى الله مولاهم الحق'))
    expect(r.map((x) => x.text)).toEqual(['ألا له'])
    expect(r[0].why).toContain('partial')
    // as published after the review, quiet
    expect(scan224(M62, 'quran:6:62', hq224('6:62', 'إلى الله مولاهم الحق', 'ألا له الحكم'))).toEqual([])
  })

  it('de 6:84 as drafted: «من ذرية نوح» translated before the quoted names', () => {
    const r = scan224(M84, 'quran:6:84', hq224('6:84', 'داود وسليمان وأيوب ويوسف وموسى وهارون'))
    expect(r.map((x) => x.text)).toEqual(['من ذرية'])
    expect(scan224(M84, 'quran:6:84', hq224('6:84', 'ومن ذريته داود وسليمان وأيوب ويوسف وموسى وهارون'))).toEqual([])
  })

  it('de 6:130 as drafted: «الحياة الدنيا» and «كانوا» on the two sides of the quote', () => {
    const r = scan224(M130, 'quran:6:130', hq224('6:130', 'وشهدوا على أنفسهم أنهم'))
    expect(r.map((x) => x.text)).toEqual(['الحياة الدنيا', 'كانوا'])
    expect(scan224(M130, 'quran:6:130', hq224('6:130', 'وغرتهم الحياة الدنيا وشهدوا على أنفسهم أنهم كانوا كافرين'))).toEqual([])
  })

  it('the declared span covers the run\'s edge only with its own first (or last) words: de 57:20 «أنما الحياة الدنيا لعب ولهو» does not cover a later «وما الحياة الدنيا»', () => {
    const M20 = 'وفي الآخرة عذاب شديد للكفار ومغفرة من الله ورضوان لأهل الإيمان. وما الحياة الدنيا لمن عمل لها ناسيًا آخرته إلا متاع الغرور.'
    const r = scan224(M20, 'quran:57:20', { partialQuotes: [{ ref: '57:20', ar: 'أنما الحياة الدنيا لعب ولهو' }] })
    expect(r.map((x) => x.text)).toEqual(['وفي الآخرة عذاب شديد للكفار ومغفرة من الله ورضوان لأهل الإيمان وما الحياة الدنيا'])
  })

  it('decision 71 stands: one or two words after a stop, when the other side reaches six, stay translated', () => {
    const pq = { partialQuotes: [{ ref: '18:1', ar: 'الف باء جيم دال هاء راء' }] }
    expect(scan224('قال الف باء جيم دال هاء راء. وقد زاي فعل', 'quran:18:1', pq)).toEqual([])
    // with no stop the same words are one sentence: reported
    expect(scan224('قال الف باء جيم دال هاء راء وقد زاي فعل', 'quran:18:1', pq).map((x) => x.text)).toEqual(['وقد زاي'])
  })

  it('an excluded edge is still left out of the remainder (decision 184): a trailing particle opening the Muyassar\'s clause', () => {
    expect(scan224('قال الف باء جيم دال هاء راء وقد فعل', 'quran:18:1', { partialQuotes: [{ ref: '18:1', ar: 'الف باء جيم دال هاء راء' }] })).toEqual([])
  })
})

describe('decision 224 (b): the folds the scan missed in batch 48', () => {
  it('6:91 «ما لم تعلموه أنتم ولا آباؤكم، قل: الله»: «تعلموه» for «تعلموا» (the pronoun takes the place of the separating alif)', () => {
    const r = scan224('وعلَّمكم الله معشر العرب بالقرآنِ -الذي أنزله عليكم، فيه خبر مَن قبلكم ومَن بعدكم، وما يكون بعد موتكم- ما لم تعلموه أنتم ولا آباؤكم، قل: الله هو الذي أنزله', 'quran:6:91')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('ما لم تعلموه أنتم ولا آباؤكم قل الله')
    expect(r[0].why).toEqual(['pronoun'])
  })

  it('6:110 «كما لم يؤمنوا ب[ه→آيات القرآن] [عند نزولها] أول مرة»: a preposition with its pronoun, the noun joined to it', () => {
    const r = scan224('ونقلب أفئدتهم وأبصارهم، فنحول بينها وبين الانتفاع بآيات الله، فلا يؤمنون بها كما لم يؤمنوا بآيات القرآن عند نزولها أول مرة، ونتركهم في تمرُّدهم على الله متحيِّرين', 'quran:6:110')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('كما لم يؤمنوا بآيات القرآن عند نزولها أول مرة')
    expect(r[0].words).toHaveLength(6)
    expect(r[0].why).toContain('referent')
    // a joined preposition with another pronoun, or a bare preposition with its pronoun the Muyassar adds, still cuts
    expect(scan224('فلا يؤمنون كما لم يؤمنوا بهم عند نزولها أول مرة', 'quran:6:110')).toEqual([])
  })

  it('6:84 «من ذرية نوح» for «ومن ذريته»: a noun with its pronoun (214 (c), already folded by its open taa)', () => {
    const r = scan224(M84, 'quran:6:84')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('من ذرية نوح داود وسليمان وأيوب ويوسف وموسى وهارون')
    expect(r[0].why).toContain('referent')
  })

  it('6:85 «… وإلياس، وكل [هؤلاء الأنبياء] عليهم السلام من الصالحين»: two inserted words beside a blessing, «و» where the ayah pauses', () => {
    const M85 = 'وكذلك هدينا زكريا ويحيى وعيسى وإلياس، وكل هؤلاء الأنبياء عليهم السلام من الصالحين.'
    const r = scan224(M85, 'quran:6:85')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('زكريا ويحيى وعيسى وإلياس وكل هؤلاء الأنبياء من الصالحين')
    expect(r[0].words).toHaveLength(7)
    expect(r[0].inserted).toEqual([['هؤلاء', 'الأنبياء']])
    expect(r[0].why).toContain('conj-pause')
    // the de row as published declares it
    expect(scan224(M85, 'quran:6:85', hq224('6:85', 'وزكريا ويحيى وعيسى وإلياس كل من الصالحين'))).toEqual([])
    // where the ayah does not pause an added «و» is still a difference (6:85's «ويحيى» for a made-up «يحيى» stays cut, 11:3 above)
    expect(scan224('قال سين صاد وضاد طاء ثم', 'quran:19:1')).toEqual([])
  })

  it('6:89 «فقد وكلنا بها قوما [آخرين] -أي: المهاجرين … القيامة- ليسوا بها بكافرين»: one word beside a long dashed interjection', () => {
    const M89 = 'فإن يجحد -أيها الرسول- بآيات هذا القرآن الكفارُ من قومك، فقد وكلنا بها قومًا آخرين -أي: المهاجرين والأنصار وأتباعهم إلى يوم القيامة- ليسوا بها بكافرين، بل مؤمنون بها، عاملون بما تدل عليه.'
    const r = scan224(M89, 'quran:6:89')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('فقد وكلنا بها قوما آخرين ليسوا بها بكافرين')
    expect(r[0].words).toHaveLength(7)
    expect(scan224(M89, 'quran:6:89', hq224('6:89', 'فقد وكلنا بها قوما', 'ليسوا بها بكافرين'))).toEqual([])
  })
})

describe('decision 224 (c): a gloss «أي: …» of one or two words between two adjacent ayah words does not cut', () => {
  it('6:59 «وعند[ه→الله] -جل وعلا- مفاتح الغيب أي: خزائن الغيب، لا يعلمها إلا هو»: seven ayah words', () => {
    const M59 = 'وعند الله -جل وعلا- مفاتح الغيب أي: خزائن الغيب، لا يعلمها إلا هو، ومنها: علم الساعة، ونزول الغيث، وما في الأرحام، والكسب في المستقبل، ومكان موت الإنسان، ويعلم كل ما في البر والبحر، وما تسقط من ورقة من نبتة إلا يعلمها'
    const r = scan224(M59, 'quran:6:59')
    // decision 244 (b): «[من نبتة]» does not cut, so the second run goes on to «إلا يعلمها»
    expect(r.map((x) => x.text)).toEqual(['وعند الله مفاتح الغيب أي خزائن الغيب لا يعلمها إلا هو', 'ويعلم كل ما في البر والبحر وما تسقط من ورقة من نبتة إلا يعلمها'])
    expect(r[0].words).toHaveLength(7)
    expect(r[0].why).toContain('gloss')
    expect(r[0].why).toContain('referent')
    // the de row as published quotes the second run only: the first stays reported
    expect(scan224(M59, 'quran:6:59', hq224('6:59', 'ويعلم', 'ما في البر والبحر وما تسقط من ورقة', 'إلا يعلمها')).map((x) => x.text)).toEqual(['وعند الله مفاتح الغيب أي خزائن الغيب لا يعلمها إلا هو'])
  })

  it('a longer gloss cuts', () => {
    expect(scan224('وعند الله مفاتح الغيب أي خزائن الغيب كلها، لا يعلمها إلا هو، ومنها', 'quran:6:59')).toEqual([])
  })
})

describe('decision 223 (5:115): a conditional or relative «من» opening the Muyassar\'s clause drops from a run\'s last edge', () => {
  const M115 = 'قال الله تعالى: إني منزل مائدة الطعام عليكم، فمن يجحد منكم وحدانيتي ونبوة عيسى عليه السلام بعد نزول المائدة فإني أعذبه عذابًا شديدًا، لا أعذبه أحدًا من العالمين. وقد نزلت المائدة كما وعد الله.'
  it('«قال الله إني منزل[ها→مائدة الطعام] عليكم، فمن يجحد»: five ayah words, no run', () => {
    expect(scan224(M115, 'quran:5:115').map((x) => x.text)).toEqual(['فإني أعذبه عذابا شديدا لا أعذبه أحدا من العالمين'])
    // the ms row of round 4 quotes the other run: quiet
    expect(scan224(M115, 'quran:5:115', hq224('5:115', 'فَإِنِّي أُعَذِّبُهُ عَذَابًا', 'لَّا أُعَذِّبُهُ أَحَدًا مِّنَ الْعَالَمِينَ'))).toEqual([])
  })
})

// Decision 229, from the Hausa 92 review: the ayat are the source's text (source أ) and the Muyassar's words its text for them.
describe('decision 229: a naming word before two inserted words, and a pronoun moved to «ال»', () => {
  it('(b) 23:40 «وقال [الله مجيبًا لدعوته]: عمّا قليل ليصبحنّ نادمين»: «الله» is transparent before the two-word limit, a whole ayah', () => {
    const M40 = 'وقال الله مجيبًا لدعوته: عمَّا قليل ليصبحُنَّ نادمين، أي: بعد زمن قريب سيصير هؤلاء المكذبون نادمين.'
    const r = scan224(M40, 'quran:23:40')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('وقال الله مجيبا لدعوته عما قليل ليصبحن نادمين')
    expect(r[0].inserted).toEqual([['الله', 'مجيبا', 'لدعوته']])
    expect(r[0].why).toContain('whole')
    expect(r[0].why).toContain('naming')
    // three words with no naming word still cut, and so does a preposition after «الله» (decision 115, 2:30 «قال [الله لهم]»)
    expect(scan224('وقال الملك مجيبًا لدعوته: عمَّا قليل ليصبحُنَّ نادمين، أي', 'quran:23:40')).toEqual([])
    expect(scan224('وقال الله لهم مجيبًا: عمَّا قليل ليصبحُنَّ نادمين، أي', 'quran:23:40')).toEqual([])
  })

  it('23:64 «حتى إذا أخذنا [المترفين وأهل البطر منهم] [بعذابنا] إذا هم»: the pronoun moved to «ال» and back, seven ayah words', () => {
    const M64 = 'حتى إذا أخذنا المترفين وأهل البطر منهم بعذابنا، إذا هم يرفعون أصواتهم يتضرعون مستغيثين.'
    const r = scan224(M64, 'quran:23:64')
    expect(r).toHaveLength(1)
    expect(r[0].text).toBe('حتى إذا أخذنا المترفين وأهل البطر منهم بعذابنا إذا هم')
    expect(r[0].words).toHaveLength(7)
    expect(r[0].why).toContain('moved')
    // the inserted words without the pronoun's «منهم» are three words, and cut
    expect(scan224('حتى إذا أخذنا المترفين وأهل البطر والغنى بعذابنا، إذا هم يرفعون', 'quran:23:64')).toEqual([])
  })
})

// Decision 232: the ayat are the source's text (source أ) and the Muyassar's words its text for them; the declared quotes are the `ar` of the
// published ms rows (0781945f6).
const R232: Record<string, string> = {
  '2:244': 'وَقَاتِلُوا فِي سَبِيلِ اللَّهِ وَاعْلَمُوا أَنَّ اللَّهَ سَمِيعٌ عَلِيمٌ',
  '2:262': 'الَّذِينَ يُنفِقُونَ أَمْوَالَهُمْ فِي سَبِيلِ اللَّهِ ثُمَّ لَا يُتْبِعُونَ مَا أَنفَقُوا مَنًّا وَلَا أَذًى ۙ لَّهُمْ أَجْرُهُمْ عِندَ رَبِّهِمْ وَلَا خَوْفٌ عَلَيْهِمْ وَلَا هُمْ يَحْزَنُونَ',
  '12:90': 'قَالُوا أَإِنَّكَ لَأَنتَ يُوسُفُ ۖ قَالَ أَنَا يُوسُفُ وَهَٰذَا أَخِي ۖ قَدْ مَنَّ اللَّهُ عَلَيْنَا ۖ إِنَّهُ مَن يَتَّقِ وَيَصْبِرْ فَإِنَّ اللَّهَ لَا يُضِيعُ أَجْرَ الْمُحْسِنِينَ',
}
const r232 = { ayahText: (ref: string) => R232[ref] }
const scan232 = (ar: string, id: string, extra: Record<string, unknown> = {}, exempt?: Run[]) => ownAyahRuns({ id, ar, text: 'Text.', ...extra }, r232, MIN_OWN_RUN, exempt ? { exempt } : {}) as Run[]
const hq232 = (ref: string, ...ars: string[]) => ({ humanQuotes: ars.map((ar) => ({ kind: 'ayah', ref, ar, span: true })) })

describe('decision 232: the one-word rest of a run quoted in part', () => {
  it('(a) a speech verb before the quote stays translated, and is listed apart as \'partial-exempt\' (ms 12:90 «قالوا»، «قال»)', () => {
    const M90 = 'قالوا: أإنَّك لأنت يوسف؟ قال: نعم أنا يوسف، وهذا شقيقي، قد تفضَّل الله علينا، فجمع بيننا بعد الفرقة'
    const exempt: Run[] = []
    expect(scan232(M90, 'quran:12:90', hq232('12:90', 'أَإِنَّكَ لَأَنتَ يُوسُفُ', 'أَنَا يُوسُفُ وَهَٰذَا'), exempt)).toEqual([])
    expect(exempt.map((r) => r.text)).toEqual(['قالوا', 'قال'])
    expect(exempt.every((r) => r.why.includes('partial-exempt'))).toBe(true)
  })

  it('(a) a bare particle or preposition at the run\'s edge stays translated (ms 2:262 «ما أنفقوا من [الخيرات]»)', () => {
    const exempt: Run[] = []
    const M262 = 'الذين يخرجون أموالهم في الجهاد وأنواع الخير، ثم لا يتبعون ما أنفقوا من الخيرات مَنّاً على مَن أعطَوه'
    expect(scan232(M262, 'quran:2:262', hq232('2:262', 'ثُمَّ لَا يُتْبِعُونَ مَا أَنفَقُوا'), exempt)).toEqual([])
    expect(exempt.map((r) => r.text)).toEqual(['من'])
  })

  it('(b) «الله» alone is still reported (ms 2:244), and so are a non-speech verb and two words (de 6:130, 6:62)', () => {
    const exempt: Run[] = []
    const M244 = 'وقاتلوا -أيها المسلمون- الكفار لنصرة دين الله، واعلموا أن الله سميع لأقوالكم، عليم بنيَّاتكم وأعمالكم.'
    expect(scan232(M244, 'quran:2:244', hq232('2:244', 'وَاعْلَمُوا أَنَّ اللَّهَ سَمِيعٌ', 'عَلِيمٌ'), exempt).map((r) => r.text)).toEqual(['الله'])
    expect(exempt).toEqual([])
    expect(scan224(M130, 'quran:6:130', hq224('6:130', 'وشهدوا على أنفسهم أنهم')).map((x) => x.text)).toEqual(['الحياة الدنيا', 'كانوا'])
    expect(scan224(M62, 'quran:6:62', hq224('6:62', 'إلى الله مولاهم الحق')).map((x) => x.text)).toEqual(['ألا له'])
  })
})

// Decisions 234 (a), 237 (b)–(c), 238 (d), 240 (a)–(b), 241 (c)–(d) and 242 (b). The ayat are the source's text (source أ), and the Muyassar's
// words are its text for them, whole or in excerpts (the German batch 49 and 50 reviews, the Hausa 93 and 94 reviews, and the fifth ms, pt and
// ur rounds); the declared quotes are the `ar` of the published rows (ms 6:151, 9:55 and 35:11; pt 19:24 and 35:43; ha 21:60). The ayat of
// sura 9 between 9:55 and 9:85 stand in as filler, so that the whole sura is read up to 9:85.
const R242: Record<string, string> = {
  '7:27': 'يَا بَنِي آدَمَ لَا يَفْتِنَنَّكُمُ الشَّيْطَانُ كَمَا أَخْرَجَ أَبَوَيْكُم مِّنَ الْجَنَّةِ يَنزِعُ عَنْهُمَا لِبَاسَهُمَا لِيُرِيَهُمَا سَوْآتِهِمَا ۗ إِنَّهُ يَرَاكُمْ هُوَ وَقَبِيلُهُ مِنْ حَيْثُ لَا تَرَوْنَهُمْ ۗ إِنَّا جَعَلْنَا الشَّيَاطِينَ أَوْلِيَاءَ لِلَّذِينَ لَا يُؤْمِنُونَ',
  '7:50': 'وَنَادَىٰ أَصْحَابُ النَّارِ أَصْحَابَ الْجَنَّةِ أَنْ أَفِيضُوا عَلَيْنَا مِنَ الْمَاءِ أَوْ مِمَّا رَزَقَكُمُ اللَّهُ ۚ قَالُوا إِنَّ اللَّهَ حَرَّمَهُمَا عَلَى الْكَافِرِينَ',
  '7:113': 'وَجَاءَ السَّحَرَةُ فِرْعَوْنَ قَالُوا إِنَّ لَنَا لَأَجْرًا إِن كُنَّا نَحْنُ الْغَالِبِينَ',
  '7:150': 'وَلَمَّا رَجَعَ مُوسَىٰ إِلَىٰ قَوْمِهِ غَضْبَانَ أَسِفًا قَالَ بِئْسَمَا خَلَفْتُمُونِي مِن بَعْدِي ۖ أَعَجِلْتُمْ أَمْرَ رَبِّكُمْ ۖ وَأَلْقَى الْأَلْوَاحَ وَأَخَذَ بِرَأْسِ أَخِيهِ يَجُرُّهُ إِلَيْهِ ۚ قَالَ ابْنَ أُمَّ إِنَّ الْقَوْمَ اسْتَضْعَفُونِي وَكَادُوا يَقْتُلُونَنِي فَلَا تُشْمِتْ بِيَ الْأَعْدَاءَ وَلَا تَجْعَلْنِي مَعَ الْقَوْمِ الظَّالِمِينَ',
  '7:156': '۞ وَاكْتُبْ لَنَا فِي هَٰذِهِ الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ إِنَّا هُدْنَا إِلَيْكَ ۚ قَالَ عَذَابِي أُصِيبُ بِهِ مَنْ أَشَاءُ ۖ وَرَحْمَتِي وَسِعَتْ كُلَّ شَيْءٍ ۚ فَسَأَكْتُبُهَا لِلَّذِينَ يَتَّقُونَ وَيُؤْتُونَ الزَّكَاةَ وَالَّذِينَ هُم بِآيَاتِنَا يُؤْمِنُونَ',
  '8:6': 'يُجَادِلُونَكَ فِي الْحَقِّ بَعْدَمَا تَبَيَّنَ كَأَنَّمَا يُسَاقُونَ إِلَى الْمَوْتِ وَهُمْ يَنظُرُونَ',
  '8:52': 'كَدَأْبِ آلِ فِرْعَوْنَ ۙ وَالَّذِينَ مِن قَبْلِهِمْ ۚ كَفَرُوا بِآيَاتِ اللَّهِ فَأَخَذَهُمُ اللَّهُ بِذُنُوبِهِمْ ۗ إِنَّ اللَّهَ قَوِيٌّ شَدِيدُ الْعِقَابِ',
  '8:54': 'كَدَأْبِ آلِ فِرْعَوْنَ ۙ وَالَّذِينَ مِن قَبْلِهِمْ ۚ كَذَّبُوا بِآيَاتِ رَبِّهِمْ فَأَهْلَكْنَاهُم بِذُنُوبِهِمْ وَأَغْرَقْنَا آلَ فِرْعَوْنَ ۚ وَكُلٌّ كَانُوا ظَالِمِينَ',
  '6:151': '۞ قُلْ تَعَالَوْا أَتْلُ مَا حَرَّمَ رَبُّكُمْ عَلَيْكُمْ ۖ أَلَّا تُشْرِكُوا بِهِ شَيْئًا ۖ وَبِالْوَالِدَيْنِ إِحْسَانًا ۖ وَلَا تَقْتُلُوا أَوْلَادَكُم مِّنْ إِمْلَاقٍ ۖ نَّحْنُ نَرْزُقُكُمْ وَإِيَّاهُمْ ۖ وَلَا تَقْرَبُوا الْفَوَاحِشَ مَا ظَهَرَ مِنْهَا وَمَا بَطَنَ ۖ وَلَا تَقْتُلُوا النَّفْسَ الَّتِي حَرَّمَ اللَّهُ إِلَّا بِالْحَقِّ ۚ ذَٰلِكُمْ وَصَّاكُم بِهِ لَعَلَّكُمْ تَعْقِلُونَ',
  '9:55': 'فَلَا تُعْجِبْكَ أَمْوَالُهُمْ وَلَا أَوْلَادُهُمْ ۚ إِنَّمَا يُرِيدُ اللَّهُ لِيُعَذِّبَهُم بِهَا فِي الْحَيَاةِ الدُّنْيَا وَتَزْهَقَ أَنفُسُهُمْ وَهُمْ كَافِرُونَ',
  '9:85': 'وَلَا تُعْجِبْكَ أَمْوَالُهُمْ وَأَوْلَادُهُمْ ۚ إِنَّمَا يُرِيدُ اللَّهُ أَن يُعَذِّبَهُم بِهَا فِي الدُّنْيَا وَتَزْهَقَ أَنفُسُهُمْ وَهُمْ كَافِرُونَ',
  '19:24': 'فَنَادَاهَا مِن تَحْتِهَا أَلَّا تَحْزَنِي قَدْ جَعَلَ رَبُّكِ تَحْتَكِ سَرِيًّا',
  '21:60': 'قَالُوا سَمِعْنَا فَتًى يَذْكُرُهُمْ يُقَالُ لَهُ إِبْرَاهِيمُ',
  '21:74': 'وَلُوطًا آتَيْنَاهُ حُكْمًا وَعِلْمًا وَنَجَّيْنَاهُ مِنَ الْقَرْيَةِ الَّتِي كَانَت تَّعْمَلُ الْخَبَائِثَ ۗ إِنَّهُمْ كَانُوا قَوْمَ سَوْءٍ فَاسِقِينَ',
  '22:42': 'وَإِن يُكَذِّبُوكَ فَقَدْ كَذَّبَتْ قَبْلَهُمْ قَوْمُ نُوحٍ وَعَادٌ وَثَمُودُ',
  '22:43': 'وَقَوْمُ إِبْرَاهِيمَ وَقَوْمُ لُوطٍ',
  '22:44': 'وَأَصْحَابُ مَدْيَنَ ۖ وَكُذِّبَ مُوسَىٰ فَأَمْلَيْتُ لِلْكَافِرِينَ ثُمَّ أَخَذْتُهُمْ ۖ فَكَيْفَ كَانَ نَكِيرِ',
  '22:77': 'يَا أَيُّهَا الَّذِينَ آمَنُوا ارْكَعُوا وَاسْجُدُوا وَاعْبُدُوا رَبَّكُمْ وَافْعَلُوا الْخَيْرَ لَعَلَّكُمْ تُفْلِحُونَ ۩',
  '28:30': 'فَلَمَّا أَتَاهَا نُودِيَ مِن شَاطِئِ الْوَادِ الْأَيْمَنِ فِي الْبُقْعَةِ الْمُبَارَكَةِ مِنَ الشَّجَرَةِ أَن يَا مُوسَىٰ إِنِّي أَنَا اللَّهُ رَبُّ الْعَالَمِينَ',
  '28:31': 'وَأَنْ أَلْقِ عَصَاكَ ۖ فَلَمَّا رَآهَا تَهْتَزُّ كَأَنَّهَا جَانٌّ وَلَّىٰ مُدْبِرًا وَلَمْ يُعَقِّبْ ۚ يَا مُوسَىٰ أَقْبِلْ وَلَا تَخَفْ ۖ إِنَّكَ مِنَ الْآمِنِينَ',
  '32:8': 'ثُمَّ جَعَلَ نَسْلَهُ مِن سُلَالَةٍ مِّن مَّاءٍ مَّهِينٍ',
  '35:11': 'وَاللَّهُ خَلَقَكُم مِّن تُرَابٍ ثُمَّ مِن نُّطْفَةٍ ثُمَّ جَعَلَكُمْ أَزْوَاجًا ۚ وَمَا تَحْمِلُ مِنْ أُنثَىٰ وَلَا تَضَعُ إِلَّا بِعِلْمِهِ ۚ وَمَا يُعَمَّرُ مِن مُّعَمَّرٍ وَلَا يُنقَصُ مِنْ عُمُرِهِ إِلَّا فِي كِتَابٍ ۚ إِنَّ ذَٰلِكَ عَلَى اللَّهِ يَسِيرٌ',
  '35:43': 'اسْتِكْبَارًا فِي الْأَرْضِ وَمَكْرَ السَّيِّئِ ۚ وَلَا يَحِيقُ الْمَكْرُ السَّيِّئُ إِلَّا بِأَهْلِهِ ۚ فَهَلْ يَنظُرُونَ إِلَّا سُنَّتَ الْأَوَّلِينَ ۚ فَلَن تَجِدَ لِسُنَّتِ اللَّهِ تَبْدِيلًا ۖ وَلَن تَجِدَ لِسُنَّتِ اللَّهِ تَحْوِيلًا',
}
const r242 = { ayahText: (ref: string) => R242[ref] ?? (/^9:(5[6-9]|[6-7]\d|8[0-4])$/.test(ref) ? 'ظظظ' : undefined) }
type Run242 = Run & { ayahOrder?: string[] }
const scan242 = (ar: string, id: string, extra: Record<string, unknown> = {}, exempt?: Run[]) => ownAyahRuns({ id, ar, text: 'Text.', ...extra }, r242, MIN_OWN_RUN, exempt ? { exempt } : {}) as Run242[]
const hq242 = (ref: string, ...ars: string[]) => ({ humanQuotes: ars.map((ar) => ({ kind: 'ayah', ref, ar, span: true })) })
const runs242 = (ar: string, id: string, n = MIN_OWN_RUN) => wordingRuns(ar, Number(id.split(':')[0]), neighbourhood(`quran:${id}`, r242, Infinity), n) as Run[]

describe('decision 234 (a): the change of person, the added question hamza, and a new clause at the ayah\'s pause', () => {
  it('7:50 «أن يفيضوا عليهم من الماء أو مما رزقهم الله» for «أن أفيضوا علينا … رزقكم الله»: reported speech in another person, nine ayah words', () => {
    const M50 = 'واستغاث أهل النار بأهل الجنة طالبين منهم أن يُفيضوا عليهم من الماء، أو مما رزقهم الله من الطعام، فأجابوهم بأن الله تعالى قد حَرَّم الشراب والطعام على الذين جحدوا توحيده، وكذَّبوا رسله.'
    const r = scan242(M50, 'quran:7:50')
    expect(r.map((x) => x.text)).toEqual(['أن يفيضوا عليهم من الماء أو مما رزقهم الله'])
    expect(r[0].words).toHaveLength(9)
    expect(r[0].why).toContain('person')
    // a verb in another tense is no change of person: «فاض» for «أفيضوا» stays a difference
    expect(scan242('طالبين منهم أن فاضوا عليهم من الماء، أو مما رزقهم الله من الطعام', 'quran:7:50').map((x) => x.text)).toEqual([])
  })

  it('7:113 «وجاء السحرة فرعون قالوا: أئن لنا» for «… قالوا إن لنا»: the question hamza the Muyassar adds folds, six ayah words', () => {
    const r = scan242('وجاء السحرة فرعون قالوا: أئنَّ لنا لجائزة ومالا إن غَلَبْنا موسى؟', 'quran:7:113')
    expect(r.map((x) => x.text)).toEqual(['وجاء السحرة فرعون قالوا أئن لنا'])
    expect(r[0].why).toContain('hamza')
    // «أمن» is no hamza on «من»: only a hamza on a hamza's seat, or on «و»/«ف»
    expect(scan242('وجاء السحرة فرعون قالوا أمن لنا', 'quran:7:113')).toEqual([])
  })

  it('7:27 «لا ترونهم [فاحذروهم]. إنا جعلنا الشياطين أولياء»: a new command at the ayah\'s pause cuts (222 (b)); a noun there does not (5:100)', () => {
    const M27 = 'يا بني آدم لا يخدعنَّكم الشيطان، فيزين لكم المعصية، كما زيَّنها لأبويكم آدم وحواء، فأخرجهما بسببها من الجنة، ينزع عنهما لباسهما الذي سترهما الله به؛ لتنكشف لهما عوراتهما. إن الشيطان يراكم هو وذريته وجنسه وأنتم لا ترونهم فاحذروهم. إنَّا جعلنا الشياطين أولياء للكفار الذين لا يوحدون الله، ولا يصدقون رسله، ولا يعملون بهديه.'
    expect(scan242(M27, 'quran:7:27').filter((x) => x.text.includes('فاحذروهم'))).toEqual([])
    // a noun at the same place keeps the run whole (decision 222 (b): «وإن كان اسمًا أو وصفًا فالتتابع متصل»)
    expect(scan242('وأنتم لا ترونهم وأمثالهم. إنَّا جعلنا الشياطين أولياء للكفار', 'quran:7:27').map((x) => x.text)).toEqual(['لا ترونهم وأمثالهم إنا جعلنا الشياطين أولياء'])
  })
})

describe('decision 237 (b): any one naming word is transparent, not «الله» alone', () => {
  it('22:77 «يا أيها الذين آمنوا [بالله ورسوله محمد ﷺ] اركعوا واسجدوا»: «محمد» names «رسوله», six ayah words', () => {
    const M77 = 'يا أيها الذين آمنوا بالله ورسوله محمد صلى الله عليه وسلم اركعوا واسجدوا في صلاتكم، واعبدوا ربكم وحده لا شريك له، وافعلوا الخير؛ لتفلحوا،'
    const r = scan242(M77, 'quran:22:77')
    // the blessing is a formula, left out of the run's words (decision 115); decision 244 (b): «[في صلاتكم]» does not cut (eight words)
    expect(r.map((x) => x.text)).toEqual(['يا أيها الذين آمنوا بالله ورسوله محمد اركعوا واسجدوا في صلاتكم واعبدوا ربكم'])
    expect(r[0].words).toHaveLength(8)
    expect(r[0].why).toContain('naming')
  })

  it('7:150 «برأس أخيه يجره إليه، قال [هارون مستعطفًا يا] ابن»: a prophet\'s name after «قال»; another noun there is no name, and three words cut', () => {
    const M150 = 'وألقى موسى ألواح التوراة غضبا على قومه الذين عبدوا العجل، وغضبًا على أخيه هارون، وأمسك برأس أخيه يجره إليه، قال هارون مستعطفًا: يا ابن أمي: إن القوم استذلوني وعدُّوني ضعيفًا'
    const r = scan242(M150, 'quran:7:150')
    // decision 244 (b): «أمي» for «أم» goes on to «إن القوم»
    expect(r.map((x) => x.text)).toEqual(['برأس أخيه يجره إليه قال هارون مستعطفا يا ابن أمي إن القوم'])
    expect(r[0].why).toContain('naming')
    expect(scan242(M150.replace('قال هارون', 'قال أخوه'), 'quran:7:150')).toEqual([])
  })
})

describe('decision 237 (c): a list the Muyassar separates by commas goes on across the ayat; a full stop is decision 180\'s', () => {
  const M42 = 'وإن يكذبك قومك- أيها الرسول- فقد سبقهم في تكذيب رسلهم قوم نوح، وعاد، وثمود، وقوم إبراهيم، وقوم لوط، وأصحاب "مدين" الذين كذبوا شعيبًا، وكذَّب فرعون وقومه موسى'
  it('22:42–44 «قوم نوح، وعاد، وثمود، وقوم إبراهيم، وقوم لوط، وأصحاب مدين»: ten words, one run across three ayat', () => {
    const r = scan242(M42, 'quran:22:42')
    expect(r.map((x) => x.text)).toEqual(['قوم نوح وعاد وثمود وقوم إبراهيم وقوم لوط وأصحاب مدين'])
    expect(r[0].refs).toEqual(['22:42–44 (a run across ayat)'])
    // the ha row as it was, quoting 22:43 alone: the rest of the list is reported (decision 224 (a))
    expect(scan242(M42, 'quran:22:42', hq242('22:43', 'وَقَوْمُ إِبْرَاهِيمَ وَقَوْمُ لُوطٍ')).map((x) => x.text)).toEqual(['قوم نوح وعاد وثمود', 'وأصحاب مدين'])
  })

  it('a full stop at an ayah\'s end cuts the list (180); inside one ayah it does not (8:52 «ب[سبب] ذنوبهم. إن الله قوي»)', () => {
    expect(scan242(M42.replace('وثمود، وقوم', 'وثمود. وقوم'), 'quran:22:42').map((x) => x.text)).toEqual(['وقوم إبراهيم وقوم لوط وأصحاب مدين'])
    const M52 = 'إنَّ ما نزل بالمشركين يومئذ سُنَّة الله في عقاب الطغاة من الأمم السابقة من أمثال فرعون والسابقين له، عندما كذَّبوا رسل الله وجحدوا آياته، فإن الله أنزل بهم عقابه بسبب ذنوبهم. إن الله قوي لا يُقْهر، شديد العقاب لمن عصاه ولم يتب من ذنبه.'
    const four = runs242(M52, '8:52', 4)
    // decision 244 (b): «[لا يقهر]» no longer cuts (it did by decision 115 before): with «شديد العقاب» the six of the German batch 50 review
    expect(four.map((x) => x.text)).toEqual(['ذنوبهم إن الله قوي لا يقهر شديد العقاب'])
    expect(four[0].why).toContain('split')
    expect(scan242(M52, 'quran:8:52').map((x) => x.text)).toEqual(['ذنوبهم إن الله قوي لا يقهر شديد العقاب'])
  })
})

describe('decisions 238 (d) and 242 (b): «أن لا» in two words, wording borrowed from another ayah, and «فهل» at the edge', () => {
  it('ms 6:151 and pt 19:24: the row quotes the ayah\'s «ألا», the Muyassar writes «أن لا»: covered', () => {
    const M151 = 'قل -أيها الرسول- لهم: تعالوا أتل ما حرم ربكم عليكم: أن لا تشركوا معه شيئًا من مخلوقاته في عبادته'
    expect(scan242(M151, 'quran:6:151').map((x) => x.text)).toEqual(['تعالوا أتل ما حرم ربكم عليكم أن لا تشركوا'])
    expect(scan242(M151, 'quran:6:151', hq242('6:151', 'تَعَالَوْا أَتْلُ مَا حَرَّمَ رَبُّكُمْ عَلَيْكُمْ ۖ أَلَّا تُشْرِكُوا'))).toEqual([])
    const M24 = 'فناداها جبريل أو عيسى: أن لا تَحزني، قد جعل ربك تحتك جَدْول ماء.'
    expect(scan242(M24, 'quran:19:24', hq242('19:24', 'أَلَّا تَحْزَنِي', 'قَدْ جَعَلَ رَبُّكِ تَحْتَكِ سَرِيًّا'))).toEqual([])
    // a quote that leaves «أن لا» out still leaves it reported
    expect(scan242(M24, 'quran:19:24', hq242('19:24', 'قَدْ جَعَلَ رَبُّكِ تَحْتَكِ سَرِيًّا')).map((x) => x.text)).toEqual(['أن لا تحزني'])
  })

  it('ms 9:55 «أن يعذبهم بها في الحياة الدنيا» (the «أن يعذبهم» of 9:85): the row\'s quote of its own ayah covers it', () => {
    const M55 = 'فلا تعجبك -أيها النبي- أموال هؤلاء المنافقين ولا أولادهم، إنما يريد الله أن يعذبهم بها في الحياة الدنيا بالتعب في تحصيلها وبالمصائب التي تقع فيها'
    const quotes = hq242('9:55', 'فَلَا تُعْجِبْكَ', 'أَمْوَالُهُمْ وَلَا أَوْلَادُهُمْ', 'إِنَّمَا يُرِيدُ اللَّهُ لِيُعَذِّبَهُم بِهَا فِي الْحَيَاةِ الدُّنْيَا')
    const r = scan242(M55, 'quran:9:55')
    expect(r.map((x) => x.text)).toEqual(['فلا تعجبك أيها النبي أموال هؤلاء المنافقين ولا أولادهم إنما يريد الله أن يعذبهم بها في الحياة الدنيا'])
    expect(r[0].refs).toEqual(['9:55 (own)', '9:85 (±30)'])
    // a quote of its own ayah that leaves «إنما يريد الله أن يعذبهم» out still leaves them reported
    expect(scan242(M55, 'quran:9:55', hq242('9:55', 'فَلَا تُعْجِبْكَ', 'أَمْوَالُهُمْ وَلَا أَوْلَادُهُمْ', 'بِهَا فِي الْحَيَاةِ الدُّنْيَا')).length).toBeGreaterThan(0)
    expect(scan242(M55, 'quran:9:55', quotes)).toEqual([])
  })

  it('de 28:30: three words of 28:31 («وأن ألق عصاك») after the quoted «أن يا موسى …» are no borrowed wording, and stay reported', () => {
    const M30 = 'ناداه الله من جانب الوادي الأيمن لموسى في البقعة المباركة من جانب الشجرة: أن يا موسى إني أنا الله رب العالمين، وأن ألق عصاك، فألقاها موسى، فصارت حية تسعى'
    const r = scan242(M30, 'quran:28:30', hq242('28:30', 'الشجرة: أن يا موسى إني أنا الله رب العالمين'))
    expect(r.map((x) => x.text)).toContain('وأن ألق عصاك')
  })

  it('ms 35:11 «ثم جعل نسله من …»: the words of 32:8, which the row quotes whole, are covered', () => {
    const M11 = 'واللهُ خلق أباكم آدم من تراب، ثم جعل نسله من سلالة من ماء مهين، ثم جعلكم رجالا ونساءً. وما تحمل من أنثى ولا تضع إلا بعلمه'
    const quotes = { humanQuotes: [...hq242('35:11', 'وَاللَّهُ خَلَقَكُم مِّن تُرَابٍ', 'وَمَا تَحْمِلُ مِنْ أُنثَىٰ وَلَا تَضَعُ إِلَّا بِعِلْمِهِ').humanQuotes, { kind: 'ayah', ref: '32:8', ar: 'ثُمَّ جَعَلَ نَسْلَهُ مِن سُلَالَةٍ مِّن مَّاءٍ مَّهِينٍ' }] }
    expect(scan242(M11, 'quran:35:11', quotes).map((x) => x.text)).toEqual([])
  })

  it('pt 35:43 «… إلا بأهله، فهل ينتظر»: «فهل» opening the Muyassar\'s question drops from the run\'s last edge', () => {
    const M43 = 'وإنما هو استكبار في الأرض على الخلق، يريدون به المكر السيِّئ والخداع والباطل، ولا يحيق المكر السيِّئ إلا بأهله، فهل ينتظر المستكبرون الماكرون إلا العذاب'
    const exempt: Run[] = []
    const r = scan242(M43, 'quran:35:43', hq242('35:43', 'وَلَا يَحِيقُ الْمَكْرُ السَّيِّئُ إِلَّا بِأَهْلِهِ'), exempt)
    expect([...r, ...exempt].filter((x) => x.text === 'فهل')).toEqual([])
  })
})

describe('decision 240: a change of agreement does not cut, and a reordered part of six words is reported', () => {
  it('(a) 21:74 «ونجيناه من قريته [سدوم] التي كان يعمل [أهلها] الخبائث. إنهم كانوا» for «… التي كانت تعمل الخبائث»: nine ayah words', () => {
    const M74 = 'وآتينا لوطًا النبوة وفصل القضاء بين الخصوم وعلمًا بأمر الله ودينه، ونجيناه من قريته "سدوم" التي كان يعمل أهلها الخبائث. إنهم كانوا بسبب الخبائث والمنكرات التي يأتونها أهل سوء وقُبْح، خارجين عن طاعة الله.'
    const r = scan242(M74, 'quran:21:74')
    expect(r.map((x) => x.text)).toEqual(['ونجيناه من قريته سدوم التي كان يعمل أهلها الخبائث إنهم كانوا'])
    expect(r[0].words).toHaveLength(9)
    expect(r[0].why).toContain('agree')
    expect(r[0].why).toContain('moved')
  })

  it('(b) 21:60 «سمعنا فتى يقال له إبراهيم، يذكر [الأصنام]» for «سمعنا فتى يذكرهم يقال له إبراهيم»: six words in another order', () => {
    const M60 = 'قال مَن سمع إبراهيم يحلف بأنه سيكيد أصنامهم: سمعنا فتى يقال له إبراهيم، يذكر الأصنام بسوء.'
    const r = scan242(M60, 'quran:21:60')
    expect(r.map((x) => x.text)).toEqual(['سمعنا فتى يقال له إبراهيم يذكر الأصنام'])
    expect(r[0].why).toContain('reordered')
    expect(r[0].why).not.toContain('whole')
    expect(r[0].ayahOrder).toEqual(['سمعنا', 'فتى', 'يذكرهم', 'يقال', 'له', 'إبراهيم'])
    // the ha row as published quotes it in the ayah's order, in two pieces: quiet
    expect(scan242(M60, 'quran:21:60', hq242('21:60', 'سَمِعْنَا فَتًى يَذْكُرُهُمْ', 'يُقَالُ لَهُ إِبْرَاهِيمُ'))).toEqual([])
    // five words in another order are no run
    expect(scan242('قال مَن سمع إبراهيم يحلف: سمعنا يقال له إبراهيم، يذكر الأصنام بسوء.', 'quran:21:60')).toEqual([])
  })
})

describe('decision 241 (c)–(d): a preposition with its pronoun, a noun inside a preposition, «كأنهم», and the leading edge', () => {
  it('(c) a preposition with its pronoun the Muyassar adds cuts anywhere: at the edge (8:54 «وكل [منهم]») and in the middle (5:54 «بقوم [خير منهم] يحبهم»)', () => {
    expect(scan214('فلن يضروا الله شيئًا، وسوف يأتي الله بقوم خير منهم يُحِبُّهم ويحبونه، رحماء بالمؤمنين أشدَّاء على الكافرين', 'quran:5:54')).toEqual([])
    const M54 = 'شأن هؤلاء الكافرين في ذلك كشأن آل فرعون الذين كذبوا موسى، وشأن الذين كذبوا رسلهم من الأمم السابقة فأهلكهم الله بسبب ذنوبهم، وأغرق آل فرعون في البحر، وكل منهم كان فاعلا ما لم يكن له فِعْلُه'
    expect(runs242(M54, '8:54', 4).filter((x) => x.text.includes('منهم'))).toEqual([])
  })

  it('(c) one that is the ayah\'s own stays in the run (7:50 «عليهم» for «علينا»; 7:156 «أصيب به»)', () => {
    const r = scan242('طالبين منهم أن يُفيضوا عليهم من الماء، أو مما رزقهم الله من الطعام', 'quran:7:50')
    expect(r[0].words).toContain('عليهم')
    expect(scan242('قال الله تعالى لموسى: عذابي أصيب به مَن أشاء مِن خلقي، كما أصبتُ', 'quran:7:156')[0].words).toContain('به')
  })

  it('(d) a one-word noun between a preposition and its object does not cut (8:52 «ب[سبب] ذنوبهم», 200 (a))', () => {
    const r = runs242('فأهلكهم الله بسبب ذنوبهم، وأغرق آل فرعون في البحر', '8:54', 4)
    // decision 244 (b): the run starts on «فأهلكهم», the ayah's «فأهلكناهم» in another person
    expect(r.map((x) => x.text)).toEqual(['فأهلكهم الله بسبب ذنوبهم وأغرق آل فرعون'])
    expect(r[0].why).toContain('split')
    // a word of another letter, or two words, are not the ayah's preposition
    expect(runs242('فأهلكهم الله لسبب ذنوبهم، وأغرق آل فرعون في البحر', '8:54', 4)).toEqual([])
  })

  it('(d) 8:6 «كأنهم يساقون إلى الموت وهم ينظرون» for «كأنما …»: six ayah words', () => {
    const r = scan242('يجادلك -أيها النبي- فريق من المؤمنين في القتال مِن بعد ما تبيَّن لهم أن ذلك واقع، كأنهم يساقون إلى الموت، وهم ينظرون إليه عِيانًا.', 'quran:8:6')
    expect(r.map((x) => x.text)).toEqual(['كأنهم يساقون إلى الموت وهم ينظرون'])
    expect(r[0].why).toContain('kaanna')
  })

  it('(d) 7:156 «إنا رجعنا تائبين إليك، قال [الله لموسى] عذابي …»: «إليك» at the leading edge hangs on the Muyassar\'s words and drops', () => {
    const M156 = 'واجعلنا ممن كتبتَ له الصالحات من الأعمال في الدنيا وفي الآخرة، إنا رجعنا تائبين إليك، قال الله تعالى لموسى: عذابي أصيب به مَن أشاء مِن خلقي'
    const exempt: Run[] = []
    expect(scan242(M156, 'quran:7:156', hq242('7:156', 'قَالَ عَذَابِي أُصِيبُ بِهِ مَنْ أَشَاءُ'), exempt)).toEqual([])
    expect(exempt).toEqual([])
  })
})

// Decisions 244 (b)–(c), 245 (b), 247 (a)–(b) and 249 (a). The ayat are the source's text (source أ), and the Muyassar's words are its whole
// text for them (the German batch 51 and Hausa 95 reviews, the sixth ms, pt and ur round, and the scan of decision 242); the declared quotes of
// 2:149 are the `ar` of the round-six ms row. Each test was written before the change and failed on it, but 9:81 and 9:111 (see there).
const R249: Record<string, string> = {
  '8:52': R242['8:52'],
  '8:54': R242['8:54'],
  '7:150': R242['7:150'],
  '22:77': R242['22:77'],
  '7:160': 'وَقَطَّعْنَاهُمُ اثْنَتَيْ عَشْرَةَ أَسْبَاطًا أُمَمًا ۚ وَأَوْحَيْنَا إِلَىٰ مُوسَىٰ إِذِ اسْتَسْقَاهُ قَوْمُهُ أَنِ اضْرِب بِّعَصَاكَ الْحَجَرَ ۖ فَانبَجَسَتْ مِنْهُ اثْنَتَا عَشْرَةَ عَيْنًا ۖ قَدْ عَلِمَ كُلُّ أُنَاسٍ مَّشْرَبَهُمْ ۚ وَظَلَّلْنَا عَلَيْهِمُ الْغَمَامَ وَأَنزَلْنَا عَلَيْهِمُ الْمَنَّ وَالسَّلْوَىٰ ۖ كُلُوا مِن طَيِّبَاتِ مَا رَزَقْنَاكُمْ ۚ وَمَا ظَلَمُونَا وَلَٰكِن كَانُوا أَنفُسَهُمْ يَظْلِمُونَ',
  '8:9': 'إِذْ تَسْتَغِيثُونَ رَبَّكُمْ فَاسْتَجَابَ لَكُمْ أَنِّي مُمِدُّكُم بِأَلْفٍ مِّنَ الْمَلَائِكَةِ مُرْدِفِينَ',
  '20:63': 'قَالُوا إِنْ هَٰذَانِ لَسَاحِرَانِ يُرِيدَانِ أَن يُخْرِجَاكُم مِّنْ أَرْضِكُم بِسِحْرِهِمَا وَيَذْهَبَا بِطَرِيقَتِكُمُ الْمُثْلَىٰ',
  '20:68': 'قُلْنَا لَا تَخَفْ إِنَّكَ أَنتَ الْأَعْلَىٰ',
  '20:123': 'قَالَ اهْبِطَا مِنْهَا جَمِيعًا ۖ بَعْضُكُمْ لِبَعْضٍ عَدُوٌّ ۖ فَإِمَّا يَأْتِيَنَّكُم مِّنِّي هُدًى فَمَنِ اتَّبَعَ هُدَايَ فَلَا يَضِلُّ وَلَا يَشْقَىٰ',
  '10:5': 'هُوَ الَّذِي جَعَلَ الشَّمْسَ ضِيَاءً وَالْقَمَرَ نُورًا وَقَدَّرَهُ مَنَازِلَ لِتَعْلَمُوا عَدَدَ السِّنِينَ وَالْحِسَابَ ۚ مَا خَلَقَ اللَّهُ ذَٰلِكَ إِلَّا بِالْحَقِّ ۚ يُفَصِّلُ الْآيَاتِ لِقَوْمٍ يَعْلَمُونَ',
  '9:29': 'قَاتِلُوا الَّذِينَ لَا يُؤْمِنُونَ بِاللَّهِ وَلَا بِالْيَوْمِ الْآخِرِ وَلَا يُحَرِّمُونَ مَا حَرَّمَ اللَّهُ وَرَسُولُهُ وَلَا يَدِينُونَ دِينَ الْحَقِّ مِنَ الَّذِينَ أُوتُوا الْكِتَابَ حَتَّىٰ يُعْطُوا الْجِزْيَةَ عَن يَدٍ وَهُمْ صَاغِرُونَ',
  '9:102': 'وَآخَرُونَ اعْتَرَفُوا بِذُنُوبِهِمْ خَلَطُوا عَمَلًا صَالِحًا وَآخَرَ سَيِّئًا عَسَى اللَّهُ أَن يَتُوبَ عَلَيْهِمْ ۚ إِنَّ اللَّهَ غَفُورٌ رَّحِيمٌ',
  '9:111': '۞ إِنَّ اللَّهَ اشْتَرَىٰ مِنَ الْمُؤْمِنِينَ أَنفُسَهُمْ وَأَمْوَالَهُم بِأَنَّ لَهُمُ الْجَنَّةَ ۚ يُقَاتِلُونَ فِي سَبِيلِ اللَّهِ فَيَقْتُلُونَ وَيُقْتَلُونَ ۖ وَعْدًا عَلَيْهِ حَقًّا فِي التَّوْرَاةِ وَالْإِنجِيلِ وَالْقُرْآنِ ۚ وَمَنْ أَوْفَىٰ بِعَهْدِهِ مِنَ اللَّهِ ۚ فَاسْتَبْشِرُوا بِبَيْعِكُمُ الَّذِي بَايَعْتُم بِهِ ۚ وَذَٰلِكَ هُوَ الْفَوْزُ الْعَظِيمُ',
  '9:18': 'إِنَّمَا يَعْمُرُ مَسَاجِدَ اللَّهِ مَنْ آمَنَ بِاللَّهِ وَالْيَوْمِ الْآخِرِ وَأَقَامَ الصَّلَاةَ وَآتَى الزَّكَاةَ وَلَمْ يَخْشَ إِلَّا اللَّهَ ۖ فَعَسَىٰ أُولَٰئِكَ أَن يَكُونُوا مِنَ الْمُهْتَدِينَ',
  '9:96': 'يَحْلِفُونَ لَكُمْ لِتَرْضَوْا عَنْهُمْ ۖ فَإِن تَرْضَوْا عَنْهُمْ فَإِنَّ اللَّهَ لَا يَرْضَىٰ عَنِ الْقَوْمِ الْفَاسِقِينَ',
  '9:19': '۞ أَجَعَلْتُمْ سِقَايَةَ الْحَاجِّ وَعِمَارَةَ الْمَسْجِدِ الْحَرَامِ كَمَنْ آمَنَ بِاللَّهِ وَالْيَوْمِ الْآخِرِ وَجَاهَدَ فِي سَبِيلِ اللَّهِ ۚ لَا يَسْتَوُونَ عِندَ اللَّهِ ۗ وَاللَّهُ لَا يَهْدِي الْقَوْمَ الظَّالِمِينَ',
  '9:108': 'لَا تَقُمْ فِيهِ أَبَدًا ۚ لَّمَسْجِدٌ أُسِّسَ عَلَى التَّقْوَىٰ مِنْ أَوَّلِ يَوْمٍ أَحَقُّ أَن تَقُومَ فِيهِ ۚ فِيهِ رِجَالٌ يُحِبُّونَ أَن يَتَطَهَّرُوا ۚ وَاللَّهُ يُحِبُّ الْمُطَّهِّرِينَ',
  '9:70': 'أَلَمْ يَأْتِهِمْ نَبَأُ الَّذِينَ مِن قَبْلِهِمْ قَوْمِ نُوحٍ وَعَادٍ وَثَمُودَ وَقَوْمِ إِبْرَاهِيمَ وَأَصْحَابِ مَدْيَنَ وَالْمُؤْتَفِكَاتِ ۚ أَتَتْهُمْ رُسُلُهُم بِالْبَيِّنَاتِ ۖ فَمَا كَانَ اللَّهُ لِيَظْلِمَهُمْ وَلَٰكِن كَانُوا أَنفُسَهُمْ يَظْلِمُونَ',
  '9:81': 'فَرِحَ الْمُخَلَّفُونَ بِمَقْعَدِهِمْ خِلَافَ رَسُولِ اللَّهِ وَكَرِهُوا أَن يُجَاهِدُوا بِأَمْوَالِهِمْ وَأَنفُسِهِمْ فِي سَبِيلِ اللَّهِ وَقَالُوا لَا تَنفِرُوا فِي الْحَرِّ ۗ قُلْ نَارُ جَهَنَّمَ أَشَدُّ حَرًّا ۚ لَّوْ كَانُوا يَفْقَهُونَ',
  '2:144': 'قَدْ نَرَىٰ تَقَلُّبَ وَجْهِكَ فِي السَّمَاءِ ۖ فَلَنُوَلِّيَنَّكَ قِبْلَةً تَرْضَاهَا ۚ فَوَلِّ وَجْهَكَ شَطْرَ الْمَسْجِدِ الْحَرَامِ ۚ وَحَيْثُ مَا كُنتُمْ فَوَلُّوا وُجُوهَكُمْ شَطْرَهُ ۗ وَإِنَّ الَّذِينَ أُوتُوا الْكِتَابَ لَيَعْلَمُونَ أَنَّهُ الْحَقُّ مِن رَّبِّهِمْ ۗ وَمَا اللَّهُ بِغَافِلٍ عَمَّا يَعْمَلُونَ',
  '2:149': 'وَمِنْ حَيْثُ خَرَجْتَ فَوَلِّ وَجْهَكَ شَطْرَ الْمَسْجِدِ الْحَرَامِ ۖ وَإِنَّهُ لَلْحَقُّ مِن رَّبِّكَ ۗ وَمَا اللَّهُ بِغَافِلٍ عَمَّا تَعْمَلُونَ',
  '21:15': 'فَمَا زَالَت تِّلْكَ دَعْوَاهُمْ حَتَّىٰ جَعَلْنَاهُمْ حَصِيدًا خَامِدِينَ',
  '20:117': 'فَقُلْنَا يَا آدَمُ إِنَّ هَٰذَا عَدُوٌّ لَّكَ وَلِزَوْجِكَ فَلَا يُخْرِجَنَّكُمَا مِنَ الْجَنَّةِ فَتَشْقَىٰ',
}
const M249: Record<string, string> = {
  '7:160': 'وفرَّقنا قوم موسى مِن بني إسرائيل اثنتي عشرة قبيلة بعدد الأسباط -وهم أبناء يعقوب- كل قبيلة معروفة من جهة نقيبها. وأوحينا إلى موسى إذ طلب منه قومه السقيا حين عطشوا في التِّيْه: أن اضرب بعصاك الحجر، فضربه، فانفجرت منه اثنتا عشرة عينًا من الماء، قد علمت كل قبيلة من القبائل الاثنتي عشرة مشربهم، لا تدخل قبيلة على غيرها في شربها، وظلَّلنا عليهم السحاب، وأنزلنا عليهم المنَّ -وهو شيء يشبه الصَّمغ، طعمه كالعسل - والسلوى، وهو طائر يشبه السُّمَانَى، وقلنا لهم: كلوا من طيبات ما رزقناكم، فكرهوا ذلك وملُّوه من طول المداومة عليه، وقالوا: لن نصبر على طعام واحد، وطلبوا استبدال الذي هو أدنى بالذي هو خير. وما ظلمونا حين لم يشكروا لله، ولم يقوموا بما أوجب الله عليهم، ولكن كانوا أنفسهم يظلمون؛ إذ فوَّتوا عليها كل خير، وعرَّضوها للشر والنقمة.',
  '8:9': 'اذكروا نعمة الله عليكم يوم "بدر" إذ تطلبون النصر على عدوكم، فاستجاب الله لدعائكم قائلا إني ممدُّكم بألف من الملائكة من السماء، يتبع بعضهم بعضًا.',
  '20:63': 'فتجاذب السحرة أمرهم بينهم وتحادثوا سرًا، قالوا: إن موسى وهارون ساحران يريدان أن يخرجاكم من بلادكم بسحرهما، ويذهبا بطريقة السحر العظيمة التي أنتم عليها، فأحكموا كيدكم، واعزموا عليه من غير اختلاف بينكم، ثم ائتوا صفًا واحدًا، وألقوا ما في أيديكم مرة واحدة؛ لتَبْهَروا الأبصار، وتغلبوا سحر موسى وأخيه، وقد ظفر بحاجته اليوم مَن علا على صاحبه، فغلبه وقهره.',
  '20:68': 'قال الله لموسى حينئذ: لا تَخَفْ من شيء، فإنك أنت الأعلى على هؤلاء السحرة وعلى فرعون وجنوده، وستغلبهم.',
  '20:123': 'قال الله تعالى لآدم وحواء: اهبطا من الجنة إلى الأرض جميعًا مع إبليس، فأنتما وهو أعداء، فإن يأتكم مني هدى وبيان فمن اتبع هداي وبياني وعمل بهما فإنه يرشد في الدنيا، ويهتدي، ولا يشقى في الآخرة بعقاب الله.',
  '10:5': 'الله هو الذي جعل الشمس ضياء، وجعل القمر نورًا، وقدَّر القمر منازل، فبالشمس تعرف الأيام، وبالقمر تعرف الشهور والأعوام، ما خلق الله تعالى الشمس والقمر إلا لحكمة عظيمة، ودلالة على كمال قدرة الله وعلمه، يبيِّن الحجج والأدلة لقوم يعلمون الحكمة في إبداع الخلق.',
  '9:29': 'أيها المسلمون قاتلوا الكفار الذين لا يؤمنون بالله، ولا يؤمنون بالبعث والجزاء، ولا يجتنبون ما نهى الله عنه ورسوله، ولا يلتزمون أحكام شريعة الإسلام من اليهود والنصارى، حتى يدفعوا الجزية التي تفرضونها عليهم بأيديهم خاضعين أذلاء.',
  '9:102': 'وآخرون من أهل (المدينة) وممن حولها، اعترفوا بذنوبهم وندموا عليها وتابوا منها، خلطوا العمل الصالح -وهو التوبة والندم والاعتراف بالذنب وغير ذلك من الأعمال الصالحة- بآخر سيِّئ- وهو التخلف عن رسول الله صلى الله عليه وسلم وغيره من الأعمال السيئة -عسى الله أن يوفقهم للتوبة ويقبلها منهم. إن الله غفور لعباده، رحيم بهم.',
  '9:111': 'إن الله اشترى من المؤمنين أنفسهم بأن لهم في مقابل ذلك الجنة، وما أعد الله فيها من النعيم لبذلهم نفوسهم وأموالهم في جهاد أعدائه لإعلاء كلمته وإظهار دينه، فيَقْتلون ويُقتَلون، وعدًا عليه حقًا في التوراة المنزلة على موسى عليه السلام، والإنجيل المنزل على عيسى عليه السلام، والقرآن المنزل على محمد صلى الله عليه وسلم. ولا أحد أوفى بعهده من الله لمن وفَّى بما عاهد الله عليه، فأظهِروا السرور-أيها المؤمنون- ببيعكم الذي بايعتم الله به، وبما وعدكم به من الجنة والرضوان، وذلك البيع هو الفلاح العظيم.',
  '9:18': 'لا يعتني ببيوت الله ويعمرها إلا الذين يؤمنون بالله واليوم الآخر، ويقيمون الصلاة ويؤتون الزكاة، ولا يخافون في الله لومة لائم، هؤلاء العُمَّار هم المهتدون إلى الحق.',
  '9:96': 'يحلف لكم -أيها المؤمنون- هؤلاء المنافقون كذبًا؛ لتَرضَوا عنهم، فإن رضيتم عنهم -لأنكم لا تعلمون كذبهم- فإن الله لا يرضى عن هؤلاء وغيرهم ممن استمروا على الفسوق والخروج عن طاعة الله ورسوله.',
  '9:19': 'أجعلتم -أيها القوم- ما تقومون به من سقي الحجيج وعِمارة المسجد الحرام كإيمان من آمن بالله واليوم الآخر وجاهد في سبيل الله؟ لا تتساوى حال المؤمنين وحال الكافرين عند الله، لأن الله لا يقبل عملا بغير الإيمان. والله سبحانه لا يوفق لأعمال الخير القوم الظالمين لأنفسهم بالكفر.',
  '9:108': 'لا تقم -أيها النبي- للصلاة في ذلك المسجد أبدًا؛ فإن المسجد الذي أُسِّسَ على التقوى من أول يوم -وهو مسجد (قباء)- أولى أن تقوم فيه للصلاة، ففي هذا المسجد رجال يحبون أن يتطهروا بالماء من النجاسات والأقذار، كما يتطهرون بالتورع والاستغفار من الذنوب والمعاصي. والله يحب المتطهرين. وإذا كان مسجد (قباء) قد أُسِّسَ على التقوى من أول يوم، فمسجد رسول الله، صلى الله عليه وسلم، كذلك بطريق الأولى والأحرى.',
  '9:70': 'ألم يأت هؤلاء المنافقين خبرُ الذين مضوا مِن قوم نوح وقبيلة عاد وقبيلة ثمود وقوم إبراهيم وأصحاب (مدين) وقوم لوط عندما جاءهم المرسلون بالوحي وبآيات الله فكذَّبوهم؟ فأنزل الله بهؤلاء جميعًا عذابه؛ انتقامًا منهم لسوء عملهم، فما كان الله ليظلمهم، ولكن كانوا هم الظالمين لأنفسهم بالتكذيب والمخالفة.',
  '9:81': 'فرح المخلفون الذين تخلفوا عن رسول الله صلى الله عليه وسلم بقعودهم في (المدينة) مخالفين لرسول الله صلى الله عليه وسلم، وكرهوا أن يجاهدوا معه بأموالهم وأنفسهم في سبيل الله، وقال بعضهم لبعض: لا تنفروا في الحرِّ، وكانت غزوة (تبوك) في وقت شدة الحرِّ. قل لهم -أيها الرسول-: نار جهنم أشد حرًا، لو كانوا يعلمون ذلك.',
  '2:144': 'قد نرى تحوُّل وجهك -أيها الرسول- في جهة السماء، مرة بعد مرة؛ انتظارًا لنزول الوحي إليك في شأن القبلة، فلنصرفنك عن "بيت المقدس" إلى قبلة تحبها وترضاها، وهي وجهة المسجد الحرام بـ "مكة"، فولِّ وجهك إليها. وفي أي مكان كنتم -أيها المسلمون- وأردتم الصلاة فتوجهوا نحو المسجد الحرام. وإن الذين أعطاهم الله علم الكتاب من اليهود والنصارى لَيعلمون أن تحويلك إلى الكعبة هو الحق الثابت في كتبهم. وما الله بغافل عما يعمل هؤلاء المعترضون المشككون، وسيجازيهم على ذلك.',
  '2:149': 'ومن أي مكان خَرَجْتَ -أيها النبي- مسافرًا، وأردت الصلاة، فوجِّه وجهك نحو المسجد الحرام. وإنَّ توجُّهك إليه لهو الحق الثابت من ربك. وما الله بغافل عما تعملونه، وسيجازيكم على ذلك.',
  '21:15': 'فما زالت تلك المقالة - وهي الدعاء على أنفسهم بالهلاك، والاعتراف بالظلم - دَعْوَتَهم يرددونها حتى جعلناهم كالزرع المحصود، خامدين لا حياة فيهم. فاحذروا - أيها المخاطبون - أن تستمروا على تكذيب محمد صلى الله عليه وسلم، فيحلُّ بكم ما حَلَّ بالأمم قبلكم.',
  '20:117': 'فقلنا: يا آدم إن إبليس هذا عدو لك ولزوجتك، فاحذرا منه، ولا تطيعاه بمعصيتي، فيخرجكما من الجنة، فتشقى إذا أُخرجت منها.',
  '8:52': 'إنَّ ما نزل بالمشركين يومئذ سُنَّة الله في عقاب الطغاة من الأمم السابقة من أمثال فرعون والسابقين له، عندما كذَّبوا رسل الله وجحدوا آياته، فإن الله أنزل بهم عقابه بسبب ذنوبهم. إن الله قوي لا يُقْهر، شديد العقاب لمن عصاه ولم يتب من ذنبه.',
  '8:54': 'شأن هؤلاء الكافرين في ذلك كشأن آل فرعون الذين كذبوا موسى، وشأن الذين كذبوا رسلهم من الأمم السابقة فأهلكهم الله بسبب ذنوبهم، وأغرق آل فرعون في البحر، وكل منهم كان فاعلا ما لم يكن له فِعْلُه من تكذيبهم رسل الله وجحودهم آياته، وإشراكهم في العبادة غيره.',
  '7:150': 'ولما رجع موسى إلى قومه مِن بني إسرائيل غضبان حزينًا؛ لأن الله قد أخبره أنه قد فُتِن قومه، وأن السامريَّ قد أضلَّهم، قال موسى: بئس الخلافة التي خلفتموني مِن بعدي، أعجلتم أَمْر ربكم؟ أي: أستعجلتم مجيئي إليكم وهو مقدَّر من الله تعالى؟ وألقى موسى ألواح التوراة غضبا على قومه الذين عبدوا العجل، وغضبًا على أخيه هارون، وأمسك برأس أخيه يجره إليه، قال هارون مستعطفًا: يا ابن أمي: إن القوم استذلوني وعدُّوني ضعيفًا وقاربوا أن يقتلوني، فلا تَسرَّ الأعداء بما تفعل بي، ولا تجعلني في غضبك مع القوم الذين خالفوا أمرك وعبدوا العجل.',
  '22:77': 'يا أيها الذين آمنوا بالله ورسوله محمد صلى الله عليه وسلم اركعوا واسجدوا في صلاتكم، واعبدوا ربكم وحده لا شريك له، وافعلوا الخير؛ لتفلحوا،',
}
const r249 = { ayahText: (ref: string) => R249[ref] }
const scan249 = (id: string, extra: Record<string, unknown> = {}, n = MIN_OWN_RUN, ar = M249[id]) => ownAyahRuns({ id: `quran:${id}`, ar, text: 'Text.', ...extra }, r249, n) as Run242[]
const runs249 = (id: string, n = MIN_OWN_RUN, ar = M249[id]) => wordingRuns(ar, Number(id.split(':')[0]), neighbourhood(`quran:${id}`, r249, Infinity), n) as Run[]
const texts = (rs: { text: string }[]) => rs.map((x) => x.text)

describe('decision 244 (b): a bare preposition with a noun, «لا يقهر», «أمي»/«أم», «إني»/«أني», and «فأهلكهم» at a run\'s start', () => {
  it('22:77 «اركعوا واسجدوا [في صلاتكم]، واعبدوا ربكم»: a bare preposition and its noun are two inserted words, eight ayah words', () => {
    const r = scan249('22:77')
    expect(texts(r)).toEqual(['يا أيها الذين آمنوا بالله ورسوله محمد اركعوا واسجدوا في صلاتكم واعبدوا ربكم'])
    expect(r[0].words).toHaveLength(8)
    expect(r[0].why).toContain('prep-noun')
  })

  it('8:54 «فأهلكهم [الله ب]سبب ذنوبهم، وأغرق آل فرعون [في البحر]، وكل»: «في البحر» does not cut, and «فأهلكهم» opens the run', () => {
    const r = scan249('8:54')
    expect(texts(r)).toEqual(['فأهلكهم الله بسبب ذنوبهم وأغرق آل فرعون في البحر وكل'])
    expect(r[0].why).toEqual(expect.arrayContaining(['prep-noun', 'person', 'split']))
    // «منهم» after «وكل» still cuts (decision 241 (c))
    expect(r[0].text).not.toContain('منهم')
  })

  it('7:160 «فانفجرت منه اثنتا عشرة عينًا [من الماء]، قد علمت كل»: «منه» drops from the leading edge (184), six ayah words', () => {
    const r = scan249('7:160').filter((x) => x.text.includes('عينا'))
    expect(texts(r)).toEqual(['منه اثنتا عشرة عينا من الماء قد علمت كل'])
    expect(r[0].why).toEqual(expect.arrayContaining(['prep-noun', 'agree']))
    // a preposition with its pronoun still cuts, and so do three words
    expect(scan249('7:160', {}, MIN_OWN_RUN, M249['7:160'].replace('من الماء', 'منها')).filter((x) => x.text.includes('عينا'))).toEqual([])
    expect(scan249('7:160', {}, MIN_OWN_RUN, M249['7:160'].replace('من الماء', 'من الماء العذب')).filter((x) => x.text.includes('عينا'))).toEqual([])
  })

  it('8:52 «إن الله قوي [لا يقهر]، شديد العقاب»: the negated verb that describes does not cut, six ayah words', () => {
    const r = scan249('8:52')
    expect(texts(r)).toEqual(['ذنوبهم إن الله قوي لا يقهر شديد العقاب'])
    expect(r[0].why).toEqual(expect.arrayContaining(['neg', 'split']))
  })

  it('7:150 «يا ابن أمي: إن القوم» for «ابن أم إن القوم»: the first person «ي» on «أم» folds', () => {
    const r = scan249('7:150').filter((x) => x.text.includes('ابن'))
    expect(texts(r)).toEqual(['برأس أخيه يجره إليه قال هارون مستعطفا يا ابن أمي إن القوم'])
    expect(r[0].why).toContain('my')
  })

  it('8:9 «فاستجاب [الله] لدعائكم [قائلا] إني ممدكم بألف من الملائكة» for «فاستجاب لكم أني ممدكم …»: the hamza\'s seat of «إن» with its pronoun folds', () => {
    const r = scan249('8:9')
    expect(texts(r)).toEqual(['فاستجاب الله لدعائكم قائلا إني ممدكم بألف من الملائكة'])
    expect(r[0].why).toContain('hamza-seat')
    // bare «إن» for «أن» is not read so
    expect(scan249('8:9', {}, MIN_OWN_RUN, M249['8:9'].replace('قائلا إني', 'قائلا إن'))).toEqual([])
  })
})

describe('decision 245 (b): two naming words for an ayah word, the emphatic lām and nūn, and the person of a verb of saying', () => {
  it('20:63 «قالوا: إن [موسى وهارون] ساحران يريدان أن يخرجاكم من» for «إن هذان لساحران …»: eight ayah words', () => {
    const r = scan249('20:63')
    expect(texts(r)).toEqual(['قالوا إن موسى وهارون ساحران يريدان أن يخرجاكم من'])
    expect(r[0].why).toEqual(expect.arrayContaining(['naming-sub', 'emphatic']))
    // another noun there is no name
    expect(scan249('20:63', {}, MIN_OWN_RUN, M249['20:63'].replace('موسى وهارون', 'الرجلين'))).toEqual([])
  })

  it('20:68 «قال [الله لموسى حينئذ]: لا تخف [من شيء]، فإنك أنت الأعلى» for «قلنا لا تخف إنك أنت الأعلى»: the whole ayah', () => {
    const r = scan249('20:68')
    expect(texts(r)).toEqual(['قال الله لموسى حينئذ لا تخف من شيء فإنك أنت الأعلى'])
    expect(r[0].why).toEqual(expect.arrayContaining(['say', 'naming', 'prep-noun', 'conj-after']))
  })

  it('20:123 «فإن يأتكم مني هدى [وبيان] فمن اتبع هداي» for «فإما يأتينكم …» (245 (أ)): «ما» and the emphatic nūn fold', () => {
    const r = scan249('20:123')
    expect(texts(r)).toEqual(['فإن يأتكم مني هدى وبيان فمن اتبع هداي'])
    expect(r[0].why).toContain('emphatic')
  })
})

describe('decision 247 (a)–(b): the restored verb, a swapped joined letter, a dropped ayah word, and the shapes of the German batch 51', () => {
  it('(a) 10:5 «جعل الشمس ضياء، [وجعل] القمر نورا، وقدر [القمر] منازل»: the «و» moves to the restored verb, nine ayah words', () => {
    const r = scan249('10:5')
    expect(texts(r)).toEqual(['هو الذي جعل الشمس ضياء وجعل القمر نورا وقدر القمر منازل'])
    expect(r[0].why).toEqual(expect.arrayContaining(['conj-moved', 'referent']))
  })

  it('(a) 9:29 «قاتلوا [الكفار] الذين لا يؤمنون بالله، ولا [يؤمنون] بالبعث»: «ولا» before the restored verb is the ayah\'s, six words', () => {
    const r = scan249('9:29')
    expect(texts(r)).toEqual(['قاتلوا الكفار الذين لا يؤمنون بالله ولا'])
    // «ولا» before a verb of the Muyassar's own still drops (184): five words
    expect(scan249('9:29', {}, MIN_OWN_RUN, M249['9:29'].replace('ولا يؤمنون بالبعث', 'ولا يصدقون بالبعث'))).toEqual([])
  })

  it('(a) 9:102 «… الصالح -…- بآخر سيئ -…- عسى الله أن» for «وآخر سيئا عسى الله أن»: the joined letter the Muyassar swaps folds (read at four)', () => {
    const r = scan249('9:102', {}, 4).filter((x) => x.text.includes('سيئ'))
    expect(texts(r)).toEqual(['بآخر سيئ عسى الله أن'])
    expect(r[0].why).toContain('swap')
  })

  it('(a) 9:111 «أنفسهم [وأموالهم] بأن لهم»: an ayah word the Muyassar drops between two words cuts (read at two)', () => {
    const r = runs249('9:111', 2).filter((x) => x.text.includes('أنفسهم') || x.text.includes('بأن'))
    expect(texts(r)).toEqual(['إن الله اشترى من المؤمنين أنفسهم', 'بأن لهم'])
  })

  it('(b) 9:18 «يؤمنون بالله واليوم الآخر، ويقيمون الصلاة ويؤتون الزكاة» for «آمن … وأقام … وآتى»: a change of tense, eight words', () => {
    const r = scan249('9:18')
    expect(texts(r)).toEqual(['يؤمنون بالله واليوم الآخر ويقيمون الصلاة ويؤتون الزكاة'])
    expect(r[0].why).toContain('tense')
  })

  it('(b) 9:96 «لترضوا عنهم، فإن رضيتم عنهم -…- فإن الله لا يرضى عن»: a change of tense across a dashed interjection, ten words', () => {
    const r = scan249('9:96')
    expect(texts(r)).toEqual(['لترضوا عنهم فإن رضيتم عنهم فإن الله لا يرضى عن'])
    expect(r[0].why).toContain('tense')
  })

  it('(b) 9:19 «وعمارة المسجد الحرام ك[إيمان] من آمن بالله …»: a noun between «ك» and its object (200 (أ), 241 (د))', () => {
    const r = scan249('9:19')
    expect(texts(r)).toEqual(['وعمارة المسجد الحرام كإيمان من آمن بالله واليوم الآخر وجاهد في سبيل الله لا'])
    expect(r[0].why).toContain('split')
  })

  it('(b) 9:108 «أن تقوم فيه [للصلاة]، ف[ي هذا المسجد] رجال يحبون أن يتطهروا»: «ففي» is «فيه» with its referent named', () => {
    const r = scan249('9:108').filter((x) => x.text.includes('رجال'))
    expect(texts(r)).toEqual(['أن تقوم فيه للصلاة ففي هذا المسجد رجال يحبون أن يتطهروا'])
    expect(r[0].why).toContain('referent')
  })

  it('(b) 9:70 «قوم نوح [وقبيلة] عاد [وقبيلة] ثمود وقوم إبراهيم وأصحاب (مدين)»: a list with an inserted noun that takes the «و»', () => {
    const r = scan249('9:70').filter((x) => x.text.includes('نوح'))
    expect(texts(r)).toEqual(['قوم نوح وقبيلة عاد وقبيلة ثمود وقوم إبراهيم وأصحاب مدين'])
    expect(r[0].why).toContain('conj-moved')
  })

  it('(b) 9:81 «وقال [بعضهم لبعض]: لا تنفروا في الحر» for «وقالوا لا تنفروا في الحر»: seen since decision 240 (a) (this one passed before)', () => {
    const r = scan249('9:81').filter((x) => x.text.includes('تنفروا'))
    expect(texts(r)).toEqual(['بأموالهم وأنفسهم في سبيل الله وقال بعضهم لبعض لا تنفروا في الحر'])
  })
})

describe('decision 249 (a): 2:149 «لهو الحق [الثابت] من ربك» is its own ayah\'s «للحق من ربك», not 2:144\'s «الحق من ربهم»', () => {
  it('the round-six ms quotes of 2:149 declare the run: quiet', () => {
    const r = runs249('2:149').filter((x) => x.text.includes('الحق'))
    expect(texts(r)).toEqual(['لهو الحق الثابت من ربك وما الله بغافل عما تعملونه'])
    expect(r[0].refs).toEqual(['2:149 (own)'])
    expect(r[0].why).toContain('emphatic')
    expect(scan249('2:149', hq242('2:149', 'وَإِنَّهُ لَلْحَقُّ مِن رَّبِّكَ', 'وَمَا اللَّهُ بِغَافِلٍ عَمَّا تَعْمَلُونَ'))).toEqual([])
  })
})

describe('decision 244 (c): a noun ending in «ة»/«ت» before a pronoun is not read as a verb (a known limit, where it is cheap)', () => {
  it('21:15 «دعوتهم» for «دعواهم», and de 20:117 «ولزوجتك» for «ولزوجك»: no change of agreement', () => {
    expect(scan249('21:15')).toEqual([])
    const r = scan249('20:117')
    expect(r.flatMap((x) => x.words)).not.toContain('ولزوجتك')
  })
})
const R252: Record<string, string> = {
  '19:58': 'أُولَٰئِكَ الَّذِينَ أَنْعَمَ اللَّهُ عَلَيْهِم مِّنَ النَّبِيِّينَ مِن ذُرِّيَّةِ آدَمَ وَمِمَّنْ حَمَلْنَا مَعَ نُوحٍ وَمِن ذُرِّيَّةِ إِبْرَاهِيمَ وَإِسْرَائِيلَ وَمِمَّنْ هَدَيْنَا وَاجْتَبَيْنَا ۚ إِذَا تُتْلَىٰ عَلَيْهِمْ آيَاتُ الرَّحْمَٰنِ خَرُّوا سُجَّدًا وَبُكِيًّا ۩',
  '19:75': 'قُلْ مَن كَانَ فِي الضَّلَالَةِ فَلْيَمْدُدْ لَهُ الرَّحْمَٰنُ مَدًّا ۚ حَتَّىٰ إِذَا رَأَوْا مَا يُوعَدُونَ إِمَّا الْعَذَابَ وَإِمَّا السَّاعَةَ فَسَيَعْلَمُونَ مَنْ هُوَ شَرٌّ مَّكَانًا وَأَضْعَفُ جُندًا',
  '19:42': 'إِذْ قَالَ لِأَبِيهِ يَا أَبَتِ لِمَ تَعْبُدُ مَا لَا يَسْمَعُ وَلَا يُبْصِرُ وَلَا يُغْنِي عَنكَ شَيْئًا',
}
const M252: Record<string, string> = {
  '19:58': 'هؤلاء الذين قصصتُ عليك خبرهم أيها الرسول، هم الذين أنعم الله عليهم بفضله وتوفيقه، فجعلهم أنبياء من ذرية آدم، ومِن ذرية مَن حملنا مع نوح في السفينة، ومن ذرية إبراهيم، ومن ذرية يعقوب، وممَّن هدينا للإيمان واصطفينا للرسالة والنبُوَّة، إذا تتلى عليهم آيات الرحمن المتضمنة لتوحيده وحججه خرُّوا ساجدين لله خضوعًا، واستكانة، وبكَوْا من خشيته سبحانه وتعالى.',
  '19:75': 'قل - أيها الرسول - لهم: من كان ضالا عن الحق غير متبع طريق الهدى، فالله يمهله ويملي له في ضلاله، حتى إذا رأى - يقينا - ما توعَّده الله به: إما العذاب العاجل في الدنيا، وإما قيام الساعة، فسيعلم - حينئذ - مَن هو شر مكانًا ومستقرًا، وأضعف قوة وجندًا.',
  '19:42': 'إذ قال لأبيه آزر: يا أبت لأي شيء تعبد من الأصنام ما لا يسمع ولا يبصر، ولا يدفع عنك شيئًا من دون الله؟',
}
const r252 = { ayahText: (ref: string) => R252[ref] }
const scan252 = (id: string, extra: Record<string, unknown> = {}, ar = M252[id]) => ownAyahRuns({ id: `quran:${id}`, ar, text: 'Text.', ...extra }, r252) as Run242[]

describe('decision 252 (c): «ممن», «مما», «عمن» as two words, the future «س», and the trailing «ولا» of 19:42', () => {
  it('19:58 «من ذرية آدم ومن [ذرية] من حملنا مع نوح [في السفينة] ومن ذرية إبراهيم» for «… وممن حملنا …»: a ten-word run', () => {
    const r = scan252('19:58').filter((x) => x.text.includes('آدم'))
    expect(texts(r)).toEqual(['من ذرية آدم ومن ذرية من حملنا مع نوح في السفينة ومن ذرية إبراهيم'])
    // the Muyassar's own «وممن» still stands for the ayah's «وممن» (one word for the two halves)
    expect(texts(scan252('19:58', {}, 'وجعلهم أنبياء وممن هدينا واجتبينا، إذا تتلى عليهم آيات الرحمن خروا'))).toEqual(['وممن هدينا واجتبينا إذا تتلى عليهم آيات الرحمن خروا'])
    // a quote of the ayah's words declares the run, «وممن» read in two words on both sides
    expect(scan252('19:58', hq242('19:58', 'مِن ذُرِّيَّةِ آدَمَ وَمِمَّنْ حَمَلْنَا مَعَ نُوحٍ وَمِن ذُرِّيَّةِ إِبْرَاهِيمَ')).filter((x) => x.text.includes('آدم'))).toEqual([])
  })

  it('19:75 «وإما [قيام] الساعة، فسيعلم -حينئذ- من هو شر مكانا» for «وإما الساعة فسيعلمون …»: «الساعة» is no longer left before «فسيعلم»', () => {
    const r = scan252('19:75')
    expect(texts(r)).toEqual(['وإما قيام الساعة فسيعلم حينئذ من هو شر مكانا ومستقرا وأضعف قوة وجندا'])
    // the row that quotes from «فسيعلمون» on leaves the noun before it reported
    const rest = scan252('19:75', hq242('19:75', 'فَسَيَعْلَمُونَ مَنْ هُوَ شَرٌّ مَّكَانًا وَأَضْعَفُ جُندًا'))
    expect(texts(rest)).toEqual(['وإما قيام الساعة'])
  })

  it('19:42 «تعبد [من الأصنام] ما لا يسمع ولا يبصر، ولا يدفع»: the trailing «ولا» drops (184, 206 (أ)), and six words remain', () => {
    const r = scan252('19:42')
    expect(texts(r)).toEqual(['تعبد من الأصنام ما لا يسمع ولا يبصر ولا'])
    // five words left once «ولا» drops are no run
    expect(scan252('19:42', {}, M252['19:42'].replace('لأي شيء تعبد', 'لأي شيء تخدم'))).toEqual([])
  })
})
