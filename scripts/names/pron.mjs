// Add-on 0072-add177 §3د (Talal): the Beautiful Names outside Arabic. The name stays in Arabic as it is; under it, its
// pronunciation in the reader's script. This is that pronunciation: one phonemic form per name, written once by hand
// (`ph`, below), and one fixed scheme per script that spells it, so a name reads the same way in every language of a
// script and the scheme, not a person, decides each letter. It is not a translation of the Quran's text: a name's
// sounds spelt in other letters.
//
//   node scripts/names/pron.mjs            writes data/names-pron.json (the forms, the schemes' output per script)
//   node scripts/names/pron.mjs --check    exits 1 when the file is not what the table and the schemes give now
//
// The phonemic form `ph`: the name as said alone (in pause, no case ending), the article already assimilated before a
// «sun» letter («ar-raḥmān»), consonants ʾ b t ṯ j ḥ ḫ d ḏ r z s š ṣ ḍ ṭ ẓ ʿ ġ f q k l m n h w y (ṯ ḫ ḏ š ġ: th kh dh sh
// gh), vowels a i u and long ā ī ū, a doubled consonant for the shadda, «-» after the article and a space between words.
// `voc` is the name in Arabic letters with its vowel marks: the pronunciation for the readers of Arabic script (Urdu,
// Persian, Pashto, Central Kurdish), who read the Quran's letters with their marks.
// The schemes (one per script, the same for the adhkar and the sky's names) are in shared/pron-schemes.ts (decision 410).
// Checked by worker/test/names-pron-0072-add177.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
// The per-script schemes are one rule set for every place (decision 410): shared/pron-schemes.ts
import { CONSONANTS, SCHEMES, SCRIPT_OF, tokens, walk, latn, cyrl, cyrlUz, deva, beng, hani, kana, thai, taml, mlym, ethi } from '../../shared/pron-schemes.ts'
export { CONSONANTS, SCHEMES, SCRIPT_OF, tokens, walk, latn, cyrl, cyrlUz, deva, beng, hani, kana, thai, taml, mlym, ethi }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const PRON_FILE = path.join(ROOT, 'data/names-pron.json')

/** Every name the names screens write: the 99 cards (a pair's two names apart too), the book's spellings where they
 *  differ («المتعالي», «الحييُ», «السُّبوح»), and the appendix. Keyed by the Arabic exactly as the data writes it. */
export const NAMES = [
  ['الصمد', 'اَلصَّمَد', 'aṣ-ṣamad'],
  ['الحفيظ', 'اَلْحَفِيظ', 'al-ḥafīẓ'],
  ['اللطيف', 'اَللَّطِيف', 'al-laṭīf'],
  ['الشافي', 'اَلشَّافِي', 'aš-šāfī'],
  ['الوكيل', 'اَلْوَكِيل', 'al-wakīl'],
  ['الشكور', 'اَلشَّكُور', 'aš-šakūr'],
  ['الجبار', 'اَلْجَبَّار', 'al-jabbār'],
  ['الغفور', 'اَلْغَفُور', 'al-ġafūr'],
  ['القريب', 'اَلْقَرِيب', 'al-qarīb'],
  ['الله', 'اَللّٰه', 'allāh'],
  ['الأحد', 'اَلْأَحَد', 'al-ʾaḥad'],
  ['الأعلى', 'اَلْأَعْلَى', 'al-ʾaʿlā'],
  ['الأكرم', 'اَلْأَكْرَم', 'al-ʾakram'],
  ['الإله', 'اَلْإِلٰه', 'al-ʾilāh'],
  ['الأول', 'اَلْأَوَّل', 'al-ʾawwal'],
  ['الآخر', 'اَلْآخِر', 'al-ʾāḫir'],
  ['الظاهر', 'اَلظَّاهِر', 'aẓ-ẓāhir'],
  ['الباطن', 'اَلْبَاطِن', 'al-bāṭin'],
  ['البارئ', 'اَلْبَارِئ', 'al-bāriʾ'],
  ['البر', 'اَلْبَرّ', 'al-barr'],
  ['البصير', 'اَلْبَصِير', 'al-baṣīr'],
  ['التواب', 'اَلتَّوَّاب', 'at-tawwāb'],
  ['الحافظ', 'اَلْحَافِظ', 'al-ḥāfiẓ'],
  ['الحسيب', 'اَلْحَسِيب', 'al-ḥasīb'],
  ['الحق', 'اَلْحَقّ', 'al-ḥaqq'],
  ['المبين', 'اَلْمُبِين', 'al-mubīn'],
  ['الحكيم', 'اَلْحَكِيم', 'al-ḥakīm'],
  ['الحليم', 'اَلْحَلِيم', 'al-ḥalīm'],
  ['الحميد', 'اَلْحَمِيد', 'al-ḥamīd'],
  ['الحي', 'اَلْحَيّ', 'al-ḥayy'],
  ['القيوم', 'اَلْقَيُّوم', 'al-qayyūm'],
  ['الخبير', 'اَلْخَبِير', 'al-ḫabīr'],
  ['الخالق', 'اَلْخَالِق', 'al-ḫāliq'],
  ['الخلاق', 'اَلْخَلَّاق', 'al-ḫallāq'],
  ['الرؤوف', 'اَلرَّؤُوف', 'ar-raʾūf'],
  ['الرحمن', 'اَلرَّحْمٰن', 'ar-raḥmān'],
  ['الرحيم', 'اَلرَّحِيم', 'ar-raḥīm'],
  ['الرزاق', 'اَلرَّزَّاق', 'ar-razzāq'],
  ['الرقيب', 'اَلرَّقِيب', 'ar-raqīb'],
  ['السلام', 'اَلسَّلَام', 'as-salām'],
  ['السميع', 'اَلسَّمِيع', 'as-samīʿ'],
  ['الشاكر', 'اَلشَّاكِر', 'aš-šākir'],
  ['الشهيد', 'اَلشَّهِيد', 'aš-šahīd'],
  ['العالم', 'اَلْعَالِم', 'al-ʿālim'],
  ['العزيز', 'اَلْعَزِيز', 'al-ʿazīz'],
  ['العظيم', 'اَلْعَظِيم', 'al-ʿaẓīm'],
  ['العفو', 'اَلْعَفُوّ', 'al-ʿafuww'],
  ['العليم', 'اَلْعَلِيم', 'al-ʿalīm'],
  ['العلي', 'اَلْعَلِيّ', 'al-ʿaliyy'],
  ['الغفار', 'اَلْغَفَّار', 'al-ġaffār'],
  ['الغني', 'اَلْغَنِيّ', 'al-ġaniyy'],
  ['الفتاح', 'اَلْفَتَّاح', 'al-fattāḥ'],
  ['القادر', 'اَلْقَادِر', 'al-qādir'],
  ['القاهر', 'اَلْقَاهِر', 'al-qāhir'],
  ['القدوس', 'اَلْقُدُّوس', 'al-quddūs'],
  ['القدير', 'اَلْقَدِير', 'al-qadīr'],
  ['القوي', 'اَلْقَوِيّ', 'al-qawiyy'],
  ['القهار', 'اَلْقَهَّار', 'al-qahhār'],
  ['الكبير', 'اَلْكَبِير', 'al-kabīr'],
  ['الكريم', 'اَلْكَرِيم', 'al-karīm'],
  ['المؤمن', 'اَلْمُؤْمِن', 'al-muʾmin'],
  ['المتعال', 'اَلْمُتَعَال', 'al-mutaʿāl'],
  ['المتعالي', 'اَلْمُتَعَالِي', 'al-mutaʿālī'],
  ['المتكبر', 'اَلْمُتَكَبِّر', 'al-mutakabbir'],
  ['المتين', 'اَلْمَتِين', 'al-matīn'],
  ['المجيب', 'اَلْمُجِيب', 'al-mujīb'],
  ['المجيد', 'اَلْمَجِيد', 'al-majīd'],
  ['المحيط', 'اَلْمُحِيط', 'al-muḥīṭ'],
  ['المصور', 'اَلْمُصَوِّر', 'al-muṣawwir'],
  ['المقتدر', 'اَلْمُقْتَدِر', 'al-muqtadir'],
  ['المقيت', 'اَلْمُقِيت', 'al-muqīt'],
  ['الملك', 'اَلْمَلِك', 'al-malik'],
  ['المليك', 'اَلْمَلِيك', 'al-malīk'],
  ['المولى', 'اَلْمَوْلَى', 'al-mawlā'],
  ['المهيمن', 'اَلْمُهَيْمِن', 'al-muhaymin'],
  ['النصير', 'اَلنَّصِير', 'an-naṣīr'],
  ['الواحد', 'اَلْوَاحِد', 'al-wāḥid'],
  ['الوارث', 'اَلْوَارِث', 'al-wāriṯ'],
  ['الواسع', 'اَلْوَاسِع', 'al-wāsiʿ'],
  ['الودود', 'اَلْوَدُود', 'al-wadūd'],
  ['الولي', 'اَلْوَلِيّ', 'al-waliyy'],
  ['الوهاب', 'اَلْوَهَّاب', 'al-wahhāb'],
  ['الجميل', 'اَلْجَمِيل', 'al-jamīl'],
  ['الجواد', 'اَلْجَوَاد', 'al-jawād'],
  ['الحكم', 'اَلْحَكَم', 'al-ḥakam'],
  ['الحيي', 'اَلْحَيِيّ', 'al-ḥayiyy'],
  ['الحييُ', 'اَلْحَيِيّ', 'al-ḥayiyy'],
  ['الرب', 'اَلرَّبّ', 'ar-rabb'],
  ['الرفيق', 'اَلرَّفِيق', 'ar-rafīq'],
  ['السبوح', 'اَلسُّبُّوح', 'as-subbūḥ'],
  ['السُّبوح', 'اَلسُّبُّوح', 'as-subbūḥ'],
  ['السيد', 'اَلسَّيِّد', 'as-sayyid'],
  ['الطيب', 'اَلطَّيِّب', 'aṭ-ṭayyib'],
  ['القابض', 'اَلْقَابِض', 'al-qābiḍ'],
  ['الباسط', 'اَلْبَاسِط', 'al-bāsiṭ'],
  ['القابض الباسط', 'اَلْقَابِض اَلْبَاسِط', 'al-qābiḍ al-bāsiṭ'],
  ['المقدم', 'اَلْمُقَدِّم', 'al-muqaddim'],
  ['المؤخر', 'اَلْمُؤَخِّر', 'al-muʾaḫḫir'],
  ['المقدم المؤخر', 'اَلْمُقَدِّم اَلْمُؤَخِّر', 'al-muqaddim al-muʾaḫḫir'],
  ['المعطي', 'اَلْمُعْطِي', 'al-muʿṭī'],
  ['المنان', 'اَلْمَنَّان', 'al-mannān'],
  ['الوتر', 'اَلْوِتْر', 'al-witr'],
  ['الستير', 'اَلسِّتِّير', 'as-sittīr'],
  ['الحفي', 'اَلْحَفِيّ', 'al-ḥafiyy'],
  ['المحسن', 'اَلْمُحْسِن', 'al-muḥsin'],
  ['المانع', 'اَلْمَانِع', 'al-māniʿ'],
  ['الهادي', 'اَلْهَادِي', 'al-hādī'],
  ['المسعر', 'اَلْمُسَعِّر', 'al-musaʿʿir'],
  ['مالك الملك', 'مَالِكُ الْمُلْك', 'mālik al-mulk'],
  ['ذو الجلال والإكرام', 'ذُو الْجَلَالِ وَالْإِكْرَام', 'ḏul-jalāli wal-ʾikrām'],
].map(([ar, voc, ph]) => ({ ar, voc, ph }))

const SUN = new Set([...'tṯdḏrzsšṣḍṭẓln'])

/** The form's own rules: an article before a sun letter is assimilated, and only there; every syllable starts with
 *  one consonant (or a vowel at the start of a word); no three consonants together. Returns the faults. */
export function formFaults(ph) {
  const f = []
  for (const m of ph.matchAll(/(?:^|\s)(a|wa|ḏu)([a-zʾʿṯḥḫḏšṣḍṭẓġ])-(.)/g)) {
    const [, , art, first] = m
    if (art === 'l' ? SUN.has(first) && first !== 'l' : !(art === first && SUN.has(first))) f.push(`article «${m[0].trim()}»`)
  }
  const t = tokens(ph)
  let run = 0
  for (const x of t) {
    run = x.c ? run + 1 : 0
    if (run > 2) f.push('three consonants')
  }
  return f
}

/** The pronunciation of an entry in a script. */
export function pronIn(entry, script) {
  if (script === 'Arab') return entry.voc
  // Allah in Latin and Cyrillic and the Indic scripts: the glossaries' own spelling, which the schemes give anyway.
  return SCHEMES[script](entry.ph)
}

/** The file: per name its form and its spelling in each script; `status` "draft" until an independent review reads
 *  each script's column (then "reviewed" with the reviewer), `held` a script whose publishing waits for a speaker. */
export function build(prev) {
  const scripts = ['Latn', 'Cyrl', 'CyrlUz', 'Deva', 'Beng', 'Arab', 'Hani', 'Kana', 'Thai', 'Taml', 'Mlym', 'Ethi']
  const review = prev?.review ?? Object.fromEntries(scripts.map((s) => [s, { status: 'draft', reviewer: null }]))
  return {
    _about:
      "The Beautiful Names' pronunciation in the reader's script (add-on 0072-add177 §3د), built by scripts/names/pron.mjs from one phonemic form per name (`ph`, written by hand) by one fixed scheme per script (the schemes' rules are in shared/pron-schemes.ts, one rule set with the adhkar and the sky's names since decision 410). Not a translation: a name's sounds in other letters. `voc` is the name with its vowel marks, the pronunciation in Arabic script (Urdu, Persian, Pashto, Central Kurdish). Each language's script is SCRIPT_OF there. `review`: per script, \"draft\" until an independent review reads its column, then \"reviewed\" with the reviewer; the app shows a script's column only when reviewed (scripts/names/i18n-build.mjs). Thai is shown like the rest once reviewed (decision 132), a Thai Muslim speaker's reading being a later improvement.",
    review,
    names: Object.fromEntries(NAMES.map((e) => [e.ar, { ph: e.ph, ...Object.fromEntries(scripts.map((s) => [s, pronIn(e, s)])) }])),
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const faults = NAMES.flatMap((e) => formFaults(e.ph).map((f) => `${e.ar}: ${f}`))
  if (faults.length) {
    console.error(faults.join('\n'))
    process.exit(1)
  }
  const prev = fs.existsSync(PRON_FILE) ? JSON.parse(fs.readFileSync(PRON_FILE, 'utf8')) : null
  const next = JSON.stringify(build(prev), null, 1) + '\n'
  if (process.argv.includes('--check')) {
    const same = prev && JSON.stringify(prev, null, 1) + '\n' === next
    console.log(same ? 'names-pron: up to date' : 'names-pron: data/names-pron.json is not what the table gives; run node scripts/names/pron.mjs')
    process.exit(same ? 0 : 1)
  }
  fs.writeFileSync(PRON_FILE, next)
  console.log(`names-pron: ${NAMES.length} names written to data/names-pron.json`)
}
