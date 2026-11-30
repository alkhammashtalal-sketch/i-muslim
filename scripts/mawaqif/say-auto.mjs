// The dhikr's pronunciation by rule, where no approved source prints one (add-on 0072-add264, Talal's vote 30 Nov). Behind
// a flag that is OFF (web/src/v2/daily/mawaqif/say.ts AUTO_SAY): nothing of this file is shown until Talal says so.
//
// It is code, not a model: it reads the stored Arabic of «أذكار المواقف» (data/mawaqif.json, the hadith's own words,
// letter for letter) with its vowel marks, and writes the sounds those marks give. One standard scheme: the letters of
// DIN 31635 (the ISO 233 family: ʾ b t ṯ j ḥ ḫ d ḏ r z s š ṣ ḍ ṭ ẓ ʿ ġ f q k l m n h w y, a i u and ā ī ū), as the
// phonemic form of the Beautiful Names (scripts/names/pron.mjs, add-on 0072-add177 §3د); that form is then spelt in the
// reader's script by the Names' reviewed schemes (pron.mjs SCHEMES: Latin, Cyrillic, Devanagari, Bengali, ...), so a
// dhikr reads in each script as the Names already do. Arabic-script languages (ur, fa, ps, ku) read the vowelled Arabic.
//
// The rules (connected speech, as the adhkar are said): each consonant with its mark; the shadda doubles it; a long
// vowel from fatha + alif (or alif maqsura), kasra + ya, damma + waw; the dagger alif ā; madda ʾā; tanween -an -in -un
// (inside a phrase); the article «ال» al-, assimilated before a sun letter that carries the shadda (aš-š…), and after a
// word that ends in a vowel its alif is not said («bika l-…»); a word's first bare alif (hamzat al-wasl) is not said
// after a vowel and takes its own mark at a phrase's start; ة is t inside a phrase. At a phrase's end (the Arabic's own
// comma or full stop, or its end) the word is read in pause: its last short vowel and -in -un are not said, -an is ā,
// ة is h. A word's last letter without a mark is read in pause too.
//
// It refuses (and says why), never guesses:
//   «not vowelled»  a letter inside a word with no mark where one is needed (the stored text is HadeethEnc's as it is,
//                   not always fully vowelled); only «الله» and «اللهم» with their particles are read without marks (the
//                   Name is written so: the same fixed forms the Names table holds);
//   «quran»         four words or more in a row that are an ayah's (data/processed/quran.jsonl): Quran text is never
//                   sent through it for display (the Quran Foundation transliteration is the source for an ayah).
//
//   node scripts/mawaqif/say-auto.mjs            writes data/mawaqif-say-auto.json
//   node scripts/mawaqif/say-auto.mjs --check    exits 1 when the file is not what the rules give now
// PROCESSED_DIR=<dir> reads data/processed from another checkout. Checked by worker/test/widget-say-0072-add264.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SCHEMES, SCRIPT_OF } from '../names/pron.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const AUTO_FILE = path.join(ROOT, 'data/mawaqif-say-auto.json')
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
export function word(w, afterVowel, pause) {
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
  // the article «ال»: al-, or assimilated before a sun letter with the shadda; its alif not said after a vowel
  if (L.length > 2 && (L[0].ch === 'ا' || L[0].ch === 'ٱ') && L[1].ch === 'ل' && !vowelOf(L[1].m) && !L[0].m.replace(/[ْ]/g, '')) {
    const next = L[2]
    const sun = SUN.has(next.ch) && next.m.includes(SHADDA) && next.ch !== 'ل'
    out = (afterVowel ? '' : 'a') + (sun ? CONS[next.ch] : 'l') + '-'
    i = 2
    if (sun) L[2] = { ch: next.ch, m: next.m.replace(SHADDA, '') }
  } else if (L.length > 1 && (L[0].ch === 'ا' || L[0].ch === 'ٱ') && !/[أإ]/.test(L[0].ch)) {
    // hamzat al-wasl: not said after a vowel; at a phrase's start its own mark, else it cannot be read
    const v = vowelOf(L[0].m)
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
    if (m.includes(SHADDA)) out += c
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
      ph += (ph && !ph.endsWith('-') ? ' ' : '') + r.ph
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
  return script === 'Latn' ? latin(phs.map((p) => SCHEMES.Latn(p)).join(', ')) : phs.map((p) => SCHEMES[script](p)).join(', ')
}

const norm = (s) => strip(s).replace(/[^ء-ي\s]/g, ' ').replace(/[ىي]/g, 'ي').replace(/[ةه]/g, 'ه').replace(/\s+/g, ' ').trim()

/** The ayat's words, for the «quran» refusal: a set of every run of four words (normalised). */
function quranRuns() {
  const f = path.join(PROCESSED, 'quran.jsonl')
  if (!fs.existsSync(f)) return null
  const runs = new Map()
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    const w = norm(r.text).split(' ')
    for (let k = 0; k + 4 <= w.length; k++) {
      const key = w.slice(k, k + 4).join(' ')
      if (!runs.has(key)) runs.set(key, `${r.sura}:${r.aya}`)
    }
  }
  return runs
}

export function build(prevQuran) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/mawaqif.json'), 'utf8'))
  const runs = quranRuns()
  const scripts = [...new Set(Object.values(SCRIPT_OF))].filter((s) => s !== 'Arab')
  const rows = {}
  for (const s of data.situations) {
    let i = 0
    for (const st of s.stages)
      for (const it of st.items) {
        const key = `mq:${s.id}-${i++}`
        const text = (it.segments ?? []).reduce((acc, x) => (acc ? `${acc}${/[،,.؛:]$/.test(acc) ? ' ' : '، '}${x}` : x), '')
        if (it.kind !== 'say' || !text.trim()) continue
        // the ayah check needs data/processed; without it (a checkout with none), the last file's answer stands
        let ayah = null
        if (runs) {
          const w = norm(text).split(' ')
          for (let k = 0; k + 4 <= w.length && !ayah; k++) ayah = runs.get(w.slice(k, k + 4).join(' ')) ?? null
        } else ayah = prevQuran?.[key] ?? null
        if (ayah) {
          rows[key] = { none: 'quran', ayah }
          continue
        }
        const r = phrases(text)
        if (r.fault) {
          rows[key] = { none: r.fault, word: r.word }
          continue
        }
        rows[key] = { ph: r.phrases, ...Object.fromEntries(scripts.map((sc) => [sc, spell(r.phrases, sc)])) }
      }
  }
  const n = Object.values(rows).filter((r) => r.ph).length
  return {
    _about: `Add-on 0072-add264: the pronunciation of «أذكار المواقف» by rule from the stored vowelled Arabic, for the languages no approved source covers. Behind AUTO_SAY (web/src/v2/daily/mawaqif/say.ts), OFF: not shown until Talal decides. Built by scripts/mawaqif/say-auto.mjs (its rules are there). Scheme: ${SCHEME}. ${n} of ${Object.keys(rows).length} adhkar read; the rest say why («not vowelled», «quran»).`,
    scheme: SCHEME,
    rows,
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const prev = fs.existsSync(AUTO_FILE) ? JSON.parse(fs.readFileSync(AUTO_FILE, 'utf8')) : null
  const prevQuran = prev ? Object.fromEntries(Object.entries(prev.rows).filter(([, v]) => v.none === 'quran').map(([k, v]) => [k, v.ayah])) : null
  const next = JSON.stringify(build(prevQuran), null, 1) + '\n'
  if (process.argv.includes('--check')) {
    const same = prev && JSON.stringify(prev, null, 1) + '\n' === next
    console.log(same ? 'mawaqif-say-auto: up to date' : 'mawaqif-say-auto: data/mawaqif-say-auto.json is not what the rules give; run node scripts/mawaqif/say-auto.mjs')
    process.exit(same ? 0 : 1)
  }
  fs.writeFileSync(AUTO_FILE, next)
  const rows = JSON.parse(next).rows
  const why = {}
  for (const r of Object.values(rows)) why[r.none ?? 'read'] = (why[r.none ?? 'read'] ?? 0) + 1
  console.log('mawaqif-say-auto:', why)
}
