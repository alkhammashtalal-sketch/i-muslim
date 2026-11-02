// Add-ons 0072-add79 §2 and 0072-add80 §2: the name card's «ادعُ الله به» and «تفسير الآية», by the rule «a text under
// a title names its subject» (CLAUDE.md §8). Applied to data/names-daily.json by
//   node scripts/names/add79-duas.mjs            (rewrites `duas` and `tafsirOf` of the 96 entries, nothing else)
// and by scripts/names/daily-build.mjs on a rebuild, so the reviewed file's own dua list no longer decides them.
//   • a dua shown contains the name itself (after the script is unified, worker/test/lib/name-match.ts), as a dua by it
//     or a praise of it; for the two pairs, both names. In this order: a prophetic dua of HadeethEnc (an accepted Arabic
//     row, tier 1–3, not mawquf), then a Quranic dua or praise (`praise: true`), then nothing: the slide is hidden, and
//     a dua of another name is never shown. No salaf dua: none was found in our shamela books (source ج).
//   • `words`: for a hadith, the words of the dua where the name stands, verbatim as the Arabic row stores them
//     (worker/test/names-card-0072.test.ts checks them in hadith.jsonl, and the name in them). Ids only go to the data.
//   • `flag`: what the coordinator decides in relay/w1/0072-review-queue/names-duas.md before the merge.
//   • the tafsir slide only for an ayah that contains the name: the four entries whose `tafsirOf` was a dua of another
//     name lose it (TAFSIR_HIDDEN); ayat that do contain theirs are proposals in the review list, not wired here.
import fs from 'node:fs'
import path from 'node:path'

const h = (id, words, flag) => ({ duas: [{ kind: 'hadith', id }], words: { [id]: words }, ...(flag ? { flag } : {}) })
const q = (s, a, flag) => ({ duas: [{ kind: 'ayah', id: `quran:${s}:${a}` }], ...(flag ? { flag } : {}) })
const p = (s, a, flag) => ({ duas: [{ kind: 'ayah', id: `quran:${s}:${a}`, praise: true }], ...(flag ? { flag } : {}) })
const none = { duas: [] }

const W5486 = 'أنك أنت الله لا إله إلا أنت، الأحد الصمد'
const W6335 = 'اللهم أنت الأولُ فليس قبلك شيء، وأنت الآخرُ فليس بعدك شيء، وأنت الظاهرُ فليس فوقك شيء، وأنت الباطن فليس دونك شيء'
const W5141 = 'لَا إِلَهَ إِلَّا اللهُ الْعَظِيمُ الْحَلِيمُ'
const W5377 = 'إِنَّكَ حَمِيدٌ مَجِيدٌ'
const W3006 = 'اللهم فاطِرَ السماوات والأرض عالم الغيبِ والشهادة، ربَّ كُلِّ شَيءٍ ومَلِيكَه'
const W5878 = 'أَنْتَ وَلِيُّهَا وَمَوْلَاهَا'
const W5483 = 'أَنْتَ المُقَدِّمُ وَأَنْتَ المُؤَخِّرُ، وَأَنْتَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ'
const W65461 = 'وارحمني إنك أنت الغفور الرحيم'
const W10905 = 'أعُوذُ بالله السَّميع العليم من الشَّيطان الرَّجيم'

/** n → the entry's duas (in the data) with the words of each hadith dua. Every one of the 96. */
export const DUAS = {
  1: h('5486', W5486),
  2: none,
  3: none,
  4: h('5542', 'وَاشْفِ أَنْتَ الشَّافِي'),
  5: h('4949', 'قُولُوا: حَسْبُنَا اللهُ ونِعْمَ الوَكِيلُ'),
  6: p(35, 34),
  7: none,
  8: h('65461', W65461),
  9: none,
  10: h('5486', W5486),
  11: h('5486', W5486),
  12: h('3727', 'سبحان ربي الأعلى'),
  13: none,
  14: h('65726', 'أنت إلهي لا إله إلا أنت'),
  15: h('6335', W6335),
  16: h('6335', W6335),
  17: h('6335', W6335),
  18: h('6335', W6335),
  19: none,
  20: none,
  21: q(20, 35),
  22: h('65925', 'رَبِّ اغْفِرْ لِي، وَتُبْ عَلَيَّ، إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ'),
  23: none,
  24: none,
  25: h('8285', 'أنت الحقُّ'),
  26: none,
  27: q(60, 5),
  28: h('5141', W5141),
  29: h('5377', W5377),
  30: h('3056', 'أَنْتَ الْحَيُّ الَّذِي لَا يَمُوتُ'),
  31: h('10576', 'أَسْتَغْفِرُ الله الذي لا إله إلا هو الحَيَّ القيَّومَ وأتوب إليه'),
  32: none,
  33: h('8280', 'تبارك الله أحسنُ الخالقين', 'plural'),
  34: none,
  35: q(59, 10),
  36: q(21, 112),
  37: h('65461', W65461),
  38: none,
  39: p(5, 117),
  40: h('10947', 'اللَّهُمَّ أَنْتَ السَّلَامُ، وَمِنْكَ السَّلَامُ'),
  41: h('10905', W10905),
  42: none,
  43: p(5, 117),
  44: h('3006', W3006),
  45: q(60, 5),
  46: h('5141', W5141),
  47: none,
  48: h('10905', W10905),
  49: none,
  50: none,
  51: none,
  52: none,
  53: none,
  54: none,
  55: h('6015', 'سبُّوحٌ قُدُّوسٌ رَبُّ المَلاَئِكَةِ وَالرُّوحِ'),
  56: h('5483', W5483),
  57: none,
  58: none,
  59: none,
  60: none,
  61: none,
  62: none,
  63: none,
  64: none,
  65: none,
  66: h('5377', W5377),
  67: none,
  68: none,
  69: none,
  70: none,
  71: h('8280', 'اللهمَّ أنت المَلِك لا إله إلَّا أنت'),
  72: h('3006', W3006),
  73: h('5878', W5878),
  74: none,
  75: h('5024', 'اللهم أنت عَضُدِي ونَصِيرِي'),
  76: none,
  77: q(21, 89, 'plural'),
  78: none,
  79: none,
  80: h('5878', W5878),
  81: q(38, 35),
  82: none,
  83: none,
  84: none,
  85: none,
  86: h('5503', 'اللَّهُمَّ أَنْتَ رَبِّي لاَ إِلَهَ إِلَّا أَنْتَ'),
  87: none,
  88: h('6015', 'سبُّوحٌ قُدُّوسٌ رَبُّ المَلاَئِكَةِ وَالرُّوحِ'),
  89: none,
  90: none,
  91: none,
  92: h('5483', W5483),
  93: none,
  94: none,
  95: none,
  96: none,
}

/** add80 §2: الجواد، المعطي، المنان: their tafsir was of an ayah without the name (آل عمران 8، القصص 24). */
export const TAFSIR_HIDDEN = [83, 93, 94]

/** add96 §3 (the coordinator, 2 November 09:10): الحكم's evidence, and the ayah of its tafsir slide, is al-Anʿam 114
 *  {أَفَغَيْرَ اللَّهِ أَبْتَغِي حَكَمًا}, an ayah the scholars cite for the name. Its old tafsir (al-Aʿraf 89) was of a dua by
 *  «خير الفاتحين», so it was hidden by add80 §2. The tafsir is shown under an ayah the card shows (partsOf), hence the
 *  evidence. */
export const EVIDENCE_AYAH = { 84: 'quran:6:114' }

/** The two entries left with no quoted text on the card (no evidence ayah or hadith, no dua with the name): the
 *  readings alone. */
export const NO_QUOTE = [93, 94]

/** The entry's duas and tafsir as add79 §2 and add80 §2 set them. */
export function apply79(e) {
  const d = DUAS[e.n]
  if (!d) throw new Error(`add79: no decision for entry ${e.n}`)
  const ev = EVIDENCE_AYAH[e.n]
  if (ev && e.ayah && e.ayah !== ev) throw new Error(`add96: entry ${e.n} already has the evidence ${e.ayah}`)
  return { ...e, ...(ev ? { ayah: ev } : {}), duas: d.duas.map((x) => ({ ...x })), tafsirOf: ev ?? (TAFSIR_HIDDEN.includes(e.n) ? null : e.tafsirOf) }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = path.resolve(import.meta.dirname, '../../data/names-daily.json')
  const data = JSON.parse(fs.readFileSync(file, 'utf8'))
  data.entries = data.entries.map(apply79)
  fs.writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`)
  console.log(`add79/add96: ${data.entries.filter((e) => e.duas.length).length} entries with a dua, ${data.entries.filter((e) => !e.duas.length).length} without; tafsir hidden for ${TAFSIR_HIDDEN.length}`)
}
