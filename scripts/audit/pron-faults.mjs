// Decision 410 question 3 (Talal, 1 Dec 02:37: «صلحها في كل شيء، يعني لا تخلي لغة متوقفة في نقطة معينة»): the mechanical
// check of every pronunciation the app spells by rule, in every script it serves. Each spelling is read back by a reader
// of its own script, written here apart from the spellers (shared/pron-schemes.ts): the reader knows only how a native
// reader of that script says what is written (a bare Devanagari consonant inside a word carries its «a», a bare Bengali one
// its «ô», a bare Thai consonant after a closed syllable its «o», the thanthakhat silences its letter, a sixth-order Ge'ez
// syllable has no vowel, ...). What it reads is set against the phonemic form the spelling came from (`ph`, DIN 31635
// letters), and every difference is named:
//   inherent    a vowel the reader says where the form has none: a closing consonant read with the script's own vowel
//               (a missing virama, hasanta, pulli, chillu, phinthu; a lone article «l-» or a word that starts with two
//               consonants)
//   silenced    a consonant the script's mark silences (the Thai thanthakhat on a letter that is said)
//   vowelLost   a vowel of the form the reader does not say (Hindi drops a word's last bare «a»: «अल्लाहुम्म»)
//   gemination  a doubled consonant (shadda) read once
//   length      a long vowel read short, or a short one long
//   glottal     a hamza or ʿayn inside a word not written where the script writes one
//   other       anything else (a stray vowel sign, a consonant lost or added, a different vowel)
// and on the form itself: `article` (the article not assimilated before a sun letter) and `startCluster` (a word that
// starts with a lone consonant or two consonants: the elided article or hamzat al-wasl, unreadable in most scripts).
// What a script cannot write at all is its limit, not a fault, and is named in LIMITS (Russian books do not write length,
// Ge'ez does not tell i from ī, Japanese writes a closing consonant with its u-column kana, Chinese characters are
// syllables): the reader and the form are both cut to what the script can show before they are compared.
//
// The places checked (every stored or rule-made pronunciation; the printed ones, HadeethEnc's and Hisn al-Muslim's, are
// shown as printed and are not the rule's): the Beautiful Names (data/names-pron.json, the names screens, the reminder
// page, the widgets and the notifications through data/names-i18n), every dhikr by rule (data/dhikr-say-auto: the adhkar,
// the mawaqif, the tasbih and its widget and Live Activity, the ayat of QuranBox, the Sky's rain lines), and the star,
// constellation and planet names of «السماء» (web/src/v2/home/sky/pronounce.ts, from web/public/sky/names-ar.json).
//
//   node scripts/audit/pron-faults.mjs              the table per script and fault, and the examples
//   node scripts/audit/pron-faults.mjs --json <f>   also writes the counts and every fault to <f>
//   node scripts/audit/pron-faults.mjs --strict     exits 1 on any fault
// Checked by worker/test/pron-faults-410.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { tokens } from '../names/pron.mjs'

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
// FROM_ROOT=<a checkout>: read that checkout's stored pronunciations and its sky speller (the «before» of decision 410,
// the branch it started from), with this checker
const ROOT = process.env.FROM_ROOT ? path.resolve(process.env.FROM_ROOT) : HERE
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))

/** What each script cannot write (its readers' and its books' own limits): applied to the form before comparing. */
export const LIMITS = {
  Latn: [],
  Cyrl: ['length (the Russian Islamic books write none)'],
  CyrlUz: ['u and ū alike («у»)'],
  Deva: ['a word-final short a is written «ा» (a bare final consonant is read with no vowel)'],
  Beng: ['every a is written «া» (a bare consonant is read «ô»)', 'a hamza or ʿayn before a vowel is the vowel letter', 'y and w closing a syllable are «ই» and «ও»/«উ»', 'wu is «উ»'],
  Taml: ['a closing hamza or ʿayn before ப is not written (ஃப is f)'],
  Mlym: [],
  Thai: ['a closing h is «ห์»/«ฮ์», as «อัลลอฮ์» (the glossary\'s Allah)', 'a closing hamza is «อ์»'],
  Ethi: ['i and ī, u and ū alike (one order each)'],
  Kana: ['a closing consonant is its u-column kana (ブ, ト, ル)', 'y and w closing a syllable are イ and ウ', 'wu is ウ and yi イ', 'no hamza or ʿayn'],
  Hani: ['syllables: not read back (the Arabic–Chinese table of names, one character a syllable)'],
}
/** Allah in the glossaries' own spelling (the Names table writes it so: pron.mjs `allāh`). */
const GLOSSARY_ALLAH = { Kana: 'アッラー', Thai: 'อัลลอฮ์', Hani: '安拉', CyrlUz: 'Аллоҳ', Ethi: 'አላህ' }
export const CLASSES = ['inherent', 'silenced', 'vowelLost', 'gemination', 'length', 'glottal', 'other', 'article', 'startCluster']

// ------------------------------------------------------------------------------------------------- the form, expected
const SUN = new Set([...'tṯdḏrzsšṣḍṭẓln'])

/** The form's units (split at the article's hyphen and the spaces), each as tokens: C a consonant (with its letter), G a
 *  hamza or ʿayn, V a vowel. A word-initial hamza is not a sound any script writes. */
function formUnits(ph) {
  const units = []
  let cur = []
  for (const t of tokens(ph)) {
    if (t === '-' || t === ' ') {
      units.push({ toks: cur, art: t === '-' })
      cur = []
    } else if (t.c) cur.push(t.c === 'ʾ' || t.c === 'ʿ' ? { k: 'G', c: t.c } : { k: 'C', c: t.c })
    else cur.push({ k: 'V', v: t.v, long: t.long })
  }
  units.push({ toks: cur, art: false })
  return units.filter((u) => u.toks.length)
}

/** The form's own faults (any script): the article before a sun letter, a unit that starts with a consonant cluster. */
export function formFaults(ph) {
  const f = []
  const words = ph.split(' ')
  for (const w of words) {
    const m = w.match(/^(?:wa|fa|bi|ka|li)?a?l-(.)/)
    if (m && SUN.has(m[1]) && m[1] !== 'l') f.push({ cls: 'article', word: w })
    // a word that starts with a lone consonant before the hyphen («l-», «ṯ-»), or with two consonants («ġfir»)
    const t = tokens(w)
    const c0 = t[0]?.c
    if (c0 && (t[1] === '-' || (t[1]?.c && t[1].c !== t[0].c))) f.push({ cls: 'startCluster', word: w })
  }
  return f
}

/** The form cut to what `script` writes (LIMITS), as the tokens the reader gives. */
function expected(unit, script, nextUnit) {
  const t = unit.toks
  const out = []
  // a doubled consonant that ends the word (in pause) is written once or twice: its first half is optional (`opt`)
  const finalGemFirst = (i) => t[i].k === 'C' && t[i + 1]?.k === 'C' && t[i + 1].c === t[i].c && i + 2 === t.length
  let prevV = false
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    const next = t[i + 1]
    const coda = x.k !== 'V' && !(next && next.k === 'V')
    if (x.k === 'G') {
      prevV = false
      // a word's first hamza or ʿayn: written by some (Latin «ʿĀlim»), by most not
      if (i === 0) {
        if (script !== 'Kana' && script !== 'Beng') out.push({ k: 'G', opt: true })
        continue
      }
      if (script === 'Kana') continue
      if (script === 'Beng' && !coda) continue // the vowel letter is the hiatus
      if (script === 'Taml' && coda && next?.c === 'b') continue // the aytham before ப would make it f
      out.push({ k: 'G' })
      continue
    }
    if (x.k === 'C') {
      const fg = finalGemFirst(i)
      if (fg && (script === 'Kana' || script === 'Beng') && (x.c === 'y' || x.c === 'w')) continue
      if (script === 'Kana' && coda) {
        const gemFirst = next && next.k === 'C' && next.c === x.c
        // the article's consonant before the hyphen, assimilated into the next word's: ッ
        const artGem = !next && unit.art && nextUnit?.toks[0]?.c === x.c && x.c !== 'l'
        if (x.c === 'y' || x.c === 'w') out.push({ k: 'V', v: x.c === 'y' ? 'i' : 'u', long: false, wild: true })
        else if (gemFirst || artGem || x.c === 'n') out.push({ k: 'C', opt: fg })
        else out.push({ k: 'C' }, { k: 'V', v: 'u', long: false, wild: true })
        prevV = false
        continue
      }
      // w before u: Bengali writes «উ», Japanese «ウ»; y before i: Japanese «イ» (the vowel letter alone)
      if ((script === 'Beng' || script === 'Kana') && x.c === 'w' && next?.k === 'V' && next.v === 'u') continue
      if (script === 'Kana' && x.c === 'y' && next?.k === 'V' && next.v === 'i') continue
      if (script === 'Beng' && coda && (x.c === 'y' || x.c === 'w') && i > 0) {
        out.push({ k: 'V', v: x.c === 'y' ? 'i' : 'u', long: false, wild: true })
        prevV = false
        continue
      }
      out.push({ k: 'C', c: x.c, opt: fg })
      prevV = false
      continue
    }
    let long = x.long
    let v = x.v
    let anyA = false
    if (script === 'Cyrl') long = false
    if (script === 'CyrlUz' && v === 'u') long = false
    if (script === 'Ethi' && v !== 'a') long = false
    if (script === 'Beng' && v === 'a') anyA = true
    if (script === 'Deva' && v === 'a' && !long && i === t.length - 1) anyA = true
    // Uzbek and Bengali write a word's final -iyy as the long ī («Алий», «আলী»); Uzbek -iy before a consonant or at the
    // end as «ий» too
    if ((script === 'CyrlUz' || script === 'Beng') && v === 'i' && t[i + 1]?.c === 'y' && t[i + 2]?.c === 'y' && i + 3 === t.length) {
      out.push({ k: 'V', v, long: true, anyLen: true })
      break
    }
    if (script === 'CyrlUz' && v === 'i' && !x.long && t[i + 1]?.c === 'y' && (i + 2 === t.length || t[i + 2]?.k === 'C') && t[i + 2]?.c !== 'y') {
      out.push({ k: 'V', v, long: true, anyLen: true })
      i++
      prevV = true
      continue
    }
    out.push({ k: 'V', v, long, anyA })
    prevV = true
  }
  return out
}

// ------------------------------------------------------------------------------------------------------- the readers
const V = (v, long = false, extra = {}) => ({ k: 'V', v, long, ...extra })
const C = (extra = {}) => ({ k: 'C', ...extra })
const G = () => ({ k: 'G' })

/** Latin letters: th kh dh sh gh one consonant each, ʿ ʾ ’ ‘ ' a hamza or ʿayn, ā ī ū long. */
function readLatn(w) {
  const s = w.toLowerCase().normalize('NFC')
  const out = []
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (/[ʿʾ’‘']/.test(ch)) out.push(G())
    else if ('aiu'.includes(ch)) out.push(V(ch))
    else if ('āīū'.includes(ch)) out.push(V('aiu'['āīū'.indexOf(ch)], true))
    else if ('eo'.includes(ch)) out.push(V(ch))
    else if (/\p{L}/u.test(ch)) {
      if ('tkdsg'.includes(ch) && s[i + 1] === 'h') i++
      out.push(C())
    }
  }
  return out
}

/** Cyrillic (ru, uz): я ю a consonant and its vowel, й a consonant, ь nothing, ъ ‘ ’ ' a hamza or ʿayn; uz о the long a,
 *  ий the long i; дж one consonant. */
function readCyrl(w, uz) {
  const s = w.toLowerCase()
  const out = []
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (/[ъ‘’'ʼ]/.test(ch)) out.push(G())
    else if (ch === 'ь') continue
    else if (ch === 'я') out.push(C(), V('a'))
    else if (ch === 'ю') out.push(C(), V('u'))
    else if (ch === 'а') out.push(V('a'))
    else if (ch === 'о') out.push(uz ? V('a', true) : V('o'))
    else if (ch === 'и') {
      if (uz && s[i + 1] === 'й' && !/[аоиуеёюяўй]/.test(s[i + 2] ?? '')) {
        out.push(V('i', true))
        i++
      } else out.push(V('i'))
    } else if (ch === 'у') out.push(V('u'))
    else if ('еёэыў'.includes(ch)) out.push(V('e'))
    else if (/\p{L}/u.test(ch)) {
      if (ch === 'д' && s[i + 1] === 'ж') i++
      out.push(C())
    }
  }
  return out
}

/** An abugida: `cons` the consonants, `signs` the vowel signs, `ind` the vowel letters, `kill` the vowelless mark,
 *  `inherent` what a bare consonant says inside a word, `finalBare` a bare consonant ending the word says no vowel
 *  (Hindi, Bengali), `extra(s, i)` the script's own letters (chillu, aytham, ...) → [tokens, length] or null. */
function readAbugida(w, A) {
  // NFC splits the ya with its nukta (U+09DF, a composition exclusion) into two: one letter again
  const s = [...w.normalize('NFC').replace(/\u09AF\u09BC/g, '\u09DF')]
  const out = []
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    const ex = A.extra?.(s, i, out)
    if (ex) {
      out.push(...ex[0])
      i += ex[1] - 1
      continue
    }
    if (A.ind[ch]) {
      const [v, long] = A.ind[ch]
      // a vowel letter after a sound: the hiatus of a hamza or ʿayn; in Hindi «अ» after a vowel is the hamza or ʿayn
      // itself, its own «a» optional (the Hindi of Muslim writing, «मुअमिन», «समीअ», «वअमानतक»)
      if (out.length && A.hiatusG !== false) out.push(G())
      if (A.glottalA && ch === 'अ' && out.length) out.push(V('a', false, { opt: true }))
      else out.push(V(v, long))
      continue
    }
    if (A.isCons(ch)) {
      let j = i + 1
      while (A.nukta && s[j] === A.nukta) j++
      const nx = s[j]
      out.push(C())
      if (nx === A.kill) i = j
      else if (A.signs[nx]) {
        const [v, long] = A.signs[nx]
        out.push(V(v, long))
        i = j
      } else {
        i = j - 1
        const end = j >= s.length
        if (!(end && A.finalBare)) out.push(V(A.inherent, false, { inh: true }))
      }
      continue
    }
    if (A.signs[ch]) out.push(V(A.signs[ch][0], A.signs[ch][1], { stray: true }))
    else if (A.other?.has(ch)) out.push(C())
  }
  return out
}
const DEVA = {
  isCons: (c) => /[क-हक़-य़]/.test(c),
  nukta: '़',
  kill: '्',
  signs: { 'ा': ['a', true], 'ि': ['i', false], 'ी': ['i', true], 'ु': ['u', false], 'ू': ['u', true], 'े': ['e', true], 'ै': ['e', true], 'ो': ['o', true], 'ौ': ['o', true], 'ृ': ['r', false] },
  ind: { अ: ['a', false], आ: ['a', true], इ: ['i', false], ई: ['i', true], उ: ['u', false], ऊ: ['u', true], ए: ['e', true], ऐ: ['e', true], ओ: ['o', true], औ: ['o', true] },
  inherent: 'a',
  finalBare: true,
  glottalA: true,
  other: new Set(['ं']),
}
const BENG = {
  isCons: (c) => /[ক-হৎড়ঢ়য়]/.test(c),
  nukta: '়',
  kill: '্',
  // the books write every a as «া»: read as a (its length is the script's limit, LIMITS)
  signs: { 'া': ['a', true], 'ি': ['i', false], 'ী': ['i', true], 'ু': ['u', false], 'ূ': ['u', true], 'ে': ['e', true], 'ৈ': ['e', true], 'ো': ['o', true], 'ৌ': ['o', true], 'ৃ': ['r', false] },
  ind: { অ: ['o', false], আ: ['a', true], ই: ['i', false], ঈ: ['i', true], উ: ['u', false], ঊ: ['u', true], এ: ['e', true], ঐ: ['e', true], ঔ: ['o', true] },
  inherent: 'o',
  finalBare: true,
  hiatusG: false,
  extra: (s, i, out) => {
    // w before its vowel («ওয়া»): ও and the ya with its nukta are the consonant w, the sign its vowel; after a vowel
    // the doubled w («আওয়াল», «মুসাওয়্যির»)
    if (s[i] === 'ও' && s[i + 1] === '\u09DF') {
      const sg = BENG.signs[s[i + 2]]
      // after a vowel, ও is the w closing that syllable or nothing (the next w alone): optional
      const after = out.length && out.at(-1).k === 'V'
      const w0 = after ? [V('u', false, { wild: true, opt: true })] : []
      if (s[i + 2] === '্' && s[i + 3] === 'য') return [w0, 3]
      return sg ? [[...w0, C(), V(sg[0], sg[1])], 3] : [[...w0, C()], 2]
    }
    if (s[i] === 'ও') return out.length ? [[V('u', false, { wild: true })], 1] : [[V('o')], 1]
    // y closing a syllable after a vowel, or a vowel letter after a vowel (the hiatus of a hamza or ʿayn): «ই», «উ»
    // a word's first «ইউ»: y and its u
    if (s[i] === 'ই' && !out.length && (s[i + 1] === 'উ' || s[i + 1] === 'ঊ')) return [[C(), V('u', s[i + 1] === 'ঊ')], 2]
    if ((s[i] === 'ই' || s[i] === 'উ') && out.length && out.at(-1).k === 'V') {
      // y closing the syllable before a y opening the next («কাইয়ূম»): the vowel letter, optional
      if (s[i + 1] === '\u09DF') return [[V('i', false, { wild: true, opt: true })], 1]
      return [[V(s[i] === 'ই' ? 'i' : 'u', false, { wild: true })], 1]
    }
    if (s[i] === 'ই' && s[i + 1] === '\u09DF') return [[], 1] // a word's first y («ইয়া»): the ya is the consonant
    if (/[’'ʼ]/.test(s[i])) return [[G()], 1]
    return null
  },
}
const TAML = {
  isCons: (c) => /[க-ஹ]/.test(c),
  kill: '்',
  signs: { 'ா': ['a', true], 'ி': ['i', false], 'ீ': ['i', true], 'ு': ['u', false], 'ூ': ['u', true], 'ெ': ['e', false], 'ே': ['e', true], 'ை': ['e', true], 'ொ': ['o', false], 'ோ': ['o', true], 'ௌ': ['o', true] },
  ind: { அ: ['a', false], ஆ: ['a', true], இ: ['i', false], ஈ: ['i', true], உ: ['u', false], ஊ: ['u', true] },
  inherent: 'a',
  finalBare: false,
  // the aytham: before ப it is f (one consonant with it), elsewhere the hamza or ʿayn closing a syllable
  extra: (s, i) => {
    if (s[i] !== 'ஃ') return null
    if (s[i + 1] !== 'ப') return [[G()], 1]
    const nx = s[i + 2]
    if (nx === '்') return [[C()], 3]
    if (TAML.signs[nx]) return [[C(), V(...TAML.signs[nx])], 3]
    return [[C(), V('a', false, { inh: true })], 2]
  },
}
const MLYM = {
  isCons: (c) => /[ക-ഹ]/.test(c),
  kill: '്',
  signs: { 'ാ': ['a', true], 'ി': ['i', false], 'ീ': ['i', true], 'ു': ['u', false], 'ൂ': ['u', true], 'െ': ['e', false], 'േ': ['e', true], 'ൈ': ['e', true], 'ൊ': ['o', false], 'ോ': ['o', true], 'ൌ': ['o', true], 'ൗ': ['o', true] },
  ind: { അ: ['a', false], ആ: ['a', true], ഇ: ['i', false], ഈ: ['i', true], ഉ: ['u', false], ഊ: ['u', true] },
  inherent: 'a',
  finalBare: false,
  // the chillu letters and the anusvara: a consonant with no vowel; «അ്» the hamza or ʿayn closing a syllable
  extra: (s, i) => (/[ൺ-ൿം]/.test(s[i]) ? [[C()], 1] : s[i] === 'അ' && s[i + 1] === '്' ? [[G()], 2] : null),
}

/** Ge'ez: each syllable its row (the consonant) and its order (the vowel): 1st a, 2nd u, 3rd i, 4th ā, 6th none; the
 *  rows of አ and ዐ a hamza or ʿayn (nothing at a word's start). */
function readEthi(w) {
  const out = []
  for (const ch of w) {
    const cp = ch.codePointAt(0)
    if (cp < 0x1200 || cp > 0x137f) continue
    const row = cp - ((cp - 0x1200) % 8)
    const ord = (cp - 0x1200) % 8
    const glot = row === 0x12a0 || row === 0x12d0
    if (glot) {
      if (out.length) out.push(G())
    } else out.push(C())
    if (ord === 5) {
      if (glot && !out.length) out.push(V('ə'))
      continue
    }
    out.push(ord === 0 ? V('a') : ord === 1 ? V('u') : ord === 2 ? V('i') : ord === 3 ? V('a', true) : ord === 4 ? V('e') : V('o'))
  }
  return out
}

/** Thai: a consonant with its vowel marks; a bare consonant after a vowel closes the syllable; a bare one after a closed
 *  syllable or opening the word carries the inherent vowel; the phinthu ( ฺ) a consonant with no vowel; the thanthakhat
 *  ( ์) silences its letter (but a word's closing ห์ ฮ์, LIMITS); อ a hamza or ʿayn inside a word (nothing at its start). */
function readThai(w) {
  const s = [...w]
  const out = []
  const isC = (c) => c >= 'ก' && c <= 'ฮ'
  const lastV = () => out.length && out.at(-1).k === 'V'
  const onset = (c) => {
    if (c === 'อ') {
      if (out.length) out.push(G())
    } else out.push(C())
  }
  for (let i = 0; i < s.length; i++) {
    let ch = s[i]
    if (/[่-๋]/.test(ch)) continue
    if ('เแโใไ'.includes(ch)) {
      const lead = ch
      const c = s[i + 1]
      onset(c)
      i += 1
      if (lead === 'เ' && s[i + 1] === 'า' && s[i + 2] === 'ะ') (out.push(V('a')), (i += 2))
      else if (lead === 'เ' && s[i + 1] === 'า') (out.push(V('a'), C()), (i += 1))
      else if (lead === 'ไ' || lead === 'ใ') out.push(V('a'), C())
      else out.push(V(lead === 'เ' ? 'e' : 'o', true))
      continue
    }
    if (!isC(ch)) continue
    let j = i + 1
    while (/[่-๋]/.test(s[j] ?? '')) j++
    const nx = s[j]
    if (nx === 'ฺ') {
      // the phinthu: no vowel (อฺ: the ʿayn closing a syllable)
      out.push(ch === 'อ' ? G() : C())
      i = j
    } else if (nx === '์') {
      // the thanthakhat: silent, but a closing hamza «อ์» and a word's closing h «ห์» «ฮ์» (LIMITS)
      if (ch === 'อ') out.push(G())
      else if ((ch === 'ห' || ch === 'ฮ') && j === s.length - 1) out.push(C())
      else out.push({ k: 'S' })
      i = j
    } else if (nx === 'ะ' || nx === 'ั') (onset(ch), out.push(V('a')), (i = j))
    else if (nx === 'า') (onset(ch), out.push(V('a', true)), (i = j))
    else if (nx === 'ิ' || nx === 'ึ') (onset(ch), out.push(V('i')), (i = j))
    else if (nx === 'ี' || nx === 'ื') (onset(ch), out.push(V('i', true)), (i = j))
    else if (nx === 'ุ') (onset(ch), out.push(V('u')), (i = j))
    else if (nx === 'ู') (onset(ch), out.push(V('u', true)), (i = j))
    else if (nx === '็' && s[j + 1] === 'อ') (onset(ch), out.push(V('a')), (i = j + 1))
    // «กอ»: the long a after q, ḫ, ġ (the อ carries no vowel of its own: it is the vowel)
    else if (nx === 'อ' && ch !== 'อ' && !/[\u0E30-\u0E3A\u0E47\u0E4C]/.test(s[j + 1] ?? '')) (onset(ch), out.push(V('a', true)), (i = j))
    else if (lastV()) out.push(C()) // a closing consonant
    else (onset(ch), out.push(V('o', false, { inh: true }))) // a bare consonant with no vowel before it: its inherent vowel
  }
  return out
}

/** Katakana: each kana its consonant and vowel, a small kana changes the vowel, ー lengthens it, ッ the first half of a
 *  doubled consonant, ン n. */
const KANA_V = { ア: 'a', イ: 'i', ウ: 'u', エ: 'e', オ: 'o' }
const KANA_ROWS = ['カキクケコ', 'ガギグゲゴ', 'サシスセソ', 'ザジズゼゾ', 'タチツテト', 'ダヂヅデド', 'ナニヌネノ', 'ハヒフヘホ', 'バビブベボ', 'パピプペポ', 'マミムメモ', 'ラリルレロ']
const KANA_SMALL = { ァ: 'a', ィ: 'i', ゥ: 'u', ェ: 'e', ォ: 'o', ャ: 'a', ュ: 'u', ョ: 'o' }
function readKana(w) {
  const k = [...w]
  const out = []
  for (let i = 0; i < k.length; i++) {
    const ch = k[i]
    if (KANA_V[ch]) {
      // ウィ ウェ ウォ: w and its vowel
      if (ch === 'ウ' && /[ィェォ]/.test(k[i + 1] ?? '')) out.push(C())
      out.push(V(KANA_V[ch]))
    } else if (KANA_SMALL[ch]) {
      if (out.length && out.at(-1).k === 'V') out.at(-1).v = KANA_SMALL[ch]
    } else if (ch === 'ー') {
      if (out.length && out.at(-1).k === 'V') out.at(-1).long = true
    } else if (ch === 'ッ' || ch === 'ン') out.push(C())
    else if (ch === 'ヤ' || ch === 'ユ' || ch === 'ヨ') out.push(C(), V({ ヤ: 'a', ユ: 'u', ヨ: 'o' }[ch]))
    else if (ch === 'ワ' || ch === 'ヴ') out.push(C(), V(ch === 'ワ' ? 'a' : 'u'))
    else {
      const r = KANA_ROWS.find((row) => row.includes(ch))
      if (r) out.push(C(), V('aiueo'[r.indexOf(ch)]))
    }
  }
  return out
}

const READERS = {
  Latn: readLatn,
  Cyrl: (w) => readCyrl(w, false),
  CyrlUz: (w) => readCyrl(w, true),
  Deva: (w) => readAbugida(w, DEVA),
  Beng: (w) => readAbugida(w, BENG),
  Taml: (w) => readAbugida(w, TAML),
  Mlym: (w) => readAbugida(w, MLYM),
  Ethi: readEthi,
  Thai: readThai,
  Kana: readKana,
}
export const SCRIPTS_READ = Object.keys(READERS)

// --------------------------------------------------------------------------------------------------------- comparing
/** The differences between the form's tokens `e` and the reader's `r`, by name. */
function diff(e, r) {
  const n = e.length, m = r.length
  const cost = (a, b) => {
    if (b.k === 'S') return a.k === 'C' ? 1 : 3
    if (a.k !== b.k) return a.k === 'V' || b.k === 'V' ? 3 : 1
    if (a.k !== 'V') return 0
    if (a.wild || b.wild) return 0
    if (a.v !== b.v) return 1
    if (a.anyA && a.v === 'a') return 0
    return a.long === b.long || a.anyLen ? 0 : 1
  }
  const del = (a) => (a.opt ? 0 : 1)
  const ins = (b) => (b.opt ? 0 : 1)
  const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = 1; i <= n; i++) D[i][0] = D[i - 1][0] + del(e[i - 1])
  for (let j = 1; j <= m; j++) D[0][j] = D[0][j - 1] + ins(r[j - 1])
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + del(e[i - 1]), D[i][j - 1] + ins(r[j - 1]), D[i - 1][j - 1] + cost(e[i - 1], r[j - 1]))
  const out = []
  let i = n, j = m
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + cost(e[i - 1], r[j - 1])) {
      const a = e[i - 1], b = r[j - 1]
      if (cost(a, b)) out.push(b.k === 'S' ? 'silenced' : a.k === 'V' && b.k === 'V' ? (a.v === b.v ? 'length' : 'other') : a.k === 'G' || b.k === 'G' ? 'glottal' : 'other')
      i--, j--
    } else if (i > 0 && D[i][j] === D[i - 1][j] + del(e[i - 1])) {
      const a = e[i - 1]
      if (a.opt) {
        i--
        continue
      }
      // a form's token the reader does not give
      if (a.k === 'V') out.push('vowelLost')
      else if (a.k === 'G') out.push('glottal')
      else if ((e[i - 2]?.k === 'C' && e[i - 2].c === a.c) || (e[i]?.k === 'C' && e[i].c === a.c)) out.push('gemination')
      else out.push('other')
      i--
    } else {
      const b = r[j - 1]
      if (b.opt) {
        j--
        continue
      }
      // a token the reader says that the form does not have
      if (b.k === 'S') out.push('silenced')
      else if (b.k === 'V') out.push(b.inh ? 'inherent' : b.stray ? 'other' : 'inherent')
      else if (b.k === 'G') out.push('glottal')
      else out.push('other')
      j--
    }
  }
  return out
}

/** The spelling's units, at the same places as the form's (the hyphen, the space, the scripts' own separators). */
const spellUnits = (s, script) => (script === 'Kana' ? s.split(/[・\s]+/) : script === 'Hani' ? s.split(/[·\s]+/) : s.split(/[\s\-‐]+/)).map((u) => u.replace(/[.,،;:!?«»"()]/g, '')).filter(Boolean)

/** Every fault of one pronunciation: `ph` its phonemic form (a string; phrases joined with «, »), `spelt` the spelling. */
export function faultsOf(ph, spelt, script) {
  const out = []
  for (const f of formFaults(ph.replace(/, /g, ' '))) out.push(f)
  if (!READERS[script]) return out
  const phs = ph.split(', ')
  const sps = spelt.split(/,\s*/)
  if (phs.length !== sps.length) return [...out, { cls: 'other', word: spelt, why: 'phrases' }]
  phs.forEach((p, pi) => {
    const units = formUnits(p)
    const su = spellUnits(sps[pi], script)
    if (units.length !== su.length) {
      out.push({ cls: 'other', word: sps[pi], why: `units ${units.length}≠${su.length}` })
      return
    }
    units.forEach((u, ui) => {
      // Allah as the app's glossary writes it in the script (scripts/translate/glossary, `allah`): the Name's own spelling
      if (GLOSSARY_ALLAH[script] === su[ui] && u.toks.map((x) => x.c ?? x.v).join('') === 'allah') return
      const e = expected(u, script, units[ui + 1])
      const r = READERS[script](su[ui])
      for (const cls of diff(e, r)) out.push({ cls, word: su[ui], form: u.toks.map((x) => (x.k === 'V' ? x.v + (x.long ? 'ː' : '') : x.c)).join('') })
    })
  })
  return out
}

// ---------------------------------------------------------------------------------------------------------- the data
/** Every rule-made pronunciation of the app: { place, key, script, ph, spelt }. */
export async function allItems() {
  const items = []
  const names = readJson('data/names-pron.json').names
  for (const [ar, e] of Object.entries(names))
    for (const sc of Object.keys(LIMITS)) if (e[sc]) items.push({ place: 'names', key: ar, script: sc, ph: e.ph, spelt: e[sc] })
  const rows = readJson('data/dhikr-say-auto/_rows.json').rows
  for (const sc of Object.keys(LIMITS)) {
    const f = path.join(ROOT, 'data/dhikr-say-auto', `${sc}.json`)
    if (!fs.existsSync(f)) continue
    const sp = JSON.parse(fs.readFileSync(f, 'utf8')).rows
    for (const [k, s] of Object.entries(sp)) if (rows[k]?.ph) items.push({ place: 'adhkar', key: k, script: sc, ph: rows[k].ph.join(', '), spelt: s })
  }
  // «السماء»: the star, constellation and planet names, spelt at runtime from their vowelled Arabic
  const sky = await import(path.join(ROOT, 'web/src/v2/home/sky/pronounce.ts'))
  const formOf = sky.formOf ?? (await import(path.join(HERE, 'web/src/v2/home/sky/pronounce.ts'))).formOf
  {
    const LANG_OF = { Latn: 'en', Cyrl: 'ru', CyrlUz: 'uz', Deva: 'hi', Beng: 'bn', Taml: 'ta', Mlym: 'ml', Thai: 'th', Ethi: 'am', Kana: 'ja' }
    const vocs = new Set()
    const na = readJson('web/public/sky/names-ar.json')
    for (const group of [na.stars ?? {}, na.constellations ?? {}]) for (const e of Object.values(group)) if (e?.voc) vocs.add(e.voc)
    for (const m of fs.readFileSync(path.join(ROOT, 'web/src/v2/home/sky/info.ts'), 'utf8').matchAll(/voc: '([^']+)'/g)) vocs.add(m[1])
    for (const voc of vocs) {
      const ph = formOf(voc)
      if (!ph) continue
      for (const [sc, lang] of Object.entries(LANG_OF)) items.push({ place: 'sky', key: voc, script: sc, ph, spelt: sky.pronounce(voc, lang) })
    }
  }
  return items
}

/** The counts per script and fault, and every fault. */
export async function run() {
  const items = await allItems()
  const counts = {}
  const faults = []
  for (const it of items) {
    const fs_ = faultsOf(it.ph, it.spelt, it.script)
    const c = (counts[it.script] ??= Object.fromEntries([['items', 0], ...CLASSES.map((k) => [k, 0])]))
    c.items++
    for (const f of fs_) {
      c[f.cls]++
      faults.push({ ...f, place: it.place, key: it.key, script: it.script })
    }
  }
  return { counts, faults, items: items.length }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { counts, faults, items } = await run()
  const head = ['script', 'items', ...CLASSES]
  console.log(head.join('\t'))
  for (const [sc, c] of Object.entries(counts)) console.log([sc, ...head.slice(1).map((k) => c[k])].join('\t'))
  const total = faults.length
  console.log(`pron-faults: ${items} pronunciations, ${total} faults`)
  const by = {}
  for (const f of faults) (by[`${f.script} ${f.cls}`] ??= []).push(f)
  for (const [k, l] of Object.entries(by)) console.log(`  ${k} (${l.length}): ${l.slice(0, 4).map((f) => `${f.place}:${f.key} «${f.word}»${f.form ? ` [${f.form}]` : ''}`).join('; ')}`)
  const j = process.argv.indexOf('--json')
  if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify({ limits: LIMITS, counts, faults }, null, 1) + '\n')
  if (process.argv.includes('--strict') && total) process.exit(1)
}
