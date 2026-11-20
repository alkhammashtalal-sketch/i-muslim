// «يومك»'s cards from the widget's pieces (add-on 0072-add220 §3, add-on 0072-add223, add-on 0072-add225; decision 250)
// and the bottom bar's one-line labels (add-on 0072-add226 §2): the folded rules, the counts from the data, the
// widget's paging, the shared label size, and the pieces the cards are drawn with.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { countLine, foldedHadith, matnOf, narratorLine, nextPage, takhrijWords, wholeAyah, wholeSentence, lightOf } from '../../web/src/v2/home/wcard/wcard-model'
import { fitSize } from '../../web/src/v2/nav/bar-fit'
import { placeStars } from '../../web/src/v2/daily/names/sky-stars'

const WEB = path.resolve(import.meta.dirname, '../../web')
const read = (p: string) => fs.readFileSync(path.join(WEB, p), 'utf8')
/** The code alone: comments out (they cite the boards' numbers and the book's old line). */
const code = (p: string) =>
  read(p)
    .replace(/\{?\/\*[\s\S]*?\*\/\}?/g, '')
    .replace(/^\s*\/\/.*$/gm, '')
const ar = (n: number) => new Intl.NumberFormat('ar-SA', { useGrouping: false }).format(n)

const KURSI =
  'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ'
const AYAH = 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ ۖ فَلْيَسْتَجِيبُوا لِي وَلْيُؤْمِنُوا بِي لَعَلَّهُمْ يَرْشُدُونَ'
const QUDSI =
  'عَنْ أَبِي هُرَيْرَةَ -رضي الله عنه- أَنَّ رَسُولَ اللَّهِ صلى الله عليه وسلم قَالَ: ((يَقُولُ اللَّهُ: إِذَا أَرَادَ عَبْدِي أَنْ يَعْمَلَ سَيِّئَةً فَلَا تَكْتُبُوهَا عَلَيْهِ حَتَّى يَعْمَلَهَا)) .'
const HADITH =
  'عن سَمُرَة بن جندبٍ رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم: «أَحَبُّ الْكَلَامِ إِلَى اللهِ أَرْبَعٌ: سُبْحَانَ اللهِ، وَالْحَمْدُ لِلهِ، وَلَا إِلَهَ إِلَّا اللهُ، وَاللهُ أَكْبَرُ، لَا يَضُرُّكَ بِأَيِّهِنَّ بَدَأْتَ».'

describe('a folded card: the ayah whole or nothing, the hadith in whole sentences (add220 §3)', () => {
  it('a short ayah folds whole, letter for letter; a long one shows nothing, never a part', () => {
    expect(wholeAyah(AYAH)).toBe(AYAH)
    expect(wholeAyah(KURSI)).toBeNull()
    expect(wholeAyah('')).toBeNull()
    expect(wholeAyah(null)).toBeNull()
    // a piece of an ayah is never returned
    for (const max of [10, 50, 120, 400]) {
      const got = wholeAyah(KURSI, max)
      expect(got === null || got === KURSI).toBe(true)
    }
  })
  it('the matn is the Prophet’s words with their own marks, from the stored text', () => {
    const m = matnOf(HADITH)!
    expect(m.startsWith('«أَحَبُّ')).toBe(true)
    expect(m.endsWith('بَدَأْتَ»')).toBe(true)
    expect(HADITH.includes(m)).toBe(true)
    expect(matnOf(QUDSI)).toBe('((يَقُولُ اللَّهُ: إِذَا أَرَادَ عَبْدِي أَنْ يَعْمَلَ سَيِّئَةً فَلَا تَكْتُبُوهَا عَلَيْهِ حَتَّى يَعْمَلَهَا))')
    expect(matnOf('نص بلا علامات')).toBeNull()
  })
  it('a folded hadith is its matn, cut only at a sentence’s end, and its first sentence whole however long', () => {
    expect(foldedHadith(HADITH)).toBe(matnOf(HADITH))
    const two = 'الجملة الأولى قصيرة. والجملة الثانية أطول منها بكثير وفيها كلمات كثيرة تزيد على الحد.'
    expect(wholeSentence(two, 30)).toBe('الجملة الأولى قصيرة.')
    const one = 'جملة واحدة طويلة جدا بلا نقطة في وسطها تتجاوز الحد المسموح به كثيرا'
    expect(wholeSentence(one, 10)).toBe(one)
    for (const max of [5, 20, 60, 200]) expect(two.startsWith(wholeSentence(two, max))).toBe(true)
  })
})

describe('the qudsi card (add225 §1): the narrator line from the text, the takhrij in words', () => {
  it('the narrator line is the text’s own beginning, the honorific without the editor’s dashes', () => {
    expect(narratorLine(QUDSI)).toBe('عَنْ أَبِي هُرَيْرَةَ رضي الله عنه')
    expect(narratorLine('عن ابن عباس رضي الله عنهما قال: …')).toBe('عن ابن عباس رضي الله عنهما')
    expect(narratorLine('قال رسول الله صلى الله عليه وسلم')).toBeNull()
    // the data's own field first, once the qudsi branch sends it
    expect(narratorLine(QUDSI, 'عن أبي هريرة رضي الله عنه')).toBe('عن أبي هريرة رضي الله عنه')
  })
  it('the takhrij in words: the data’s, else HadeethEnc’s attribution, never the code when either is there', () => {
    expect(takhrijWords({ takhrij: '(خ، م)', takhrijWords: 'متفق عليه' })).toBe('متفق عليه')
    expect(takhrijWords({ takhrij: '(خ، م)' }, 'متفق عليه')).toBe('متفق عليه')
    expect(takhrijWords({ takhrij: 'رواه البخاري' })).toBe('رواه البخاري')
    expect(takhrijWords({ takhrij: '(خ)' })).toBe('(خ)')
  })
})

describe('the counts come from the data, never written here (add220 §3)', () => {
  it('«N من M» in the language’s digits for 1 ≤ N ≤ M; nothing otherwise', () => {
    expect(countLine('حديث {n} من {m}', 1, 164, ar)).toBe('حديث ١ من ١٦٤')
    expect(countLine('{n} من {m}', 310, 1056, ar)).toBe('٣١٠ من ١٠٥٦')
    expect(countLine('{n} of {m}', 12, 1061, String)).toBe('12 of 1061')
    expect(countLine('{n} من {m}', 0, 164, ar)).toBeNull()
    expect(countLine('{n} من {m}', 5, null, ar)).toBeNull()
    expect(countLine('{n} من {m}', 200, 164, ar)).toBeNull()
  })
  it('no card file writes 164 or 1056 (M and M2 are the data’s)', () => {
    for (const f of ['src/v2/home/qudsi/QudsiOfDay.tsx', 'src/v2/home/qudsi/QudsiShare.tsx', 'src/v2/home/DayCard.tsx', 'src/v2/home/wcard/WCard.tsx', 'src/v2/home/wcard/PrayerCard.tsx']) {
      const src = code(f)
      expect(src, f).not.toMatch(/\b(164|1056|1,056)\b|١٦٤|١٠٥٦/)
    }
  })
  it('the qudsi card shows no book, author or Shamela link (add225 §1)', () => {
    const src = code('src/v2/home/qudsi/QudsiOfDay.tsx') + code('src/v2/home/qudsi/QudsiShare.tsx')
    expect(src).not.toMatch(/s\.source\b|item\.url|shamela\.ws|للعدوي|heading/)
  })
})

describe('the widget’s pieces', () => {
  it('«التالي» pages as the widget: on to the next, back to the first after the last', () => {
    expect(nextPage(0, 3)).toBe(1)
    expect(nextPage(2, 3)).toBe(0)
    expect(nextPage(5, 3)).toBe(0)
    expect(nextPage(0, 0)).toBe(0)
  })
  it('the sky’s light by the day’s state, the night when there is none', () => {
    expect(lightOf('asr')).toBe('asr')
    expect(lightOf(null)).toBe('night')
    expect(lightOf('noon')).toBe('night')
  })
  it('the stars are the widget’s steps: the same seed, the same stars; none in a clear place', () => {
    const s = 358 / 380
    const a = placeStars(358, 80, s, [{ x: 0.2, y: 0, w: 0.6, h: 1 }], 22)
    expect(placeStars(358, 80, s, [{ x: 0.2, y: 0, w: 0.6, h: 1 }], 22)).toEqual(a)
    expect(a.length).toBeGreaterThan(0)
    for (const st of a) expect(st.x < 0.2 * 358 || st.x > 0.8 * 358).toBe(true)
  })
  it('the cards are drawn from the widget’s values: the inset frame, the badge, the heads, the gold band', () => {
    const css = read('src/v2/home/wcard/wcard.css')
    expect(css).toMatch(/inset: 6px;\s+border: 1px solid rgba\(167, 127, 51, 0\.6\);/)
    expect(css).toMatch(/background: #dcefe3;\s+border: 1px solid #a9d4b8;\s+color: #2f6b4a;/)
    expect(css).toContain('--wc-head: #77581c;')
    expect(css).toContain('background: linear-gradient(90deg, #a77f33, #f0d58f 50%, #a77f33);')
    // every round button 44 × 44 at least, and nothing moves with reduced motion
    expect(css).toMatch(/\.wc-open \{[^}]*width: 44px;\s+height: 44px;/)
    expect(css).toMatch(/\.wc-pill \{[^}]*min-height: 44px;/)
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s+\.wc-tw \{\s+animation: none;/)
  })
  it('the name card takes the widget’s seed 21 and shamsa at 146 × s; the qudsi header seed 22; the prayer card seed 31', () => {
    expect(read('src/v2/daily/names/NameWCard.tsx')).toContain('seed={21}')
    expect(read('src/v2/home/wcard/wcard.css')).toContain('width: calc(146px * var(--s));')
    expect(read('src/v2/home/qudsi/QudsiOfDay.tsx')).toMatch(/seed=\{22\} clear=\{\[\{ x: 0\.2, y: 0, w: 0\.6, h: 1 \}\]\}/)
    expect(read('src/v2/home/wcard/PrayerCard.tsx')).toContain('seed={31}')
  })
})

describe('the bottom bar: one line per label, shrunk together (add226 §2)', () => {
  it('fits at the size given; shrinks to the one size that fits; never under the floor', () => {
    expect(fitSize(14, 300, 340)).toBe(14)
    expect(fitSize(14, 400, 340)).toBe(11.75)
    expect(fitSize(19, 600, 300, 10)).toBe(10)
    expect(fitSize(14, 0, 340)).toBe(14)
  })
})
