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
    expect(r53[0].text).toBe('إنه الحق من عند ربنا إنا كنا من')
    expect(r53[0].words).toHaveLength(7)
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
    expect(scan('فلا تعجبك -أيها النبي- أموال هؤلاء المنافقين ولا أولادهم، إنما يريد الله أن يعذبهم بها في الحياة الدنيا بالتعب في تحصيلها', 'quran:9:55')).toEqual([])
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
