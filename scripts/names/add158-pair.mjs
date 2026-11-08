// Add-on 0072-add158 §1.4 (Talal, 8 November 12:46: «المعطي» و«المانع» بطاقتان، والعدد 99، وفي كل منهما سطر «يقرنهما
// السعدي» بمصدره). Until now المعطي had its card (93) and المانع none: «القواعد المثلى» lists المعطي among the 99 and
// not المانع, while al-Saʿdi's «تفسير أسماء الله الحسنى» heads its entry 77 «المانع: (المعطي المانع)» and says the two
// are praised together (shamela.ws/book/10090/109). Now, with no card's number or day changed:
//   • المانع joins the rotation as card 99, after المحسن, as الحفي and المحسن joined it as 97 and 98. It is not in the
//     book's list, so, like الستير, it names none of the 99 (`names` empty, `num` null) and the count stays 99; its
//     readings are al-Saʿdi's and the others' quoted words (data/names-quoted.json "99"). No ayah or hadith of our data
//     names it, so, like المعطي, it has no evidence of its own (`quranOnly`, no tafsir, no dua by the name).
//   • المعطي and المانع each carry `pair`: the other card (`n`, `name`) and al-Saʿdi's words that pair them, verbatim
//     with his book, printed page and link (the line «يقرنهما السعدي»). The Worker sends it beside the readings, only
//     while NAMES_READINGS is on (worker/src/names-day.ts); data/names-links.json holds its link's check.
//   • the appendix, numbered after the cards, moves up one: 100–103.
// Applied by scripts/names/daily-build.mjs after add157-ninety-nine.mjs; checked in worker/test/names-pair-158.test.ts.

const SAADI = 'عبد الرحمن بن ناصر السعدي'
/** Al-Saʿdi, «تفسير أسماء الله الحسنى» ص234 (shamela.ws/book/10090/109, its paragraph 4), the edition's footnote
 *  numeral left out: the two names are not praised one without the other. */
export const PAIR_QUOTE = {
  text: 'المعطي المانع هذه من الأسماء المتقابلة التي لا ينبغي أن يثني على الله بها إلا كل واحد منها مع الآخر لأن الكمال المطلق من اجتماع الوصفين',
  by: SAADI,
  attribution: 'qala',
  author: SAADI,
  book: 'تفسير أسماء الله الحسنى',
  ref: 'ص234',
  url: 'https://shamela.ws/book/10090/109#p4',
}

/** The card المانع, after the 98 (its `n` is given by `pair158`). Its old-style reading is the pairing words, as
 *  الحفي's and المحسن's are Ibn ʿUthaymin's; the quoted readings take its place while NAMES_READINGS is on. */
export const ADDED = {
  name: 'المانع',
  ayah: null,
  hadith: null,
  meaningAyah: null,
  duas: [],
  quranOnly: true,
  tafsirOf: null,
  names: [],
  num: null,
  readings: {
    meaning: `قال السعدي في «تفسير أسماء الله الحسنى»: «${PAIR_QUOTE.text}».`,
    easy: '',
    deep: [],
  },
}
const GIVER = 'المعطي'

export function pair158(entries, appendix, fail) {
  if (entries.some((e) => e.name === ADDED.name)) fail('add158 §1.4: المانع is already a card')
  const giver = entries.find((e) => e.name === GIVER)
  if (!giver || giver.names.join() !== GIVER) fail('add158 §1.4: المعطي is not a card of its own')
  const added = { n: entries.length + 1, ...ADDED }
  const withPair = (e, other) => {
    const { readings, ...rest } = e
    return { ...rest, pair: { n: other.n, name: other.name, quote: PAIR_QUOTE }, readings }
  }
  const out = [...entries.map((e) => (e === giver ? withPair(e, added) : e)), withPair(added, giver)]
  return { entries: out, appendix: appendix.map((a, i) => ({ ...a, n: out.length + 1 + i })) }
}
