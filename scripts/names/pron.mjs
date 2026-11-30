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
// Checked by worker/test/names-pron-0072-add177.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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

export const CONSONANTS = 'ʾbtṯjḥḫdḏrzsšṣḍṭẓʿġfqklmnhwy'
const SUN = new Set([...'tṯdḏrzsšṣḍṭẓln'])
const VOWELS = { a: ['a', false], i: ['i', false], u: ['u', false], ā: ['a', true], ī: ['i', true], ū: ['u', true] }

/** The form as tokens: { c } a consonant, { v, long } a vowel, '-' after an article, ' ' between words. */
export function tokens(ph) {
  const out = []
  for (const ch of ph) {
    if (ch === '-' || ch === ' ') out.push(ch)
    else if (CONSONANTS.includes(ch)) out.push({ c: ch })
    else if (VOWELS[ch]) out.push({ v: VOWELS[ch][0], long: VOWELS[ch][1] })
    else throw new Error(`pron: «${ch}» in «${ph}» is not a phoneme`)
  }
  return out
}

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

/** Walk the form syllable by syllable: `onset` a consonant then its vowel, `vowel` a vowel with no consonant before it
 *  (a word's first sound), `coda` a consonant with no vowel after it; `sep` the hyphen or the space. Each step knows
 *  the next token, the one before, and whether it starts or ends its word. */
export function walk(ph) {
  const t = tokens(ph)
  const steps = []
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    const prev = steps[steps.length - 1]
    if (x === '-' || x === ' ') {
      steps.push({ kind: 'sep', sep: x })
      continue
    }
    const atStart = i === 0 || t[i - 1] === '-' || t[i - 1] === ' '
    if (x.c) {
      const nx = t[i + 1]
      if (nx && nx.v) {
        const end = i + 2 >= t.length || t[i + 2] === '-' || t[i + 2] === ' '
        steps.push({ kind: 'cv', c: x.c, v: nx.v, long: nx.long, atStart, end, prev })
        i++
      } else {
        const end = !nx || nx === '-' || nx === ' '
        steps.push({ kind: 'coda', c: x.c, next: nx && nx.c ? nx.c : null, gem: !!(nx && nx.c === x.c), end, atStart, prev })
      }
    } else {
      const end = i + 1 >= t.length || t[i + 1] === '-' || t[i + 1] === ' '
      steps.push({ kind: 'v', v: x.v, long: x.long, atStart, end, prev })
    }
  }
  return steps
}

// ---------------------------------------------------------------------------------------------------------------------
// The schemes. Each takes the form and returns the spelling; the scripts are named by their ISO 15924 code.

/** Latin (en, id, ms, tr, fr, es, sw, ha, de, bs, so, yo, tl, vi, pt, it, az): the long vowels with a macron, ʿ for
 *  ʿayn, ʾ for a hamza inside a word (none at a word's start), th kh dh sh gh, and no dot under a letter (ḥ ṣ ḍ ṭ ẓ as h
 *  s d t z): the Islamic books' common style, read alike in every language written in Latin letters. Capitals at the
 *  start and after the article's hyphen: «Ar-Raḥmān» is written «Ar-Rahmān». */
const LATN = { ʾ: 'ʾ', b: 'b', t: 't', ṯ: 'th', j: 'j', ḥ: 'h', ḫ: 'kh', d: 'd', ḏ: 'dh', r: 'r', z: 'z', s: 's', š: 'sh', ṣ: 's', ḍ: 'd', ṭ: 't', ẓ: 'z', ʿ: 'ʿ', ġ: 'gh', f: 'f', q: 'q', k: 'k', l: 'l', m: 'm', n: 'n', h: 'h', w: 'w', y: 'y' }
const LATN_V = { a: ['a', 'ā'], i: ['i', 'ī'], u: ['u', 'ū'] }
export function latn(ph) {
  let s = ''
  for (const x of walk(ph)) {
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += LATN_V[x.v][+x.long]
    else {
      const c = x.c === 'ʾ' && x.atStart ? '' : LATN[x.c]
      s += x.kind === 'cv' ? c + LATN_V[x.v][+x.long] : c
    }
  }
  // Capitals: the first letter, and the first letter after the hyphen; ʿ and ʾ are not letters to capitalise.
  const cap = (w) => w.replace(/^([ʿʾ]?)(.)/u, (_, a, b) => a + b.toUpperCase())
  return s
    .split(' ')
    .map((w, i) => w.split('-').map((p, j) => (j > 0 || i === 0 || !/^(al|wal|dhul)$/.test(p) ? cap(p) : p)).join('-'))
    .join(' ')
}

/** Cyrillic (ru): the Russian Islamic books' style, «Ар-Рахман», «Аль-Хафиз»: no length mark, ʿayn and hamza
 *  unwritten, х for ḥ ḫ h, к for q, г for ġ, з for ḏ z ẓ, с for ṯ s ṣ, a soft sign after an l with no vowel («аль-»,
 *  «мульк»), я and ю for ya and yu. Uzbek has its own scheme (`cyrlUz`). */
const CYRL = { ʾ: '', b: 'б', t: 'т', ṯ: 'с', j: 'дж', ḥ: 'х', ḫ: 'х', d: 'д', ḏ: 'з', r: 'р', z: 'з', s: 'с', š: 'ш', ṣ: 'с', ḍ: 'д', ṭ: 'т', ẓ: 'з', ʿ: '', ġ: 'г', f: 'ф', q: 'к', k: 'к', l: 'л', m: 'м', n: 'н', h: 'х', w: 'в', y: 'й' }
const CYRL_V = { a: 'а', i: 'и', u: 'у' }
export function cyrl(ph) {
  let s = ''
  for (const x of walk(ph)) {
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += CYRL_V[x.v]
    else if (x.kind === 'cv') s += x.c === 'y' ? { a: 'я', i: 'йи', u: 'ю' }[x.v] : CYRL[x.c] + CYRL_V[x.v]
    // a doubled y or w at a word's end is written once («аль-Алий», «аль-Афув»)
    else if (x.end && (x.c === 'y' || x.c === 'w') && x.prev?.kind === 'coda' && x.prev.c === x.c) continue
    else s += x.c === 'l' && !x.gem ? 'ль' : CYRL[x.c]
  }
  return s
    .split(' ')
    .map((w, i) => w.split('-').map((p, j) => (j > 0 || i === 0 || !/^(аль|валь|зуль)$/.test(p) ? p.charAt(0).toUpperCase() + p.slice(1) : p)).join('-'))
    .join(' ')
}

/** Uzbek Cyrillic (uz): the Uzbek Islamic books' style, «Ар-Роҳман», «Ал-Қодир», «Ал-Ғаффор», «Аллоҳ» (the Uzbek
 *  glossary's own rendering): ҳ for ḥ and h, х for ḫ, қ for q, ғ for ġ, ж for j, о for the long ā, ий for ī, у for u and ū,
 *  ъ for ʿayn and for a hamza inside a word (none at a word's start), з for ḏ z ḍ ẓ, с for ṯ s ṣ, и, а as written, no soft
 *  sign («Ал-», not «Аль-»), я and ю for ya and yu. Russian keeps its own scheme (`cyrl`): the Russian Islamic books drop
 *  length and write х к г, which an Uzbek reader would say as kh, k, g. */
const CYRLUZ = { ʾ: 'ъ', b: 'б', t: 'т', ṯ: 'с', j: 'ж', ḥ: 'ҳ', ḫ: 'х', d: 'д', ḏ: 'з', r: 'р', z: 'з', s: 'с', š: 'ш', ṣ: 'с', ḍ: 'з', ṭ: 'т', ẓ: 'з', ʿ: 'ъ', ġ: 'ғ', f: 'ф', q: 'қ', k: 'к', l: 'л', m: 'м', n: 'н', h: 'ҳ', w: 'в', y: 'й' }
const CYRLUZ_V = { a: ['а', 'о'], i: ['и', 'ий'], u: ['у', 'у'] }
export function cyrlUz(ph) {
  if (ph === 'allāh') return 'Аллоҳ'
  let s = ''
  for (const x of walk(ph)) {
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += CYRLUZ_V[x.v][+x.long]
    else if (x.kind === 'cv') {
      if (x.c === 'ʾ' || x.c === 'ʿ') s += (x.atStart ? '' : 'ъ') + CYRLUZ_V[x.v][+x.long]
      else if (x.c === 'y' && !x.long) s += { a: 'я', i: 'йи', u: 'ю' }[x.v]
      else s += CYRLUZ[x.c] + CYRLUZ_V[x.v][+x.long]
    } else if (x.c === 'ʾ' && x.end) continue
    // a doubled y or w at a word's end is written once («Ал-Алий», «Ал-Афув»)
    else if (x.end && (x.c === 'y' || x.c === 'w') && x.prev?.kind === 'coda' && x.prev.c === x.c) continue
    else s += CYRLUZ[x.c]
  }
  return s
    .split(' ')
    .map((w, i) => w.split('-').map((p, j) => (j > 0 || i === 0 || !/^(ал|вал|зул)$/.test(p) ? p.charAt(0).toUpperCase() + p.slice(1) : p)).join('-'))
    .join(' ')
}

/** Devanagari (hi): the Hindi of Muslim writing, with the nukta letters for the sounds Hindi lacks (ख़ ग़ ज़ फ़ क़);
 *  ज़ for ḏ z ḍ ẓ (as Urdu and Hindi say them), स for ṯ s ṣ, ह for ḥ h, त for t ṭ; a consonant with no vowel is written
 *  bare (Hindi drops the inherent vowel there) except a doubled one, joined with the virama («जब्बार»); a vowel after
 *  ʿayn or a hamza is its own letter («मुतआल»). */
const DEVA = { b: 'ब', t: 'त', ṯ: 'स', j: 'ज', ḥ: 'ह', ḫ: 'ख़', d: 'द', ḏ: 'ज़', r: 'र', z: 'ज़', s: 'स', š: 'श', ṣ: 'स', ḍ: 'ज़', ṭ: 'त', ẓ: 'ज़', ġ: 'ग़', f: 'फ़', q: 'क़', k: 'क', l: 'ल', m: 'म', n: 'न', h: 'ह', w: 'व', y: 'य' }
const DEVA_IND = { a: ['अ', 'आ'], i: ['इ', 'ई'], u: ['उ', 'ऊ'] }
const DEVA_SIGN = { a: ['', 'ा'], i: ['ि', 'ी'], u: ['ु', 'ू'] }
export function deva(ph, opts = {}) {
  let s = ''
  const steps = walk(ph)
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += DEVA_IND[x.v][+x.long]
    else if (x.c === 'ʾ' || x.c === 'ʿ') s += x.kind === 'cv' ? DEVA_IND[x.v][+x.long] : x.end ? '' : 'अ'
    else if (x.kind === 'cv') s += DEVA[x.c] + DEVA_SIGN[x.v][+x.long]
    // the virama on a doubled consonant, and in a cluster that ends the word («मुल्क», «वित्र»)
    // `opts.coda` (a dhikr's sentence, add-on 0072-add266 §2ج): the virama on every consonant with no vowel inside a
    // word too («अस्तव्दिउ»), so no inherent a is read between two consonants; a name keeps its reviewed spelling
    else s += DEVA[x.c] + (x.gem || (steps[i + 1]?.kind === 'coda') || (opts.coda && !x.end) ? '्' : '')
  }
  return s
}

/** Bengali (bn): the Bengali of Islamic books, «আর-রাহমান»: the short a written ā as they write it (া), so it is not
 *  read as the inherent «ô»; য for ḏ z ḍ ẓ, স for ṯ s ṣ, হ for ḥ h, খ for ḫ, গ for ġ, ক for q and k; w before a vowel
 *  «ওয়া», y after a consonant «য়»; a doubled consonant joined with the hasanta («জাব্বার»). */
const BENG = { b: 'ব', t: 'ত', ṯ: 'স', j: 'জ', ḥ: 'হ', ḫ: 'খ', d: 'দ', ḏ: 'য', r: 'র', z: 'য', s: 'স', š: 'শ', ṣ: 'স', ḍ: 'য', ṭ: 'ত', ẓ: 'য', ġ: 'গ', f: 'ফ', q: 'ক', k: 'ক', l: 'ল', m: 'ম', n: 'ন', h: 'হ' }
const BENG_IND = { a: ['আ', 'আ'], i: ['ই', 'ঈ'], u: ['উ', 'ঊ'] }
const BENG_SIGN = { a: ['া', 'া'], i: ['ি', 'ী'], u: ['ু', 'ূ'] }
export function beng(ph, opts = {}) {
  let s = ''
  let lastV = ''
  const steps = walk(ph)
  // a word's final -iyy (الحي is -ayy, not this): the consonant's vowel is written as the long ী («আল-আলী», «আল-ওয়ালী»)
  const finalIyy = (i) => steps[i].v === 'i' && !steps[i].long && steps[i + 1]?.kind === 'coda' && steps[i + 1].c === 'y' && steps[i + 1].gem && steps[i + 2]?.kind === 'coda' && steps[i + 2].c === 'y' && steps[i + 2].end
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'v' || x.kind === 'cv') lastV = x.v
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += BENG_IND[x.v][+x.long]
    // ʿayn and a hamza: a full vowel letter where a vowel follows; a coda inside a word as an apostrophe (the books'
    // «আল-আ’লা», «আল-মু’মিন»), none at a word's end
    else if (x.c === 'ʾ' || x.c === 'ʿ') s += x.kind === 'cv' ? BENG_IND[x.v][+x.long] : x.end ? '' : '’'
    else if (x.c === 'w') {
      if (x.kind === 'cv') {
        // a doubled w before its i: «ওয়্যি» («আল-মুসাওয়্যির»); w before a: «ওয়া»
        const doubled = x.prev?.kind === 'coda' && x.prev.c === 'w' && x.prev.gem
        if (x.v === 'a') s += 'ওয়া'
        else if (x.v === 'i') s += doubled ? 'ওয়্যি'.replace('ি', finalIyy(i) || x.long ? 'ী' : 'ি') : 'ওয়' + (finalIyy(i) || x.long ? 'ী' : 'ি')
        else s += 'উ'
        if (x.v === 'i' && finalIyy(i)) i += 2
      }
      // a doubled w before its vowel: «ওয়া» carries it («আওয়াল»); at a word's end, said once («আফুউ»)
      else if (!(x.gem && steps[i + 1]?.kind === 'cv') && !(x.end && x.prev?.kind === 'coda' && x.prev.c === 'w')) s += lastV === 'u' ? 'উ' : 'ও'
    } else if (x.c === 'y') {
      if (x.kind === 'cv') {
        const iyy = finalIyy(i)
        s += (x.atStart ? 'ই' : 'য়') + (x.atStart && x.v === 'i' ? '' : iyy ? 'ী' : BENG_SIGN[x.v][+x.long])
        if (iyy) i += 2
      } else if (!(x.end && x.prev?.kind === 'coda' && x.prev.c === 'y')) s += 'ই'
    } else if (x.kind === 'cv') {
      const iyy = finalIyy(i)
      s += BENG[x.c] + (iyy ? 'ী' : BENG_SIGN[x.v][+x.long])
      if (iyy) i += 2
    // `opts.coda` (a dhikr's sentence, add-on 0072-add266 §2ج): the hasanta on every consonant with no vowel inside a
    // word too, so the inherent ô is not read there; a name keeps its reviewed spelling
    } else s += BENG[x.c] + (x.gem || (opts.coda && !x.end) ? '্' : '')
  }
  return s
}

/** Chinese characters (zh): the Arabic–Chinese table of names (the Xinhua style the Chinese Muslim books use): one
 *  character for each consonant and its vowel, one for a consonant with none, a closing n joined to its syllable
 *  where the table has one («曼», «敏»); the article «阿勒» (al-) or «阿» with the assimilated consonant («阿尔», «阿斯»),
 *  then «·»; «安拉» for Allah, as the app's Chinese glossary writes it. */
const HANI_CV = {
  '': ['阿', '伊', '乌'], b: ['巴', '比', '布'], t: ['塔', '提', '图'], ṭ: ['塔', '提', '图'], ṯ: ['萨', '西', '苏'], s: ['萨', '西', '苏'], ṣ: ['萨', '西', '苏'],
  j: ['贾', '吉', '朱'], ḥ: ['哈', '希', '胡'], ḫ: ['哈', '希', '胡'], h: ['哈', '希', '胡'], d: ['达', '迪', '杜'], ḍ: ['达', '迪', '杜'], ḏ: ['扎', '齐', '祖'],
  z: ['扎', '齐', '祖'], ẓ: ['扎', '齐', '祖'], r: ['拉', '里', '鲁'], š: ['沙', '希', '舒'], ġ: ['加', '吉', '古'], f: ['法', '菲', '富'], q: ['卡', '基', '古'],
  k: ['卡', '基', '库'], l: ['拉', '利', '卢'], m: ['马', '米', '穆'], n: ['纳', '尼', '努'], w: ['瓦', '维', '乌'], y: ['亚', '伊', '尤'],
}
const HANI_CODA = { b: '卜', t: '特', ṭ: '特', ṯ: '斯', s: '斯', ṣ: '斯', j: '吉', ḥ: '赫', ḫ: '赫', h: '赫', d: '德', ḍ: '德', ḏ: '兹', z: '兹', ẓ: '兹', r: '尔', š: '什', ġ: '格', f: '夫', q: '格', k: '克', l: '勒', m: '姆', n: '恩', w: '乌', y: '伊', ʾ: '', ʿ: '' }
const HANI_N = { 'm.a': '曼', 'n.a': '南', 'b.i': '宾', 'ṭ.i': '廷', 't.i': '廷', 'm.i': '敏', 's.i': '辛', 'r.a': '兰', 'k.a': '坎', 'ḥ.a': '汉', 'l.a': '兰', 'd.i': '丁', '.a': '安' }
const VI = { a: 0, i: 1, u: 2 }
export function hani(ph) {
  if (ph === 'allāh') return '安拉'
  const steps = walk(ph)
  let s = ''
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') {
      s += '·'
      continue
    }
    if (x.kind === 'coda') {
      // a doubled consonant is said once; the article's l, or its assimilated consonant, after «阿»
      if (x.gem && !(steps[i + 1]?.kind === 'sep')) continue
      s += HANI_CODA[x.c] ?? ''
      continue
    }
    const on = x.kind === 'v' || x.c === 'ʾ' || x.c === 'ʿ' ? '' : x.c
    const nx = steps[i + 1]
    const joined = nx?.kind === 'coda' && nx.c === 'n' && !nx.gem ? HANI_N[`${on}.${x.v}`] : undefined
    if (joined) {
      s += joined
      i++
    } else s += HANI_CV[on][VI[x.v]]
  }
  return s
}

/** Katakana (ja): the Japanese Muslim books' style, «アッ・ラフマーン», «アル・ハフィーズ»: a long vowel with «ー», a
 *  doubled consonant with «ッ» (with «ン» before n and m), a consonant with no vowel by its u-column kana (ト, ド for t,
 *  d), the article «アル・» or, assimilated, «アッ・»; «アッラー» for Allah, as the app's Japanese glossary writes it. */
const KANA_CV = {
  '': ['ア', 'イ', 'ウ'], b: ['バ', 'ビ', 'ブ'], t: ['タ', 'ティ', 'トゥ'], ṭ: ['タ', 'ティ', 'トゥ'], ṯ: ['サ', 'スィ', 'ス'], s: ['サ', 'スィ', 'ス'], ṣ: ['サ', 'スィ', 'ス'],
  j: ['ジャ', 'ジ', 'ジュ'], ḥ: ['ハ', 'ヒ', 'フ'], ḫ: ['ハ', 'ヒ', 'フ'], h: ['ハ', 'ヒ', 'フ'], d: ['ダ', 'ディ', 'ドゥ'], ḍ: ['ダ', 'ディ', 'ドゥ'], ḏ: ['ザ', 'ズィ', 'ズ'],
  z: ['ザ', 'ズィ', 'ズ'], ẓ: ['ザ', 'ズィ', 'ズ'], r: ['ラ', 'リ', 'ル'], l: ['ラ', 'リ', 'ル'], š: ['シャ', 'シ', 'シュ'], ġ: ['ガ', 'ギ', 'グ'], f: ['ファ', 'フィ', 'フ'],
  q: ['カ', 'キ', 'ク'], k: ['カ', 'キ', 'ク'], m: ['マ', 'ミ', 'ム'], n: ['ナ', 'ニ', 'ヌ'], w: ['ワ', 'ウィ', 'ウ'], y: ['ヤ', 'イ', 'ユ'],
}
const KANA_CODA = { b: 'ブ', t: 'ト', ṭ: 'ト', ṯ: 'ス', s: 'ス', ṣ: 'ス', j: 'ジュ', ḥ: 'フ', ḫ: 'フ', h: 'フ', d: 'ド', ḍ: 'ド', ḏ: 'ズ', z: 'ズ', ẓ: 'ズ', r: 'ル', l: 'ル', š: 'シュ', ġ: 'グ', f: 'フ', q: 'ク', k: 'ク', m: 'ム', n: 'ン', w: 'ウ', y: 'イ', ʾ: '', ʿ: '' }
export function kana(ph) {
  if (ph === 'allāh') return 'アッラー'
  const steps = walk(ph)
  let s = ''
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += '・'
    else if (x.kind === 'coda') {
      const art = steps[i + 1]?.kind === 'sep' && steps[i + 1].sep === '-'
      if (art && x.c !== 'l') s += 'ッ' // the assimilated article: «アッ・»
      else if (art) s += 'ル'
      else if (x.gem) s += x.c === 'n' || x.c === 'm' ? 'ン' : x.c === 'w' ? 'ウ' : x.c === 'y' ? 'イ' : 'ッ'
      // a doubled y or w at a word's end is said once («アル・ハイ»)
      else if (x.end && (x.c === 'y' || x.c === 'w') && x.prev?.kind === 'coda' && x.prev.c === x.c) continue
      else s += KANA_CODA[x.c]
    } else {
      const on = x.kind === 'v' || x.c === 'ʾ' || x.c === 'ʿ' ? '' : x.c
      s += KANA_CV[on][VI[x.v]] + (x.long ? 'ー' : '')
    }
  }
  return s
}

/** Thai (th): the Thai Muslim writing of Arabic, as the Thai Quran translations write it («อัร-เราะห์มาน», «อัศ-เศาะมัด»,
 *  «อัล-ก็อดีร», «อัล-คอลิก», «อัล-ฆ็อฟฟาร», «อัล-มุอ์มิน», «อัส-สะมีอฺ», «อัล-อะอฺลา»): the letters Thai Muslims give the Arabic
 *  sounds (ษ ṯ, ญ j, ห ḥ, ค ḫ, ซ ḏ z ẓ, ศ ṣ, ฎ ḍ, ฏ ṭ, อ ʿ and the hamza, ฆ ġ, ก q k, ฮ h); the vowel after r, ṣ ḍ ṭ ẓ is «เ-าะ»
 *  for a, after q ḫ ġ «-็อ», and the long ā after them «อ»; ʿayn closing a syllable is «อฺ» and a hamza «อ์», other closing
 *  letters Thai cannot end a syllable with take the thanthakhat (์), the article's consonant none, a doubled consonant is
 *  written plain twice («ฆ็อฟฟาร») or once at a word's end, and «อัลลอฮ์» for Allah, as the app's Thai glossary writes it.
 *  Shown like the other scripts once reviewed, its meanings marked «ترجمة آلية» (decision 132 lifted the hold of #113); a Thai
 *  Muslim speaker's reading is a later improvement. */
const THAI = { ʾ: 'อ', b: 'บ', t: 'ต', ṯ: 'ษ', j: 'ญ', ḥ: 'ห', ḫ: 'ค', d: 'ด', ḏ: 'ซ', r: 'ร', z: 'ซ', s: 'ส', š: 'ช', ṣ: 'ศ', ḍ: 'ฎ', ṭ: 'ฏ', ẓ: 'ซ', ʿ: 'อ', ġ: 'ฆ', f: 'ฟ', q: 'ก', k: 'ก', l: 'ล', m: 'ม', n: 'น', h: 'ฮ', w: 'ว', y: 'ย' }
const THAI_FINAL_OK = new Set(['บ', 'ด', 'ต', 'ก', 'ม', 'น', 'ว', 'ย', 'ร', 'ล'])
// Letters a Thai reader sounds at a word's end as they stand: the thanthakhat would silence them, so they take none (ห ฮ ญ keep it).
const THAI_FINAL_BARE = new Set(['ซ', 'ฟ', 'ส', 'ษ', 'ฏ', 'ฎ'])
const THAI_HEAVY_A = new Set([...'rṣḍṭẓ']) // short a: «เ-าะ»
const THAI_HEAVY_O = new Set([...'qḫġ']) // short a: «-็อ»
export function thai(ph) {
  if (ph === 'allāh') return 'อัลลอฮ์'
  const steps = walk(ph)
  let s = ''
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += x.sep === ' ' ? ' ' : '-'
    else if (x.kind === 'coda') {
      const nx = steps[i + 1]
      if (x.gem && nx?.end) continue // a doubled consonant at a word's end, once
      if (x.c === 'ʿ') s += 'อฺ'
      else if (x.c === 'ʾ') s += 'อ์'
      else {
        const l = THAI[x.c]
        // before the hyphen (the article's consonant) and the plain half of a doubled consonant: no mark
        s += (nx?.kind === 'sep' && nx.sep === '-') || x.gem || THAI_FINAL_OK.has(l) || THAI_FINAL_BARE.has(l) ? l : l + '์'
      }
    } else {
      const c = x.kind === 'v' ? 'อ' : THAI[x.c]
      const nx = steps[i + 1]
      const closed = nx?.kind === 'coda'
      const glottal = closed && (nx.c === 'ʿ' || nx.c === 'ʾ')
      if (x.v === 'a' && !x.long && nx?.kind === 'coda' && nx.c === 'w') {
        // the diphthong aw is «เ-า» («เมาลา», «เอาวัล»); the w is not written again, and a doubled w keeps its second half
        s += 'เ' + c + 'า'
        i++
      } else if (x.v === 'a') {
        if (x.kind === 'cv' && THAI_HEAVY_A.has(x.c) && !x.long) s += closed && !glottal && nx.c !== 'ḥ' && nx.c !== 'h' ? c + '็อ' : 'เ' + c + 'าะ' // ห์ is silent: the syllable stays open
        else if (x.kind === 'cv' && THAI_HEAVY_O.has(x.c)) s += x.long ? c + 'อ' : c + '็อ'
        else if (x.kind === 'cv' && THAI_HEAVY_A.has(x.c)) s += c + 'อ'
        else s += x.long ? c + 'า' : closed && !glottal ? c + 'ั' : c + 'ะ'
      } else s += x.v === 'i' ? c + (x.long ? 'ี' : 'ิ') : c + (x.long ? 'ู' : 'ุ')
    }
  }
  return s
}

/** Tamil (ta): the Tamil Muslim writing, «அர்-ரஹ்மான்»: the Grantha letters for the sounds Tamil lacks (ஜ j, ஹ ḥ h,
 *  ஸ ṯ s ṣ ḏ z ẓ, ஷ š), க for ḫ ġ q k, த for t ṭ d ḍ, ப for b, ஃப for f; the pulli on every consonant with no vowel;
 *  ன for n inside or at the end of a word, ந at its start. A doubled consonant at a word's end is written once («அல்-ஹய்», «அல்-பர்»); ḫ is ஹ («அல்-ஹபீர்», so
 *  it is not read as the kaf's «கபீர்»); ḏ is த («துல்-ஜலாலி»), as Tamil Muslims write it. */
const TAML = { b: 'ப', t: 'த', ṯ: 'ஸ', j: 'ஜ', ḥ: 'ஹ', ḫ: 'ஹ', d: 'த', ḏ: 'த', r: 'ர', z: 'ஸ', s: 'ஸ', š: 'ஷ', ṣ: 'ஸ', ḍ: 'த', ṭ: 'த', ẓ: 'ஸ', ġ: 'க', f: 'ஃப', q: 'க', k: 'க', l: 'ல', m: 'ம', n: 'ன', h: 'ஹ', w: 'வ', y: 'ய' }
const TAML_IND = { a: ['அ', 'ஆ'], i: ['இ', 'ஈ'], u: ['உ', 'ஊ'] }
const TAML_SIGN = { a: ['', 'ா'], i: ['ி', 'ீ'], u: ['ு', 'ூ'] }
export function taml(ph) {
  let s = ''
  const steps = walk(ph)
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += x.sep
    // a doubled consonant that ends the word is written once
    else if (x.kind === 'coda' && x.gem && steps[i + 1]?.end) continue
    else if (x.kind === 'v') s += TAML_IND[x.v][+x.long]
    else if (x.c === 'ʾ' || x.c === 'ʿ') s += x.kind === 'cv' ? TAML_IND[x.v][+x.long] : ''
    else {
      const c = x.c === 'n' && x.atStart ? 'ந' : TAML[x.c]
      s += x.kind === 'cv' ? c + TAML_SIGN[x.v][+x.long] : c + '்'
    }
  }
  return s
}

/** Malayalam (ml): the Malayalam Muslim writing, «അർ-റഹ്മാൻ»: റ for r, ള for ḍ ẓ, ഖ for ḫ q, സ for ṯ s ṣ z, ദ for
 *  d ḏ, ഫ for f, ഗ for ġ; the chillu letters for n, r, l with no vowel (ൻ ർ ൽ) and the virama for any other. */
const MLYM = { b: 'ബ', t: 'ത', ṯ: 'സ', j: 'ജ', ḥ: 'ഹ', ḫ: 'ഖ', d: 'ദ', ḏ: 'ദ', r: 'റ', z: 'സ', s: 'സ', š: 'ശ', ṣ: 'സ', ḍ: 'ള', ṭ: 'ത', ẓ: 'ള', ġ: 'ഗ', f: 'ഫ', q: 'ഖ', k: 'ക', l: 'ല', m: 'മ', n: 'ന', h: 'ഹ', w: 'വ', y: 'യ' }
const MLYM_IND = { a: ['അ', 'ആ'], i: ['ഇ', 'ഈ'], u: ['ഉ', 'ഊ'] }
const MLYM_SIGN = { a: ['', 'ാ'], i: ['ി', 'ീ'], u: ['ു', 'ൂ'] }
const MLYM_CHILLU = { n: 'ൻ', r: 'ർ', l: 'ൽ' }
export function mlym(ph) {
  let s = ''
  const steps = walk(ph)
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += x.sep
    // a doubled consonant that ends the word is written once («അൽ-ബർ»)
    else if (x.kind === 'coda' && x.gem && steps[i + 1]?.end) continue
    else if (x.kind === 'v') s += MLYM_IND[x.v][+x.long]
    else if (x.c === 'ʾ' || x.c === 'ʿ') s += x.kind === 'cv' ? MLYM_IND[x.v][+x.long] : ''
    else if (x.kind === 'cv') s += MLYM[x.c] + MLYM_SIGN[x.v][+x.long]
    // a final m with the anusvara («സലാം»), n r l with no vowel by their chillu letters, any other with the virama
    else s += x.c === 'm' && x.end ? 'ം' : !x.gem && MLYM_CHILLU[x.c] ? MLYM_CHILLU[x.c] : MLYM[x.c] + '്'
  }
  return s
}

/** Ge'ez (am): the Ethiopian Muslim writing, «አር-ረሕማን»: a consonant and its vowel as one syllable of its row, the
 *  first order for a, the fourth for ā, the third for i ī, the second for u ū, the sixth for no vowel; ሐ for ḥ, ኸ for
 *  ḫ, ዐ for ʿayn, አ for a hamza or a word's first vowel, ጸ ṣ, ጠ ṭ, ቀ q, ዘ for ḏ z ẓ, ሰ for ṯ s, ደ for d ḍ, ገ for ġ;
 *  a doubled consonant written once, as Amharic writes it. */
const ETHI = {
  ʾ: 'አኡኢኣኤእኦ', ʿ: 'ዐዑዒዓዔዕዖ', b: 'በቡቢባቤብቦ', t: 'ተቱቲታቴትቶ', ṯ: 'ሰሱሲሳሴስሶ', j: 'ጀጁጂጃጄጅጆ', ḥ: 'ሐሑሒሓሔሕሖ', ḫ: 'ኸኹኺኻኼኽኾ', d: 'ደዱዲዳዴድዶ',
  ḏ: 'ዘዙዚዛዜዝዞ', r: 'ረሩሪራሬርሮ', z: 'ዘዙዚዛዜዝዞ', s: 'ሰሱሲሳሴስሶ', š: 'ሸሹሺሻሼሽሾ', ṣ: 'ጸጹጺጻጼጽጾ', ḍ: 'ደዱዲዳዴድዶ', ṭ: 'ጠጡጢጣጤጥጦ', ẓ: 'ዘዙዚዛዜዝዞ',
  ġ: 'ገጉጊጋጌግጎ', f: 'ፈፉፊፋፌፍፎ', q: 'ቀቁቂቃቄቅቆ', k: 'ከኩኪካኬክኮ', l: 'ለሉሊላሌልሎ', m: 'መሙሚማሜምሞ', n: 'ነኑኒናኔንኖ', h: 'ሀሁሂሃሄህሆ', w: 'ወዉዊዋዌውዎ',
  y: 'የዩዪያዬይዮ',
}
const ETHI_ORDER = (v, long) => (v === 'a' ? (long ? 3 : 0) : v === 'i' ? 2 : 1)
export function ethi(ph) {
  let s = ''
  for (const x of walk(ph)) {
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += [...ETHI.ʾ][ETHI_ORDER(x.v, x.long)]
    else if (x.kind === 'cv') s += [...ETHI[x.c]][ETHI_ORDER(x.v, x.long)]
    else if (!x.gem) s += [...ETHI[x.c]][5]
  }
  return s
}

/** The script each language reads, and its scheme. Arabic script: the name with its vowel marks (`voc`). */
export const SCRIPT_OF = {
  en: 'Latn', id: 'Latn', ms: 'Latn', tr: 'Latn', fr: 'Latn', es: 'Latn', sw: 'Latn', ha: 'Latn', de: 'Latn', bs: 'Latn', so: 'Latn', yo: 'Latn', tl: 'Latn', vi: 'Latn', pt: 'Latn', it: 'Latn', az: 'Latn',
  ru: 'Cyrl',
  uz: 'CyrlUz',
  hi: 'Deva',
  bn: 'Beng',
  ur: 'Arab', fa: 'Arab', ps: 'Arab', ku: 'Arab',
  zh: 'Hani',
  ja: 'Kana',
  th: 'Thai',
  ta: 'Taml',
  ml: 'Mlym',
  am: 'Ethi',
}
export const SCHEMES = { Latn: latn, Cyrl: cyrl, CyrlUz: cyrlUz, Deva: deva, Beng: beng, Hani: hani, Kana: kana, Thai: thai, Taml: taml, Mlym: mlym, Ethi: ethi }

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
      "The Beautiful Names' pronunciation in the reader's script (add-on 0072-add177 §3د), built by scripts/names/pron.mjs from one phonemic form per name (`ph`, written by hand) by one fixed scheme per script (the scheme's rules are in that file). Not a translation: a name's sounds in other letters. `voc` is the name with its vowel marks, the pronunciation in Arabic script (Urdu, Persian, Pashto, Central Kurdish). Each language's script is SCRIPT_OF in that file. `review`: per script, \"draft\" until an independent review reads its column, then \"reviewed\" with the reviewer; the app shows a script's column only when reviewed (scripts/names/i18n-build.mjs). Thai is shown like the rest once reviewed (decision 132), a Thai Muslim speaker's reading being a later improvement.",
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
