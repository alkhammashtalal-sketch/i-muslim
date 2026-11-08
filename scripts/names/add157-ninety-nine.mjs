// Add-on 0072-add157 §1 (Talal, 8 November): all 99 names of «القواعد المثلى» show in the app. He saw 96: the daily
// card counted its cards (the reviewed file's 96 entries), and «n من 96», «كل الأسماء (96)» and the list said so,
// while the book's 99 were 93 single names, two pairs on one card each («القابض الباسط», «المقدم المؤخر»: the
// reviewed file keeps each pair together, as its readings say, «لا يفرد أحدهما عن الآخر»), and الحفي and المحسن in the
// appendix (not in the rotation); the 96th card, الستير, is not in the book's list. Now, with no card's number changed:
//   • الحفي and المحسن join the rotation as cards 97 and 98, with their evidence of data/names.json (19:47; HadeethEnc
//     6326) and Ibn ʿUthaymin's own words on them (القواعد المثلى ص16, shamela.ws/book/8874/20) as their reading;
//   • each card carries `names` (the book's names on it, as data/names.json writes them) and `num` ([first, last]: its
//     place among the 99 in the daily order; null for الستير, not in the book's list), so the card says «٩١–٩٢ من ٩٩»;
//   • `count` is the book's 99, `cards` the rotation's 98; the appendix keeps the four others, numbered 99–102.
// Applied by scripts/names/daily-build.mjs to what it built; checked in worker/test/names-99-157.test.ts.
const fold = (s) =>
  s
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim()
/** The daily file writes «المتعال» as the Mushaf does; the book's list «المتعالي». */
const ALIAS = { [fold('المتعال')]: fold('المتعالي') }

/** Ibn ʿUthaymin, «القواعد المثلى» ص16, on the two names he hesitated over (shamela.ws/book/8874/20, verbatim). */
export const UTHAYMIN_PAGE = 'https://shamela.ws/book/8874/20'
export const ADDED = [
  {
    name: 'الحفي',
    ayah: 'quran:19:47',
    hadith: null,
    meaningAyah: null,
    duas: [],
    quranOnly: true,
    tafsirOf: 'quran:19:47',
    readings: {
      meaning:
        'عدّه ابن عثيمين في الأسماء التسعة والتسعين التي جمعها في «القواعد المثلى»، وقال: «وإن كان عندنا تردد في إدخال (الحفي)، لأنه إنما ورد مقيدًا في قوله تعالى عن إبراهيم: ﴿إِنَّهُ كَانَ بِي حَفِيّاً﴾».',
      easy: '',
      deep: [],
    },
  },
  {
    name: 'المحسن',
    ayah: null,
    hadith: '6326',
    meaningAyah: null,
    duas: [],
    quranOnly: false,
    tafsirOf: null,
    readings: {
      meaning:
        'عدّه ابن عثيمين في الأسماء التسعة والتسعين التي جمعها في «القواعد المثلى»، وقال: «وكذلك (المحسن) لأننا لم نطلع على رواته في الطبراني، وقد ذكره شيخ الإسلام من الأسماء».',
      easy: '',
      deep: [],
    },
  },
]

export function ninetyNine(entries, appendix, bookNames, fail) {
  const book = new Map(bookNames.map((x) => [fold(x.name), x.name]))
  const namesOf = (name) =>
    (name === 'القابض الباسط' ? ['القابض', 'الباسط'] : name === 'المقدم المؤخر' ? ['المقدم', 'المؤخر'] : [name])
      .map((p) => book.get(ALIAS[fold(p)] ?? fold(p)))
      .filter(Boolean)
  const moved = new Map(appendix.filter((a) => ADDED.some((x) => x.name === a.name)).map((a) => [a.name, a]))
  if (moved.size !== 2) fail('add157 §1: الحفي and المحسن are not both in the appendix')
  const all = [...entries, ...ADDED.map((x, i) => ({ n: entries.length + 1 + i, ...x }))]
  let at = 0
  const out = all.map((e) => {
    const names = namesOf(e.name)
    const num = names.length ? [at + 1, (at += names.length)] : null
    // `names` and `num` after the ids, the readings last, as the file had them.
    const { readings, ...rest } = e
    return { ...rest, names, num, readings }
  })
  const seen = out.flatMap((e) => e.names)
  if (seen.length !== 99 || new Set(seen).size !== 99) fail(`add157 §1: ${new Set(seen).size} of the book's names on the cards, 99 expected`)
  for (const x of bookNames) if (!seen.includes(x.name)) fail(`add157 §1: «${x.name}» is on no card`)
  const rest = appendix.filter((a) => !moved.has(a.name)).map((a, i) => ({ ...a, n: out.length + 1 + i }))
  return { entries: out, appendix: rest }
}
