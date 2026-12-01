// «سماء» (add-on 0072-add157 §3): a star's or a constellation's Arabic name is shown first in every language, with its
// pronunciation in the reader's own letters. The pronunciation is read from the name written with its vowels
// (web/public/sky/names-ar.json `voc`), by rule, in pause (no case endings, «ة» silent at the end): no word is
// translated and nothing is invented. Arabic-script languages read the vowelled name itself. The sounds are spelt by the
// one rule set of the Names and the adhkar (shared/pron-schemes.ts, decision 410).
import type { Lang } from '../../../../../shared/api'
import { SCHEMES, SCRIPT_OF } from '../../../../../shared/pron-schemes.ts'

/** A sound of the vowelled name: a consonant, a vowel (short a/i/u, long A/I/U), a word break or the article's hyphen. */
type Tok = { k: 'c'; v: string } | { k: 'v'; v: 'a' | 'i' | 'u' | 'A' | 'I' | 'U' } | { k: 'sp' } | { k: 'hy' }

const CONS: Record<string, string> = {
  ء: "'", أ: "'", إ: "'", ؤ: "'", ئ: "'", ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'H', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh',
  ص: 'S', ض: 'D', ط: 'T', ظ: 'Z', ع: '3', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ة: 't',
}
const SUN = new Set(['ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن'])
const FATHA = 'َ', DAMMA = 'ُ', KASRA = 'ِ', SUKUN = 'ْ', SHADDA = 'ّ', DAGGER = 'ٰ'
const TANWEEN = /[ً-ٍ]/
const SHORT: Record<string, 'a' | 'u' | 'i'> = { [FATHA]: 'a', [DAMMA]: 'u', [KASRA]: 'i' }

type Letter = { ch: string; marks: string }
function letters(word: string): Letter[] {
  const out: Letter[] = []
  for (const ch of word) {
    if (/[ً-ْٰ]/.test(ch)) {
      if (out.length) out[out.length - 1].marks += ch
    } else out.push({ ch, marks: '' })
  }
  return out
}
const vowelOf = (m: string) => {
  for (const c of m) if (SHORT[c]) return SHORT[c]
  return null
}

/** The sounds of one vowelled word, in pause; `last`: the last word of the name (a final «ة» is silent only there). */
function word(w: string, last: boolean): Tok[] {
  const L = letters(w)
  const t: Tok[] = []
  let i = 0
  let assimilated = false
  // the article: «ال» before a sun letter (doubled) is assimilated, «a» + that consonant
  if (L.length > 2 && L[0].ch === 'ا' && L[1].ch === 'ل' && !vowelOf(L[1].marks)) {
    const next = L[2]
    if (SUN.has(next.ch) && next.marks.includes(SHADDA)) {
      t.push({ k: 'v', v: 'a' }, { k: 'c', v: CONS[next.ch] }, { k: 'hy' })
      assimilated = true
    } else t.push({ k: 'v', v: 'a' }, { k: 'c', v: 'l' }, { k: 'hy' })
    i = 2
  }
  const prevVowel = () => {
    const p = t[t.length - 1]
    return p && p.k === 'v' ? p.v : null
  }
  for (; i < L.length; i++) {
    const { ch, marks } = L[i]
    const v = vowelOf(marks)
    const end = i === L.length - 1
    if (ch === 'آ') {
      if (t.length && t[t.length - 1].k !== 'hy') t.push({ k: 'c', v: "'" })
      t.push({ k: 'v', v: 'A' })
      continue
    }
    if (ch === 'ا' || ch === 'ى') {
      if (prevVowel() === 'a') (t[t.length - 1] as { v: string }).v = 'A'
      else if (v && (i === 0 || t[t.length - 1]?.k === 'hy')) t.push({ k: 'v', v }) // a word's first vowel on a bare alif
      continue
    }
    // a word-final doubled «يّ» after «ِ» (al-Shamālī) is a long «ī» in pause
    if (ch === 'ي' && end && marks.includes(SHADDA) && prevVowel() === 'i') {
      ;(t[t.length - 1] as { v: string }).v = 'I'
      continue
    }
    if ((ch === 'و' || ch === 'ي') && !v && !marks.includes(SHADDA) && !marks.includes(SUKUN)) {
      const pv = prevVowel()
      if ((ch === 'و' && pv === 'u') || (ch === 'ي' && pv === 'i')) {
        ;(t[t.length - 1] as { v: string }).v = ch === 'و' ? 'U' : 'I'
        continue
      }
    }
    if (ch === 'ة') {
      if (!last) t.push({ k: 'c', v: 't' })
      continue
    }
    const c = CONS[ch]
    if (!c) {
      if (/[0-9٠-٩]/.test(ch)) continue
      continue
    }
    // a glottal stop or «ع» opening the word is not written: the word begins with its vowel
    const first = t.length === 0 || t[t.length - 1].k === 'hy'
    if (!(first && c === "'")) t.push({ k: 'c', v: c })
    // the doubling of a sun letter after the article is the article's own consonant, written already
    if (marks.includes(SHADDA) && !(assimilated && i === 2)) t.push({ k: 'c', v: c })
    if (v && !(end && !marks.includes(DAGGER))) t.push({ k: 'v', v })
    if (marks.includes(DAGGER)) t.push({ k: 'v', v: 'A' })
    if (TANWEEN.test(marks)) continue
  }
  return t
}

/** The sounds of a vowelled name; separators («-»، «،») and digits are kept as word breaks. */
export function sounds(voc: string): Tok[] {
  const words = voc.replace(/[-_،,]/g, ' ').split(/\s+/).filter((w) => w && !/^[0-9٠-٩]+$/.test(w) && !/^[ء-ي]$/.test(w))
  const out: Tok[] = []
  words.forEach((w, n) => {
    if (n) out.push({ k: 'sp' })
    out.push(...word(w, n === words.length - 1))
  })
  return out
}

/** The sounds as the phonemic form of the Names and the adhkar (scripts/names/pron.mjs: DIN 31635 letters, «-» after the
 *  article, a space between words), so the same per-script spellers write the sky's names (decision 410). */
const PH: Record<string, string> = { "'": 'ʾ', th: 'ṯ', H: 'ḥ', kh: 'ḫ', dh: 'ḏ', sh: 'š', S: 'ṣ', D: 'ḍ', T: 'ṭ', Z: 'ẓ', '3': 'ʿ', gh: 'ġ', A: 'ā', I: 'ī', U: 'ū' }
export function formOf(voc: string): string {
  return sounds(voc)
    .map((x) => (x.k === 'sp' ? ' ' : x.k === 'hy' ? '-' : (PH[x.v] ?? x.v)))
    .join('')
}

const ARABIC_SCRIPT = new Set<Lang>(['ar', 'ur', 'fa', 'ps', 'ku'])

/** The pronunciation of a vowelled Arabic name in `lang`'s letters, by the rule set every pronunciation of the app
 *  uses (shared/pron-schemes.ts, decision 410: the Names, the adhkar, the sky); Arabic-script languages read the
 *  vowelled name. A language outside the table reads the Latin letters. */
export function pronounce(voc: string, lang: Lang): string {
  if (!voc) return ''
  if (ARABIC_SCRIPT.has(lang)) return voc
  const ph = formOf(voc)
  if (!ph.trim()) return ''
  return SCHEMES[SCRIPT_OF[lang] ?? 'Latn'](ph)
}
