// One rule set for every pronunciation the app spells (decision 410 question 3, Talal 1 Dec 02:37: «صلحها في كل شيء،
// يعني لا تخلي لغة متوقفة في نقطة معينة»): the Beautiful Names (scripts/names/pron.mjs, add-on 0072-add177 §3د), every
// dhikr by rule (scripts/mawaqif/say-auto.mjs, add-on 0072-add266: the adhkar, the mawaqif, the tasbih and its widget and
// Live Activity, the ayat of QuranBox, the Sky's rain lines), and the names of the stars, the constellations and the
// planets on «السماء» (web/src/v2/home/sky/pronounce.ts). Each spells one phonemic form in the reader's script, by one
// fixed scheme per script, so a sound is written the same way in every place.
//
// The phonemic form `ph`: DIN 31635 letters, consonants ʾ b t ṯ j ḥ ḫ d ḏ r z s š ṣ ḍ ṭ ẓ ʿ ġ f q k l m n h w y, vowels a i u
// and long ā ī ū, a doubled consonant for the shadda, «-» after the article and a space between words.
//
// What decision 410 fixed (the faults scripts/audit/pron-faults.mjs finds by reading each spelling back as its script's
// readers do; before → after in relay/w1/0072-review-queue/say410/):
//   - a consonant closing a syllable inside a word is written with no vowel in every script that has an inherent one: the
//     virama in Devanagari and the hasanta in Bengali for the Names too (they had it for the adhkar only), the phinthu
//     ( ฺ) in Thai for a closing letter Thai does not end a syllable with and the second of two (the thanthakhat silences
//     its letter: «มัช์ริก» was «mak-rik»); Tamil's pulli and Malayalam's virama and chillu already did;
//   - a doubled consonant before a word's last vowel was written once in Tamil, Malayalam and Thai («அல்லாஹும» for
//     allāhumma): it is written twice; Ge'ez writes it as the Amharic Hisn al-Muslim prints it («አልላሁምመ»), the sixth
//     order and then the syllable;
//   - Hindi reads a word's last bare consonant with no vowel, so a word's last short a is «ा» («अल्लाहुम्मा»), as
//     HadeethEnc's Hindi writes it («इलाहा»);
//   - the hamza and the ʿayn are written where the script's Muslim writing writes them: Russian ’ and ‘ (HadeethEnc's
//     Russian, Hisn al-Muslim's), Tamil's aytham (ஃ), Malayalam «അ്», Devanagari and Bengali at a word's end too, Uzbek ъ
//     at a word's end too;
//   - Bengali: a word's first y before its vowel «ইয়া», «ইউ» (it wrote a vowel sign on the vowel letter, «ইা»); a doubled w
//     before u keeps its first half («হাওউলি»);
//   - Thai: the lām of the Name is heavy after a and u («อัลลอฮุ», «สุบหานัลลอฮฺ»), light after i («บิลลาฮฺ»), as the Thai
//     Hisn al-Muslim prints it; the closing h with the phinthu («เราะหฺมาน»), as it prints it, but the Name Allah alone
//     as the app's Thai glossary writes it («อัลลอฮ์»).
// Pure: no file is read. Checked by worker/test/names-pron-0072-add177.test.ts, dhikr-say-0072-add266.test.ts and
// pron-faults-410.test.ts.

export const CONSONANTS = 'ʾbtṯjḥḫdḏrzsšṣḍṭẓʿġfqklmnhwy'
const VOWELS: Record<string, [V, boolean]> = { a: ['a', false], i: ['i', false], u: ['u', false], ā: ['a', true], ī: ['i', true], ū: ['u', true] }
type V = 'a' | 'i' | 'u'
export type Tok = { c: string; v?: undefined; long?: undefined } | { c?: undefined; v: V; long: boolean } | '-' | ' '

/** The form as tokens: { c } a consonant, { v, long } a vowel, '-' after an article, ' ' between words. */
export function tokens(ph: string): Tok[] {
  const out: Tok[] = []
  for (const ch of ph) {
    if (ch === '-' || ch === ' ') out.push(ch)
    else if (CONSONANTS.includes(ch)) out.push({ c: ch })
    else if (VOWELS[ch]) out.push({ v: VOWELS[ch][0], long: VOWELS[ch][1] })
    else throw new Error(`pron: «${ch}» in «${ph}» is not a phoneme`)
  }
  return out
}

export type Step =
  | { kind: 'sep'; sep: '-' | ' ' }
  | { kind: 'cv'; c: string; v: V; long: boolean; atStart: boolean; end: boolean; prev?: Step }
  | { kind: 'coda'; c: string; next: string | null; gem: boolean; end: boolean; atStart: boolean; prev?: Step }
  | { kind: 'v'; v: V; long: boolean; atStart: boolean; end: boolean; prev?: Step }

/** Walk the form syllable by syllable: `cv` a consonant then its vowel, `v` a vowel with no consonant before it (a word's
 *  first sound), `coda` a consonant with no vowel after it; `sep` the hyphen or the space. Each step knows the next token,
 *  the one before, and whether it starts or ends its word. */
export function walk(ph: string): Step[] {
  const t = tokens(ph)
  const steps: Step[] = []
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
      if (nx && typeof nx === 'object' && nx.v) {
        const end = i + 2 >= t.length || t[i + 2] === '-' || t[i + 2] === ' '
        steps.push({ kind: 'cv', c: x.c, v: nx.v, long: nx.long, atStart, end, prev })
        i++
      } else {
        const end = !nx || nx === '-' || nx === ' '
        const nc = nx && typeof nx === 'object' && nx.c ? nx.c : null
        steps.push({ kind: 'coda', c: x.c, next: nc, gem: nc === x.c, end, atStart, prev })
      }
    } else if (x.v) {
      const end = i + 1 >= t.length || t[i + 1] === '-' || t[i + 1] === ' '
      steps.push({ kind: 'v', v: x.v, long: x.long, atStart, end, prev })
    }
  }
  return steps
}

/** A doubled consonant that ends the word (its first half, the coda before the last coda): written once by the scripts
 *  that say so. */
const finalGem = (steps: Step[], i: number) => {
  const x = steps[i], nx = steps[i + 1]
  return x.kind === 'coda' && x.gem && nx?.kind === 'coda' && nx.end
}
const capFirst = (p: string) => p.replace(/^([‘’ʿʾ]?)(\p{L})/u, (_, a: string, b: string) => a + b.toUpperCase())

// ---------------------------------------------------------------------------------------------------------------------
// The schemes. Each takes the form and returns the spelling; the scripts are named by their ISO 15924 code.

/** Latin (en, id, ms, tr, fr, es, sw, ha, de, bs, so, yo, tl, vi, pt, it, az): the long vowels with a macron, ʿ for
 *  ʿayn, ʾ for a hamza inside a word (none at a word's start), th kh dh sh gh (t d s k with no vowel before h or ḥ apart,
 *  by a middle dot), and no dot under a letter (ḥ ṣ ḍ ṭ ẓ as h s d t z): the Islamic books' common style, read alike in
 *  every language written in Latin letters. Capitals at the
 *  start and after the article's hyphen: «Ar-Raḥmān» is written «Ar-Rahmān». */
const LATN: Record<string, string> = { ʾ: 'ʾ', b: 'b', t: 't', ṯ: 'th', j: 'j', ḥ: 'h', ḫ: 'kh', d: 'd', ḏ: 'dh', r: 'r', z: 'z', s: 's', š: 'sh', ṣ: 's', ḍ: 'd', ṭ: 't', ẓ: 'z', ʿ: 'ʿ', ġ: 'gh', f: 'f', q: 'q', k: 'k', l: 'l', m: 'm', n: 'n', h: 'h', w: 'w', y: 'y' }
const LATN_V: Record<V, [string, string]> = { a: ['a', 'ā'], i: ['i', 'ī'], u: ['u', 'ū'] }
export function latn(ph: string): string {
  let s = ''
  for (const x of walk(ph)) {
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += LATN_V[x.v][+x.long]
    else {
      const c = x.c === 'ʾ' && x.atStart ? '' : LATN[x.c]
      // t d s k before h or ḥ would read as the one letter th dh sh kh: a middle dot between them («Nat·h», «Ud·hī»)
      s += (/[tdsk]$/.test(s) && (x.c === 'h' || x.c === 'ḥ') && x.prev?.kind === 'coda' ? '·' : '') + (x.kind === 'cv' ? c + LATN_V[x.v][+x.long] : c)
    }
  }
  // Capitals: the first letter, and the first letter after the hyphen; ʿ and ʾ are not letters to capitalise.
  const cap = (w: string) => w.replace(/^([ʿʾ]?)(.)/u, (_, a: string, b: string) => a + b.toUpperCase())
  return s
    .split(' ')
    // an article after the first word stays small, assimilated or not («Mālik al-Mulk», «Al-Iklīl ash-Shamālī»)
    .map((w, i) => w.split('-').map((p, j, a) => (j > 0 || i === 0 || !(a.length > 1 || /^(al|wal|dhul)$/.test(p)) ? cap(p) : p)).join('-'))
    .join(' ')
}

/** Cyrillic (ru): the Russian Islamic books' style, «Ар-Рахман», «Аль-Хафиз»: no length mark, х for ḥ ḫ h, к for q, г for
 *  ġ, з for ḏ z ẓ, с for ṯ s ṣ, a soft sign after an l with no vowel («аль-», «мульк»), я and ю for ya and yu; ʿayn «‘» and
 *  a hamza inside a word «’», as HadeethEnc's Russian («‘аля кулли шай’ин») and Hisn al-Muslim's («а'узу») write them
 *  (decision 410). Uzbek has its own scheme (`cyrlUz`). */
const CYRL: Record<string, string> = { ʾ: '’', b: 'б', t: 'т', ṯ: 'с', j: 'дж', ḥ: 'х', ḫ: 'х', d: 'д', ḏ: 'з', r: 'р', z: 'з', s: 'с', š: 'ш', ṣ: 'с', ḍ: 'д', ṭ: 'т', ẓ: 'з', ʿ: '‘', ġ: 'г', f: 'ф', q: 'к', k: 'к', l: 'л', m: 'м', n: 'н', h: 'х', w: 'в', y: 'й' }
const CYRL_V: Record<V, string> = { a: 'а', i: 'и', u: 'у' }
export function cyrl(ph: string): string {
  let s = ''
  for (const x of walk(ph)) {
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += CYRL_V[x.v]
    else if (x.kind === 'cv') {
      if (x.c === 'ʾ' && x.atStart) s += CYRL_V[x.v]
      else s += x.c === 'y' ? { a: 'я', i: 'йи', u: 'ю' }[x.v] : CYRL[x.c] + CYRL_V[x.v]
    }
    // a doubled y or w at a word's end is written once («аль-Алий», «аль-Афув»)
    else if (x.end && (x.c === 'y' || x.c === 'w') && x.prev?.kind === 'coda' && x.prev.c === x.c) continue
    else s += x.c === 'l' && !x.gem ? 'ль' : CYRL[x.c]
  }
  return s
    .split(' ')
    .map((w, i) => w.split('-').map((p, j) => (j > 0 || i === 0 || !/^(аль|валь|зуль)$/.test(p) ? capFirst(p) : p)).join('-'))
    .join(' ')
}

/** Uzbek Cyrillic (uz): the Uzbek Islamic books' style, «Ар-Роҳман», «Ал-Қодир», «Ал-Ғаффор», «Аллоҳ» (the Uzbek
 *  glossary's own rendering): ҳ for ḥ and h, х for ḫ, қ for q, ғ for ġ, ж for j, о for the long ā, ий for ī, у for u and ū,
 *  ъ for ʿayn and for a hamza inside a word or at its end (none at a word's start; «Ал-Бориъ», decision 410), з for ḏ z ḍ
 *  ẓ, с for ṯ s ṣ, и, а as written, no soft sign («Ал-», not «Аль-»), я and ю for ya and yu. */
const CYRLUZ: Record<string, string> = { ʾ: 'ъ', b: 'б', t: 'т', ṯ: 'с', j: 'ж', ḥ: 'ҳ', ḫ: 'х', d: 'д', ḏ: 'з', r: 'р', z: 'з', s: 'с', š: 'ш', ṣ: 'с', ḍ: 'з', ṭ: 'т', ẓ: 'з', ʿ: 'ъ', ġ: 'ғ', f: 'ф', q: 'қ', k: 'к', l: 'л', m: 'м', n: 'н', h: 'ҳ', w: 'в', y: 'й' }
const CYRLUZ_V: Record<V, [string, string]> = { a: ['а', 'о'], i: ['и', 'ий'], u: ['у', 'у'] }
export function cyrlUz(ph: string): string {
  if (ph === 'allāh') return 'Аллоҳ'
  let s = ''
  for (const x of walk(ph)) {
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += CYRLUZ_V[x.v][+x.long]
    else if (x.kind === 'cv') {
      if (x.c === 'ʾ' || x.c === 'ʿ') s += (x.atStart ? '' : 'ъ') + CYRLUZ_V[x.v][+x.long]
      else if (x.c === 'y' && !x.long) s += { a: 'я', i: 'йи', u: 'ю' }[x.v]
      else s += CYRLUZ[x.c] + CYRLUZ_V[x.v][+x.long]
    }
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
 *  ज़ for ḏ z ḍ ẓ (as Urdu and Hindi say them), स for ṯ s ṣ, ह for ḥ h, त for t ṭ; the virama on every consonant with no
 *  vowel inside a word («मुक़्तदिर», «अस्तव्दिउ»), so no inherent a is read there; a consonant ending the word bare (Hindi
 *  reads it with no vowel) and so a word's last short a written «ा» («अल्लाहुम्मा»); a vowel after ʿayn or a hamza its own
 *  letter («मुतआल»), and ʿayn or a hamza with no vowel «अ» («मुअमिन», «समीअ»), as Hindi writes them. */
const DEVA: Record<string, string> = { b: 'ब', t: 'त', ṯ: 'स', j: 'ज', ḥ: 'ह', ḫ: 'ख़', d: 'द', ḏ: 'ज़', r: 'र', z: 'ज़', s: 'स', š: 'श', ṣ: 'स', ḍ: 'ज़', ṭ: 'त', ẓ: 'ज़', ġ: 'ग़', f: 'फ़', q: 'क़', k: 'क', l: 'ल', m: 'म', n: 'न', h: 'ह', w: 'व', y: 'य' }
const DEVA_IND: Record<V, [string, string]> = { a: ['अ', 'आ'], i: ['इ', 'ई'], u: ['उ', 'ऊ'] }
const DEVA_SIGN: Record<V, [string, string]> = { a: ['', 'ा'], i: ['ि', 'ी'], u: ['ु', 'ू'] }
export function deva(ph: string): string {
  let s = ''
  const steps = walk(ph)
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += DEVA_IND[x.v][+(x.long || (x.v === 'a' && x.end && !x.atStart))]
    else if (x.c === 'ʾ' || x.c === 'ʿ') s += x.kind === 'cv' ? DEVA_IND[x.v][+(x.long || (x.v === 'a' && x.end))] : 'अ'
    else if (x.kind === 'cv') s += DEVA[x.c] + DEVA_SIGN[x.v][+(x.long || (x.v === 'a' && x.end))]
    else s += DEVA[x.c] + (x.end ? '' : '्')
  }
  return s
}

/** Bengali (bn): the Bengali of Islamic books, «আর-রাহমান»: the short a written ā as they write it (া), so it is not
 *  read as the inherent «ô»; য for ḏ z ḍ ẓ, স for ṯ s ṣ, হ for ḥ h, খ for ḫ, গ for ġ, ক for q and k; w before a vowel
 *  «ওয়া», y after a consonant «য়», a word's first y «ইয়া», «ইউ»; the hasanta on every consonant with no vowel inside a
 *  word («জাব্বার», «মুকতাদির» → «মুক্তাদির»); ʿayn and a hamza with no vowel an apostrophe («আল-মু’মিন», «আস-সামী’»). */
const BENG: Record<string, string> = { b: 'ব', t: 'ত', ṯ: 'স', j: 'জ', ḥ: 'হ', ḫ: 'খ', d: 'দ', ḏ: 'য', r: 'র', z: 'য', s: 'স', š: 'শ', ṣ: 'স', ḍ: 'য', ṭ: 'ত', ẓ: 'য', ġ: 'গ', f: 'ফ', q: 'ক', k: 'ক', l: 'ল', m: 'ম', n: 'ন', h: 'হ' }
const BENG_IND: Record<V, [string, string]> = { a: ['আ', 'আ'], i: ['ই', 'ঈ'], u: ['উ', 'ঊ'] }
const BENG_SIGN: Record<V, [string, string]> = { a: ['া', 'া'], i: ['ি', 'ী'], u: ['ু', 'ূ'] }
const YA = '\u09AF\u09BC' // the ya with its nukta as NFC writes it (U+09DF is a composition exclusion)
export function beng(ph: string): string {
  let s = ''
  let lastV = ''
  const steps = walk(ph)
  // a word's final -iyy (الحي is -ayy, not this): the consonant's vowel is written as the long ী («আল-আলী», «আল-ওয়ালী»)
  const finalIyy = (i: number) => {
    const a = steps[i], b = steps[i + 1], c = steps[i + 2]
    return (a.kind === 'cv' || a.kind === 'v') && a.v === 'i' && !a.long && b?.kind === 'coda' && b.c === 'y' && b.gem && c?.kind === 'coda' && c.c === 'y' && c.end
  }
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'v' || x.kind === 'cv') lastV = x.v
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += BENG_IND[x.v][+x.long]
    // ʿayn and a hamza: a full vowel letter where a vowel follows; with none, an apostrophe (the books' «আল-আ’লা»,
    // «আল-মু’মিন»), at a word's end too
    else if (x.c === 'ʾ' || x.c === 'ʿ') s += x.kind === 'cv' ? BENG_IND[x.v][+x.long] : '’'
    else if (x.c === 'w') {
      if (x.kind === 'cv') {
        // a doubled w before its i: «ওয়্যি» («আল-মুসাওয়্যির»); w before a: «ওয়া»
        const doubled = x.prev?.kind === 'coda' && x.prev.c === 'w' && x.prev.gem
        if (x.v === 'a') s += 'ও' + YA + 'া'
        else if (x.v === 'i') s += doubled ? 'ও' + YA + '্য' + (finalIyy(i) || x.long ? 'ী' : 'ি') : 'ও' + YA + (finalIyy(i) || x.long ? 'ী' : 'ি')
        else s += x.long ? 'ঊ' : 'উ'
        if (x.v === 'i' && finalIyy(i)) i += 2
      }
      // a doubled w before a or i: «ওয়া» carries it («আওয়াল»); before u its first half «ও» («হাওউলি»); at a word's end,
      // said once («আফুউ»)
      else {
        const nx = steps[i + 1]
        const carried = x.gem && nx?.kind === 'cv' && nx.v !== 'u'
        if (!carried && !(x.end && x.prev?.kind === 'coda' && x.prev.c === 'w')) s += lastV === 'u' ? 'উ' : 'ও'
      }
    } else if (x.c === 'y') {
      if (x.kind === 'cv') {
        const iyy = finalIyy(i)
        // a word's first y: «ইয়া», «ইউ», «ই» (yi); after a sound, «য়» and its sign
        if (x.atStart) s += x.v === 'a' ? 'ই' + YA + 'া' : x.v === 'u' ? (x.long ? 'ইঊ' : 'ইউ') : x.long ? 'ঈ' : 'ই'
        else s += YA + (iyy ? 'ী' : BENG_SIGN[x.v][+x.long])
        if (iyy) i += 2
      } else if (!(x.end && x.prev?.kind === 'coda' && x.prev.c === 'y')) s += 'ই'
    } else if (x.kind === 'cv') {
      const iyy = finalIyy(i)
      s += BENG[x.c] + (iyy ? 'ী' : BENG_SIGN[x.v][+x.long])
      if (iyy) i += 2
    } else s += BENG[x.c] + (x.end ? '' : '্')
  }
  return s
}

/** Chinese characters (zh): the Arabic–Chinese table of names (the Xinhua style the Chinese Muslim books use): one
 *  character for each consonant and its vowel, one for a consonant with none, a closing n joined to its syllable
 *  where the table has one («曼», «敏»); the article «阿勒» (al-) or «阿» with the assimilated consonant («阿尔», «阿斯»),
 *  then «·»; «安拉» for Allah, as the app's Chinese glossary writes it. The script writes no length, no doubling and no
 *  hamza or ʿayn (its limit, scripts/audit/pron-faults.mjs LIMITS). */
const HANI_CV: Record<string, [string, string, string]> = {
  '': ['阿', '伊', '乌'], b: ['巴', '比', '布'], t: ['塔', '提', '图'], ṭ: ['塔', '提', '图'], ṯ: ['萨', '西', '苏'], s: ['萨', '西', '苏'], ṣ: ['萨', '西', '苏'],
  j: ['贾', '吉', '朱'], ḥ: ['哈', '希', '胡'], ḫ: ['哈', '希', '胡'], h: ['哈', '希', '胡'], d: ['达', '迪', '杜'], ḍ: ['达', '迪', '杜'], ḏ: ['扎', '齐', '祖'],
  z: ['扎', '齐', '祖'], ẓ: ['扎', '齐', '祖'], r: ['拉', '里', '鲁'], š: ['沙', '希', '舒'], ġ: ['加', '吉', '古'], f: ['法', '菲', '富'], q: ['卡', '基', '古'],
  k: ['卡', '基', '库'], l: ['拉', '利', '卢'], m: ['马', '米', '穆'], n: ['纳', '尼', '努'], w: ['瓦', '维', '乌'], y: ['亚', '伊', '尤'],
}
const HANI_CODA: Record<string, string> = { b: '卜', t: '特', ṭ: '特', ṯ: '斯', s: '斯', ṣ: '斯', j: '吉', ḥ: '赫', ḫ: '赫', h: '赫', d: '德', ḍ: '德', ḏ: '兹', z: '兹', ẓ: '兹', r: '尔', š: '什', ġ: '格', f: '夫', q: '格', k: '克', l: '勒', m: '姆', n: '恩', w: '乌', y: '伊', ʾ: '', ʿ: '' }
const HANI_N: Record<string, string> = { 'm.a': '曼', 'n.a': '南', 'b.i': '宾', 'ṭ.i': '廷', 't.i': '廷', 'm.i': '敏', 's.i': '辛', 'r.a': '兰', 'k.a': '坎', 'ḥ.a': '汉', 'l.a': '兰', 'd.i': '丁', '.a': '安' }
const VI: Record<V, number> = { a: 0, i: 1, u: 2 }
export function hani(ph: string): string {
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
const KANA_CV: Record<string, [string, string, string]> = {
  '': ['ア', 'イ', 'ウ'], b: ['バ', 'ビ', 'ブ'], t: ['タ', 'ティ', 'トゥ'], ṭ: ['タ', 'ティ', 'トゥ'], ṯ: ['サ', 'スィ', 'ス'], s: ['サ', 'スィ', 'ス'], ṣ: ['サ', 'スィ', 'ス'],
  j: ['ジャ', 'ジ', 'ジュ'], ḥ: ['ハ', 'ヒ', 'フ'], ḫ: ['ハ', 'ヒ', 'フ'], h: ['ハ', 'ヒ', 'フ'], d: ['ダ', 'ディ', 'ドゥ'], ḍ: ['ダ', 'ディ', 'ドゥ'], ḏ: ['ザ', 'ズィ', 'ズ'],
  z: ['ザ', 'ズィ', 'ズ'], ẓ: ['ザ', 'ズィ', 'ズ'], r: ['ラ', 'リ', 'ル'], l: ['ラ', 'リ', 'ル'], š: ['シャ', 'シ', 'シュ'], ġ: ['ガ', 'ギ', 'グ'], f: ['ファ', 'フィ', 'フ'],
  q: ['カ', 'キ', 'ク'], k: ['カ', 'キ', 'ク'], m: ['マ', 'ミ', 'ム'], n: ['ナ', 'ニ', 'ヌ'], w: ['ワ', 'ウィ', 'ウ'], y: ['ヤ', 'イ', 'ユ'],
}
const KANA_CODA: Record<string, string> = { b: 'ブ', t: 'ト', ṭ: 'ト', ṯ: 'ス', s: 'ス', ṣ: 'ス', j: 'ジュ', ḥ: 'フ', ḫ: 'フ', h: 'フ', d: 'ド', ḍ: 'ド', ḏ: 'ズ', z: 'ズ', ẓ: 'ズ', r: 'ル', l: 'ル', š: 'シュ', ġ: 'グ', f: 'フ', q: 'ク', k: 'ク', m: 'ム', n: 'ン', w: 'ウ', y: 'イ', ʾ: '', ʿ: '' }
export function kana(ph: string): string {
  if (ph === 'allāh') return 'アッラー'
  const steps = walk(ph)
  let s = ''
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += '・'
    else if (x.kind === 'coda') {
      const nx = steps[i + 1]
      const art = nx?.kind === 'sep' && nx.sep === '-'
      if (art && x.c !== 'l') s += 'ッ' // the assimilated article: «アッ・»
      else if (art) s += 'ル'
      // a doubled hamza or ʿayn: Japanese writes neither (its limit), so no «ッ» before the vowel kana
      else if (x.gem) s += x.c === 'n' || x.c === 'm' ? 'ン' : x.c === 'w' ? 'ウ' : x.c === 'y' ? 'イ' : x.c === 'ʿ' || x.c === 'ʾ' ? '' : 'ッ'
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

/** Thai (th): the Thai Muslim writing of Arabic, as the Thai Quran translations and Hisn al-Muslim's Thai edition write
 *  it («อัร-เราะหฺมาน», «อัศ-เศาะมัด», «อัล-ก็อดีร», «อัล-คอลิก», «อัล-ฆ็อฟฟาร», «อัล-มุอ์มิน», «อัส-สะมีอฺ», «อัล-อะอฺลา»): the letters
 *  Thai Muslims give the Arabic sounds (ษ ṯ, ญ j, ห ḥ, ค ḫ, ซ ḏ z ẓ, ศ ṣ, ฎ ḍ, ฏ ṭ, อ ʿ and the hamza, ฆ ġ, ก q k, ฮ h); the
 *  vowel after r, ṣ ḍ ṭ ẓ is «เ-าะ» for a, «-็อ» when the syllable is closed, after q ḫ ġ «-็อ», and the long ā after them
 *  «อ»; ʿayn closing a syllable «อฺ» and a hamza «อ์»; a closing letter Thai ends a syllable with (บ ด ต ก ม น ว ย ร ล,
 *  and ซ ฟ ส ษ ฏ ฎ, which it sounds there) bare, any other (ห ฮ ช ญ ค ฆ), and the second of two, with the phinthu ( ฺ, «มุลกฺ», «วิตรฺ», «เราะหฺมาน»), so it is said with no vowel
 *  and not silenced (decision 410: the thanthakhat silences its letter); the article's consonant bare before its hyphen;
 *  a doubled consonant written twice («ฆ็อฟฟาร», «อัลลอฮุมมะ»), once at a word's end; the lām of the Name heavy after a and
 *  u («อัลลอฮุ», «สุบหานัลลอฮฺ») and light after i («บิลลาฮฺ»), as Hisn al-Muslim's Thai prints it; «อัลลอฮ์» for the Name
 *  alone, as the app's Thai glossary writes it. */
const THAI: Record<string, string> = { ʾ: 'อ', b: 'บ', t: 'ต', ṯ: 'ษ', j: 'ญ', ḥ: 'ห', ḫ: 'ค', d: 'ด', ḏ: 'ซ', r: 'ร', z: 'ซ', s: 'ส', š: 'ช', ṣ: 'ศ', ḍ: 'ฎ', ṭ: 'ฏ', ẓ: 'ซ', ʿ: 'อ', ġ: 'ฆ', f: 'ฟ', q: 'ก', k: 'ก', l: 'ล', m: 'ม', n: 'น', h: 'ฮ', w: 'ว', y: 'ย' }
const THAI_FINAL_OK = new Set(['บ', 'ด', 'ต', 'ก', 'ม', 'น', 'ว', 'ย', 'ร', 'ล'])
// Letters a Thai reader sounds at a syllable's end as they stand (the reviewed Names, «อัล-อะซีซ»; the Thai Hisn
// al-Muslim's «บิสมิลลาฮฺ»): bare after their vowel too
const THAI_FINAL_BARE = new Set(['ซ', 'ฟ', 'ส', 'ษ', 'ฏ', 'ฎ'])
const THAI_HEAVY_A = new Set([...'rṣḍṭẓ']) // short a: «เ-าะ»
const THAI_HEAVY_O = new Set([...'qḫġ']) // short a: «-็อ»
const PHINTHU = 'ฺ'
export function thai(ph: string): string {
  if (ph === 'allāh') return 'อัลลอฮ์'
  const steps = walk(ph)
  let s = ''
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += x.sep === ' ' ? ' ' : '-'
    else if (x.kind === 'coda') {
      const nx = steps[i + 1]
      if (finalGem(steps, i)) continue // a doubled consonant at a word's end, once
      if (x.c === 'ʿ') s += 'อ' + PHINTHU
      else if (x.c === 'ʾ') s += 'อ์'
      else {
        const l = THAI[x.c]
        // after its vowel (a doubled one that ends the word is written once: after the vowel before it)
        const p = x.prev?.kind === 'coda' && x.prev.c === x.c && x.end ? x.prev.prev : x.prev
        const afterVowel = p?.kind === 'cv' || p?.kind === 'v'
        // before the hyphen (the article's consonant), the first half of a doubled consonant, and a letter Thai closes a
        // syllable with right after its vowel: bare; any other with the phinthu
        const bare = (nx?.kind === 'sep' && nx.sep === '-') || (x.gem && nx?.kind === 'cv') || (afterVowel && (THAI_FINAL_OK.has(l) || THAI_FINAL_BARE.has(l)))
        s += bare ? l : l + PHINTHU
      }
    } else {
      // the lām of the Name: heavy after a and u, light after i (its long ā «อ» or «า»)
      const name = x.kind === 'cv' && x.c === 'l' && x.v === 'a' && x.long && x.prev?.kind === 'coda' && x.prev.c === 'l' && x.prev.gem && (steps[i + 1] as { c?: string } | undefined)?.c === 'h'
      const before = name ? steps[i - 2] : undefined
      const heavyName = name && (before?.kind === 'cv' || before?.kind === 'v') && (before.v === 'a' || before.v === 'u')
      const c = x.kind === 'v' ? 'อ' : THAI[x.c]
      const nx = steps[i + 1]
      const closed = nx?.kind === 'coda'
      const glottal = closed && (nx.c === 'ʿ' || nx.c === 'ʾ')
      if (heavyName) s += c + 'อ'
      else if (x.v === 'a' && !x.long && nx?.kind === 'coda' && nx.c === 'w') {
        // the diphthong aw is «เ-า» («เมาลา», «เอาวัล»); the w is not written again, and a doubled w keeps its second half
        s += 'เ' + c + 'า'
        i++
      } else if (x.v === 'a') {
        if (x.kind === 'cv' && THAI_HEAVY_A.has(x.c) && !x.long) s += closed && !glottal && nx.c !== 'ḥ' && nx.c !== 'h' ? c + '็อ' : 'เ' + c + 'าะ' // before a closing h the syllable stays open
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
 *  ன for n inside or at the end of a word, ந at its start; ʿayn or a hamza with no vowel the aytham («அல்-முஃமின்»,
 *  «அல்-அஃலா», as Tamil Muslim books write them), but before ப, where ஃப would be f, nothing. A doubled consonant is
 *  written twice («அல்லாஹும்ம»), at a word's end once («அல்-ஹய்», «அல்-பர்»); ḫ is ஹ («அல்-ஹபீர்», so it is not read as the
 *  kaf's «கபீர்»); ḏ is த («துல்-ஜலாலி»), as Tamil Muslims write it. */
const TAML: Record<string, string> = { b: 'ப', t: 'த', ṯ: 'ஸ', j: 'ஜ', ḥ: 'ஹ', ḫ: 'ஹ', d: 'த', ḏ: 'த', r: 'ர', z: 'ஸ', s: 'ஸ', š: 'ஷ', ṣ: 'ஸ', ḍ: 'த', ṭ: 'த', ẓ: 'ஸ', ġ: 'க', f: 'ஃப', q: 'க', k: 'க', l: 'ல', m: 'ம', n: 'ன', h: 'ஹ', w: 'வ', y: 'ய' }
const TAML_IND: Record<V, [string, string]> = { a: ['அ', 'ஆ'], i: ['இ', 'ஈ'], u: ['உ', 'ஊ'] }
const TAML_SIGN: Record<V, [string, string]> = { a: ['', 'ா'], i: ['ி', 'ீ'], u: ['ு', 'ூ'] }
export function taml(ph: string): string {
  let s = ''
  const steps = walk(ph)
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += x.sep
    // a doubled consonant that ends the word is written once
    else if (finalGem(steps, i)) continue
    else if (x.kind === 'v') s += TAML_IND[x.v][+x.long]
    else if (x.c === 'ʾ' || x.c === 'ʿ') s += x.kind === 'cv' ? TAML_IND[x.v][+x.long] : x.next === 'b' ? '' : 'ஃ'
    else {
      const c = x.c === 'n' && x.atStart ? 'ந' : TAML[x.c]
      s += x.kind === 'cv' ? c + TAML_SIGN[x.v][+x.long] : c + '்'
    }
  }
  return s
}

/** Malayalam (ml): the Malayalam Muslim writing, «അർ-റഹ്മാൻ»: റ for r, ള for ḍ ẓ, ഖ for ḫ q, സ for ṯ s ṣ z, ദ for
 *  d ḏ, ഫ for f, ഗ for ġ; the chillu letters for n, r, l with no vowel (ൻ ർ ൽ) and the virama for any other; ʿayn or a
 *  hamza with no vowel «അ്» («മുഅ്മിൻ», as Malayalam Muslim books write it). A doubled consonant is written twice
 *  («അല്ലാഹുമ്മ»), at a word's end once («അൽ-ബർ»). */
const MLYM: Record<string, string> = { b: 'ബ', t: 'ത', ṯ: 'സ', j: 'ജ', ḥ: 'ഹ', ḫ: 'ഖ', d: 'ദ', ḏ: 'ദ', r: 'റ', z: 'സ', s: 'സ', š: 'ശ', ṣ: 'സ', ḍ: 'ള', ṭ: 'ത', ẓ: 'ള', ġ: 'ഗ', f: 'ഫ', q: 'ഖ', k: 'ക', l: 'ല', m: 'മ', n: 'ന', h: 'ഹ', w: 'വ', y: 'യ' }
const MLYM_IND: Record<V, [string, string]> = { a: ['അ', 'ആ'], i: ['ഇ', 'ഈ'], u: ['ഉ', 'ഊ'] }
const MLYM_SIGN: Record<V, [string, string]> = { a: ['', 'ാ'], i: ['ി', 'ീ'], u: ['ു', 'ൂ'] }
const MLYM_CHILLU: Record<string, string> = { n: 'ൻ', r: 'ർ', l: 'ൽ' }
export function mlym(ph: string): string {
  let s = ''
  const steps = walk(ph)
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += x.sep
    // a doubled consonant that ends the word is written once («അൽ-ബർ»)
    else if (finalGem(steps, i)) continue
    else if (x.kind === 'v') s += MLYM_IND[x.v][+x.long]
    else if (x.c === 'ʾ' || x.c === 'ʿ') s += x.kind === 'cv' ? MLYM_IND[x.v][+x.long] : 'അ്'
    else if (x.kind === 'cv') s += MLYM[x.c] + MLYM_SIGN[x.v][+x.long]
    // a final m with the anusvara («സലാം»), n r l with no vowel by their chillu letters (not the first half of a
    // doubled one), any other with the virama
    else s += x.c === 'm' && x.end ? 'ം' : !x.gem && MLYM_CHILLU[x.c] ? MLYM_CHILLU[x.c] : MLYM[x.c] + '്'
  }
  return s
}

/** Ge'ez (am): the Ethiopian Muslim writing, «አር-ረሕማን»: a consonant and its vowel as one syllable of its row, the
 *  first order for a, the fourth for ā, the third for i ī, the second for u ū, the sixth for no vowel; ሐ for ḥ, ኸ for
 *  ḫ, ዐ for ʿayn, አ for a hamza or a word's first vowel, ጸ ṣ, ጠ ṭ, ቀ q, ዘ for ḏ z ẓ, ሰ for ṯ s, ደ for d ḍ, ገ for ġ; a
 *  doubled consonant written as the Amharic Hisn al-Muslim prints it, the sixth order then the syllable («አልላሁምመ»,
 *  «አል-ጀብባር»), once at a word's end; «አላህ» for the Name alone, as the app's Amharic glossary writes it. */
const ETHI: Record<string, string> = {
  ʾ: 'አኡኢኣኤእኦ', ʿ: 'ዐዑዒዓዔዕዖ', b: 'በቡቢባቤብቦ', t: 'ተቱቲታቴትቶ', ṯ: 'ሰሱሲሳሴስሶ', j: 'ጀጁጂጃጄጅጆ', ḥ: 'ሐሑሒሓሔሕሖ', ḫ: 'ኸኹኺኻኼኽኾ', d: 'ደዱዲዳዴድዶ',
  ḏ: 'ዘዙዚዛዜዝዞ', r: 'ረሩሪራሬርሮ', z: 'ዘዙዚዛዜዝዞ', s: 'ሰሱሲሳሴስሶ', š: 'ሸሹሺሻሼሽሾ', ṣ: 'ጸጹጺጻጼጽጾ', ḍ: 'ደዱዲዳዴድዶ', ṭ: 'ጠጡጢጣጤጥጦ', ẓ: 'ዘዙዚዛዜዝዞ',
  ġ: 'ገጉጊጋጌግጎ', f: 'ፈፉፊፋፌፍፎ', q: 'ቀቁቂቃቄቅቆ', k: 'ከኩኪካኬክኮ', l: 'ለሉሊላሌልሎ', m: 'መሙሚማሜምሞ', n: 'ነኑኒናኔንኖ', h: 'ሀሁሂሃሄህሆ', w: 'ወዉዊዋዌውዎ',
  y: 'የዩዪያዬይዮ',
}
const ETHI_ORDER = (v: V, long: boolean) => (v === 'a' ? (long ? 3 : 0) : v === 'i' ? 2 : 1)
export function ethi(ph: string): string {
  if (ph === 'allāh') return 'አላህ' // the Name alone as the app's Amharic glossary writes it
  let s = ''
  const steps = walk(ph)
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i]
    if (x.kind === 'sep') s += x.sep
    else if (x.kind === 'v') s += [...ETHI.ʾ][ETHI_ORDER(x.v, x.long)]
    else if (x.kind === 'cv') s += [...ETHI[x.c]][ETHI_ORDER(x.v, x.long)]
    else if (!finalGem(steps, i)) s += [...ETHI[x.c]][5]
  }
  return s
}

/** The script each language reads, and its scheme. Arabic script (ur fa ps ku): the vowelled Arabic itself. Written by
 *  script (codes, not words: a table keyed by language would read as interface text to scripts/i18n/inventory.mjs). */
const BY_SCRIPT: [string, string[]][] = [
  ['Latn', ['en', 'id', 'ms', 'tr', 'fr', 'es', 'sw', 'ha', 'de', 'bs', 'so', 'yo', 'tl', 'vi', 'pt', 'it', 'az']],
  ['Cyrl', ['ru']],
  ['CyrlUz', ['uz']],
  ['Deva', ['hi']],
  ['Beng', ['bn']],
  ['Arab', ['ur', 'fa', 'ps', 'ku']],
  ['Hani', ['zh']],
  ['Kana', ['ja']],
  ['Thai', ['th']],
  ['Taml', ['ta']],
  ['Mlym', ['ml']],
  ['Ethi', ['am']],
]
export const SCRIPT_OF: Record<string, string> = Object.fromEntries(BY_SCRIPT.flatMap(([sc, ls]) => ls.map((l) => [l, sc])))
export const SCHEMES: Record<string, (ph: string) => string> = { Latn: latn, Cyrl: cyrl, CyrlUz: cyrlUz, Deva: deva, Beng: beng, Hani: hani, Kana: kana, Thai: thai, Taml: taml, Mlym: mlym, Ethi: ethi }
