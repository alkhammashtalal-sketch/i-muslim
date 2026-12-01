// The dhikr's pronunciation by rule, where no approved source prints one (add-on 0072-add264; add-on 0072-add266 §2ب,
// Talal 30 Nov: «المحوّل مفعّل لكل اللغات»). Shown where no book prints a reading (web/src/v2/daily/mawaqif/say-model.ts
// AUTO_SAY, on), after the printed ones.
//
// It is code, not a model: it reads the stored Arabic of each dhikr (the hadith's own words, letter for letter) with its
// vowel marks, and writes the sounds those marks give. One standard scheme: the letters of DIN 31635 (the ISO 233 family:
// ʾ b t ṯ j ḥ ḫ d ḏ r z s š ṣ ḍ ṭ ẓ ʿ ġ f q k l m n h w y, a i u and ā ī ū), as the phonemic form of the Beautiful Names
// (scripts/names/pron.mjs, add-on 0072-add177 §3د); that form is then spelt in the reader's script by the Names' reviewed
// schemes (shared/pron-schemes.ts SCHEMES: Latin, Cyrillic, Devanagari, Bengali, ...), so a dhikr reads in each script as
// the Names do: one rule set (decision 410: the virama, hasanta, pulli, phinthu on every consonant with no vowel inside a
// word, doubled consonants twice, the hamza and ʿayn). Arabic-script languages (ur, fa, ps, ku) read the vowelled Arabic.
//
// The rules (connected speech, as the adhkar are said): each consonant with its mark; the shadda doubles it; a long
// vowel from fatha + alif (or alif maqsura), kasra + ya, damma + waw; the dagger alif ā; madda ʾā; tanween -an -in -un
// (inside a phrase); the article «ال» al-, assimilated before a sun letter that carries the shadda (aš-š…), and after a
// word that ends in a vowel its alif is not said («bika l-…»); a word's first bare alif (hamzat al-wasl) is not said
// after a vowel and takes its own mark at a phrase's start; ة is t inside a phrase. At a phrase's end (the Arabic's own
// comma or full stop, or its end) the word is read in pause: its last short vowel and -in -un are not said, -an is ā,
// ة is h. A word's last letter without a mark is read in pause too.
//
// The vowels (add266 §2ب: «الأذكار غير المشكولة تُشكَّل من نسخة مشكولة لنفس النص في مصدر معتمد، لا تشكيل بالنموذج»): a word
// the stored text does not vowel enough to read takes its marks from a vowelled copy of the same words in an approved
// source, never from a guess: a run of three words or more (the whole dhikr when it is shorter) whose letters are the
// same, in this order of sources:
//   1. «حصن المسلم», the Arabic original on IslamHouse (item 2522, data/raw/staging-1.3/islamhouse-hisn/ar), fully vowelled;
//   2. the Mushaf (data/processed/quran.jsonl, source أ): an ayah's words in a dhikr (four words in a row or more) take the
//      Mushaf's marks whatever the stored text has, so they are said as they are recited;
//   3. HadeethEnc (data/processed/hadith.jsonl, source ب): the same words, vowelled, in another of its hadiths.
// Each row says which sources gave its marks (`vowels`) and which ayat it holds (`quran`). A word no source vowels: the
// dhikr is refused, «not vowelled», never guessed.
//
// The ayat the adhkar recite (QuranBox: the three Quls, al-Baqara 285–286, and the basmala before a whole sura): from the
// Mushaf's own vowelled text (`q:<sura>:<aya>`, `q:basmala`), for the scripts that Quran Foundation's transliteration
// (Latin, source ك, fetched by the reader) does not write.
//
// The entries: every dhikr of the app (scripts/ingest/islamhouse-hisn-build.py entries(): «part:id», «id», «mq:…»), the
// tasbih's words and steps (data/tasbih-after-prayer.json, cut from their hadiths as tasbih-model.ts cuts them:
// «tasbih:w<i>», «tasbih:s<i>», «tasbih:a<i>»), and the ayat above.
//
//   node scripts/mawaqif/say-auto.mjs            writes data/dhikr-say-auto/ (_rows.json, and one <Script>.json each)
//   node scripts/mawaqif/say-auto.mjs --check    exits 1 when the files are not what the rules give now
// Needs data/processed and data/raw (outside git): without them --check compares only the spelling of the stored forms.
// Checked by worker/test/dhikr-say-0072-add266.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { SCHEMES, SCRIPT_OF } from '../names/pron.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')

export const SCHEME = 'DIN 31635 letters (phonemic form of scripts/names/pron.mjs), spelt by its reviewed per-script schemes'

const CONS = {
  ء: 'ʾ', أ: 'ʾ', إ: 'ʾ', ؤ: 'ʾ', ئ: 'ʾ', ب: 'b', ت: 't', ث: 'ṯ', ج: 'j', ح: 'ḥ', خ: 'ḫ', د: 'd', ذ: 'ḏ', ر: 'r', ز: 'z',
  س: 's', ش: 'š', ص: 'ṣ', ض: 'ḍ', ط: 'ṭ', ظ: 'ẓ', ع: 'ʿ', غ: 'ġ', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h',
  و: 'w', ي: 'y',
}
const SUN = new Set([...'تثدذرزسشصضطظلن'])
const FATHA = 'َ', DAMMA = 'ُ', KASRA = 'ِ', SUKUN = 'ْ', SHADDA = 'ّ', DAGGER = 'ٰ'
const FATHATAN = 'ً', DAMMATAN = 'ٌ', KASRATAN = 'ٍ'
const MARK = /[ً-ْٰ]/
const SHORT = { [FATHA]: 'a', [DAMMA]: 'u', [KASRA]: 'i' }
const TAN = { [FATHATAN]: 'a', [DAMMATAN]: 'u', [KASRATAN]: 'i' }
// «الله» and «اللهم» without marks, with their particles: the Name's fixed forms (as the Names table writes allāh)
const NAME = { الله: 'allāh', اللهم: 'allāhumma', لله: 'lillāh', بالله: 'billāh', والله: 'wallāh', تالله: 'tallāh', فالله: 'fallāh', ولله: 'walillāh', فلله: 'falillāh', واللهم: 'wallāhumma' }

const strip = (w) => w.replace(/[ً-ْٰـ]/g, '').replace(/[ٱأإآ]/g, 'ا')

/** One word's letters, each with its marks. */
function letters(w) {
  const out = []
  for (const ch of w.replace(/ـ/g, '')) {
    if (MARK.test(ch)) {
      if (out.length) out[out.length - 1].m += ch
    } else out.push({ ch, m: '' })
  }
  // the marks a keyboard puts after the alif of «لا» or after the alif that carries -an («لاَ», «إِلاَّ», «نَافِعاً»):
  // they belong to the letter before it, which has no vowel of its own
  for (let i = 1; i < out.length; i++)
    if (out[i].ch === 'ا' && out[i].m && !/[ًٌٍَُِ]/.test(out[i - 1].m) && /^[َّْ]*$|^ً$/.test(out[i].m) && !out[i].m.includes('ْ')) {
      out[i - 1].m += out[i].m
      out[i].m = ''
    }
  return out
}
const vowelOf = (m) => {
  for (const c of m) if (SHORT[c]) return SHORT[c]
  return null
}
const tanOf = (m) => {
  for (const c of m) if (TAN[c]) return TAN[c]
  return null
}

/** A word in connected speech: { ph, endsVowel } or { fault }. `afterVowel`: the word before it ends in a vowel (its
 *  first bare alif is not said); `pause`: the phrase ends with it. */
// Words whose long ā the spelling does not write (the dagger alif left out): the letter after which it is said. A fixed
// list of the spelling's own exceptions, as the Name's forms above, not a guess.
const UNWRITTEN_ALIF = { هذا: 'ه', هذه: 'ه', هذان: 'ه', هذين: 'ه', ذلك: 'ذ', ذلكم: 'ذ', لكن: 'ل', اله: 'ل', الها: 'ل', الهي: 'ل', الهنا: 'ل', الهكم: 'ل', الاله: 'ل', الرحمن: 'م', اولئك: 'ل', هؤلاء: 'ه' }
function withAlif(w) {
  const base = strip(w).replace(/^[وفب](?=(هذ|ذلك|لكن|اله|الاله|الرحمن|اولئك|هؤلاء))/, '')
  const after = UNWRITTEN_ALIF[base]
  if (!after || /ٰ/.test(w)) return w
  // the first such letter of the word (after a prefix), the dagger alif after its marks
  const L = letters(w)
  // the letter in the word itself (after a prefix), and for «الإله» the second lam, not the article's
  const from = strip(w).length - base.length + (base.startsWith('الا') ? 2 : 0)
  const at = L.findIndex((x, i) => x.ch === after && i >= from)
  if (at < 0 || L[at + 1]?.ch === 'ا') return w
  L[at] = { ch: L[at].ch, m: L[at].m.replace(/[َ]/g, '') + 'ٰ' }
  return L.map((x) => x.ch + x.m).join('')
}

export function word(w0, afterVowel, pause) {
  const w = withAlif(w0)
  const bare = strip(w)
  if (NAME[bare]) {
    // the Name, with or without its marks: its fixed form (the alif of «لاه» is unwritten in the Arabic), and the case
    // ending its last mark gives inside a phrase («bismi llāhi»); unmarked, it is said as in pause («allāh»)
    let ph = NAME[bare]
    if (afterVowel && ph.startsWith('all')) ph = ph.slice(1)
    const end = vowelOf(letters(w).at(-1).m)
    if (!pause && end && ph.endsWith('h')) ph += end
    return { ph, endsVowel: /[aiuāīū]$/.test(ph) }
  }
  const L = letters(w)
  let out = ''
  let i = 0
  // a one-letter prefix (و ف ب ك) before the article («وَالسَّلَامَةِ», «بِالْحَقِّ», «والكَسَلِ»): the prefix with its
  // vowel (wa fa bi ka where it has none), then the article after a vowel (add-on 0072-add266)
  const PRE = { و: 'wa', ف: 'fa', ب: 'bi', ك: 'ka' }
  if (L.length > 3 && PRE[L[0].ch] && (L[1].ch === 'ا' || L[1].ch === 'ٱ') && !L[1].m.replace(/[ْ]/g, '') && L[2].ch === 'ل' && !vowelOf(L[2].m)) {
    const v = vowelOf(L[0].m)
    const pre = v ? CONS[L[0].ch] + v : PRE[L[0].ch]
    const rest = word(L.slice(1).map((x) => x.ch + x.m).join(''), true, pause)
    if (rest.fault) return rest
    return { ph: pre + rest.ph, endsVowel: rest.endsVowel }
  }
  // «و» or «ف» with no mark before a bare alif and a letter with the sukun («وارْحَمْنِي», «فاغْفِرْ»): the conjunction wa, fa
  // and a verb whose hamzat al-wasl is not said after it (decision 410: it was read «wrḥamnī»)
  if (L.length > 3 && (L[0].ch === 'و' || L[0].ch === 'ف') && !vowelOf(L[0].m) && !L[0].m.includes(SHADDA) && (L[1].ch === 'ا' || L[1].ch === 'ٱ') && !vowelOf(L[1].m) && L[2].m.includes(SUKUN)) {
    const rest = word(L.slice(1).map((x) => x.ch + x.m).join(''), true, pause)
    if (rest.fault) return rest
    return { ph: PRE[L[0].ch] + rest.ph, endsVowel: rest.endsVowel }
  }
  // the article «ال»: al-, or assimilated before a sun letter with the shadda; its alif not said after a vowel
  if (L.length > 2 && (L[0].ch === 'ا' || L[0].ch === 'ٱ') && L[1].ch === 'ل' && L[1].m.includes(SHADDA) && vowelOf(L[1].m) && !L[0].m.replace(/[ْ]/g, '')) {
    // the article with a lam that carries the shadda and a vowel («الَّذِي», «اللَّيْلِ»): al- with the l doubled into the word
    out = afterVowel ? '' : 'a'
    i = 1
  } else if (L.length > 2 && (L[0].ch === 'ا' || L[0].ch === 'ٱ') && L[1].ch === 'ل' && !vowelOf(L[1].m) && !L[0].m.replace(/[ْ]/g, '')) {
    const next = L[2]
    // a sun letter after the article takes it in, its shadda written or not («النار» an-nār); a lām with its sukun
    // written before it is not the article's («الْتَقَى»)
    const sun = SUN.has(next.ch) && next.ch !== 'ل' && (next.m.includes(SHADDA) || !L[1].m.includes(SUKUN))
    out = (afterVowel ? '' : 'a') + (sun ? CONS[next.ch] : 'l') + '-'
    i = 2
    if (sun) L[2] = { ch: next.ch, m: next.m.replace(SHADDA, '') }
  } else if (L.length > 1 && (L[0].ch === 'ا' || L[0].ch === 'ٱ') && !/[أإ]/.test(L[0].ch)) {
    // hamzat al-wasl: not said after a vowel; at a phrase's start its own mark, else it cannot be read
    // with no mark of its own, the grammar's rule for hamzat al-wasl: u when the word's third letter has the damma
    // («اسْتُرْ» ustur), else i («اغْسِلْنِي» ighsilnī, «اسْمِهِ» ismihi); the article's is a (above)
    const v = vowelOf(L[0].m) ?? (L[2] && vowelOf(L[2].m) === 'u' ? 'u' : L[1] && vowelOf(L[1].m) ? null : 'i')
    if (!afterVowel) {
      if (!v) return { fault: 'not vowelled' }
      out = v
    }
    i = 1
  }
  for (; i < L.length; i++) {
    const { ch, m } = L[i]
    // the word's last letter (an alif after -an is its seat, not a letter of its own)
    const last = i === L.length - 1 || (i === L.length - 2 && tanOf(m) === 'a' && (L[i + 1].ch === 'ا' || L[i + 1].ch === 'ى') && !L[i + 1].m)
    const v = vowelOf(m)
    const prev = out.slice(-1)
    if (ch === 'آ') {
      out += 'ʾā'
      continue
    }
    if (ch === 'ا' || ch === 'ى' || ch === 'ٱ') {
      // a bare alif before a letter with the sukun, after a prefix («وَارْزُقْنَا», «فَاقْدُرْهُ», «بِاسْمِكَ»): hamzat
      // al-wasl inside the word, not said
      if (ch !== 'ى' && !v && i > 0 && L[i + 1]?.m.includes(SUKUN)) continue
      if (prev === 'a') out = out.slice(0, -1) + 'ā'
      else if (tanOf(m) === 'a' || L[i - 1]?.m.includes(FATHATAN)) {
        // the alif that carries -an: written after the tanween
      } else if (!prev || prev === '-') {
        if (v) out += v
      } else if (/[bcdfghjklmnpqrstvwxyzʾʿḥṣḍṭẓṯḫḏšġ]/.test(prev)) out += 'ā' // a bare alif after a consonant: fatha + alif
      continue
    }
    if ((ch === 'و' || ch === 'ي') && !v && !m.includes(SHADDA) && !tanOf(m)) {
      const want = ch === 'و' ? 'u' : 'i'
      if (prev === want) {
        out = out.slice(0, -1) + (want === 'u' ? 'ū' : 'ī')
        continue
      }
      if (m.includes(SUKUN) || last) {
        out += CONS[ch]
        continue
      }
    }
    if (ch === 'ة') {
      const tv = vowelOf(m) ?? tanOf(m)
      if (pause || (last && !tv)) out += 'h'
      else out += 't' + (tanOf(m) ? tanOf(m) + 'n' : tv ?? '')
      continue
    }
    const c = CONS[ch]
    if (!c) continue
    out += c
    // a shadda on a word's first letter is the last word's nun or tanween merging into it (the Mushaf's «مِن رَّبِّهِ»):
    // said once here, the word before keeps its n
    if (m.includes(SHADDA) && !(i === 0 && out === c)) out += c
    if (m.includes(DAGGER)) {
      out += (v === 'a' || !v ? '' : v) + 'ā'
      continue
    }
    const t = tanOf(m)
    if (t) {
      if (pause && last) out += t === 'a' ? 'ā' : ''
      else out += t + 'n'
      continue
    }
    if (v) {
      if (!(pause && last)) out += v
      continue
    }
    if (m.includes(SUKUN) || last) continue
    // a consonant inside the word with no mark: before a long-vowel letter the vowel is that letter's
    const nx = L[i + 1]
    if (nx && (nx.ch === 'ا' || nx.ch === 'ى') && !nx.m) continue // fatha implied by the alif after it
    return { fault: 'not vowelled' }
  }
  // a word read in pause ends with no short vowel; one inside a phrase keeps what its marks say
  if (pause) out = out.replace(/([^aiuāīū-])([aiu])$/, '$1')
  return { ph: out, endsVowel: /[aiuāīū]$/.test(out) }
}

/** The form starts with a lone consonant before the article's hyphen, or with two consonants. */
const startsClustered = (ph) => /^[ʾbtṯjḥḫdḏrzsšṣḍṭẓʿġfqklmnhwy](-|[ʾbtṯjḥḫdḏrzsšṣḍṭẓʿġfqklmnhwy])/.test(ph)

/** A dhikr's phrases (the Arabic's own commas and stops) in the phonemic form, or the reason none. */
export function phrases(text) {
  const parts = text.replace(/[«»"()[\]{}]/g, ' ').split(/[،,؛;.!؟?:]+/).map((p) => p.trim()).filter(Boolean)
  const out = []
  for (const p of parts) {
    const words = p.split(/\s+/).filter((w) => /[ء-ي]/.test(w))
    let ph = ''
    let afterVowel = false
    for (let k = 0; k < words.length; k++) {
      const r = word(words[k], afterVowel, k === words.length - 1)
      if (r.fault) return { fault: r.fault, word: words[k] }
      // a word whose first vowel is not said after a vowel (the article's «l-», hamzat al-wasl: «ġfir», «ʾjurnī», the
      // Name's «llāh») is written joined to the word before («subḥānallāh», «baynal-mašriq», «allāhummaġfir»), as the
      // printed readings write it («wal-maghrib», «Allāhumma'jurnī»), so no word starts with a lone consonant or two
      // (decision 410: a script with an inherent vowel reads one there, «ล-มัช์ริก»); a long vowel before the two
      // consonants is said short there («fī s-samāʾ» → «fis-samāʾ»)
      const join = afterVowel && ph && !ph.endsWith('-') && startsClustered(r.ph)
      if (join) ph = ph.replace(/[āīū]$/, (v) => ({ ā: 'a', ī: 'i', ū: 'u' })[v])
      ph += (ph && !ph.endsWith('-') && !join ? ' ' : '') + r.ph
      afterVowel = r.endsVowel
    }
    if (ph) out.push(ph.replace(/-$/, ''))
  }
  return { phrases: out }
}

/** The phonemic form in a script: each phrase by the script's scheme, joined with a comma. */
export function spell(phs, script) {
  // the Names' Latin scheme capitalises each word (a name is a proper noun): a dhikr is a sentence, its first letter
  // alone in capitals, and the Name («Allāh») where it stands
  const latin = (x) =>
    x
      .toLowerCase()
      .replace(/(^|[\s-])allāh/gu, '$1Allāh')
      .replace(/^([ʿʾ]?)(\p{L})/u, (_, a, b) => a + b.toUpperCase())
  if (script === 'Latn') return latin(phs.map((p) => SCHEMES.Latn(p)).join(', '))
  // Cyrillic: the same, the Name with its capital («Субхана Ллах», as HadeethEnc's Russian writes it)
  if (script === 'Cyrl' || script === 'CyrlUz')
    return phs
      .map((p) => SCHEMES[script](p))
      .join(', ')
      .toLowerCase()
      .replace(/(^|[\s-])(а?л)(лах|лоҳ)/gu, (_, a, b, c) => a + b.charAt(0).toUpperCase() + b.slice(1) + c)
      .replace(/^([‘’]?)(\p{L})/u, (_, a, c) => a + c.toUpperCase())
  // every other script: its scheme as it is (the virama, the hasanta, the pulli, the phinthu on every consonant with no
  // vowel inside a word, the Names' rule too since decision 410)
  return phs.map((p) => SCHEMES[script](p)).join(', ')
}

// ---------------------------------------------------------------------------------------------------------------- vowels
const QMARKS = /[ۖ-ۜ۞-ۭ]/g // the Mushaf's pause and recitation signs: not vowels
const clean = (w) => w.replace(/ۡ/g, 'ْ').replace(QMARKS, '').replace(/[ـ]/g, '')
/** A word's letters for comparing two copies: no marks, one alif, one ya, ta marbuta as ha. */
const key = (w) => strip(clean(w)).replace(/[^ء-ي]/g, '').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
const wordsOf = (t) => clean(t).replace(/[«»"()[\]{}﴿﴾]/g, ' ').split(/\s+/).map((w) => w.replace(/^[،,؛;.!؟?:]+|[،,؛;.!؟?:\d٠-٩]+$/g, '')).filter((w) => key(w))

/** A word read alone, before and after a vowel: no fault either way. */
const readable = (w) => !word(w, false, false).fault && !word(w, true, false).fault

/** The donors' texts, each as words, indexed by their runs of three words. */
export function donors() {
  const D = []
  const add = (src, ref, text) => {
    const w = wordsOf(text)
    if (w.length) D.push({ src, ref, w, k: w.map(key) })
  }
  const hisn = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-hisn/ar/ar_Hisn_Almuslim.docx.txt')
  if (fs.existsSync(hisn)) for (const line of fs.readFileSync(hisn, 'utf8').split('\n')) if (/[ًٌٍَُِّْ]/.test(line)) add('hisn', 'islamhouse:2522', line.replace(/^\s*\d+\s*[-ـ]\s*(\(\d+\))?/, ''))
  const q = path.join(PROCESSED, 'quran.jsonl')
  const quran = new Map()
  if (fs.existsSync(q))
    for (const line of fs.readFileSync(q, 'utf8').split('\n')) {
      if (!line.trim()) continue
      const r = JSON.parse(line)
      quran.set(`${r.sura}:${r.aya}`, r.text)
      add('mushaf', `${r.sura}:${r.aya}`, r.text)
    }
  const h = path.join(PROCESSED, 'hadith.jsonl')
  const hadith = new Map()
  if (fs.existsSync(h))
    for (const line of fs.readFileSync(h, 'utf8').split('\n')) {
      if (!line.includes('"lang":"ar"')) continue
      const r = JSON.parse(line)
      if (r.lang !== 'ar') continue
      hadith.set(String(r.id), r.hadeeth)
      add('hadeethenc', String(r.id), r.hadeeth)
    }
  // every vowelled word of the donors, by its letters, for the words no run covers (fillWord)
  // (with how often each copy is written; not the Mushaf's, whose shadda of a merged letter belongs to the words around)
  const byWord = new Map()
  for (const d of D) {
    if (d.src === 'mushaf') continue
    for (const w of d.w) {
      if (!/[ًٌٍَُِّْ]/.test(w) || !readable(w)) continue
      let l = byWord.get(key(w))
      if (!l) byWord.set(key(w), (l = new Map()))
      l.set(w, (l.get(w) ?? 0) + 1)
    }
  }
  const idx = new Map()
  D.forEach((d, di) => {
    for (let i = 0; i + 3 <= d.k.length; i++) {
      const g = d.k.slice(i, i + 3).join(' ')
      let l = idx.get(g)
      if (!l) idx.set(g, (l = []))
      if (l.length < 40) l.push([di, i])
    }
  })
  return { D, idx, byWord, quran, hadith, ok: D.length > 0 }
}

const RANK = { mushaf: 0, hisn: 1, hadeethenc: 2 }

/** The Mushaf's own convention: a consonant it leaves with no mark inside a word is silent there (no sukun sign is
 *  written on a nun or tanween that merges into the next letter, «أُنزِلَ», «مِن رَّبِّهِ»): written here with the sukun the
 *  rules read. A long vowel's letter (ا ى, و after u, ي after i) and the word's last letter keep what they have. */
export function mushafSukun(w) {
  const L = letters(clean(w))
  return L.map((x, i) => {
    if (x.m || i === L.length - 1 || !/[ء-ي]/.test(x.ch) || 'اىٱآ'.includes(x.ch)) return x.ch + x.m
    const pv = vowelOf(L[i - 1]?.m ?? '')
    if ((x.ch === 'و' && pv === 'u') || (x.ch === 'ي' && pv === 'i')) return x.ch
    if (i === 0) return x.ch
    return x.ch + SUKUN
  }).join('')
}

/** A word's letters, each with its marks (base letters as `key` compares them). */
const lettersOf = (w) => letters(clean(w)).filter((x) => /[ء-ي]/.test(x.ch))
const vowelMarks = (m) => [...m].filter((c) => /[ًٌٍَُِّْٰ]/.test(c)).sort().join('')

/** The word vowelled from the donors' copies of the same word: every copy whose marks agree with each mark the stored
 *  word has, all of them agreeing on the rest; null when none, or when they differ (the word is then not read). */
export function fillWord(w, dn) {
  const own = lettersOf(w)
  const fits = []
  for (const [d, times] of dn.byWord.get(key(w)) ?? []) {
    const dl = lettersOf(d)
    if (dl.length !== own.length) continue
    // the last letter's vowel is the case, decided by the sentence, not by the word: it must be the stored word's own
    if (!own.every((x, i) => !vowelMarks(x.m) || vowelMarks(x.m) === vowelMarks(dl[i].m))) continue
    // a stored word with no mark on its last letter is read in pause (word() above): the copies' case vowel there is
    // not taken, only a shadda
    const lastOwn = !vowelMarks(own.at(-1).m)
    const marks = dl.map((x, i) => (lastOwn && i === dl.length - 1 ? (x.m.includes('ّ') ? 'ّ' : '') : vowelMarks(x.m)))
    fits.push({ marks, times, vowels: marks.map((m) => m.replace('ْ', '')).join('|') })
  }
  // the copies agree when they give the same vowels (a sukun written or left out is the same reading, «الْحَمْد»
  // «الحَمْد»); where they differ («مِنْ» «مَنْ», «فِي» «فِيَّ»), one reading must hold 19 copies in 20 or the word is refused
  const by = new Map()
  for (const f of fits) by.set(f.vowels, [...(by.get(f.vowels) ?? []), f])
  const total = fits.reduce((a, f) => a + f.times, 0)
  const [top] = [...by.values()].map((g) => ({ g, n: g.reduce((a, f) => a + f.times, 0) })).sort((a, b) => b.n - a.n)
  if (!top || (by.size > 1 && top.n < 0.95 * total)) return null
  const marks = top.g.sort((a, b) => b.times - a.times)[0].marks
  // the stored letters (their hamza seats), each with the agreed marks
  const L = letters(clean(w))
  let j = 0
  const out = L.map((x) => (/[ء-ي]/.test(x.ch) ? x.ch + (vowelMarks(x.m) || marks[j]) + ((j++, '')) : x.ch + x.m)).join('')
  return readable(out) ? out : null
}

/** The dhikr's words with each word that cannot be read taken from a vowelled copy, an ayah's words from the Mushaf;
 *  or the first word no source vowels. */
export function vowel(text, dn) {
  // a comma written against the next word («الضَّجِيعُ،وأعوذُ») is a word's end too
  const tokens = clean(text).replace(/([،,؛])(?=[ء-ي])/g, '$1 ').split(/(\s+)/)
  const W = []
  tokens.forEach((t, ti) => {
    const m = t.match(/^([«»"(\[{﴿]*)(.*?)([،,؛;.!؟?:»"\])}﴾]*)$/s)
    if (m && key(m[2])) W.push({ ti, pre: m[1], w: m[2], post: m[3], k: key(m[2]) })
  })
  const best = new Array(W.length).fill(null)
  const quran = new Set()
  const n = W.length
  const kk = W.map((x) => x.k)
  const runs = []
  const minRun = Math.min(3, n)
  for (let i = 0; i + minRun <= n; i++) {
    const cands = minRun === 3 ? (dn.idx.get(kk.slice(i, i + 3).join(' ')) ?? []) : dn.D.flatMap((d, di) => d.k.map((_, j) => [di, j]).filter(([, j]) => kk.slice(i, i + minRun).every((x, t) => d.k[j + t] === x)))
    for (const [di, j] of cands) {
      const d = dn.D[di]
      let len = 0
      while (i + len < n && j + len < d.k.length && d.k[j + len] === kk[i + len]) len++
      if (len >= minRun) runs.push({ i, len, d, j })
    }
  }
  for (const r of runs) {
    // an ayah's words in the dhikr: four in a row from the Mushaf
    if (r.d.src === 'mushaf' && r.len >= 4) quran.add(r.d.ref)
    for (let t = 0; t < r.len; t++) {
      const b = best[r.i + t]
      const better = !b || (r.d.src === 'mushaf') !== (b.d.src === 'mushaf') ? !b || (r.d.src === 'mushaf' && r.len >= 4) : RANK[r.d.src] < RANK[b.d.src] || (RANK[r.d.src] === RANK[b.d.src] && r.len > b.len)
      if (better && !(r.d.src === 'mushaf' && r.len < 4 && b)) best[r.i + t] = { d: r.d, w: r.d.w[r.j + t], len: r.len }
    }
  }
  const used = {}
  for (let i = 0; i < n; i++) {
    const b = best[i]
    const ayah = b && b.d.src === 'mushaf' && b.len >= 4
    if (!ayah && readable(W[i].w)) {
      used.own = (used.own ?? 0) + 1
      continue
    }
    if (!b) {
      if (readable(W[i].w)) {
        used.own = (used.own ?? 0) + 1
        continue
      }
      // no run of words: the same word in the donors, where all their copies agree with it and with each other
      const f = fillWord(W[i].w, dn)
      if (!f) return { fault: 'not vowelled', word: W[i].w }
      tokens[W[i].ti] = W[i].pre + f + W[i].post
      used.word = (used.word ?? 0) + 1
      continue
    }
    const got = b.d.src === 'mushaf' ? mushafSukun(b.w) : b.w
    if (!readable(got)) {
      // the copy does not vowel this word either: the word's own copies, as above
      const f = readable(W[i].w) ? W[i].w : fillWord(W[i].w, dn)
      if (!f) return { fault: 'not vowelled', word: W[i].w }
      tokens[W[i].ti] = W[i].pre + f + W[i].post
      used[f === W[i].w ? 'own' : 'word'] = (used[f === W[i].w ? 'own' : 'word'] ?? 0) + 1
      continue
    }
    tokens[W[i].ti] = W[i].pre + got + W[i].post
    used[b.d.src] = (used[b.d.src] ?? 0) + 1
  }
  return { text: tokens.join(''), vowels: used, quran: [...quran].sort() }
}

// ---------------------------------------------------------------------------------------------------------------- entries
const findCut = (text, phrase) => {
  // tasbih-model.ts cutVerbatim: the phrase found with the marks taken away on both sides, cut with the text's marks
  const MK = /[ً-ْٰـ‌‍]/
  let plain = ''
  const at = []
  for (let i = 0; i < text.length; i++) {
    if (MK.test(text[i])) continue
    plain += /\s/.test(text[i]) ? ' ' : text[i]
    at.push(i)
  }
  const p = phrase.replace(/[ً-ْٰـ‌‍]/g, '').trim()
  const k = plain.indexOf(p)
  if (k < 0) return null
  let end = at[k + p.length - 1] + 1
  while (end < text.length && MK.test(text[end])) end++
  return text.slice(at[k], end)
}

function entries(dn) {
  const py = `import importlib.util,json,sys
spec=importlib.util.spec_from_file_location('hb','scripts/ingest/islamhouse-hisn-build.py');hb=importlib.util.module_from_spec(spec);spec.loader.exec_module(hb)
json.dump([{'key':e['key'],'ar':e['ar']} for e in hb.entries()],sys.stdout,ensure_ascii=False)`
  const E = JSON.parse(execFileSync('python3', ['-c', py], { cwd: ROOT, maxBuffer: 1 << 26 }).toString())
  const tas = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/tasbih-after-prayer.json'), 'utf8'))
  const cut = (id, ph) => (dn.hadith.get(String(id)) ? findCut(dn.hadith.get(String(id)), ph) : null)
  tas.words.forEach((w, i) => {
    const located = cut(w.id, w.phrase)
    const t = located && w.cut ? findCut(located, w.cut) : located
    if (t) E.push({ key: `tasbih:w${i}`, ar: t })
  })
  tas.steps.forEach((x, i) => {
    const t = cut(tas.id, x.label ?? x.phrase)
    if (t) E.push({ key: `tasbih:s${i}`, ar: t })
  })
  tas.alt.steps.forEach((x, i) => {
    const t = cut(tas.alt.id, x.label)
    if (t) E.push({ key: `tasbih:a${i}`, ar: t })
  })
  return E
}

/** The ayat QuranBox shows in the adhkar (whole suras with the basmala; a range): from the adhkar list and the mawaqif. */
function quranAyat(dn) {
  const ranges = []
  for (const x of JSON.parse(fs.readFileSync(path.join(ROOT, 'data/adhkar-split.json'), 'utf8')).items) if (x.quran && !x.quranLinks) ranges.push(...x.quran)
  for (const s of JSON.parse(fs.readFileSync(path.join(ROOT, 'data/mawaqif.json'), 'utf8')).situations)
    for (const st of s.stages) for (const it of st.items) if (it.quran && !it.quranLinks) ranges.push(...it.quran)
  const out = new Map()
  for (const r of ranges) {
    if (!r.from || r.from === 1) out.set('q:basmala', dn.quran.get('1:1'))
    for (let a = r.from ?? 1; dn.quran.has(`${r.s}:${a}`) && a <= (r.to ?? 999); a++) out.set(`q:${r.s}:${a}`, dn.quran.get(`${r.s}:${a}`))
  }
  return [...out].map(([key, ar]) => ({ key, ar, ayah: true }))
}

export const AUTO_DIR = path.join(ROOT, 'data/dhikr-say-auto')
const SCRIPTS = [...new Set(Object.values(SCRIPT_OF))].filter((s) => s !== 'Arab')

export function build(prev) {
  const dn = donors()
  if (!dn.ok) {
    // no data/processed or data/raw here: the stored phonemic forms, spelt again by today's schemes
    const rows = Object.fromEntries(Object.entries(prev.rows).map(([k, r]) => [k, r.ph ? { ...r } : r]))
    return { rows, spelt: spellAll(rows) }
  }
  const rows = {}
  for (const e of [...entries(dn), ...quranAyat(dn)]) {
    if (!e.ar?.trim()) continue
    // an ayah of QuranBox is the Mushaf's own text: read as it is, the ayah one phrase, in pause at its end
    const v = e.ayah ? { text: e.ar, vowels: { mushaf: wordsOf(e.ar).length }, quran: [e.key.slice(2)] } : vowel(e.ar, dn)
    if (v.fault) {
      rows[e.key] = { none: v.fault, word: v.word }
      continue
    }
    const r = phrases(e.ayah ? clean(v.text).replace(/[۝٠-٩]/g, '').split(/\s+/).map(mushafSukun).join(' ') : v.text)
    if (r.fault) {
      rows[e.key] = { none: r.fault, word: r.word }
      continue
    }
    rows[e.key] = { ph: r.phrases, vowels: v.vowels, ...(v.quran?.length && !e.ayah ? { quran: v.quran } : {}) }
  }
  return { rows, spelt: spellAll(rows) }
}

function spellAll(rows) {
  return Object.fromEntries(SCRIPTS.map((sc) => [sc, Object.fromEntries(Object.entries(rows).filter(([, r]) => r.ph).map(([k, r]) => [k, spell(r.ph, sc)]))]))
}

function files(b) {
  const n = Object.values(b.rows).filter((r) => r.ph).length
  const out = {
    '_rows.json': {
      _about: `Add-on 0072-add266 (add264): the pronunciation of every dhikr by rule from its vowelled Arabic, for the languages and adhkar no approved source prints one for; shown after the printed readings (web/src/v2/daily/mawaqif/say-model.ts AUTO_SAY). Built by scripts/mawaqif/say-auto.mjs (its rules are there). \`ph\` the phonemic form (${SCHEME}), \`vowels\` which approved copies gave the marks (own: the stored text; hisn: Hisn al-Muslim's Arabic, IslamHouse 2522; mushaf: source أ; hadeethenc: source ب), \`quran\` the ayat in it. ${n} of ${Object.keys(b.rows).length} read; the rest say why.`,
      scheme: SCHEME,
      from: 'auto',
      rows: b.rows,
    },
  }
  for (const [sc, rows] of Object.entries(b.spelt)) out[`${sc}.json`] = { _about: `Add-on 0072-add266: the rule's reading of each dhikr in ${sc} letters (data/dhikr-say-auto/_rows.json, spelt by scripts/names/pron.mjs SCHEMES.${sc}).`, script: sc, from: 'auto', rows }
  return Object.fromEntries(Object.entries(out).map(([f, j]) => [f, JSON.stringify(j, null, 1) + '\n']))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const rowsFile = path.join(AUTO_DIR, '_rows.json')
  const prev = fs.existsSync(rowsFile) ? JSON.parse(fs.readFileSync(rowsFile, 'utf8')) : { rows: {} }
  const next = files(build(prev))
  if (process.argv.includes('--check')) {
    const stale = Object.entries(next).filter(([f, t]) => !fs.existsSync(path.join(AUTO_DIR, f)) || fs.readFileSync(path.join(AUTO_DIR, f), 'utf8') !== t).map(([f]) => f)
    console.log(stale.length ? `dhikr-say-auto: not what the rules give (${stale.join(', ')}); run node scripts/mawaqif/say-auto.mjs` : 'dhikr-say-auto: up to date')
    process.exit(stale.length ? 1 : 0)
  }
  fs.mkdirSync(AUTO_DIR, { recursive: true })
  for (const [f, t] of Object.entries(next)) fs.writeFileSync(path.join(AUTO_DIR, f), t)
  const why = {}
  const by = {}
  for (const r of Object.values(JSON.parse(next['_rows.json']).rows)) {
    why[r.none ?? 'read'] = (why[r.none ?? 'read'] ?? 0) + 1
    for (const s of Object.keys(r.vowels ?? {})) by[s] = (by[s] ?? 0) + 1
  }
  console.log('dhikr-say-auto:', why, 'vowels from', by)
}
