// «سماء» (add-on 0072-add157 §3): a star's or a constellation's Arabic name is shown first in every language, with its
// pronunciation in the reader's own letters. The pronunciation is read from the name written with its vowels
// (web/public/sky/names-ar.json `voc`), by rule, in pause (no case endings, «ة» silent at the end): no word is
// translated and nothing is invented. Arabic-script languages read the vowelled name itself.
import type { Lang } from '../../../../../shared/api'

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

// ——— Latin letters ———
type LatinMap = Partial<Record<string, string>>
const LATIN_BASE: Record<string, string> = {
  "'": "'", b: 'b', t: 't', th: 'th', j: 'j', H: 'h', kh: 'kh', d: 'd', dh: 'dh', r: 'r', z: 'z', s: 's', sh: 'sh', S: 's', D: 'd', T: 't', Z: 'z', '3': "'",
  gh: 'gh', f: 'f', q: 'q', k: 'k', l: 'l', m: 'm', n: 'n', h: 'h', w: 'w', y: 'y', a: 'a', i: 'i', u: 'u', A: 'a', I: 'i', U: 'u',
}
const LATIN: Partial<Record<Lang, LatinMap>> = {
  tr: { sh: 'ş', j: 'c', kh: 'h', gh: 'ğ', th: 's', dh: 'z', w: 'v' },
  az: { sh: 'ş', j: 'c', kh: 'x', gh: 'ğ', th: 's', dh: 'z', w: 'v' },
  id: { sh: 'sy', th: 'ts', dh: 'dz' },
  ms: { sh: 'sy', th: 'ts', dh: 'dz' },
  bs: { sh: 'š', j: 'dž', kh: 'h', gh: 'g', th: 's', dh: 'z', w: 'v', y: 'j' },
  de: { sh: 'sch', j: 'dsch', kh: 'ch', y: 'j', z: 's', dh: 's', Z: 's' },
  fr: { sh: 'ch', j: 'dj', u: 'ou', U: 'ou', w: 'ou' },
  es: { j: 'y', kh: 'j', H: 'j', h: 'j' },
  pt: { sh: 'ch' },
  so: { '3': 'c', H: 'x' },
  yo: { sh: 'ṣ', kh: 'k', gh: 'g', th: 's', dh: 's', z: 's', Z: 's', q: 'k' },
}
function latin(t: Tok[], lang: Lang): string {
  const m = { ...LATIN_BASE, ...(LATIN[lang] ?? {}) } as Record<string, string>
  let s = ''
  let cap = true
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    if (x.k === 'sp') (s += ' '), (cap = true)
    else if (x.k === 'hy') (s += '-'), (cap = true)
    else {
      let p = m[x.v] ?? ''
      // the article («al-», «ash-»…) stays lower case; a word's first letter is a capital, after an apostrophe too
      const article = x.k === 'v' && x.v === 'a' && t[i + 2]?.k === 'hy' && (i === 0 || t[i - 1].k === 'sp')
      if (article) cap = false
      else if (cap && p && p !== "'") (p = p[0].toUpperCase() + p.slice(1)), (cap = false)
      s += p
    }
  }
  return s
}

// ——— Cyrillic ———
const CYR_BASE: Record<string, string> = {
  "'": '', b: 'б', t: 'т', th: 'с', j: 'дж', H: 'х', kh: 'х', d: 'д', dh: 'з', r: 'р', z: 'з', s: 'с', sh: 'ш', S: 'с', D: 'д', T: 'т', Z: 'з', '3': '',
  gh: 'г', f: 'ф', q: 'к', k: 'к', l: 'л', m: 'м', n: 'н', h: 'х', w: 'в', y: 'й', a: 'а', i: 'и', u: 'у', A: 'а', I: 'и', U: 'у',
}
const CYR: Partial<Record<Lang, Partial<Record<string, string>>>> = { uz: { H: 'ҳ', h: 'ҳ', kh: 'х', gh: 'ғ', q: 'қ', j: 'ж', "'": 'ъ', '3': 'ъ' } }
function cyrillic(t: Tok[], lang: Lang): string {
  const m = { ...CYR_BASE, ...(CYR[lang] ?? {}) } as Record<string, string>
  let s = ''
  let cap = true
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    if (x.k === 'sp') (s += ' '), (cap = true)
    else if (x.k === 'hy') (s += '-'), (cap = true)
    else {
      let p = m[x.v] ?? ''
      // «й» before a vowel: я, ю, йи
      if (x.k === 'c' && x.v === 'y' && t[i + 1]?.k === 'v') {
        const nv = (t[i + 1] as { v: string }).v.toLowerCase()
        p = nv === 'a' ? 'я' : nv === 'u' ? 'ю' : 'йи'
        i++
      }
      const article = x.k === 'v' && x.v === 'a' && t[i + 2]?.k === 'hy' && (i === 0 || t[i - 1].k === 'sp')
      if (article) cap = false
      else if (cap && p) (p = p[0].toUpperCase() + p.slice(1)), (cap = false)
      s += p
    }
  }
  return s
}

// ——— Indic scripts (Devanagari, Bengali, Tamil, Malayalam) ———
type Abugida = {
  cons: Record<string, string>
  sign: Record<'a' | 'A' | 'i' | 'I' | 'u' | 'U', string>
  indep: Record<'a' | 'A' | 'i' | 'I' | 'u' | 'U', string>
  virama: string
  /** the consonant alone at a word's end: written without the virama (Hindi, Bengali) or with it */
  finalBare: boolean
  final?: Record<string, string>
  pre?: (c: string, v: string | null) => string | null
  /** a word's last short «a» is written long (Hindi, Bengali: the bare consonant would be read with no vowel) */
  longFinalA?: boolean
  /** every short «a» written long (Bengali: the bare consonant is read «o») */
  allA?: boolean
}
const HI: Abugida = {
  cons: { b: 'ब', t: 'त', th: 'स', j: 'ज', H: 'ह', kh: 'ख़', d: 'द', dh: 'ज़', r: 'र', z: 'ज़', s: 'स', sh: 'श', S: 'स', D: 'ज़', T: 'त', Z: 'ज़', gh: 'ग़', f: 'फ़', q: 'क़', k: 'क', l: 'ल', m: 'म', n: 'न', h: 'ह', w: 'व', y: 'य' },
  sign: { a: '', A: 'ा', i: 'ि', I: 'ी', u: 'ु', U: 'ू' },
  indep: { a: 'अ', A: 'आ', i: 'इ', I: 'ई', u: 'उ', U: 'ऊ' },
  virama: '्',
  finalBare: true,
  longFinalA: true,
}
const BN: Abugida = {
  cons: { b: 'ব', t: 'ত', th: 'স', j: 'জ', H: 'হ', kh: 'খ', d: 'দ', dh: 'য', r: 'র', z: 'য', s: 'স', sh: 'শ', S: 'স', D: 'দ', T: 'ত', Z: 'য', gh: 'গ', f: 'ফ', q: 'ক', k: 'ক', l: 'ল', m: 'ম', n: 'ন', h: 'হ', w: 'ওয়', y: 'য়' },
  sign: { a: '', A: 'া', i: 'ি', I: 'ী', u: 'ু', U: 'ূ' },
  indep: { a: 'অ', A: 'আ', i: 'ই', I: 'ঈ', u: 'উ', U: 'ঊ' },
  virama: '্',
  finalBare: true,
  final: { w: 'ও' },
  longFinalA: true,
  allA: true,
}
const TA: Abugida = {
  cons: { b: 'ப', t: 'த', th: 'ஸ', j: 'ஜ', H: 'ஹ', kh: 'க', d: 'த', dh: 'த', r: 'ர', z: 'ஸ', s: 'ஸ', sh: 'ஷ', S: 'ஸ', D: 'த', T: 'த', Z: 'ஸ', gh: 'க', f: 'ப', q: 'க', k: 'க', l: 'ல', m: 'ம', n: 'ன', h: 'ஹ', w: 'வ', y: 'ய' },
  sign: { a: '', A: 'ா', i: 'ி', I: 'ீ', u: 'ு', U: 'ூ' },
  indep: { a: 'அ', A: 'ஆ', i: 'இ', I: 'ஈ', u: 'உ', U: 'ஊ' },
  virama: '்',
  finalBare: false,
  pre: (c) => (c === 'n' ? 'ந' : null), // a word's first «n» is ந
}
const ML: Abugida = {
  cons: { b: 'ബ', t: 'ത', th: 'സ', j: 'ജ', H: 'ഹ', kh: 'ഖ', d: 'ദ', dh: 'ദ', r: 'ര', z: 'സ', s: 'സ', sh: 'ശ', S: 'സ', D: 'ദ', T: 'ത', Z: 'സ', gh: 'ഗ', f: 'ഫ', q: 'ക', k: 'ക', l: 'ല', m: 'മ', n: 'ന', h: 'ഹ', w: 'വ', y: 'യ' },
  sign: { a: '', A: 'ാ', i: 'ി', I: 'ീ', u: 'ു', U: 'ൂ' },
  indep: { a: 'അ', A: 'ആ', i: 'ഇ', I: 'ഈ', u: 'ഉ', U: 'ഊ' },
  virama: '്',
  finalBare: false,
  final: { n: 'ൻ', l: 'ൽ', r: 'ർ' },
}
function abugida(t0: Tok[], A: Abugida): string {
  const t = t0.map((x, i): Tok => {
    if (x.k !== 'v' || x.v !== 'a') return x
    const nx = t0[i + 1]
    const wordEnd = !nx || nx.k === 'sp'
    return A.allA || (A.longFinalA && wordEnd) ? { k: 'v', v: 'A' } : x
  })
  let s = ''
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    if (x.k === 'sp') s += ' '
    else if (x.k === 'hy') s += '-'
    else if (x.k === 'v') s += A.indep[x.v]
    else {
      const nx = t[i + 1]
      const wordStart = i === 0 || t[i - 1].k === 'sp' || t[i - 1].k === 'hy'
      if (x.v === "'" || x.v === '3') {
        // a glottal stop or «ع»: the vowel after it is written as its own letter
        if (nx?.k === 'v') (s += A.indep[nx.v]), i++
        continue
      }
      const base = (wordStart && A.pre?.(x.v, null)) || A.cons[x.v] || ''
      if (nx?.k === 'v') {
        s += base + A.sign[nx.v]
        i++
      } else {
        const wordEnd = !nx || nx.k === 'sp' || nx.k === 'hy'
        if (wordEnd && A.final?.[x.v]) s += A.final[x.v]
        else if (wordEnd && A.finalBare) s += base
        else s += base + A.virama
      }
    }
  }
  return s.replace(/ওয়্/g, 'ও')
}

// ——— Ethiopic (Amharic) ———
const ETH: Record<string, number> = {
  "'": 0x12a0, '3': 0x12d0, b: 0x1260, t: 0x1270, th: 0x1230, j: 0x1300, H: 0x1210, kh: 0x12b8, d: 0x12f0, dh: 0x12d8, r: 0x1228, z: 0x12d8, s: 0x1230,
  sh: 0x1238, S: 0x1338, D: 0x12f0, T: 0x1320, Z: 0x12d8, gh: 0x1308, f: 0x1348, q: 0x1240, k: 0x12a8, l: 0x1208, m: 0x1218, n: 0x1290, h: 0x1200, w: 0x12c8, y: 0x12e8,
}
// the orders: ä 0, u 1, i 2, a 3, e 4, ə (no vowel) 5, o 6
const ORDER: Record<string, number> = { a: 0, A: 3, i: 2, I: 2, u: 1, U: 1 }
function ethiopic(t: Tok[]): string {
  let s = ''
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    if (x.k === 'sp') s += ' '
    else if (x.k === 'hy') s += '-'
    else if (x.k === 'v') s += String.fromCodePoint(ETH["'"] + ORDER[x.v])
    else {
      const nx = t[i + 1]
      const base = ETH[x.v] ?? ETH["'"]
      if (nx?.k === 'v') (s += String.fromCodePoint(base + ORDER[nx.v])), i++
      else s += String.fromCodePoint(base + 5)
    }
  }
  return s
}

// ——— Japanese (katakana) ———
const KANA: Record<string, [string, string, string, string]> = {
  // [a, i, u, alone]
  '': ['ア', 'イ', 'ウ', ''],
  k: ['カ', 'キ', 'ク', 'ク'], q: ['カ', 'キ', 'ク', 'ク'], g: ['ガ', 'ギ', 'グ', 'グ'], gh: ['ガ', 'ギ', 'グ', 'グ'], kh: ['ハ', 'ヒ', 'フ', 'フ'],
  s: ['サ', 'シ', 'ス', 'ス'], S: ['サ', 'シ', 'ス', 'ス'], th: ['サ', 'シ', 'ス', 'ス'], z: ['ザ', 'ジ', 'ズ', 'ズ'], dh: ['ザ', 'ジ', 'ズ', 'ズ'], Z: ['ザ', 'ジ', 'ズ', 'ズ'],
  sh: ['シャ', 'シ', 'シュ', 'シュ'], j: ['ジャ', 'ジ', 'ジュ', 'ジュ'], t: ['タ', 'ティ', 'トゥ', 'ト'], T: ['タ', 'ティ', 'トゥ', 'ト'],
  d: ['ダ', 'ディ', 'ドゥ', 'ド'], D: ['ダ', 'ディ', 'ドゥ', 'ド'], n: ['ナ', 'ニ', 'ヌ', 'ン'], h: ['ハ', 'ヒ', 'フ', 'フ'], H: ['ハ', 'ヒ', 'フ', 'フ'],
  f: ['ファ', 'フィ', 'フ', 'フ'], b: ['バ', 'ビ', 'ブ', 'ブ'], m: ['マ', 'ミ', 'ム', 'ム'], y: ['ヤ', 'イ', 'ユ', 'イ'], r: ['ラ', 'リ', 'ル', 'ル'], l: ['ラ', 'リ', 'ル', 'ル'],
  w: ['ワ', 'ウィ', 'ウ', 'ウ'], "'": ['ア', 'イ', 'ウ', ''], '3': ['ア', 'イ', 'ウ', ''],
}
const VI: Record<string, number> = { a: 0, A: 0, i: 1, I: 1, u: 2, U: 2 }
function katakana(t: Tok[]): string {
  let s = ''
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    if (x.k === 'sp' || x.k === 'hy') s += '・'
    else if (x.k === 'v') s += KANA[''][VI[x.v]] + (x.v === x.v.toUpperCase() ? 'ー' : '')
    else {
      const nx = t[i + 1]
      const row = KANA[x.v] ?? KANA['']
      if (nx?.k === 'v') {
        s += row[VI[nx.v]] + (nx.v === nx.v.toUpperCase() ? 'ー' : '')
        i++
      } else if (nx?.k === 'c' && nx.v === x.v && x.v !== 'n' && row[3]) s += 'ッ'
      else s += row[3]
    }
  }
  return s
}

// ——— Thai ———
const TH_ON: Record<string, string> = {
  "'": 'อ', '3': 'อ', '': 'อ', b: 'บ', t: 'ต', th: 'ซ', j: 'จ', H: 'ฮ', kh: 'ค', d: 'ด', dh: 'ซ', r: 'ร', z: 'ซ', s: 'ซ', sh: 'ช', S: 'ซ', D: 'ด', T: 'ต', Z: 'ซ',
  gh: 'ฆ', f: 'ฟ', q: 'ก', k: 'ก', l: 'ล', m: 'ม', n: 'น', h: 'ฮ', w: 'ว', y: 'ย',
}
const TH_CODA: Record<string, string> = {
  b: 'บ', t: 'ต', th: 'ส', j: 'จ', H: 'ห์', kh: 'ค', d: 'ด', dh: 'ซ', r: 'ร', z: 'ซ', s: 'ส', sh: 'ช', S: 'ส', D: 'ด', T: 'ต', Z: 'ซ', gh: 'ฆ', f: 'ฟ', q: 'ก', k: 'ก',
  l: 'ล', m: 'ม', n: 'น', h: 'ห์', w: 'ว', y: 'ย', "'": '', '3': '',
}
function thai(t0: Tok[]): string {
  // a glottal stop or «ع» with no vowel of its own is not written
  const t = t0.filter((x, i) => !(x.k === 'c' && (x.v === "'" || x.v === '3') && t0[i + 1]?.k !== 'v'))
  let s = ''
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    if (x.k === 'sp' || x.k === 'hy') {
      s += x.k === 'sp' ? ' ' : '-'
      continue
    }
    let on = ''
    let v: string
    if (x.k === 'c') {
      const nx = t[i + 1]
      if (nx?.k !== 'v') {
        // a second final consonant: written with the silent mark, as Thai writes such loanwords; a doubled one once
        const prev = t[i - 1]
        if (!(prev?.k === 'c' && prev.v === x.v)) s += TH_CODA[x.v] ? TH_CODA[x.v].replace('์', '') + '์' : ''
        continue
      }
      on = TH_ON[x.v]
      v = (nx as { v: string }).v
      i++
    } else {
      on = 'อ'
      v = x.v
    }
    // a coda: the next consonant when another consonant or the word's end follows it
    const c1 = t[i + 1], c2 = t[i + 2]
    let coda = ''
    if (c1?.k === 'c' && (!c2 || c2.k !== 'v')) {
      coda = c1.v
      i++
    }
    const closedAfter = t[i + 1]?.k === 'c' && t[i + 2]?.k !== 'v'
    if (v === 'a' && coda === 'w' && !closedAfter) s += 'เ' + on + 'า'
    else if (v === 'a' && coda === 'y' && !closedAfter) s += 'ไ' + on
    else if (v === 'a') s += coda ? on + 'ั' + TH_CODA[coda] : on + 'ะ'
    else if (v === 'A') s += on + 'า' + (coda ? TH_CODA[coda] : '')
    else if (v === 'i') s += on + 'ิ' + (coda ? TH_CODA[coda] : '')
    else if (v === 'I') s += on + 'ี' + (coda ? TH_CODA[coda] : '')
    else if (v === 'u') s += on + 'ุ' + (coda ? TH_CODA[coda] : '')
    else s += on + 'ู' + (coda ? TH_CODA[coda] : '')
  }
  return s
}

const ARABIC_SCRIPT = new Set<Lang>(['ar', 'ur', 'fa', 'ps', 'ku'])
const CYRILLIC = new Set<Lang>(['ru', 'uz'])

/** The pronunciation of a vowelled Arabic name in `lang`'s letters; Arabic-script languages read the vowelled name. */
export function pronounce(voc: string, lang: Lang): string {
  if (!voc) return ''
  if (ARABIC_SCRIPT.has(lang)) return voc
  const t = sounds(voc)
  if (CYRILLIC.has(lang)) return cyrillic(t, lang)
  if (lang === 'hi') return abugida(t, HI)
  if (lang === 'bn') return abugida(t, BN)
  if (lang === 'ta') return abugida(t, TA)
  if (lang === 'ml') return abugida(t, ML)
  if (lang === 'am') return ethiopic(t)
  if (lang === 'ja') return katakana(t)
  if (lang === 'th') return thai(t)
  // the Latin alphabet, each language with its own spelling of the sounds it has (Chinese reads the Latin letters, as
  // pinyin does: it has no letters of its own)
  return latin(t, lang)
}
