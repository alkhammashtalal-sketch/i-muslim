// Add-on 0072-add158 §2.3: the cards' fixes found by the run of the ten designs over every kind of content
// (web/e2e/v2-0072-cards-158.spec.ts, relay/w1/0072-review-queue/cards-158/README.md).
//   1. A hadith whose matn HadeethEnc quotes with "…" (3012: «مرفوعاً: "ما بعث الله من نبي …"») could not be cut inside
//      it, so a design whose frame holds fewer letters («تذهيب», «تشجير») left it off the set; it is now cut inside its
//      "…" at its sentences, clauses and pauses as a matn in «…» is (add-on 0072-add111 §1), only when no card holds it
//      otherwise, the isnad still with the matn's first words, every letter back in its place.
//   2. The grade and the takhrij of a hadith of several narrations (10108) are one paragraph in the designs drawn from
//      the art (model.ts byLine): their own line breaks as spaces, every letter as it is.
//   3. The app's own words (the name's «أثره في قلبك», quoting al-Saʿdi at length in «…») cut between their quoted items
//      (after a quotation's reference), then inside their quotations as a hadith's speech is, and any text at the pauses of another script («, », «; », the CJK «，» «。»), as the last
//      resort only: a section of them was left off the cards (10108's English explanation in «تذهيب»).
// The fit in the real faces is measured by the e2e spec; here the layout with a measure by the letter.
import { describe, expect, it } from 'vitest'
import { byLine, isnadEnd, layoutSectionX, spansOf, type Block, type Measure, type Section } from '../../web/src/v2/cards/model'

// HadeethEnc 3012 (Arabic, as stored): its matn in straight quotes.
const H3012 =
  'عن أبي سعيد الخدري وأبي هريرة رضي الله عنهما مرفوعاً: "ما بعث الله من نبي ولا اسْتَخْلَفَ من خليفة إلا كانت له بطانتان: بطانة تأمره بالمعروف وتَحُضُّهُ عليه، وبطانة تأمره بالشر وتَحُضُّهُ عليه، والمعصوم من عصم الله".'
// HadeethEnc 10108's grade and takhrij, as stored, joined as decks.ts hadithDeck joins them.
const BY_10108 = 'حديث أبي ذر حسن.\nحديث قتادة صحيح.\nحديث ابن عباس حسن ✦ حديث أبي ذر رواه الترمذي والنسائي وأحمد.\nحديث قتادة بن ملحان رواه أبو داود والنسائي وابن ماجه.\nحديث ابن عباس رواه النسائي'

const hadith = (text: string, big = true): Block => ({ kind: 'quote', text, lang: 'ar', dir: 'rtl', by: 'صحيح ✦ رواه البخاري', source: 'موسوعة الأحاديث النبوية', big })
const sec = (blocks: Block[]): Section => ({ id: 'hadith', label: 'الحديث', heading: 'الحديث', blocks })
/** A card of `n` letters, by the letter; a text drawn smaller holds no more. */
const byLetters = (n: number): Measure => ({ room: n, gap: 0, piece: (_b, text) => text.length, fits: (_b, text) => text.length <= n })

describe('a matn in "…" cut inside its quotes, only when no card holds it otherwise (add-on 0072-add158 §2.3)', () => {
  it('3012: its isnad ends at the colon before the "', () => {
    expect(H3012.slice(0, isnadEnd(H3012))).toBe('عن أبي سعيد الخدري وأبي هريرة رضي الله عنهما مرفوعاً: ')
  })
  it('a card of 120 letters (the hadith is 216, its "…" 160): on cards, joined back letter for letter, the isnad with the matn', () => {
    const x = layoutSectionX(sec([hadith(H3012)]), byLetters(120))
    expect(x.fits).toBe(true)
    const pieces = x.cards.flat()
    expect(pieces.map((p) => p.text).join('')).toBe(H3012)
    expect(pieces.length).toBeGreaterThan(1)
    for (const p of pieces) expect(p.text.length).toBeLessThanOrEqual(120)
    expect(pieces[0].text.length).toBeGreaterThan(isnadEnd(H3012))
    // cut after a sentence's end, a clause or a pause only, never inside a word
    for (const p of pieces.slice(0, -1)) expect(p.text).toMatch(/[.:،؛]\s*$/)
  })
  it('before: the same hadith left out (its "…" never cut) when the block is not a hadith in the large face', () => {
    expect(layoutSectionX(sec([hadith(H3012, false)]), byLetters(120)).fits).toBe(false)
  })
  it('a card that holds it as it is: the same cards as before, the quotes never cut', () => {
    for (const n of [400, 230]) {
      const x = layoutSectionX(sec([hadith(H3012)]), byLetters(n))
      expect(x.cards.map((c) => c.map((p) => p.text))).toEqual([[H3012]])
    }
    // the first pass, with no need to cut: whole
    expect(spansOf(hadith(H3012), (t) => t.length <= 400)).toEqual([[0, H3012.length]])
  })
  it('an ayah quoted in {…} or ﴿…﴾ inside the matn is still never cut', () => {
    const t = 'عن أبي هريرة رضي الله عنه مرفوعاً: "قال الله تعالى: ﴿إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ، وَمَا أَدْرَاكَ مَا لَيْلَةُ الْقَدْرِ﴾، فاقرؤوا إن شئتم".'
    const x = layoutSectionX(sec([hadith(t)]), byLetters(110))
    for (const p of x.cards.flat()) expect((p.text.match(/﴿/g) ?? []).length).toBe((p.text.match(/﴾/g) ?? []).length)
    if (x.fits) expect(x.cards.flat().map((p) => p.text).join('')).toBe(t)
  })
})

describe('the grade and the takhrij one paragraph in the designs drawn from the art (add-on 0072-add158 §2.3)', () => {
  it('10108: five lines of HadeethEnc become one paragraph, every letter as it is', () => {
    const one = byLine(BY_10108)
    expect(one).not.toMatch(/\n/)
    expect(one.replace(/\s/g, '')).toBe(BY_10108.replace(/\s/g, ''))
    expect(one).toBe('حديث أبي ذر حسن. حديث قتادة صحيح. حديث ابن عباس حسن ✦ حديث أبي ذر رواه الترمذي والنسائي وأحمد. حديث قتادة بن ملحان رواه أبو داود والنسائي وابن ماجه. حديث ابن عباس رواه النسائي')
  })
  it('a by-line of one line is as it is', () => {
    for (const t of ['صحيح ✦ متفق عليه', 'قال الحسن البصري', 'Sahih International']) expect(byLine(t)).toBe(t)
  })
})

describe('the last resort for the app\'s words and for other scripts (add-on 0072-add158 §2.3)', () => {
  const QUOTED = 'ومن آثار هذا الاسم في القلب: (السعدي، «تفسير أسماء الله الحسنى»، ص182) «ولطف بهم في جميع أحوالهم، وحفظ عليهم أعمالهم، وأحصاها لهم. ويسّر لهم أسباب الخير، وصرف عنهم أسباب الشر﴿وَكَانَ اللَّهُ عَلَىٰ كُلِّ شَيْءٍ حَفِيظًا﴾».'
  const explain: Block = { kind: 'explain', title: 'أثره في قلبك', text: QUOTED, lang: 'ar', dir: 'rtl', note: 'شرح أعدّه التطبيق' }
  const quote: Block = { kind: 'quote', text: QUOTED, lang: 'ar', dir: 'rtl', source: 'تفسير أسماء الله الحسنى' }
  it('the app\'s words: cut inside their «…» when no card holds them otherwise, joined back letter for letter, the ayah in ﴿…﴾ whole', () => {
    const x = layoutSectionX(sec([explain]), byLetters(110))
    expect(x.fits).toBe(true)
    const pieces = x.cards.flat().map((p) => p.text)
    expect(pieces.join('')).toBe(QUOTED)
    expect(pieces.length).toBeGreaterThan(1)
    for (const p of pieces) expect((p.match(/﴿/g) ?? []).length).toBe((p.match(/﴾/g) ?? []).length)
  })
  it('the app\'s words of quoted items with no pause between them: cut after a quotation\'s reference, before the next', () => {
    const ITEMS = '«الحفيظ: الذي حفظ ما خلقه» (السعدي، «تفسير أسماء الله الحسنى»، ص182) «ولطف بهم في الحركات والسكنات» (السعدي، «تفسير أسماء الله الحسنى»، ص182) «والحفيظ يتضمن معنيين» (السعدي، ص183)'
    const x = layoutSectionX(sec([{ ...explain, text: ITEMS }]), byLetters(80))
    expect(x.fits).toBe(true)
    const pieces = x.cards.flat().map((p) => p.text)
    expect(pieces.join('')).toBe(ITEMS)
    // each quotation with its reference on one card
    for (const p of pieces) expect((p.match(/«/g) ?? []).length).toBe((p.match(/»/g) ?? []).length)
    for (const p of pieces) expect((p.match(/\(/g) ?? []).length).toBe((p.match(/\)/g) ?? []).length)
  })
  it('the same when a card holds them whole: one card, as before', () => {
    expect(layoutSectionX(sec([explain]), byLetters(400)).cards.map((c) => c.map((p) => p.text))).toEqual([[QUOTED]])
  })
  it('a quoted text (a scholar\'s words, a tafsir) is still never cut inside its «…»: left out, as before', () => {
    expect(layoutSectionX(sec([quote]), byLetters(110)).fits).toBe(false)
  })
  const EN = 'Ibn ‘Abbās reported that he never broke his fast on the White Days, meaning the days of white nights, which are the 13th, 14th, and 15th, because they are lit up with the full moon from their beginning until their end, so fasting them is appropriate in gratitude to Allah, Exalted.'
  const en: Block = { kind: 'quote', text: EN, lang: 'en', dir: 'ltr', source: 'HadeethEnc', label: 'Translation' }
  it('a sentence of another script joined by commas alone: cut after «, » as the last resort, joined back exactly', () => {
    const x = layoutSectionX(sec([en]), byLetters(120))
    expect(x.fits).toBe(true)
    const pieces = x.cards.flat().map((p) => p.text)
    expect(pieces.join('')).toBe(EN)
    for (const p of pieces.slice(0, -1)) expect(p).toMatch(/, $/)
    // never between the digits of a number («1,000»)
    expect(layoutSectionX(sec([{ ...en, text: 'He gave 1,000 dirhams and 2,000 more to the poor of the city that year.' }]), byLetters(40)).cards.flat().every((p) => !/\d,$/.test(p.text))).toBe(true)
  })
  it('Chinese: cut after «，» or «。» as the last resort', () => {
    const ZH = '伊本·阿拔斯传述：安拉的使者无论在家还是旅行，都不会放弃白日的斋戒，即每月的十三、十四和十五日。'
    const x = layoutSectionX(sec([{ ...en, text: ZH, lang: 'zh' }]), byLetters(20))
    expect(x.fits).toBe(true)
    expect(x.cards.flat().map((p) => p.text).join('')).toBe(ZH)
  })
  it('a text that fits as it is: the same cards with the last resort or without', () => {
    expect(layoutSectionX(sec([en]), byLetters(400)).cards.map((c) => c.map((p) => p.text))).toEqual([[EN]])
  })
})
