#!/usr/bin/env node
// Decision 177: the gap in check.mjs. Six or more consecutive words of the Muyassar's Arabic that are the wording of the ayah it
// explains, or of the four ayat before and after it, are ayah wording: quoted, never translated (CLAUDE.md §1, fixed point 3). The
// checker saw such a run only when a row declared it (partialQuotesOf), the decision-156 scan leaves the explained ayat's own words
// out on purpose, and the four-word rule catches only Arabic bytes copied into the translation. That is how ha 34:1
// «ما في السموات وما في الأرض» and ms 3:109 passed.
//
//   node scripts/translate/muyassar-own-scan.mjs [--json <file>] [lang …]
//
// A run is found with the checker's own ayahWordsOf (its folds: «السموات»/«السماوات», the open taa, the tanween alif …). It is covered
// when the row declares it: a humanQuotes `ar` (with its `edge`, as decision 163 reads it), a partialQuotes span (the transliteration
// spans of a Latin-script row are these), a braced quote of the Muyassar, hadithQuotes or hadithExceptions, or the Arabic bytes kept in
// the translation. Decision 173: a particle («قد», «إن», «إلا», «و»/«ف» on a particle, «ثم» …) in the sixth place, which opens a clause of the Muyassar's
// own, does not make a run of five words one. Decision 101: an interjection between dashes does not cut a run (a second reading without it).
// Decision 115: a formula of glorifying or blessing between the ayah's words does not cut it either. A full stop cuts a run only at an
// ayah's end, never inside one ayah (decisions 101 and 106; see wordingRuns). Blind spot: a humanQuotes
// entry with no `ar` covers its whole ayah (decision 163 legacy). The scan only reports: check.mjs --muyassar shows each run as a warning.
//
// Decision 201 (b) closed five gaps (each run says which in `why`): the Muyassar's dropped or added opening «و»/«ف» (de 2:76 «إذا لقوا …»,
// 2:61 «فقلتم: يا موسى …»; the matcher's index now finds the word without it), one or two words it inserts between two words that stand next
// to each other in one ayah (decisions 198 (b), 200 (a), 201 (c), 203 (b); counted by the ayah words only), an undashed vocative there
// («أيها الناس», decision 196), the ayat of the whole sura, not four on each side (decision 196), and a pronoun it restores on the ayah's word
// («تعبده» for «تعبد», decision 203 (a)). What an insertion may not be: a particle or preposition (decision 115), a relative noun (202 (c)), a
// word across a stop or an ayah's end, or a word at a run's edge (200 (b)). More than one in three ayah words was a cut too, until decision 210.
//
// Decision 206: (a) «ألا» and «أفلا» that open a clause of the Muyassar's own (its verb and object) drop from a run's last word, as decision 184's
// particles do (26:124 «إذ قال لهم أخوهم هود: ألا تخشون …» is five words). (b) A whole ayah of three words or more (MIN_WHOLE) that the
// Muyassar restates is reported though it is under six (26:138 «وما نحن بمعذبين», 26:218, 26:226): read in the explained ayat and the four on
// each side, with up to two inserted words (MAX_INSERTED, the same insertion rules), and its edges read as a run's (decisions 182, 184, 206 (a)).
// Its `why` says 'whole'. Decision 207 (a): a preposition joined to its noun («بالله ورسوله», «للناس», «بهذا», pt 27:15) between two
// words next to each other in the ayah is an inserted word like any other (at most two, the structure unchanged); at a run's edge it is the
// Muyassar's own and the run ends before it (decisions 115, 200 (b)). A bare preposition, alone or with its pronoun («لهم», «به»), still cuts.
//
// Decision 210: past INSERT_RATIO (more than one inserted word for three ayah words) the insertions no longer cut a run; each is still at most
// two words that leave the structure unchanged, and the run is reported whole with `why` 'chain', a warning the reviewer judges (de 3:179
// «وإن تؤمنوا [إيمانا صادقا] وتتقوا [ربكم بطاعته] فلكم أجر عظيم»). A «و» the Muyassar writes for the ayah's «ف», or «ف» for its «و», at a
// word's start does not cut a run either, at its first word or inside it (de 4:3 «وانكحوا ما طاب لكم من النساء»): `why` 'waw-fa'.
// Decision 212: (a) a bare adverb with its pronoun («لديهم», «معه») cuts as a preposition with its pronoun does («لهم», decision 115);
// (c) «ما أنا» opening the Muyassar's clause drops from a run's last words as «ونحن» does (decision 184).
// Decision 214: (a) a preposition with its pronoun that completes the inserted word before it («بقوم [خير منهم] يحبهم», 5:54; «حجة [يعتذرون
// بها] بعد», 4:165) is part of that insertion and does not cut; one the Muyassar inserts alone, or first, still does (decision 115). (b) The
// interrogative hamza the Muyassar moves off the ayah's «أولو», «أولم», «أفلا» («أيقولون ذلك ولو كان آباؤهم …», 5:104) folds as «و»/«ف» do
// (201 (b)), anywhere in a run: `why` 'hamza'. (c), with decision 218 (a): the ayah's word whose attached pronoun the Muyassar replaces by the
// noun it names, one or two words («تحت[ها] [قصورها]», 5:12; «في[ها] [بيوت الآخرين]», 24:28), keeps the run whole: `why` 'referent'; a longer
// phrase, a relative clause (24:20 «على[كم] [من وقع في حديث الإفك]»), or no noun at all still cut. (d) Inserted words may end at a full stop
// where the ayah itself pauses (its «ۚ», «ۖ» …), so an interjection, two inserted words and a sentence edge together no longer hide a run
// (5:100 «ولو أعجبك -أيها الإنسان- كثرة الخبيث وعدد أهله. فاتقوا الله»); elsewhere a stop still cuts them.
// Decision 223: (a) a whole ayah the Muyassar restates in another order, every word of it there with at most one moved word and the spelling
// «وإننا» for «وإنا» (23:95 «وإننا لقادرون على أن نريك ما نعدهم»), is reported as a whole ayah: `why` 'whole' and 'reordered'. (b) A «و»
// (not «ف») the Muyassar adds on the ayah's word after an inserted word folds as at a run's start (23:103 «الذين [خابوا] وخسروا»): `why` 'conj-after'.
// And (5:115) «فمن»/«ومن», conditional or relative, opening the Muyassar's clause drops from a run's last edge (decision 184).
// Decision 224: (a) a run is covered only when every ayah word of it is declared: the rest is reported however short (decision 106), with
// `why` 'partial', save one or two words past a stop when the other side reaches six (decision 71), and (decision 232) one word that is a
// speech verb bringing in the quote or a bare particle at the run's edge ('partial-exempt', kept apart in `exempt`); an edge the row declares stays (6:62
// «إلى الله مولاهم الحق. ألا له»). (b) «تعلموه» for «تعلموا» ('pronoun'); a joined preposition whose pronoun the Muyassar names by its noun
// (6:110 «ب[ه→آيات] القرآن»: 'referent', the noun's complement may stand before the inserted words); «و» the Muyassar adds where the ayah
// pauses (6:85 «وإلياس ۖ وكل [هؤلاء الأنبياء] من الصالحين»: 'conj-pause'); a dashed interjection of any length (6:89). (c) A gloss «أي: …»
// of one or two words between two adjacent ayah words does not cut (6:59 «مفاتح الغيب أي: خزائن الغيب، لا يعلمها»): 'gloss'.
// Decision 229: (a) the ayah's pronoun moved to «ال» or back (23:64 «أخذنا [المترفين] [وأهل البطر منهم] [بعذابنا] إذا هم» for «أخذنا مترفيهم
// بالعذاب إذا هم»): 'moved', and «منهم» carrying the moved pronoun is not counted in the gap; (b) a naming word («الله» after «قال») is
// transparent before the two-word limit (23:40 «وقال [الله مجيبًا لدعوته]: عمّا قليل ليصبحنّ نادمين», a whole ayah): 'naming'.
// Decision 234 (a): the change of person in reported speech (7:50 «أن يفيضوا عليهم … رزقهم الله» for «أن أفيضوا علينا … رزقكم الله»: 'person',
// decisions 114 and 162); the question hamza the Muyassar adds (7:113 «أئن لنا» for «إن لنا»: 'hamza'); and a new command or statement of the
// Muyassar's («فاحذروهم», 7:27) ending at the ayah's pause cuts, as decision 222 (b) reads 214 (d). Decision 237: (b) any one naming word
// («محمد», a prophet's name, «هارون» after «قال»; 22:77, 7:150) is transparent as «الله» is; (c) a list the Muyassar separates by commas goes on
// across the ayat (22:42–44), and a full stop is decision 180's. Decisions 238 (d) and 242 (b): «أن لا» in two words for the ayah's «ألا» is
// declared by a quote of «ألا» (6:151, 19:24); the Muyassar's words that another ayah says, quoted from that ayah (35:11 «ثم جعل نسله من …» of
// 32:8) or from its own within two changed words (9:55 «أن يعذبهم» of 9:85), are declared; «فهل» opening the Muyassar's question drops from a
// run's last edge (35:43). Decision 240: (a) a change of agreement in the verb itself (21:74 «كان يعمل» for «كانت تعمل»: 'agree'); (b) a part
// of six words or more in another order, one word moved (21:60 «سمعنا فتى يقال له إبراهيم، يذكر [الأصنام]»), is reported: 'reordered'.
// Decision 241: (c) a preposition with its pronoun the Muyassar adds cuts wherever it stands (decisions 115, 212 (a)); one of the ayah's wording
// stays in the run (214 (a)); (d) a one-word noun between a joined preposition and its object (8:52 «ب[سبب] ذنوبهم», 200 (a)): 'split';
// «كأنهم» for «كأنما» (8:6): 'kaanna'; and a preposition with its pronoun («إليك», 7:156) drops from the leading edge (decision 184).
// Decision 244 (b): a bare preposition with its noun («في صلاتكم», 22:77; «في البحر», 8:54; «من الماء», 7:160) is two inserted words
// ('prep-noun'), and so is «لا» with the verb that describes («قوي [لا يقهر]», 8:52: 'neg'); «أمي» for «أم» (7:150: 'my'); «إني» for «أني»
// (8:9: 'hamza-seat'); and a run may start on a verb in another person («فأهلكهم» for «فأهلكناهم», 8:54). (c) A noun whose «ة» stands as «ت»
// before a pronoun is no verb in another agreement («دعوتهم» for «دعواهم», 21:15; «ولزوجتك», 20:117). Decision 245 (b): one or two names
// for the ayah's demonstrative («موسى وهارون» for «هذان», 20:63: 'naming-sub'); the emphatic lām and nūn («ساحران» for «لساحران», «لهو الحق»
// for «للحق», «فإن يأتكم» for «فإما يأتينكم», 20:123: 'emphatic'); a verb of saying in another person («قال» for «قلنا», 20:68: 'say'), and
// «فإن» after inserted words for the ayah's «إن» there ('conj-after'). Decision 247: (a) the «و» the Muyassar moves to the verb it restores
// or the noun it inserts («[وجعل] القمر» for «والقمر», 10:5; «[وقبيلة] عاد», 9:70: 'conj-moved'), and a particle at a run's end before the
// restored verb stays («ولا [يؤمنون]», 9:29); a joined letter swapped («بآخر» for «وآخر», 9:102: 'swap'); an ayah word the Muyassar drops
// between two words cuts (9:111: two runs that touch are one only where their ayah words are next to each other); (b) the German batch 51
// shapes: a change of tense (9:18 «يؤمنون … ويقيمون … ويؤتون» for «آمن … وأقام … وآتى», 9:96 «رضيتم» for «ترضوا»: 'tense'), «ك[إيمان] من»
// for «كمن» (9:19: 'split'), «ففي [هذا المسجد]» for «فيه» (9:108: 'referent'), «[وقبيلة]» in a list (9:70). Decision 249 (a): each word
// of a run takes the ayah word of the nearest ayah that reads it (2:149 «لهو الحق [الثابت] من ربك» is its own «للحق من ربك», not 2:144's
// «الحق من ربهم»). Decision 252 (c): the ayah's «ممن», «مما», «عمن» are read as two words («من من», «من ما», «عن من»), so that 19:58 «ومن
// [ذرية] من حملنا» is its «وممن حملنا» ('split-mimman'; the Muyassar's one word still stands for the two, and the second counts no word),
// and the future «س» is set aside before an imperfect («فسيعلم» for 19:75 «فسيعلمون»). Each rule has a name in SCAN_OFF, for measuring
// what it brings.
import fs from 'node:fs'
import { arWords, ayahWordsOf, foldWord, MUYASSAR_LANGS } from './check.mjs'
import { wordsOf, BREAK, BLESSING, GLORY, keptIn } from './muyassar-hadith-scan.mjs'
import { humanQuoteSpans, quotedRun, EDGE_PARTICLE, loadQuran, rowsOf, withoutInterjections, windowEdits, WINDOW_EDITS, SCAN_OFF } from './muyassar-quran-scan.mjs'
import { P } from './sources.mjs'

export const MIN_OWN_RUN = 6
/** A rule of the later decisions is on unless a measurement turns it off by name (SCAN_OFF). */
const on = (rule) => !SCAN_OFF.has(rule)
export const OWN_RADIUS = 4
/** A stretch of a declared span this long, found in a run, covers those words (a declaration of part of a longer run). */
const MIN_STRETCH = 3
/** ayahWordsOf wants a strict part of the ayah: a run that is a whole short ayah is read against it with a word added. */
const SENTINEL = 'ظظظظظظ'

/** The ayat of `id`'s sura around the explained ones (the ayah, or the ayat of its sura that share its Muyassar text), up to `radius` before
 *  and after them: [{ aya, text, d }], d = 0 for the explained ones, else the distance from them. q: { ayahText(ref), muyassar?: Map }.
 *  Decision 196: the scan reads the whole sura (radius Infinity); the four on each side (OWN_RADIUS) are what it read before, and a run found
 *  only farther away is labelled so. */
export function neighbourhood(id, q, radius = OWN_RADIUS) {
  const m = /^quran:(\d+):(\d+)$/.exec(id)
  if (!m) return []
  const sura = Number(m[1])
  const aya = Number(m[2])
  const mine = q.muyassar?.get(id)
  const same = (k) => k === aya || (q.muyassar && mine != null && q.muyassar.get(`quran:${sura}:${k}`) === mine)
  let lo = aya
  let hi = aya
  while (same(lo - 1)) lo--
  while (same(hi + 1)) hi++
  const out = []
  for (let k = Math.max(1, lo - radius); k <= hi + radius; k++) {
    const text = q.ayahText(`${sura}:${k}`)
    if (text) out.push({ aya: k, text, d: k < lo ? lo - k : k > hi ? k - hi : 0 })
    else if (k > hi) break
  }
  return out
}

const FORMULA = '\u0001'
/** The Muyassar's words, and the places of its full stops («.», «؟», «!» before a space or the end): { ws, raw, stops }. ws: the words as
 *  wordsOf gives them (folded); raw: the same words unfolded (the open taa of decision 99 is read on the written «ة», which the fold turns
 *  into «ه»); stops: the indexes i with a stop just before word i. Commas, «؛» and «:» are not stops. Decision 115: a formula of glorifying
 *  or blessing that the Muyassar sets between the ayah's words («تعالى», «عز وجل», «عليه السلام»: what wordsOf marks as a BREAK) does not
 *  cut the run, so it is left out here (5:75 «ما المسيح ابن مريم عليه السلام إلا رسول»); the hadith scan's reason for the break (a formula
 *  is not the Prophet's wording) does not hold for the ayah's own words, which must stand consecutively in the ayah anyway. */
function sentenceWords(ar) {
  const ws = []
  const raw = []
  const stops = new Set()
  const blank = (m) => m.split(' ').map(() => FORMULA).join(' ')
  String(ar ?? '')
    .split(/[.؟?!]+(?=\s|$)/)
    .forEach((seg, i) => {
      if (i && ws.length) stops.add(ws.length)
      const r = arWords(seg)
      const f = r.map(foldWord)
      const marked = f.join(' ').replace(BLESSING, blank).replace(GLORY, blank).split(' ')
      for (let k = 0; k < f.length; k++)
        if (marked[k] !== FORMULA) {
          ws.push(f[k])
          raw.push(r[k])
        }
    })
  return { ws, raw, stops }
}

/** A loose key of a word, the same for any two words ayahWordsOf may take for one (its folds: a final «ي» or «ا», the open taa, «أن لا»/«ألا»):
 *  the index of the sura's words is read by it, and only a word of the same key is matched (the checker's matcher is slow on a whole sura). */
const looseKeyOf = (w) => (/^[وف]?(?:أن|ألا|لا)$/.test(w) ? 'أن' : nnFold(w).replace(/[يا]+$/, '').replace(/[تهة]$/, 'ه'))
const looseCache = new Map()
const looseKey = (w) => {
  let k = looseCache.get(w)
  if (k === undefined) {
    if (looseCache.size > 200000) looseCache.clear()
    looseCache.set(w, (k = looseKeyOf(w)))
  }
  return k
}
/** The keys a run may start on at a Muyassar word (starts in wordingRuns), by the word and its neighbours. */
const startKeyCache = new Map()
/** Decision 223 (a): «إننا» is the spelling of «إنا» («وإننا» for 23:95 «وإنا»), with «و»/«ف»/«ل» before it. */
const nnFold = (w) => w.replace(/^([وفل]?إ)ننا$/, '$1نا')

/** Decision 203 (a): the pronoun the Muyassar restores on the ayah's word («ما كانت تعبده من دون الله» for 27:43 «مَا كَانَت تَّعْبُدُ مِن دُونِ اللَّهِ»):
 *  an attached pronoun after the ayah's whole word, which keeps three letters or more. A written «ة» is no pronoun («رحمة» is not «رحم» + «ه»). */
const PRONOUN = /(?:هما|هم|هن|ها|ه|كما|كم|كن|ك|نا)$/
const restored = (m, t) => {
  if (t.w.length < 3 || /ة$/.test(m.raw)) return false
  // decision 224 (b): the separating alif of «تعلموا» goes when the pronoun comes («تعلموه», 6:91)
  for (const base of [t.w, /وا$/.test(t.w) ? t.w.slice(0, -1) : null]) {
    if (!base || m.w.length <= base.length || !m.w.startsWith(base)) continue
    const suf = m.w.slice(base.length)
    if (PRONOUN.test(suf) && PRONOUN.exec(suf)[0] === suf) return true
  }
  return false
}
/** Decisions 214 (c) and 218 (a): the ayah's word is the Muyassar's with an attached pronoun, whose referent the Muyassar names in the inserted
 *  words after it («تحت» for «تحتها», «في» for «فيها», «على» for «عليكم», «رحمة» for «رحمته»). The noun after it is checked in wordingRuns. */
// decision 247 (b): with a «ف»/«و» the Muyassar adds on it («ففي [هذا المسجد]» for 9:108 «فيه»)
const referent = (m, t) => {
  if (m.w.length < 2) return false
  const conj = on('referent-conj') && /^[وف]../.test(m.w) ? m.w.slice(1) : null
  for (const base of [m.w.replace(/ى$/, 'ي'), /ة$/.test(m.raw) ? `${m.w.slice(0, -1)}ت` : null, conj]) {
    if (!base || t.w.length <= base.length || !t.w.startsWith(base)) continue
    const suf = t.w.slice(base.length)
    if (PRONOUN.test(suf) && PRONOUN.exec(suf)[0] === suf) return true
  }
  return false
}
/** Decision 224 (b): the ayah's joined preposition with its pronoun («به», «لهم») for which the Muyassar writes the preposition joined to the
 *  noun it names («بآيات القرآن» for 6:110 «به»): the Muyassar's word is the same letter and a word of three letters or more that is no
 *  particle or pronoun of its own («بهم», «بما», «لمن» stay cuts). */
const PREP_PRONOUN = /^([بلك])(?:ه|ها|هم|هما|هن|ك|كم|كما|كن|نا)$/
const referentPrep = (m, t) => {
  const p = PREP_PRONOUN.exec(t.w)
  return !!p && m.w[0] === p[1] && m.w.length >= 4 && !cutsWord(m.w) && !PREP_PRONOUN.test(m.w)
}
/** Decision 214 (b): the ayah's interrogative hamza on «و»/«ف» and a particle («أولو», «أولم», «أفلا», «أفمن» …), which the Muyassar moves to a
 *  word of its own («أيقولون ذلك ولو كان …»): the rest is the Muyassar's word. */
const HAMZA_Q = /^أ([وف](?:لو|لم|لا|لما|لن|من|ما|إن|إذا|ليس|كلما))$/
const movedHamza = (m, t) => HAMZA_Q.exec(t.w)?.[1] === m.w
/** «و»/«ف» at the head of one of two words only: the rest is the other word (the checker's headConj, decisions 92 and 178). */
const conjOnly = (a, b) => /^[وف]/.test(a) && a.length >= 3 && a.slice(1) === b
/** Decision 210: the other of «و»/«ف» at a word's start («وانكحوا» for the ayah's «فانكحوا»). */
const swapWawFa = (w) => (/^[وف]/.test(w) && w.length >= 3 ? (w[0] === 'و' ? 'ف' : 'و') + w.slice(1) : null)
/** Decision 247 (a): another joined letter the Muyassar writes for the ayah's («بآخر» for 9:102 «وآخر»), folded as «و»/«ف» are (210); the
 *  rest is the same word of three letters or more, and neither is a particle or a preposition with its pronoun. */
const JOINED = /^[وفبلك]/
const swapLetter = (m, t) =>
  on('swap') && m.w.length >= 4 && t.w.length >= 4 && JOINED.test(m.w) && JOINED.test(t.w) && m.w[0] !== t.w[0] && !(/^[وف]/.test(m.w) && /^[وف]/.test(t.w)) && m.w.slice(1) === t.w.slice(1) && !cutsWord(m.w) && !cutsWord(t.w)
/** What the Muyassar inserts and that changes the structure, so the words are its own and the run is cut: a particle or a preposition (decision 115:
 *  «إن», «لهم», «قد»; «عن الهدى», «له موسى»), a relative noun (decision 202 (c): «ومن [الذي] يرزقكم»), or a conjunction or explaining particle
 *  that opens a clause of its own («كما», «أي», «بل», «ثم»). A noun, a name, an adjective or a word with a preposition joined to it does not
 *  («من [عند] ربنا», «من [جانب] الشجرة», «قالوا [بلسانهم] آمنا»). */
const GAP_PARTICLE = /^[وف]?(?:كما|أي|بل|ثم|أو|حتى|لكن|كي|لكي|إنما|أما|يعني|مما|عما|فيما|ممن|عمن|فيمن)$/
/** «إن»/«أن» with a pronoun or a joined preposition («بأن», «لأن», «إنهم»), and «ما»/«من» with a joined preposition («بما», «لمن»): particles too. */
const JOINED_PARTICLE = /^[وف]?[بلك]?(?:[إأ]ن(?:ه|ها|هم|هما|هن|ك|كم|كما|كن|نا|ني)?|ما|من)$/
// Decision 207 (a): none of these patterns reads a preposition joined to a noun («بالله», «للناس», «بهذا», «بالبعث»), so such a word is an
// inserted word, not a cut; the joined particles («بما», «لمن», «بأن») and the bare preposition with its pronoun («لهم», «به») still cut.
// Decision 212 (a): a bare adverb with its pronoun («لديهم», «معه», «عندنا») cuts as «لهم» does.
const ADVERB_PRONOUN = /^[وف]?(?:لدي|لدى|لدن|عند|مع|بين|قبل|بعد|فوق|تحت|دون|حول|خلف|وراء|أمام)(?:ه|ها|هم|هما|هن|ك|كم|كما|كن|نا|ي|ني)$/
const cutsWord = (w) => RELATIVE.test(w) || BARE_PARTICLE.test(w) || EDGE_PARTICLE.test(w) || PREPOSITION.test(w) || PREPOSITION_MORE.test(w) || GAP_PARTICLE.test(w) || JOINED_PARTICLE.test(w) || ADVERB_PRONOUN.test(w)
/** Decision 214 (a): a preposition with its pronoun (not a bare one, nor one with «و»/«ف»), the complement of an inserted word before it. */
const COMPLEMENT = /^(?:فيه|فيها|فيهم|فيكم|منه|منها|منهم|منكم|عنه|عنها|عنهم|عنكم|عليه|عليها|عليهم|عليكم|علينا|إليه|إليها|إليهم|إليكم|إلينا|له|لها|لهم|لكم|لنا|لك|به|بها|بهم|بكم|بنا|بك|لي|بي|مني|عني|علي|إلي|فينا|منا|عنا|لهما|بهما|منهما|عنهما|عليهما|إليهما|فيهما)$/
// decision 241 (c), which unifies 207 (a), 212 (a) and 214 (a): a preposition with its pronoun the Muyassar adds («لهم», «منهم») cuts wherever it
// stands, at a run's edge or inside it («بقوم [خير منهم] يحبهم», 5:54; «حجة [يعتذرون بها] بعد», 4:165; «قال [الله لهم]», 2:30). One of the ayah's
// wording is matched as the ayah's word and stays in the run; the pronoun the Muyassar moved off the ayah's word (decision 229 (a), «[وأهل البطر
// منهم]») is the ayah's, and the step leaves it out of the gap before this
const cutsGap = (gap) => gap.some(cutsWord)
/** Decision 244 (b): a bare preposition with its noun («في صلاتكم», 22:77; «في البحر», 8:54; «من الماء», 7:160; «من شيء», 20:68) is two
 *  inserted words that leave the structure unchanged (201 (c), 207 (a)); and «لا» with the verb that describes («قوي [لا يقهر]», 8:52). A
 *  preposition with its pronoun still cuts (241 (c)), and so does a third word. */
const BARE_PREP = /^(?:في|من|عن|على|إلى)$/
const prepNoun = (gap) => on('prep-noun') && gap.length === 2 && BARE_PREP.test(gap[0]) && !cutsWord(gap[1])
const negDesc = (gap) => on('neg') && gap.length === 2 && gap[0] === 'لا' && !cutsWord(gap[1])
const freeGap = (gap) => prepNoun(gap) || negDesc(gap)
/** Decision 196: a vocative the Muyassar sets inside the ayah's words with no dashes («فاستمعوا له أيها الناس وأنصتوا», 7:204): «يا»,
 *  «أيها»/«أيتها», or both, and the one word called. */
const VOCATIVE = /^(?:يا (?:أيها |أيتها )?|أيها |أيتها )\S+$/
/** Decisions 198 (b), 200 (a), 201 (c), 203 (b): at most two words the Muyassar inserts between two words that are next to each other in one ayah,
 *  without changing the structure, do not cut a run; it is counted by the ayah's words only. */
export const MAX_INSERTED = 2
/** At most one inserted word for every INSERT_RATIO ayah words in a run (vocatives aside). Decision 210: past it the insertions no longer cut;
 *  the run is reported whole with `why` 'chain' (a warning: the Muyassar's restatement, 5:45, or a real chained run, 3:179). */
export const INSERT_RATIO = 3

/** Decision 210: the inserted words (vocatives aside) are more than one for every INSERT_RATIO ayah words. */
const chained = (gaps, ayahWords) => insertedCount(gaps) * INSERT_RATIO > ayahWords
/** Decision 224 (c): a gloss «أي …» of one or two words that leave the structure unchanged («أي: خزائن الغيب», 6:59) between two adjacent ayah
 *  words; a longer one cuts. */
const isGloss = (gap) => gap.length >= 2 && gap.length <= MAX_INSERTED + 1 && gap[0] === 'أي' && !cutsGap(gap.slice(1))
/** The Muyassar's inserted words in these gaps: vocatives aside, a gloss without its «أي». */
function insertedCount(gaps) {
  return gaps.filter((g) => !VOCATIVE.test(g.join(' '))).reduce((a, g) => a + g.length - (isGloss(g) || isNaming(g) ? 1 : 0), 0)
}
/** The label of an inserted gap. */
const gapWhy = (gap) => (VOCATIVE.test(gap.join(' ')) ? 'vocative' : isGloss(gap) ? 'gloss' : 'inserted')
/** Decision 229 (b), on 115 (b), and decision 237 (b): one word naming the speaker or referent («الله» after «قال», «محمد» after «رسوله», a
 *  prophet's name) is transparent before the two-word limit: at the gap's head, after the ayah's verb (23:40 «وقال [الله مجيبًا لدعوته]: عمّا
 *  قليل»; 7:150 «قال [هارون مستعطفًا يا] ابن»), or after a title with its pronoun that it names (22:77 «آمنوا [بالله ورسوله محمد ﷺ] اركعوا»;
 *  «أخاه هارون»). A name in the genitive («[بأمر الله ودينه]», 21:74; «[بقدرة الله]», 55:22) names nothing and counts; a preposition beside it
 *  still cuts («قال [الله لهم]», 2:30). */
const TITLE = /^[وفبل]?(?:رسول|نبي|عبد|أخا|أخو|أخي|ابن|أبا|أبو|أبي|أم|زوج|صاحب|ولد|رب)(?:ه|ها|هم|هما|ك|كم|نا|ي)$/
// «صالح» is left out: as an adjective («[صالح أعمالنا]», 2:127) it names no one
const NAME = /^(?:الله|محمد|أحمد|آدم|نوح|إدريس|هود|إبراهيم|لوط|إسماعيل|إسحاق|يعقوب|يوسف|شعيب|موسى|هارون|داود|سليمان|أيوب|يونس|إلياس|اليسع|زكريا|يحيى|عيسى|مريم|لقمان|جبريل|فرعون|هامان|قارون|إبليس|طالوت|جالوت|سدوم)$/
const LAM_HUWA = /^ل(?:هو|هي|هم|هما|هن)$/
const DEMONSTRATIVE = /^(?:هذا|هذه|هذان|هذين|هاتان|هاتين|هؤلاء|ذلك|تلك|أولئك|ذانك)$/
const isNaming = (gap) => gap.length >= 2 && gap.length <= MAX_INSERTED + 1 && gap.some((w, k) => NAME.test(w) && (k === 0 || TITLE.test(gap[k - 1])) && !cutsGap(gap.filter((_, j) => j !== k)))
/** Decision 241 (d), on 200 (a): the Muyassar's word w before m is the ayah's joined preposition with a noun of one word inserted after it,
 *  and m is the rest of the ayah's word t («ب[سبب] ذنوبهم» for 8:52 «بذنوبهم»): w is a noun that does not cut, with the same letter. */
// decision 247 (b): and «ك[إيمان] من» for 9:19 «كمن», a word of three letters whose rest is no pronoun
const splitPrep = (w, m, t) =>
  !!w && /^[بلك]/.test(t.w) && (t.w.length >= 4 || (on('split-short') && t.w.length === 3 && !/^(?:ه|ها|هم|هن|ك|كم|كن|نا|ي)$/.test(m.w))) && w[0] === t.w[0] && w.length >= 4 && !cutsWord(w) && m.w === t.w.slice(1)
/** Decision 222 (b), as decision 234 (a) adds it to the scan: a new command or statement of the Muyassar's, opened by «ف» («فاحذروهم», 7:27),
 *  where the ayah pauses changes the structure and cuts; a noun or a description there does not («[وعدد أهله]», 5:100). */
const CLAUSE = /^ف(?!قط$)\S{2,}$/
/** Decision 229 (a), on 114 and 203 (a): the ayah's pronoun moved to «ال» or the other way round («المترفين» for «مترفيهم», «بعذابنا» for
 *  «بالعذاب», 23:64). The pronoun the Muyassar took off the ayah's word, which a preposition at the end of the next inserted words may carry
 *  («[وأهل البطر منهم]»), or '-' when the Muyassar's word has the pronoun; null when the two words are not so. */
function movedAl(m, t) {
  for (const [a, b, side] of [[m.w, t.w, 'm'], [t.w, m.w, 't']]) {
    const x = /^([وفبلك]?)ال(\S{3,})$/.exec(a)
    if (!x || !b.startsWith(x[1])) continue
    const rest = b.slice(x[1].length)
    const pr = PRONOUN.exec(rest)?.[0]
    if (!pr) continue
    const stem = rest.slice(0, -pr.length)
    // decision 240 (d) (21:74 «قريته» for «القرية»): the open taa before the pronoun is the folded «ة» of the word with «ال»
    if (stem.length >= 3 && (stem === x[2] || `${stem}ن` === x[2] || (/ت$/.test(stem) && `${stem.slice(0, -1)}ه` === x[2]))) return side === 'm' ? pr : '-'
  }
  return null
}

/** Decision 234 (a), on 214 (b): the question hamza the Muyassar adds on the ayah's word («أئن» for 7:113 «إن», «أولم» for «ولم»): «أ» before a
 *  hamza's seat or «و»/«ف» (so «أمن» is not «من»). */
const addedHamza = (m, t) => {
  if (!/^أ[ئءإأوف]/.test(m.w) || m.w.length < 3) return false
  const r = m.w.slice(1)
  return r === t.w || r.replace(/^[ئء]/, 'إ') === t.w || r.replace(/^[ئء]/, 'أ') === t.w
}
/** Decision 241 (d): «كأنهم» (the pronoun shown) for the ayah's «كأنما» (8:6), with the same «و»/«ف» before both. */
const kaanna = (m, t) => {
  const c = /^([وف]?)كأنما$/.exec(t.w)
  return !!c && new RegExp(`^${c[1]}كأن(?:هم|هما|هن|ها|ه|كم|كما|كن|ك|نا)$`).test(m.w)
}
/** Decision 234 (a) and decision 240 (a): the same word in another person (an attached pronoun for another: «علينا»/«عليهم», «رزقكم»/«رزقهم»;
 *  an imperfect or imperative prefix for another: «أفيضوا»/«يفيضوا»; «نا»/«تم» for the subject), 'person', or the same verb in another gender or
 *  number (the prefix «ي»/«ت», the tail «ت», «ا», «وا», «ون», «ان», «ن»: «كانت»/«كان», «تعمل»/«يعمل»), 'agree'. A word with «ال» is a noun and
 *  is not read so; a verb in another tense (no prefix on one side only: «فاضوا»/«أفيضوا») stays a difference. */
const OBJ = ['هما', 'هم', 'هن', 'ها', 'ه', 'كما', 'كم', 'كن', 'ك', 'نا', 'ني', 'ي']
const PAST_TAIL = ['', 'ت', 'تا', 'ا', 'وا', 'نا', 'تم', 'تن']
const IMPF_TAIL = ['', 'ون', 'ان', 'ن', 'وا', 'ا']
function inflected(m, t) {
  let a = m.w
  let b = t.w
  if (a === b || /^[وفبلك]?ال/.test(a) || /^[وفبلك]?ال/.test(b)) return false
  // the same «و»/«ف» on both, or on neither
  const ca = /^[وف]/.test(a) && a.length >= 4 ? a[0] : ''
  const cb = /^[وف]/.test(b) && b.length >= 4 ? b[0] : ''
  if (ca && ca === cb) {
    a = a.slice(1)
    b = b.slice(1)
  }
  // decision 252 (c): the future «س» before the imperfect, on one side or both («فسيعلم» for 19:75 «فسيعلمون»)
  if (on('future-sin')) {
    if (/^س[يتنأ]\S{2,}$/.test(a)) a = a.slice(1)
    if (/^س[يتنأ]\S{2,}$/.test(b)) b = b.slice(1)
    if (a === b) return 'agree'
  }
  // an attached pronoun for another (both have one): the person of reported speech
  for (const pa of OBJ)
    for (const pb of OBJ) {
      if (pa === pb || !a.endsWith(pa) || !b.endsWith(pb)) continue
      const base = a.slice(0, -pa.length)
      if (!base || base !== b.slice(0, -pb.length) || a.length < 3 || b.length < 3) continue
      // a base of one letter is a preposition («لنا»/«لهم»); «ي» (my) only after a base of three letters (a final «ي» is often the word's own)
      const my = ['ي', 'ني'].includes(pa) || ['ي', 'ني'].includes(pb)
      if ((base.length >= 2 || /^[لب]$/.test(base)) && (!my || base.length >= 3) && (PRONOUN.test(pa) || PRONOUN.test(pb))) return 'person'
    }
  // the same object pronoun on both is set aside
  let aside = false
  for (const o of OBJ)
    if (o !== 'ي' && a.endsWith(o) && b.endsWith(o) && a.length - o.length >= 3 && b.length - o.length >= 3) {
      a = a.slice(0, -o.length)
      b = b.slice(0, -o.length)
      aside = true
      break
    }
  const forms = (w) => {
    const out = []
    const pre = /^[أاتين]/.test(w) && w.length >= 4 ? w[0] : ''
    for (const p of pre ? [pre, ''] : [''])
      for (const tail of p && p !== 'ا' ? IMPF_TAIL : p === 'ا' ? ['', 'وا', 'ا', 'ي'] : PAST_TAIL) {
        const core = w.slice(p.length, tail ? -tail.length : undefined)
        if ((!tail || w.endsWith(tail)) && core.length >= 3) out.push({ p, tail, core })
      }
    return out
  }
  for (const x of forms(a))
    for (const y of forms(b)) {
      if (x.core !== y.core || (x.p === y.p && x.tail === y.tail)) continue
      // a prefix on one side only is another tense, not another person
      if (!x.p !== !y.p) continue
      // decision 244 (c): before a pronoun, «ت» against no tail or «ا» is a noun's «ة» (and «ى»), not a verb's (21:15 «دعوتهم» for «دعواهم»)
      if (on('noun-taa') && aside && !x.p && [x.tail, y.tail].includes('ت') && ['', 'ا'].includes(x.tail === 'ت' ? y.tail : x.tail)) continue
      const person = (x.p !== y.p && /[أان]/.test(x.p + y.p)) || ['نا', 'تم', 'تن'].includes(x.tail) || ['نا', 'تم', 'تن'].includes(y.tail)
      return person ? 'person' : 'agree'
    }
  return false
}

/** Decision 247 (b): the same verb in another tense (9:18 «يؤمنون» for «آمن», «ويقيمون» for «وأقام», «ويؤتون» for «وآتى»; 9:96 «رضيتم» for
 *  «ترضوا»): a past and an imperfect («ي»/«ت»/«ن») of one root, read cheaply: the form IV «أ» and «آ» (as «يؤ»), the hollow middle «ا»
 *  (for «ي»/«و»), and the weak last letter. The same «و»/«ف» and object pronoun on both; no «ال». An imperative («أفيضوا») is no imperfect. */
const pastCores = (w) => {
  const out = new Set()
  for (const tail of PAST_TAIL) {
    if (tail && !w.endsWith(tail)) continue
    const c = w.slice(0, tail ? -tail.length : undefined)
    if (c.length < 3) continue
    const vs = []
    const hollow = /^أ?(.)ا(.)$/.exec(c)
    if (hollow) vs.push(`${hollow[1]}ي${hollow[2]}`, `${hollow[1]}و${hollow[2]}`)
    else if (/^آ/.test(c)) vs.push(`ؤ${c.slice(1)}`)
    else if (/^أ\S{3}$/.test(c)) vs.push(c, c.slice(1))
    else vs.push(c)
    for (const v of vs) {
      out.add(v)
      if (/[ىيا]$/.test(v) && v.length >= 3) out.add(v.slice(0, -1))
    }
  }
  return out
}
const impfCores = (w) => {
  const out = new Set()
  if (!/^[يتن]/.test(w) || w.length < 3) return out
  for (const tail of IMPF_TAIL) {
    if (tail && !w.endsWith(tail)) continue
    const c = w.slice(1, tail ? -tail.length : undefined)
    if (c.length < 2) continue
    out.add(c)
    if (/[ىيوا]$/.test(c) && c.length >= 3) out.add(c.slice(0, -1))
  }
  return out
}
function tensed(m, t) {
  if (!on('tense')) return false
  let a = m.w
  let b = t.w
  if (a === b || /^[وفبلك]?ال/.test(a) || /^[وفبلك]?ال/.test(b)) return false
  const ca = /^[وف]/.test(a) && a.length >= 4 ? a[0] : ''
  const cb = /^[وف]/.test(b) && b.length >= 4 ? b[0] : ''
  if (ca !== cb) return false
  a = a.slice(ca.length)
  b = b.slice(cb.length)
  for (const o of OBJ)
    if (o !== 'ي' && a.endsWith(o) && b.endsWith(o) && a.length - o.length >= 2 && b.length - o.length >= 2) {
      a = a.slice(0, -o.length)
      b = b.slice(0, -o.length)
      break
    }
  const meet = (x, y) => [...x].some((c) => y.has(c))
  return meet(pastCores(a), impfCores(b)) || meet(pastCores(b), impfCores(a)) ? 'tense' : false
}
/** The keys of the words a word may stand for in another tense (decision 247 (b)), for a run that starts on it (9:18 «يؤمنون» for «آمن»). */
const tenseKeys = (w) => {
  const out = []
  const c = /^[وف]/.test(w) && w.length >= 4 ? w[0] : ''
  const x = w.slice(c.length)
  for (const core of impfCores(x)) {
    out.push(core, `أ${core}`, `${core}ى`, `${core}ي`, `${core}ا`)
    if (/^ؤ/.test(core)) out.push(`آ${core.slice(1)}`, `آ${core.slice(1)}ى`)
    const h = /^(.)[يو](.)$/.exec(core)
    if (h) out.push(`${h[1]}ا${h[2]}`, `أ${h[1]}ا${h[2]}`)
  }
  for (const core of pastCores(x)) for (const pre of ['ي', 'ت', 'ن']) out.push(`${pre}${core}`, `${pre}${core}ون`, `${pre}${core}وا`, `${pre}${core}ي`, `${pre}${core}ى`)
  return out.map((k) => c + k)
}

/** Decision 244 (b): «أمي» for the ayah's «أم» (7:150 «ابن أم»), «ربي» for «رب»: the first person «ي» on a word of two letters ('my'; three and
 *  more are the checker's, by the kasra); and «إني» for «أني» (8:9), the other seat of the hamza of «إن»/«أن» with the same pronoun ('hamza-seat'). */
const my = (m, t) => on('my') && t.w.length === 2 && !cutsWord(t.w) && m.w === `${t.w}ي`
const HAMZA_SEAT = /^([وف]?)([إأ])ن(ي|ه|ها|هم|هما|هن|ك|كم|كما|كن|نا)$/
const hamzaSeat = (m, t) => {
  if (!on('hamza-seat')) return false
  const a = HAMZA_SEAT.exec(m.w)
  const b = HAMZA_SEAT.exec(t.w)
  return !!a && !!b && a[1] === b[1] && a[2] !== b[2] && a[3] === b[3]
}
/** Decision 245 (b): the emphatic lām and nūn. The ayah's lām on the noun after «إن» (20:63 «إن هذان لساحران»: `lam` on its token) the Muyassar
 *  leaves out; the ayah's verb with the emphatic nūn, and its lām, the Muyassar writes without them (20:117 «يخرجنكما»; 12:32 «وليكونا» and
 *  «وليكونن»), and the jussive drops a weak letter there (20:123 «يأتينكم» → «يأتكم»); and (245 (a)) «إما» for «إن» (20:123 «فإما»). */
const EMPH = /^(ل?)([يتنأ]\S{2,})ن(كما|كم|كن|هما|هم|هن|ها|ه|ك|نا|ني)?$/
const plainVerb = (b) => {
  const out = new Set([b])
  const x = EMPH.exec(b)
  if (x && (x[1] || x[3]))
    for (const st of [x[2], /[يوا]$/.test(x[2]) ? x[2].slice(0, -1) : null]) {
      if (!st) continue
      out.add(st + (x[3] ?? ''))
      if (x[1]) out.add(`ل${st}${x[3] ?? ''}`)
    }
  const y = /^ل([يتنأ]\S{2,})ا$/.exec(b)
  if (y) out.add(y[1]).add(`ل${y[1]}`)
  return out
}
const emphatic = (m, t) => {
  if (!on('emphatic')) return false
  if (/^[وف]?إما$/.test(t.w) && m.w === `${t.w.slice(0, -2)}ن`) return true
  const c = (w) => (/^[وف]/.test(w) && w.length >= 4 ? w[0] : '')
  if (c(m.w) !== c(t.w)) return false
  const a = m.w.slice(c(m.w).length)
  const b = t.w.slice(c(t.w).length)
  if (t.lam && a.length >= 3 && (b === `ل${a}` || (/^ال/.test(a) && b === `ل${a.slice(1)}`))) return true
  const pa = plainVerb(a)
  for (const x of plainVerb(b)) if (x.length >= 3 && pa.has(x)) return true
  return false
}
/** Decision 245 (b): a verb of saying in another person («قال [الله]» for 20:68 «قلنا»), past or imperfect, with the same «و»/«ف». */
const SAY = [/^([وف]?)(?:قال|قالت|قالا|قالوا|قلت|قلنا|قلتم|قلتما|قلتن|قلن)$/, /^([وف]?)(?:يقول|تقول|نقول|أقول|يقولون|تقولون|يقولان|تقولان)$/]
const SAY_FORMS = [['قال', 'قالت', 'قالا', 'قالوا', 'قلت', 'قلنا', 'قلتم', 'قلتما', 'قلن'], ['يقول', 'تقول', 'نقول', 'أقول', 'يقولون', 'تقولون', 'يقولان']]
const sayPerson = (m, t) =>
  on('say') &&
  m.w !== t.w &&
  SAY.some((R) => {
    const a = R.exec(m.w)
    const b = R.exec(t.w)
    return !!a && !!b && a[1] === b[1]
  })

/** The folds of decisions 234 (a), 240 (a), 241 (d), 244 (b), 245 (b) and 247, each kept in `why` by the words it reads. */
const NEW_KINDS = ['person', 'agree', 'kaanna', 'split', 'my', 'hamza-seat', 'emphatic', 'naming-sub', 'say', 'conj-moved', 'swap', 'tense']
/** The ayah's pause marks (small high letters U+06D6–U+06DC); «۞» is no pause. */
const PAUSE = /^[\u06D6-\u06DC]+$/
const tokenCache = new Map()
/** Decision 252 (c): «ممن», «مما», «عمن» as two words, with their «و»/«ف» on the first, or null. */
const splitMimman = (w) => {
  if (!on('split-mimman')) return null
  const x = /^([وف]?)(مم|عم)(ن|ا)$/.exec(w)
  return x ? [`${x[1]}${x[2] === 'مم' ? 'من' : 'عن'}`, x[3] === 'ن' ? 'من' : 'ما'] : null
}
const INNA = /^[وف]?(?:إن|إنا|إنما|إنه|إنها|إنهم|إنهما|إنك|إنكم|إني|إنني|إننا|لكن|لكنه|لكنهم)$/
/** The sura's words in order, one token per word of the ayah text: { raw, w, aya }, and an index of their loose keys. */
function suraTokens(sura, near) {
  const ck = `${sura}|${near.length}|${near[0].aya}|${near[0].text}|${near[near.length - 1].text}`
  let t = tokenCache.get(ck)
  if (t) return t
  const toks = []
  for (const x of near) {
    // decision 214 (d): `pause` marks a word that follows a pause mark of the ayah inside it («ۚ», «ۖ» …)
    let pause = false
    for (const m of String(x.text).matchAll(/\S+/g)) {
      const w = foldWord(arWords(m[0]).join(' '))
      // decision 252 (c): «ممن», «مما», «عمن» (with «و»/«ف») are two words: the second (half2) counts no ayah word
      const two = w && splitMimman(w)
      if (two) {
        toks.push({ raw: two[0], w: two[0], aya: x.aya, ...(pause && toks.length && toks[toks.length - 1].aya === x.aya ? { pause: true } : {}) })
        toks.push({ raw: two[1], w: two[1], aya: x.aya, half2: true })
        pause = false
      } else if (w) {
        // decision 245 (b): a word with «ل» after «إن» (its pronoun on it or not) within three words of its ayah, the lām of emphasis
        const lam = /^[وف]?ل\S{3,}$/.test(w) && toks.slice(-3).some((p) => p.aya === x.aya && INNA.test(p.w))
        toks.push({ raw: m[0], w, aya: x.aya, ...(pause && toks.length && toks[toks.length - 1].aya === x.aya ? { pause: true } : {}), ...(lam ? { lam: true } : {}) })
        pause = false
      } else if (PAUSE.test(m[0])) pause = true
    }
  }
  const at = new Map()
  toks.forEach((tk, i) => {
    const k = looseKey(tk.w)
    if (!at.has(k)) at.set(k, [])
    at.get(k).push(i)
  })
  t = { toks, at }
  if (tokenCache.size > 400) tokenCache.clear()
  tokenCache.set(ck, t)
  return t
}

const eqCache = new Map()
/** How the Muyassar's word m stands for the ayah's token t: 'same' (the checker's folds), 'conj' (decisions 92 and 178: «و»/«ف» at the head of
 *  one of them, the run's first word only), 'wawfa' (decision 210: «و» for the ayah's «ف» or the other way round, anywhere in a run),
 *  'pronoun' (decision 203 (a)), 'hamza' (decision 214 (b)), 'referent' (decisions 214 (c), 218 (a): the caller checks the noun after it), or
 *  false. */
function wordEq(m, t, first) {
  if (m.w === t.w) return 'same'
  const k = `${m.raw}\u0000${t.raw}\u0000${t.lam ? 1 : 0}`
  let r = eqCache.get(k)
  if (r === undefined && nnFold(m.w) === nnFold(t.w)) eqCache.set(k, (r = 'same'))
  if (r === undefined) {
    r = false
    const conj = conjOnly(m.w, t.w) || conjOnly(t.w, m.w)
    if (conj || looseKey(m.w) === looseKey(t.w)) if (ayahWordsOf(m.raw, `${t.raw} ${SENTINEL}`) !== null) r = conj ? 'conj' : 'same'
    const sw = swapWawFa(m.w)
    if (!r && sw && /^[وف]/.test(t.w) && t.w[0] !== m.w[0] && looseKey(sw) === looseKey(t.w)) {
      const sraw = swapWawFa(m.raw)
      if (sw === t.w || (sraw && ayahWordsOf(sraw, `${t.raw} ${SENTINEL}`) !== null)) r = 'wawfa'
    }
    if (!r && restored(m, t)) r = 'pronoun'
    if (!r && movedHamza(m, t)) r = 'hamza'
    if (!r && referent(m, t)) r = 'referent'
    if (!r && referentPrep(m, t)) r = 'referent-prep'
    if (!r && movedAl(m, t)) r = 'moved'
    if (!r && addedHamza(m, t)) r = 'hamza'
    if (!r && kaanna(m, t)) r = 'kaanna'
    if (!r) r = inflected(m, t)
    if (!r && sayPerson(m, t)) r = 'say'
    if (!r && my(m, t)) r = 'my'
    if (!r && hamzaSeat(m, t)) r = 'hamza-seat'
    if (!r && emphatic(m, t)) r = 'emphatic'
    if (!r && swapLetter(m, t)) r = 'swap'
    if (!r) r = tensed(m, t)
    if (eqCache.size > 200000) eqCache.clear()
    eqCache.set(k, r)
  }
  return r === 'conj' && !first ? false : r
}
/** «ألا» for «أن لا» and the other way round (decision 107), read by the checker: the Muyassar's words a..b-1 for the tokens p..e-1. */
function anLaStep(ws, raw, a, toks, p) {
  const one = /^[وف]?ألا$/
  const two = /^[وف]?أن$/
  if (one.test(ws[a] ?? '') && two.test(toks[p]?.w ?? '') && toks[p + 1]?.w === 'لا') {
    const want = `${toks[p].raw} ${toks[p + 1].raw}`
    if (ayahWordsOf(raw[a], `${want} ${SENTINEL}`) === want) return { b: a + 1, e: p + 2 }
  }
  if (two.test(ws[a] ?? '') && ws[a + 1] === 'لا' && one.test(toks[p]?.w ?? '')) {
    if (ayahWordsOf(`${raw[a]} ${raw[a + 1]}`, `${toks[p].raw} ${SENTINEL}`) === toks[p].raw) return { b: a + 2, e: p + 1 }
  }
  return null
}

/** The runs of 6+ ayah words of `ar` that are wording of the ayat in `near` (the sura: decision 196), before any declaration is read:
 *  [{ words, ayah, text, inserted, why, before, after, refs }]. words: the Muyassar's words that are the ayah's (the count of the run); ayah: the
 *  ayah's words they stand for, one for one; text: the run as the Muyassar writes it, inserted words included; inserted: [[words …]] the gaps;
 *  why: what the scan before decision 201 (b) could not read in it ('conj', 'inserted', 'vocative', 'pronoun', 'distance'), and decision 210's
 *  'chain' (inserted words past INSERT_RATIO) and 'waw-fa'; before/after: the
 *  Muyassar's word on each side, BREAK at a full stop, null at the end; refs: "34:1 (own)", "34:2 (±1)".
 *  A full stop (review of decision 177, on decisions 101 and 106) cuts a run only where the ayah does not go on across it: the words on its two
 *  sides must be next to each other in one ayah. So a run the Muyassar carries over a stop inside one ayah is one run (39:9 «… رحمة ربه؟
 *  قل …», 2:214 «متى نصر الله؟ ألا إن نصر الله قريب», 2:261 «… مائة حبة. والله يضاعف»), and a stop at an ayah's end cuts: the next
 *  sentence is the Muyassar's own, even when its first word is the next ayah's first word (53:29 «… إلا الحياة الدنيا. ذلك الذي هم عليه …»,
 *  «ذلك» of 53:30; decision 71: a word or two after the sentence boundary stay translated). Inserted words never stand across a stop or an
 *  ayah's end, nor at a run's edge (decision 200 (b): a phrase the Muyassar adds there is its own). */
export function wordingRuns(ar, sura, near, n = MIN_OWN_RUN, { ratio = true } = {}) {
  if (!near.length) return []
  const { ws, raw, stops } = sentenceWords(ar)
  if (ws.length < n) return []
  const { toks, at } = suraTokens(sura, near)
  const dOf = new Map(near.map((x) => [x.aya, x.d]))
  const ownSeq = toks.filter((t) => dOf.get(t.aya) === 0).map((t) => t.w)
  const M = ws.map((w, i) => ({ w, raw: raw[i] }))
  const anyStop = (lo, hi) => {
    for (let s = lo; s <= hi; s++) if (stops.has(s)) return true
    return false
  }
  // the next step of a run whose last Muyassar word is a and whose next token is p: { b (the Muyassar's next unread word), e, gap, kind } or null
  // more: decision 224 (b), after a joined preposition the Muyassar writes with the noun for the ayah's pronoun («بآيات» for «به», 6:110) the
  // noun's complement may stand before the inserted words («[القرآن] [عند نزولها]»): one word more in the gap
  // pron: decision 229 (a), the pronoun the Muyassar moved off the ayah's word before, which a preposition may carry at the gap's end
  const step = (a, p, more = 0, pron = null) => {
    if (p >= toks.length) return null
    const sameAyah = p > 0 && toks[p - 1].aya === toks[p].aya
    const tries = [0, 1, 2, 3]
    for (const g of tries) {
      const i = a + 1 + g
      if (i >= ws.length) break
      if (g === 0) {
        if (stops.has(i) && !sameAyah) return null
      } else {
        // decision 214 (d): the inserted words may end at a full stop where the ayah pauses (5:100 «… كثرة الخبيث [وعدد أهله]. فاتقوا الله»)
        if (!sameAyah || anyStop(a + 1, i - 1) || (stops.has(i) && !toks[p].pause)) break
        const gap = ws.slice(a + 1, i)
        // decision 222 (b): a clause of the Muyassar's at the ayah's pause («لا ترونهم [فاحذروهم]. إنا جعلنا», 7:27)
        if (stops.has(i) && CLAUSE.test(gap[0])) continue
        const voc = VOCATIVE.test(gap.join(' '))
        const last = gap[gap.length - 1]
        const core = pron && pron !== '-' && gap.length >= 2 && COMPLEMENT.test(last) && PRONOUN.exec(last)?.[0] === pron ? gap.slice(0, -1) : gap
        // decision 224 (c): a gloss «أي …» of one or two words; decision 229 (b): a naming word before two
        if (!isGloss(gap) && !isNaming(gap)) {
          if (core.length > MAX_INSERTED + more && !voc) continue
          if (cutsGap(core) && !freeGap(core)) continue
        }
      }
      const gap = g ? ws.slice(a + 1, i) : null
      const why = g ? gapWhy(gap) : null
      let kind = wordEq(M[i], toks[p], false)
      // a pronoun with no noun after it to name is no referent; the word may still be the ayah's in another person (8:54 «وأغرق» for «وأغرقنا»)
      if (kind === 'referent' && !named(i, p + 1)) kind = inflected(M[i], toks[p])
      // decision 223 (b): «و» (not «ف», which opens a clause of its own: 2:20 «[ومع ذلك] فكلما») the Muyassar adds on the ayah's word after an inserted word (23:103 «الذين [خابوا] وخسروا»), and decision 224 (b)
      // where the ayah pauses (6:85 «وإلياس ۖ كل» for the Muyassar's «وإلياس، وكل»), fold as at a run's start; decision 245 (b): and «ف» on the
      // ayah's «إن» after inserted words, which gives its reason and opens no clause (20:68 «لا تخف [من شيء]، فإنك أنت الأعلى»)
      const conjOk = M[i].w[0] === 'و' || (on('fa-inna') && /^فإن/.test(M[i].w))
      if (!kind && (g || toks[p].pause) && conjOk && conjOnly(M[i].w, toks[p].w) && wordEq(M[i], toks[p], true) === 'conj') kind = g ? 'conj-after' : 'conj-pause'
      // decision 247 (a): the ayah's «و» the Muyassar moves to the verb it restores or the noun it inserts before the word («[وجعل] القمر» for
      // 10:5 «والقمر»; «[وقبيلة] عاد» for 9:70 «وعاد»)
      if (!kind && g && on('conj-moved') && /^و\S{2,}$/.test(ws[a + 1]) && /^و/.test(toks[p].w) && !/^و/.test(M[i].w) && wordEq({ w: `و${M[i].w}`, raw: `و${M[i].raw}` }, toks[p], false) === 'same') kind = 'conj-moved'
      // decision 241 (d): «ب[سبب] ذنوبهم» for the ayah's «بذنوبهم», the joined preposition the last inserted word
      if (!kind && g && splitPrep(ws[i - 1], M[i], toks[p])) kind = 'split'
      if (kind && (kind !== 'referent' || named(i, p + 1))) return { idx: [i], tix: [p], e: p + 1, gap, why, kind }
      const al = anLaStep(ws, raw, i, toks, p)
      if (al) return { idx: Array.from({ length: al.b - i }, (_, k) => i + k), tix: Array.from({ length: al.e - p }, (_, k) => p + k), e: al.e, gap, why, kind: 'same' }
      if (oneForTwo(i, p)) return { idx: [i], tix: [p, p + 1], e: p + 2, gap, why, kind: 'same' }
      const tf = twoForOne(i, p, g)
      if (tf) return { idx: tf.idx, tix: [p], e: p + 1, gap, why, kind: tf.kind }
    }
    return null
  }
  // decision 245 (b): the Muyassar's words for one word of the ayah: «لهو الحق» for «للحق» (2:149, the lām of emphasis on the pronoun it
  // adds; decision 249 (a)), and one or two names for the ayah's demonstrative («موسى وهارون» for 20:63 «هذان»), which the Muyassar does not
  // say itself just after them (20:117 «إن [إبليس] هذا عدو» is an inserted name)
  // decision 252 (c): the Muyassar's one «ممن»/«مما»/«عمن» for the ayah's two halves
  const oneForTwo = (i, p) => {
    const sp = splitMimman(ws[i])
    return !!sp && toks[p]?.w === sp[0] && toks[p + 1]?.half2 && toks[p + 1].w === sp[1]
  }
  // the names stand in the demonstrative's place, with no inserted word before them (7:179 «لا يسمعون بها [آيات كتاب] الله» is no
  // «أولئك»), and «الله» is no such name
  const twoForOne = (i, p, g = 0) => {
    const t = toks[p]
    const next = i + 1 < ws.length && !stops.has(i + 1) ? ws[i + 1] : null
    if (on('emphatic') && next && LAM_HUWA.test(ws[i]) && `ل${/^ال/.test(next) ? next.slice(1) : next}` === t.w) return { idx: [i, i + 1], kind: 'emphatic' }
    if (on('naming-sub') && !g && DEMONSTRATIVE.test(t.w) && NAME.test(ws[i]) && ws[i] !== 'الله' && !ws.slice(i + 1, i + 4).includes(t.w)) {
      if (next && /^و/.test(next) && NAME.test(next.slice(1)) && next !== 'والله') return { idx: [i, i + 1], kind: 'naming-sub' }
      return { idx: [i], kind: 'naming-sub' }
    }
    return null
  }
  // decisions 214 (c), 218 (a): the ayah's pronoun on the word the Muyassar wrote at i is named by one or two inserted words next, after which the
  // ayah goes on (the gap's rules are a run's: no particle, preposition or relative noun); with no noun there the word is the Muyassar's own
  const named = (i, p) => {
    const nx = step(i, p)
    return !!nx && nx.why === 'inserted'
  }
  const starts = (i) => {
    const w = ws[i]
    const ck = `${w}\u0001${i > 0 ? ws[i - 1] : ''}\u0001${i + 1 < ws.length ? ws[i + 1] : ''}\u0001${/ة$/.test(raw[i]) ? 1 : 0}`
    let keys = startKeyCache.get(ck)
    if (!keys) {
      keys = new Set([looseKey(w)])
      if (/^[وف]/.test(w) && w.length >= 3) keys.add(looseKey(w.slice(1)))
      if (swapWawFa(w)) keys.add(looseKey(swapWawFa(w)))
      // decision 214 (b): the ayah's «أولو» for the Muyassar's «ولو»
      keys.add(looseKey(`أ${w}`))
      keys.add(looseKey(`و${w}`))
      keys.add(looseKey(`ف${w}`))
      // decision 241 (d): the ayah's «كأنما» for the Muyassar's «كأنهم», and its «بذنوبهم» for the Muyassar's «[بسبب] ذنوبهم»
      const ka = /^([وف]?)كأن/.exec(w)
      if (ka) keys.add(looseKey(`${ka[1]}كأنما`))
      if (i > 0 && /^[بلك]/.test(ws[i - 1])) keys.add(looseKey(`${ws[i - 1][0]}${w}`))
      for (let l = 1; l <= 3 && w.length - l >= 3; l++) keys.add(looseKey(w.slice(0, -l)))
      // decision 244 (b): the ayah's verb in another person at a run's start («فأهلكهم» for 8:54 «فأهلكناهم»), and «أني» for «إني» (8:9)
      if (on('start-person')) {
        const pr = OBJ.find((o) => w.endsWith(o) && w.length - o.length >= 3)
        const base = pr ? w.slice(0, -pr.length) : w
        for (const sfx of pr ? ['نا', 'ت', 'تم', 'و'] : ['نا', 'ت', 'تم', 'وا', 'ون']) keys.add(looseKey(`${base}${sfx}${pr ?? ''}`))
      }
      if (splitMimman(w)) keys.add(looseKey(splitMimman(w)[0]))
      if (on('hamza-seat') && HAMZA_SEAT.test(w)) keys.add(looseKey(w.replace(/^([وف]?)([إأ])/, (_, c, h) => `${c}${h === 'إ' ? 'أ' : 'إ'}`)))
      // decisions 245 (b) and 247: a verb of saying in another person, the emphatic lām and nūn, a swapped joined letter, another tense
      if (on('say')) for (const forms of SAY_FORMS) if (forms.includes(w.replace(/^[وف]/, ''))) for (const f of forms) keys.add(looseKey(`${/^[وف]/.test(w) && w.length >= 4 ? w[0] : ''}${f}`))
      if (on('emphatic') && w.length >= 3) keys.add(looseKey(`ل${w}`)).add(looseKey(`ل${w.replace(/^ال/, 'ل')}`))
      if (on('emphatic') && /^[وف]?إن$/.test(w)) keys.add(looseKey(w.replace(/ن$/, 'ما')))
      if (on('emphatic') && i + 1 < ws.length && LAM_HUWA.test(w)) keys.add(looseKey(`ل${ws[i + 1].replace(/^ال/, 'ل').replace(/^لل/, 'ل')}`))
      if (on('naming-sub') && NAME.test(w)) for (const d of ['هذا', 'هذه', 'هذان', 'هذين', 'هاتان', 'هؤلاء', 'ذلك', 'تلك', 'أولئك']) keys.add(d)
      if (on('swap') && JOINED.test(w) && w.length >= 4) for (const l of 'وفبلك') keys.add(looseKey(`${l}${w.slice(1)}`))
      if (on('emphatic')) {
        const v = /^([وف]?)(ل?)(.+)$/.exec(w)
        for (const n of ['ن', 'نن']) {
          const pr = OBJ.find((o) => v[3].endsWith(o) && v[3].length - o.length >= 3)
          keys.add(looseKey(pr ? `${v[1]}${v[2]}${v[3].slice(0, -pr.length)}${n}${pr}` : `${v[1]}ل${v[3]}${n}`))
          if (pr) keys.add(looseKey(`${v[1]}${v[2]}${v[3].slice(0, -pr.length)}ي${n}${pr}`))
        }
      }
      if (on('tense')) for (const k of tenseKeys(w)) keys.add(looseKey(k))
      // decisions 214 (c), 224 (c): the ayah's word with the pronoun whose noun the Muyassar names after it, at a run's start (6:59 «وعند[ه] [الله]»)
      if (w.length >= 2) for (const suf of ['ه', 'ها', 'هم', 'هما', 'هن', 'ك', 'كم', 'نا']) keys.add(looseKey(`${/ة$/.test(raw[i]) ? `${w.slice(0, -1)}ت` : w.replace(/ى$/, 'ي')}${suf}`))
      if (startKeyCache.size > 50000) startKeyCache.clear()
      startKeyCache.set(ck, keys)
    }
    const ps = []
    for (const k of keys) for (const p of at.get(k) ?? []) ps.push(p)
    // the explained ayah's alignment first, then the nearest
    return [...new Set(ps)].sort((x, y) => (dOf.get(toks[x].aya) ?? 0) - (dOf.get(toks[y].aya) ?? 0) || x - y)
  }
  const seen = new Set()
  const found = []
  for (let i = 0; i < ws.length; i++) {
    for (const p of starts(i)) {
      if (seen.has(`${i},${p}`)) continue
      let first = null
      let kind0 = wordEq(M[i], toks[p], true)
      if (kind0 === 'referent' && !named(i, p + 1)) kind0 = inflected(M[i], toks[p])
      if (kind0 && (kind0 !== 'referent' || named(i, p + 1))) first = { idx: [i], tix: [p], e: p + 1, kind: kind0 }
      else {
        const al = anLaStep(ws, raw, i, toks, p)
        if (al) first = { idx: Array.from({ length: al.b - i }, (_, k) => i + k), tix: Array.from({ length: al.e - p }, (_, k) => p + k), e: al.e, kind: 'same' }
        else if (oneForTwo(i, p)) first = { idx: [i], tix: [p, p + 1], e: p + 2, kind: 'same' }
        // decision 241 (d): a run that starts on «ب[سبب] ذنوبهم» (8:52): the noun with the preposition is read as an inserted word before it
        else if (i > 0 && !stops.has(i) && splitPrep(ws[i - 1], M[i], toks[p])) first = { idx: [i], tix: [p], e: p + 1, kind: 'split' }
        // decision 245 (b): «لهو الحق» for «للحق», names for a demonstrative
        else {
          const tf = twoForOne(i, p)
          if (tf) first = { idx: tf.idx, tix: [p], e: p + 1, kind: tf.kind }
        }
      }
      if (!first) continue
      const pairs = [first]
      let cur = first
      for (;;) {
        const nx = step(cur.idx[cur.idx.length - 1], cur.e, cur.kind === 'referent-prep' ? 1 : 0, cur.kind === 'moved' ? movedAl(M[cur.idx[0]], toks[cur.tix[0]]) : null)
        if (!nx) break
        pairs.push(nx)
        cur = nx
      }
      for (const pr of pairs) seen.add(`${pr.idx[0]},${pr.tix[0]}`)
      // decision 252 (c): a word read for the second half of the ayah's «ممن» counts no ayah word
      const count = (ps) => ps.reduce((a, pr) => a + (toks[pr.tix[0]].half2 ? 0 : pr.idx.length), 0)
      if (count(pairs) < n) continue
      // decision 210: the Muyassar weaving its own words all through the ayah's (5:45 «النفس [تقتل] بالنفس والعين [تفقأ] بالعين …») may be its
      // restatement, or a real run with its words chained in (3:179 «وإن تؤمنوا [إيمانا صادقا] وتتقوا [ربكم بطاعته] فلكم أجر عظيم»): past one
      // inserted word in three ayah words (a vocative is not counted) the run is no longer cut, and is reported whole as a 'chain' for the reviewer.
      // Its pieces cut at each insertion (the reading before decision 210) are kept aside for when another reading of these words stands (below)
      const ins = pairs.reduce((a, pr) => a + (pr.why === 'inserted' ? pr.gap.length - (isNaming(pr.gap) ? 1 : 0) : pr.why === 'gloss' ? pr.gap.length - 1 : 0), 0)
      const entry = (part, chain) => {
        const p0 = part[0]
        const why = new Set()
        if (p0 === first && first.kind === 'conj') why.add('conj')
        if (chain) why.add('chain')
        for (const pr of part) {
          if (pr.kind === 'pronoun') why.add('pronoun')
          if (pr.kind === 'wawfa') why.add('waw-fa')
          if (pr.kind === 'hamza') why.add('hamza')
          if (pr.kind === 'referent' || pr.kind === 'referent-prep') why.add('referent')
          if (pr.kind === 'conj-after' || pr.kind === 'conj-pause' || pr.kind === 'moved' || NEW_KINDS.includes(pr.kind)) why.add(pr.kind)
          if (pr.why && pr !== p0) why.add(pr.why)
        }
        const idx = part.flatMap((pr) => pr.idx)
        return { pairs: part.map((pr, k) => (k === 0 ? { ...pr, gap: null, why: null } : pr)), idx, lo: idx[0], hi: idx[idx.length - 1], why, chain }
      }
      if (!(ratio && ins * INSERT_RATIO > count(pairs))) {
        found.push(entry(pairs, false))
        continue
      }
      const pieces = [[]]
      for (const pr of pairs) {
        if (pr.why === 'inserted' || pr.why === 'gloss') pieces.push([])
        pieces[pieces.length - 1].push(pr)
      }
      found.push({ ...entry(pairs, true), pieces: pieces.filter((pc) => count(pc) >= n).map((pc) => entry(pc, false)) })
    }
  }
  // decision 210: a chain whose inserted words another reading takes as the ayah's own words (54:9 «قبل قومك -أيها الرسول- قوم نوح»: «قومك»
  // for the ayah's «قوم», then «[قوم] نوح …», where «قوم نوح …» is read straight) is the worse reading of those words: its pieces stand instead
  const readBy = new Set(found.filter((r) => !r.chain).flatMap((r) => r.idx))
  const chosen = found.flatMap((r) => {
    if (!r.chain) return [r]
    const own = new Set(r.idx)
    for (let i = r.lo; i <= r.hi; i++) if (!own.has(i) && readBy.has(i)) return r.pieces
    return [r]
  })
  // the same words read again in another ayah (12:96 «أعلم من الله ما لا تعلمون», and 12:86 «وأعلم …») add nothing: the first reading, the
  // nearest to the explained ayah, stands
  const kept = []
  for (const r of chosen) {
    const set = new Set(r.idx)
    if (!kept.some((k) => r.idx.every((i) => k.set.has(i)))) kept.push({ ...r, set })
  }
  // overlapping runs, or runs that touch with no stop between them, are one run (as the windows of the scan before were)
  // decision 247 (a): runs that touch are one only where their ayah words are next to each other: an ayah word the Muyassar drops between
  // them cuts (9:111 «أنفسهم [وأموالهم] بأن لهم»)
  kept.sort((x, y) => x.lo - y.lo || y.hi - x.hi)
  const tixHi = (r) => r.pairs[r.pairs.length - 1].tix[r.pairs[r.pairs.length - 1].tix.length - 1]
  const merged = []
  for (const r of kept) {
    const last = merged[merged.length - 1]
    if (last && (r.lo <= last.hi || (r.lo === last.hi + 1 && !stops.has(r.lo) && (!on('adjacent') || r.pairs[0].tix[0] === last.tixHi + 1)))) {
      if (r.hi >= last.hi) last.tixHi = tixHi(r)
      last.hi = Math.max(last.hi, r.hi)
      last.parts.push(r)
    } else merged.push({ lo: r.lo, hi: r.hi, parts: [r], tixHi: tixHi(r) })
  }
  const out = []
  for (const g of merged) {
    // each Muyassar word of the run that one of its parts reads as the ayah's, with the ayah's word for it
    const ayahOf = new Map()
    const why = new Set()
    const pronounAt = new Set()
    const wawFaAt = new Set()
    const hamzaAt = new Set()
    const referentAt = new Set()
    const conjAfterAt = new Set()
    const conjPauseAt = new Set()
    const movedAt = new Set()
    const kindAt = Object.fromEntries(NEW_KINDS.map((k) => [k, new Set()]))
    const labels = []
    const label = (a) => (dOf.get(a) === 0 ? `${sura}:${a} (own)` : `${sura}:${a} (±${dOf.get(a)})`)
    let near0 = false
    // decision 249 (a): each word takes the ayah word of the nearest ayah that reads it (2:149 «من ربك» is its own, not 2:144's «من ربهم»)
    const partD = (r) => Math.min(...r.pairs.flatMap((pr) => pr.tix.map((t) => dOf.get(toks[t].aya) ?? 0)))
    if (on('prefer-own'))
      for (const r of [...g.parts].sort((x, y) => partD(x) - partD(y)))
        for (const pr of r.pairs) {
          const aw = pr.tix.map((t) => toks[t].w).join(' ')
          pr.idx.forEach((i, k) => {
            if (!ayahOf.has(i)) ayahOf.set(i, k === 0 ? aw : '')
          })
        }
    for (const r of g.parts) {
      const ayat = new Set()
      for (const pr of r.pairs) {
        if (pr.kind === 'pronoun') for (const i of pr.idx) pronounAt.add(i)
        if (pr.kind === 'wawfa') for (const i of pr.idx) wawFaAt.add(i)
        if (pr.kind === 'hamza') for (const i of pr.idx) hamzaAt.add(i)
        if (pr.kind === 'referent' || pr.kind === 'referent-prep') for (const i of pr.idx) referentAt.add(i)
        if (pr.kind === 'conj-after') for (const i of pr.idx) conjAfterAt.add(i)
        if (pr.kind === 'conj-pause') for (const i of pr.idx) conjPauseAt.add(i)
        if (pr.kind === 'moved') for (const i of pr.idx) movedAt.add(i)
        if (NEW_KINDS.includes(pr.kind)) for (const i of pr.idx) kindAt[pr.kind].add(i)
        const aw = pr.tix.map((t) => toks[t].w).join(' ')
        pr.idx.forEach((i, k) => {
          if (!ayahOf.has(i)) ayahOf.set(i, k === 0 ? aw : '')
        })
        for (const t of pr.tix) ayat.add(toks[t].aya)
      }
      for (const w of r.why) why.add(w)
      const list = [...ayat].sort((x, y) => x - y)
      const l = list.length === 1 ? label(list[0]) : `${sura}:${list[0]}–${list[list.length - 1]} (a run across ayat)`
      if (!labels.includes(l)) labels.push(l)
      if (list.some((a) => (dOf.get(a) ?? 0) <= OWN_RADIUS)) near0 = true
    }
    const idx = [...ayahOf.keys()].sort((x, y) => x - y)
    const inserted = []
    for (let k = 1; k < idx.length; k++) if (idx[k] > idx[k - 1] + 1) inserted.push(ws.slice(idx[k - 1] + 1, idx[k]))
    // a gap that another part reads straight (an ayah word) is no insertion: the gaps are read again from the merged run
    why.delete('inserted')
    why.delete('vocative')
    why.delete('gloss')
    why.delete('naming')
    for (const gap of inserted) {
      why.add(gapWhy(gap))
      if (isNaming(gap)) why.add('naming')
      if (prepNoun(gap)) why.add('prep-noun')
      if (negDesc(gap)) why.add('neg')
    }
    if (![...idx].some((i) => pronounAt.has(i))) why.delete('pronoun')
    if (![...idx].some((i) => wawFaAt.has(i))) why.delete('waw-fa')
    if (![...idx].some((i) => hamzaAt.has(i))) why.delete('hamza')
    if (![...idx].some((i) => referentAt.has(i))) why.delete('referent')
    if (![...idx].some((i) => conjAfterAt.has(i))) why.delete('conj-after')
    if (![...idx].some((i) => conjPauseAt.has(i))) why.delete('conj-pause')
    if (![...idx].some((i) => movedAt.has(i))) why.delete('moved')
    for (const k of NEW_KINDS) if (![...idx].some((i) => kindAt[k].has(i))) why.delete(k)
    // decision 210: the chain is read again on the merged run's own insertions
    why.delete('chain')
    if (ratio && chained(inserted, idx.length)) why.add('chain')
    // decision 196: no ayah within four of the explained ones has these words, so the scan before could not see them
    if (!near0) {
      why.add('distance')
      // review 31 (decision 156), on a farther ayah of the same sura: the Muyassar restating its own ayah within two word edits is the window's,
      // not a quote of the farther one (10:55 «ما في السموات وما في الأرض» for «ما في السماوات والأرض», which 10:68 says word for word)
      // (9:55 «… أن يعذبهم بها في الحياة الدنيا»: its own «ليعذبهم بها في الحياة الدنيا», not 9:85 «أن يعذبهم بها في الدنيا»), read with its
      // inserted words or without them
      if (Math.min(windowEdits(ws.slice(idx[0], idx[idx.length - 1] + 1), ownSeq), windowEdits(idx.map((i) => ws[i]), ownSeq)) <= WINDOW_EDITS) continue
    }
    const lo = idx[0]
    const hi = idx[idx.length - 1]
    // decision 247 (a): a particle at the run's end before the verb the Muyassar restores from the ayah's elided structure is the ayah's (9:29
    // «الذين لا يؤمنون بالله، ولا [يؤمنون] بالبعث»): the verb is the ayah's word before it in the same ayah
    let afterRestored = false
    if (on('after-restored') && hi + 1 < ws.length && !stops.has(hi + 1) && particle(ws[hi])) {
      const lt = g.tixHi
      for (let q = lt - 1; q >= 0 && toks[q].aya === toks[lt].aya && !afterRestored; q--) afterRestored = ['same', 'agree', 'person', 'tense'].includes(wordEq(M[hi + 1], toks[q], false))
    }
    out.push({
      ...(afterRestored ? { afterRestored } : {}),
      words: idx.map((i) => ws[i]),
      ayah: idx.map((i) => ayahOf.get(i)),
      idx,
      text: raw.slice(lo, hi + 1).join(' '),
      raws: raw.slice(lo, hi + 1),
      pronounAt: [...pronounAt],
      wawFaAt: [...wawFaAt],
      hamzaAt: [...hamzaAt],
      referentAt: [...referentAt],
      conjAfterAt: [...conjAfterAt],
      conjPauseAt: [...conjPauseAt],
      movedAt: [...movedAt],
      kindAt: Object.fromEntries(NEW_KINDS.map((k) => [k, [...kindAt[k]]])),
      // decision 224 (a): the run's words with a full stop before them (decision 71 reads the words past a stop)
      cutAt: idx.map((i, k) => (k > 0 && anyStop(idx[k - 1] + 1, i) ? k : -1)).filter((k) => k > 0),
      full: ws.slice(lo, hi + 1),
      inserted,
      why: [...why],
      before: lo === 0 ? null : stops.has(lo) ? BREAK : ws[lo - 1],
      after: hi + 1 >= ws.length ? null : stops.has(hi + 1) ? BREAK : ws[hi + 1],
      refs: labels,
    })
  }
  return out
}

/** Decision 206 (b): the shortest ayah that is reported when the Muyassar restates it whole. */
export const MIN_WHOLE = 3
/** Decision 206 (b): the whole ayat of MIN_WHOLE words or more, among the explained ones and the OWN_RADIUS on each side, that `ar` restates:
 *  every word of the ayah, in order, with up to MAX_INSERTED inserted words in all (vocatives aside) under the same rules as a run's (no
 *  particle, preposition or relative noun; not across a stop). The one-in-three ratio of a long run is not read here: two words in a short ayah
 *  are what the decision allows. Each run as wordingRuns gives it, with 'whole' in its `why`. A stop mark of the ayah («ۖ») is no word. */
export function wholeAyahRuns(ar, sura, near) {
  const out = []
  // the explained ayat first, then the nearest: when two ayat say the same words (109:3 and 109:5), the nearer one names the run
  for (const x of [...near].sort((a, b) => a.d - b.d || a.aya - b.aya)) {
    if (x.d > OWN_RADIUS) continue
    const one = [x]
    const { toks } = suraTokens(sura, one)
    if (toks.length < MIN_WHOLE) continue
    const want = ` ${toks.map((t) => t.w).join(' ')} `
    // read with n one under the ayah's length (its «أن لا» may be the Muyassar's one «ألا»), so that two shorter runs that touch are never merged
    // into a whole one (the «و»/«ف» difference stays at a run's first word, after an inserted word and where the ayah pauses only: 11:3 below;
    // decision 224 (b) reads 6:85 «… وإلياس، وكل هؤلاء …» for «… وَإِلْيَاسَ ۖ كُلٌّ …» as one run)
    for (const r of wordingRuns(ar, sura, one, Math.max(MIN_WHOLE, toks.length - 1), { ratio: false })) {
      const ins = insertedCount(r.inserted)
      if (ins > MAX_INSERTED) continue
      if (!` ${r.ayah.filter(Boolean).join(' ')} `.includes(want)) continue
      out.push({ ...r, why: [...r.why.filter((w) => w !== 'distance'), 'whole'] })
    }
  }
  return out
}

/** Decision 223 (a): the whole ayat of MIN_WHOLE words or more, among the explained ones and the OWN_RADIUS on each side, that `ar` restates in
 *  another order (23:95 «وإننا لقادرون على أن نريك ما نعدهم» for «وإنا على أن نريك ما نعدهم لقادرون»): as many consecutive words of one
 *  sentence as the ayah has, each the ayah's word under the checker's folds (with «و»/«ف» at the first, «إننا» for «إنا»), in the ayah's order
 *  but for one word moved. No inserted word. Each as wholeAyahRuns gives a run, with `why` 'whole' and 'reordered' and `ayahOrder`, the ayah's
 *  words in its order (the row declares them so). The same order is wholeAyahRuns'. */
export function reorderedWholeRuns(ar, sura, near) {
  const out = []
  const { ws, raw, stops } = sentenceWords(ar)
  const M = ws.map((w, i) => ({ w, raw: raw[i] }))
  const ok = (r) => r === 'same' || r === 'conj' || r === 'wawfa'
  for (const x of [...near].sort((a, b) => a.d - b.d || a.aya - b.aya)) {
    if (x.d > OWN_RADIUS) continue
    const { toks: T } = suraTokens(sura, [x])
    const L = T.length
    if (L < MIN_WHOLE || L > ws.length) continue
    for (let s = 0; s + L <= ws.length; s++) {
      let cut = false
      for (let k = s + 1; k < s + L && !cut; k++) cut = stops.has(k)
      if (cut) continue
      // e(k, t): the window's word k stands for the ayah's word t
      const e = (k, t) => ok(wordEq(M[s + k], T[t], k === 0))
      if (!(e(0, 0) || e(0, 1) || e(1, 0))) continue
      let f = 0
      while (f < L && e(f, f)) f++
      if (f === L) continue
      // the ayah's word for each window word, when one word moved: (a) the ayah's word f later in the window, at r; (b) the window's word f is
      // the ayah's word k, from later in the ayah
      let map = null
      for (let r = f + 1; r < L && !map; r++) {
        if (!e(r - 1, r)) break
        if (!e(r, f)) continue
        let k = r + 1
        while (k < L && e(k, k)) k++
        if (k === L) map = Array.from({ length: L }, (_, q) => (q < f || q > r ? q : q === r ? f : q + 1))
      }
      for (let k = f + 1; k < L && !map; k++) {
        if (!e(k, k - 1)) break
        if (!e(f, k)) continue
        let j = k + 1
        while (j < L && e(j, j)) j++
        if (j === L) map = Array.from({ length: L }, (_, q) => (q < f || q > k ? q : q === f ? k : q - 1))
      }
      if (!map) continue
      const idx = Array.from({ length: L }, (_, q) => s + q)
      const why = ['whole', 'reordered']
      if (wordEq(M[s], T[map[0]], true) === 'conj') why.unshift('conj')
      out.push({
        words: ws.slice(s, s + L),
        ayah: map.map((t) => T[t].w),
        ayahOrder: T.map((t) => t.w),
        idx,
        text: raw.slice(s, s + L).join(' '),
        raws: raw.slice(s, s + L),
        pronounAt: [],
        wawFaAt: [],
        hamzaAt: [],
        referentAt: [],
        full: ws.slice(s, s + L),
        inserted: [],
        why,
        before: s === 0 ? null : stops.has(s) ? BREAK : ws[s - 1],
        after: s + L >= ws.length ? null : stops.has(s + L) ? BREAK : ws[s + L],
        refs: [x.d === 0 ? `${sura}:${x.aya} (own)` : `${sura}:${x.aya} (±${x.d})`],
      })
    }
  }
  return out
}

/** Decision 240 (b), on 223 (a): a part of an ayah, MIN_OWN_RUN words or more and not the whole of it, that `ar` restates in another order, one
 *  word moved (21:60 «سمعنا فتى يقال له إبراهيم، يذكر [الأصنام]» for «سمعنا فتى يذكرهم يقال له إبراهيم»): consecutive words of one sentence,
 *  each the ayah's word under the folds a run reads (a pronoun named by one noun after it, 'referent', among them), in the ayah's order but for
 *  the one moved word. Read in the explained ayat and the OWN_RADIUS on each side; each as reorderedWholeRuns gives a run, with `why` 'reordered'
 *  (not 'whole') and `ayahOrder`, the ayah's words of the part in its order. The first Muyassar word stands in its place or is the next one. */
export function reorderedPartRuns(ar, sura, near, n = MIN_OWN_RUN) {
  const out = []
  const { ws, raw, stops } = sentenceWords(ar)
  if (ws.length < n) return out
  const M = ws.map((w, i) => ({ w, raw: raw[i] }))
  const OK = new Set(['same', 'conj', 'wawfa', 'pronoun', 'hamza', 'person', 'agree', 'kaanna', 'referent'])
  for (const x of [...near].sort((a, b) => a.d - b.d || a.aya - b.aya)) {
    if (x.d > OWN_RADIUS) continue
    const { toks: T, at } = suraTokens(sura, [x])
    const L = T.length
    if (L <= n) continue
    // one ayah word t read at the Muyassar's word i: the Muyassar words it takes (two with the noun that names its pronoun), or null
    const take = (i, t, first) => {
      if (i >= ws.length || (!first && stops.has(i))) return null
      const r = wordEq(M[i], T[t], first)
      if (!r || !OK.has(r)) return null
      if (r !== 'referent') return { idx: [i], next: i + 1, r }
      if (i + 1 >= ws.length || stops.has(i + 1) || cutsWord(ws[i + 1])) return null
      return { idx: [i], noun: i + 1, next: i + 2, r }
    }
    // the ayah's words in `order`, read from the Muyassar's word s on, as far as they go: { used (how many), steps }
    const walk = (s, order, first = true) => {
      const steps = []
      let i = s
      for (const t of order) {
        const st = take(i, t, first && i === s)
        if (!st) break
        steps.push({ ...st, t })
        i = st.next
      }
      return steps
    }
    const best = new Map()
    for (let s = 0; s < ws.length; s++) {
      const keys = new Set([looseKey(ws[s])])
      if (/^[وف]/.test(ws[s]) && ws[s].length >= 3) keys.add(looseKey(ws[s].slice(1)))
      const anchors = new Set()
      for (const k of keys) for (const a of at.get(k) ?? []) anchors.add(a)
      for (const a0 of anchors)
        for (const a of [a0, a0 - 1]) {
          if (a < 0) continue
          // the ayah's order from a, with one word moved where the straight reading stops (at f): (A) the word at a+f read later, after k words
          // that are read straight; (B) a word from later, a+f+k, read at f
          const seq = (lo, hi) => Array.from({ length: Math.max(0, hi - lo) }, (_, q) => lo + q)
          const straight = walk(s, seq(a, L))
          const f = a === a0 ? straight.length : 0
          if (a === a0 ? f < 1 || f >= L - a : !take(s, a + 1, true)) continue
          const tries = []
          const iF = f ? straight[f - 1].next : s
          const midSteps = walk(iF, seq(a + f + 1, L), !f)
          for (let k = 1; k <= midSteps.length; k++) tries.push({ mv: a + f, order: [...seq(a, a + f), ...seq(a + f + 1, a + f + 1 + k), a + f, ...seq(a + f + k + 1, L)] })
          if (f) for (let k = 1; a + f + k < L; k++) if (take(iF, a + f + k, false)) tries.push({ mv: a + f + k, order: [...seq(a, a + f), a + f + k, ...seq(a + f, a + f + k), ...seq(a + f + k + 1, L)] })
          for (const { mv, order } of tries) {
            // the moved word is a word of meaning, not a particle or preposition the Muyassar says again in its own clause (7:50 «من الطعام»)
            if (cutsWord(T[mv].w) || particle(T[mv].w) || T[mv].w.length < 3) continue
            const steps = walk(s, order)
            // the steps read must take the ayah's words a..a+u-1, the moved one among them, and not in the ayah's order
            const used = steps.map((st) => st.t)
            const u = used.length
            if (u < n || u >= L) continue
            const sorted = [...used].sort((p, q) => p - q)
            if (sorted[0] !== a || sorted[u - 1] !== a + u - 1 || used.every((t, q) => t === a + q)) continue
            const end = steps[u - 1].next
            const key = `${s}`
            const prev = best.get(key)
            if (!prev || u > prev.u) best.set(key, { s, end, u, steps, a, mv })
          }
        }
    }
    for (const { s, end, u, steps, a, mv } of best.values()) {
      const idx = steps.map((st) => st.idx[0])
      const nouns = steps.filter((st) => st.noun != null)
      const why = ['reordered']
      if (steps[0].r === 'conj') why.unshift('conj')
      for (const k of ['pronoun', 'hamza', 'person', 'agree', 'kaanna', 'referent']) if (steps.some((st) => st.r === k)) why.push(k)
      const at = (k) => steps.filter((st) => st.r === k).map((st) => st.idx[0])
      out.push({
        words: idx.map((i) => ws[i]),
        ayah: steps.map((st) => T[st.t].w),
        ayahOrder: T.slice(a, a + u).map((t) => t.w),
        idx,
        movedIdx: steps.find((st) => st.t === mv).idx[0],
        text: raw.slice(s, end).join(' '),
        raws: raw.slice(s, end),
        pronounAt: at('pronoun'),
        wawFaAt: [],
        hamzaAt: at('hamza'),
        referentAt: at('referent'),
        kindAt: Object.fromEntries(NEW_KINDS.map((k) => [k, at(k)])),
        full: ws.slice(s, end),
        inserted: nouns.map((st) => [ws[st.noun]]),
        why,
        before: s === 0 ? null : stops.has(s) ? BREAK : ws[s - 1],
        after: end >= ws.length ? null : stops.has(end) ? BREAK : ws[end],
        refs: [x.d === 0 ? `${sura}:${x.aya} (own)` : `${sura}:${x.aya} (±${x.d})`],
      })
    }
  }
  // a part read within a longer one is that one
  return out.filter((r) => !out.some((o) => o !== r && o.idx.length > r.idx.length && r.idx.every((i) => o.idx.includes(i))))
}

/** The spans a row declares, as { words, edge?, lo?, hi?, raw? } (words as wordsOf gives them; raw the Arabic with its marks, when the row has it). */
export function declaredSpans(row, ayahText) {
  const out = []
  for (const s of humanQuoteSpans(Array.isArray(row?.humanQuotes) ? row.humanQuotes : [], ayahText)) out.push(s)
  for (const q of Array.isArray(row?.humanQuotes) ? row.humanQuotes : []) if (typeof q?.ar === 'string' && q.ar.trim()) out.push({ words: wordsOf(q.ar), edge: [], raw: q.ar })
  const ar = String(row?.ar ?? '')
  const list = Array.isArray(row?.partialQuotes) ? row.partialQuotes : []
  for (const p of list) if (p && typeof p === 'object' && typeof p.ar === 'string') out.push({ words: wordsOf(p.ar), edge: [], raw: p.ar })
  // the Muyassar's own braces and, when the row names an unmarked partial quote by its ref, the spans it marks in «…» or "…"
  for (const m of ar.matchAll(/\{([^}]*)\}|﴿([^﴾]*)﴾/g)) out.push({ words: wordsOf((m[1] ?? m[2]).replace(/\(\d+:\d+\)/, ' ')), edge: [] })
  if (list.some((p) => typeof p === 'string')) for (const m of ar.matchAll(/«([^»]+)»|"([^"]+)"|“([^”]+)”/g)) out.push({ words: wordsOf(m[1] ?? m[2] ?? m[3]), edge: [] })
  for (const h of Array.isArray(row?.hadithQuotes) ? row.hadithQuotes : []) if (typeof h?.ar === 'string') out.push({ words: wordsOf(h.ar), edge: [] })
  for (const e of Array.isArray(row?.hadithExceptions) ? row.hadithExceptions : []) if (typeof e?.run === 'string') out.push({ words: wordsOf(e.run), edge: [] })
  return out.filter((s) => s.words.length)
}

/** The particles that may stand at the edge of a run: the checker's own (decision 156 review 32: «ثم», «و»/«ف» on a particle) and the bare ones
 *  the Muyassar's clause opens with («قد», «إن», «أن», «ما», «لا», «إلا», «لقد» …, and decision 206 (a) «ألا», «أفلا»). */
// decision 242 (b): «فهل» (and «هل», «وهل») opening the Muyassar's question (35:43 «إلا بأهله، فهل ينتظر …»)
const BARE_PARTICLE = /^(?:قد|إن|ان|أن|لقد|لا|لم|لن|ما|إذ|إذا|إلا|الا|لو|لما|ألا|أفلا|هل|فهل|وهل)$/
/** Decision 180: a relative noun («الذين», «التي» …) that heads a clause of the Muyassar's own is read as the particles are. */
const RELATIVE = /^[وف]?(?:الذي|الذين|التي|اللاتي|اللائي|اللذان|اللذين|اللتان|اللتين)$/
const particle = (w) => EDGE_PARTICLE.test(w ?? '') || BARE_PARTICLE.test(w ?? '') || RELATIVE.test(w ?? '')
/** Decision 173 (b) on the trailing edge: a particle (or «و»/«ف» on a subject pronoun: the checker's «وهم», and «ونحن» of 3:84 «… منهم،
 *  ونحن لله وحده منقادون») that opens a clause of the Muyassar's own is not the ayah's wording. It opens the Muyassar's clause when the next
 *  Muyassar word is not the ayah's next word (else the run would go on). A particle that ends the text opens no clause, and the run stands. */
const TRAIL_PRONOUN = /^[وف](?:نحن|أنتم|أنتن|أنت|أنا|هن|هما|أنتما)$/
/** Decision 223 (5:115): «فمن»/«ومن», conditional or relative, opening the Muyassar's clause («عليكم، فمن يجحد منكم»). A bare «من» is not read
 *  so: at a run's end it is as often the preposition. Decision 222 (d): «يا» opening the Muyassar's vocative (5:100 «فاتقوا الله يا أصحاب
 *  العقول»). */
const TRAIL_OPEN = /^(?:[وف]من|يا)$/
const trailOut = (w, after) => (particle(w) || TRAIL_PRONOUN.test(w ?? '') || TRAIL_OPEN.test(w ?? '')) && after != null && after !== BREAK
/** Decision 212 (c): «ما أنا» (and «وما أنا», «فما أنا») opening the Muyassar's clause at the run's end drops whole, as «ونحن» does: two words. */
const trailMaAna = (words, after) => words.length >= 2 && /^[وف]?ما$/.test(words[words.length - 2]) && words[words.length - 1] === 'أنا' && after != null && after !== BREAK
const trailCount = (words, after) => (trailMaAna(words, after) ? 2 : trailOut(words[words.length - 1], after) ? 1 : 0)
/** Decision 182 on the leading edge (the reviews' reading of decision 173 there, 2:220 and 34:12): the mirror of a particle that opens the
 *  Muyassar's next clause is a preposition governed by the Muyassar's word before it, whose head stands outside the run: 2:220 «في» of
 *  «فيما ينفعكم» (decision 179), 34:12 «من الجن» of «وسخرنا له», 33:53 «لكم» of «وما ينبغي». A word at the start of the text or of a sentence
 *  has no such head, and stays. A particle at the leading edge, bare or joined («قد» of 60:1, «إذا» of 84:21, «ما» of 34:1, «ولا» of 3:84,
 *  «ثم لا» of 2:262), and a relative noun there, head the ayah's words that follow them, whose verb is the ayah's: they stay (decision 173 (b),
 *  decision 180 (b)). An adverb stays too (33:5 «عند», decision 182). Only a bare preposition is read so: with «و»/«ف» its head is not
 *  known from the word before. */
// decision 241 (d): with the singular «ك» too («إليك», 7:156 «إنا رجعنا تائبين إليك، قال …»)
const PREPOSITION = /^(?:في|فيه|فيها|فيهم|فيكم|فيك|من|منه|منها|منهم|منكم|منك|عن|عنه|عنها|عنهم|عنكم|عنك|على|عليه|عليها|عليهم|عليكم|علينا|عليك|إلى|إليه|إليها|إليهم|إليكم|إلينا|إليك|له|لها|لهم|لكم|لنا|لك|به|بها|بهم|بكم|بنا|بك)$/
/** The same, with the first person and the dual («لي», «مني», «عليهما»): read only inside a run, as an inserted word (decision 115). */
const PREPOSITION_MORE = /^[وف]?(?:لي|بي|مني|عني|علي|إلي|فينا|منا|عنا|لهما|بهما|منهما|عنهما|عليهما|إليهما|فيهما)$/
const leadOut = (w, before) => PREPOSITION.test(w ?? '') && before != null && before !== BREAK
/** The run's words that are the ayah's wording once its excluded edges are left out: under `n` is no run (decision 173: six words whose sixth
 *  opens the Muyassar's clause are five; 33:53 «لكم أن تؤذوا رسول الله ولا أن», both edges out, is five). `before`/`after` undefined: that
 *  edge touches a declared word of the ayah, so it is the ayah's and stays. */
const tooShort = (words, n, before, after) => words.length - (leadOut(words[0], before) ? 1 : 0) - trailCount(words, after) < n

/** The words of `run` that a declared span covers: the whole run (as decision 156 reads a quote), or the stretches of 3+ words it shares with one. */
function coverage(run, spans, text, n) {
  const words = run.words
  const str = words.join(' ')
  for (const s of spans) {
    if (quotedRun(words, s, n)) return null
    if (s.raw && words.length >= 2 && ayahWordsOf(str, s.raw) !== null) return null
  }
  if (keptIn(run, text)) return null
  const cov = new Array(words.length).fill(false)
  const full = (s) => {
    for (let i = 0; i + s.words.length <= words.length; i++) if (s.words.every((w, k) => words[i + k] === w)) return true
    return false
  }
  for (const s of spans) {
    // a span the run says whole elsewhere is that place's quote, not a part of its edge (de 17:54 «إن يشأ يرحمكم … أو إن يشأ»)
    const once = !full(s)
    for (let i = 0; i < words.length; i++)
      for (let t = 0; t < s.words.length; t++) {
        let l = 0
        while (i + l < words.length && t + l < s.words.length && words[i + l] === s.words[t + l]) l++
        // decision 224 (a): two words at the run's edge that open the declared span, which carries on past the run («ألا له» of «ألا له الحكم»,
        // de 6:62), or that close it at the run's start; not words from inside it (de 57:20 «الحياة الدنيا» of «أنما الحياة الدنيا لعب ولهو»)
        const edge = once && l >= 2 && ((i === 0 && t > 0 && t + l === s.words.length) || (i + l === words.length && t === 0 && l < s.words.length))
        if (l >= Math.min(MIN_STRETCH, s.words.length) || edge) for (let k = 0; k < l; k++) cov[i + k] = true
      }
  }
  return cov
}
/** The stretches of the translation written in Arabic letters (whitespace-separated tokens with no letter of another script), as spans. */
const keptSegments = (text) => {
  const segs = [[]]
  for (const tk of String(text ?? '').split(/\s+/)) {
    if (/\p{Script=Arabic}/u.test(tk) && !/[\p{L}\p{N}]/u.test(tk.replace(/[\p{Script=Arabic}\p{M}]/gu, ''))) segs[segs.length - 1].push(tk)
    else if (segs[segs.length - 1].length) segs.push([])
  }
  return segs.map((s) => ({ words: wordsOf(s.join(' ')) })).filter((x) => x.words.length)
}
/** Decision 201 (b): a run is read as declared in the Muyassar's words or in the ayah's words it stands for (a quote of «وإذا لقوا …» declares
 *  the Muyassar's «إذا لقوا …»; «تعبد» declares «تعبده»), and the translation may keep its Arabic bytes with the inserted words in them. */
function runCoverage(run, spans, text, n) {
  if (run.full && keptIn({ words: run.full }, text)) return null
  // the Arabic bytes the translation keeps of a part of the run (a run that inserted words lengthen) declare that part
  if (run.full) spans = [...spans, ...keptSegments(text)]
  const a = coverage(run, spans, text, n)
  if (a === null) return null
  if (borrowed(run, spans)) return null
  if (!run.ayah || !run.ayah[0] || run.ayah.join(' ') === run.words.join(' ')) return a
  // the ayah's view: its word for each run word, two for the ayah's «أن لا» where the Muyassar writes «ألا», and none for the second of the
  // Muyassar's «أن لا» where the ayah writes «ألا» (decisions 238 (d) and 242 (b): 6:151, 19:24); owner: the run words each view word stands for
  const view = []
  const owner = []
  run.ayah.forEach((w, k) => {
    if (!w) owner[owner.length - 1]?.push(k)
    else
      for (const x of w.split(' ')) {
        view.push(x)
        owner.push([k])
      }
  })
  // decision 252 (c): the ayah's view has «ممن» in two words, and so do the spans read against it
  const b = coverage({ words: view }, spans.map((s) => ({ ...s, words: s.words.flatMap((w) => splitMimman(w) ?? [w]) })), text, n)
  if (b === null) return null
  const fromView = a.map(() => true)
  for (let v = 0; v < view.length; v++) for (const k of owner[v]) fromView[k] = fromView[k] && b[v]
  return a.map((x, i) => x || fromView[i])
}

/** Decisions 238 (d) and 159: the Muyassar's words that another ayah says, which the row declares from that ayah (35:11 «ثم جعل نسله من …», the
 *  words of 32:8, quoted whole), or that it borrows into its own ayah's wording (9:55 «أن يعذبهم بها في الحياة الدنيا», the «أن يعذبهم» of
 *  9:85), which the row declares by its own ayah's quote: the run as the Muyassar writes it (inserted words included) is a stretch of a declared
 *  span, or, when a part of it is read in an ayah other than the explained ones, within WINDOW_EDITS word edits of one with one word changed at
 *  least, one word left out at most, and four words the same (a quote that leaves the run's words out is no declaration of them: decision
 *  224 (a); three words of 28:31 «وأن ألق عصاك» are no restatement of 28:30's «أن يا موسى»). */
function borrowed(run, spans) {
  const full = (run.full ?? run.words).map((w) => w.replace(/^[وف](?=..)/, ''))
  if (full.length < 3) return false
  const other = (run.refs ?? []).some((r) => !/\(own\)$/.test(r))
  for (const s of spans) {
    const sw = s.words.map((w) => w.replace(/^[وف](?=..)/, ''))
    // e[i][j] = the fewest { edits, left out, changed } that make full[0..i) end at sw[j] (a free start in sw)
    let prev = sw.map(() => ({ e: 0, out: 0, ch: 0 })).concat([{ e: 0, out: 0, ch: 0 }])
    for (let i = 1; i <= full.length; i++) {
      const cur = [{ e: prev[0].e + 1, out: prev[0].out + 1, ch: prev[0].ch }]
      for (let j = 1; j <= sw.length; j++) {
        const same = full[i - 1] === sw[j - 1]
        const opts = [
          { e: prev[j - 1].e + (same ? 0 : 1), out: prev[j - 1].out, ch: prev[j - 1].ch + (same ? 0 : 1) },
          { e: prev[j].e + 1, out: prev[j].out + 1, ch: prev[j].ch },
          { e: cur[j - 1].e + 1, out: cur[j - 1].out, ch: cur[j - 1].ch },
        ]
        cur.push(opts.reduce((x, y) => (y.e < x.e || (y.e === x.e && y.out < x.out) ? y : x)))
      }
      prev = cur
    }
    for (const c of prev) {
      if (c.e === 0) return true
      if (other && c.e <= WINDOW_EDITS && c.out <= 1 && c.ch >= 1 && full.length - c.ch - c.out >= 4) return true
    }
  }
  return false
}

/** Decision 224 (b): the Muyassar's interjection between two dashes, of any length (withoutInterjections reads forty letters). */
const withoutLongInterjections = (ar) => String(ar ?? '').replace(/-\s*[^-\n]{1,200}?\s*-/g, ' ')
/** Decision 71 (as decision 106 reads it): the undeclared words i0..j-1 of `run` are one or two words past a stop at its edge, and the run's
 *  words on the other side of that stop reach `n`: they stay translated. */
function pastStop(run, i0, j, n) {
  const cuts = run.cutAt ?? []
  const len = run.words.length
  if (!cuts.length || j - i0 > 2) return false
  const last = cuts[cuts.length - 1]
  const first = cuts[0]
  if (j === len && i0 >= last && len - last <= 2 && last >= n) return true
  if (i0 === 0 && j <= first && first <= 2 && len - first >= n) return true
  return false
}

const wordingCache = new WeakMap()
/** The words i0..j-1 of a run, with the Muyassar's text they stand in (inserted words included) and what the scan before decision 201 (b) could
 *  not read in them. */
// Decision 210: a piece of a chain keeps 'chain' while it holds an inserted word (the run was found because the ratio no longer cuts: 12:100
// «لطيف [التدبير] لما يشاء إنه هو العليم [بمصالح عباده] الحكيم», «لطيف» declared, is past the ratio whole, not in its undeclared piece).
function piece(run, i0, j) {
  const words = run.words.slice(i0, j)
  if (!run.idx) return { words, refs: run.refs, text: words.join(' '), inserted: [], why: [] }
  const idx = run.idx.slice(i0, j)
  const inserted = []
  for (let k = 1; k < idx.length; k++) if (idx[k] > idx[k - 1] + 1) inserted.push(run.full.slice(idx[k - 1] + 1 - run.idx[0], idx[k] - run.idx[0]))
  const at = { pronoun: run.pronounAt, 'waw-fa': run.wawFaAt, hamza: run.hamzaAt, referent: run.referentAt, 'conj-after': run.conjAfterAt, 'conj-pause': run.conjPauseAt, moved: run.movedAt, ...(run.kindAt ?? {}) }
  const why = run.why.filter((w) =>
    w === 'conj' ? i0 === 0 : w in at ? idx.some((i) => (at[w] ?? []).includes(i)) : w === 'chain' ? inserted.some((g) => !VOCATIVE.test(g.join(' '))) : w === 'inserted' || w === 'vocative' || w === 'gloss' ? inserted.some((g) => gapWhy(g) === w) : w === 'naming' ? inserted.some(isNaming) : w === 'prep-noun' ? inserted.some(prepNoun) : w === 'neg' ? inserted.some(negDesc) : true,
  )
  return { words, refs: run.refs, text: run.raws.slice(idx[0] - run.idx[0], idx[idx.length - 1] - run.idx[0] + 1).join(' '), inserted, why }
}

/** Decision 232 (a): a speech verb that brings in the quote («قال», «قالوا», «قل», with «و»/«ف»), and a bare particle or preposition (alone or
 *  with its pronoun; not a relative noun, which is a noun, nor an adverb). */
const SPEECH_VERB = /^[وف]?(?:قال|قالا|قالت|قالوا|قل|قولوا)$/
const BARE_EDGE = /^[وف]?(?:من|في|عن|على|إلى|أو|يا|ثم|بل|حتى|كما|لكن)$/
const bareParticle = (w) => !RELATIVE.test(w) && (BARE_PARTICLE.test(w) || EDGE_PARTICLE.test(w) || PREPOSITION.test(w) || PREPOSITION_MORE.test(w) || GAP_PARTICLE.test(w) || JOINED_PARTICLE.test(w) || BARE_EDGE.test(w))
/** Decision 232 (a): the one-word undeclared rest i0..j-1 of a run that stays translated: a speech verb with the run's declared words after it,
 *  or a bare particle or preposition at the run's edge. (b) A noun («الله», «لله») or another verb, and two words or more, are reported. */
const exemptRest = (run, i0, j) => j - i0 === 1 && ((SPEECH_VERB.test(run.words[i0]) && j < run.words.length) || ((i0 === 0 || j === run.words.length) && bareParticle(run.words[i0])))

/** One row's uncovered runs: row = { id, ar, text, partialQuotes?, humanQuotes?, hadithQuotes?, hadithExceptions? }; q as loadQuran gives.
 *  opts.exempt: an array that receives the rests decision 232 (a) leaves translated, with `why` 'partial-exempt' (kept apart, not reported). */
export function ownAyahRuns(row, q, n = MIN_OWN_RUN, opts = {}) {
  const sura = Number(/^quran:(\d+):/.exec(row.id)?.[1])
  let cache = wordingCache.get(q)
  if (!cache) wordingCache.set(q, (cache = new Map()))
  const ck = `${row.id}\n${row.ar}`
  if (!cache.has(ck)) {
    // decision 101: an interjection between two dashes does not cut a run; the text is read a second time without it (as the quran scan does)
    // decision 196: the whole sura, not only the four ayat on each side
    // decision 224 (b): an interjection of any length (6:89 «-أي: المهاجرين والأنصار وأتباعهم إلى يوم القيامة-»), a third reading
    const near = neighbourhood(row.id, q, Infinity)
    const readings = [...new Set([String(row.ar ?? ''), withoutInterjections(row.ar), withoutLongInterjections(row.ar)])]
    const byReading = readings.map((ar) => wordingRuns(ar, sura, near, n))
    const runs = byReading.flat()
    // a run read within a longer one (the same words, the interjection left out) is that run
    const inside = (r, x) => x !== r && x.words.length > r.words.length && ` ${x.words.join(' ')} `.includes(` ${r.words.join(' ')} `)
    const same = (r, x) => x.words.join(' ') === r.words.join(' ')
    // decision 206 (b): the whole short ayat it restates, read the same ways; decision 223 (a): and those it restates in another order
    // decision 240 (b): and the parts of six words or more it restates in another order
    // decision 240 (b): and the parts of six words or more it restates in another order. A part whose words but the moved one a run of the same
    // reading already reads in the ayah's order adds that one word only (the Muyassar saying a word again), and is that run's
    const parts = (ar, k) =>
      reorderedPartRuns(ar, sura, near, n).filter((w) => !byReading[k].some((r) => w.idx.every((i) => i === w.movedIdx || r.idx.includes(i))))
    const whole = readings.flatMap((ar, k) => [...wholeAyahRuns(ar, sura, near), ...reorderedWholeRuns(ar, sura, near), ...parts(ar, k)])
    // a run inside an ayah restated in another order is that ayah (23:95 «وإننا [لقادرون] على أن نريك ما نعدهم» reads the moved word as inserted)
    const moved = whole.filter((w) => w.ayahOrder).map((w) => ` ${(w.full ?? w.words).join(' ')} `)
    runs.splice(0, runs.length, ...runs.filter((r) => !moved.some((m) => m.includes(` ${r.full.join(' ')} `))))
    cache.set(ck, { runs: runs.filter((r, i) => !runs.some((x, k) => inside(r, x) || (k < i && same(r, x)))), whole: whole.filter((r, i) => !whole.some((x, k) => inside(r, x) || (k < i && same(r, x)))) })
  }
  const { runs, whole } = cache.get(ck)
  if (!runs.length && !whole.length) return []
  const spans = declaredSpans(row, q.ayahText)
  const out = []
  for (const run of runs) {
    const cov = runCoverage(run, spans, row.text ?? '', n)
    if (cov === null) continue
    const len = run.words.length
    // decisions 182 and 224 (a): an edge word the row declares is the ayah's wording, and stays (de 6:62 quotes «إلى الله مولاهم الحق»)
    // decision 247 (a): a particle before the restored verb stays (9:29)
    const after = run.afterRestored ? undefined : run.after
    if (tooShort(run.words, n, cov[0] ? undefined : run.before, cov[len - 1] ? undefined : after)) continue
    const some = cov.some(Boolean)
    for (let i = 0; i < len; ) {
      if (cov[i]) {
        i++
        continue
      }
      const i0 = i
      let j = i
      while (j < len && !cov[j]) j++
      const words = run.words.slice(i, j)
      i = j
      // decision 173 (b): an edge word next to the run's own declared words (covered) hangs on the ayah's wording: it stands
      const lead = i0 === 0 ? run.before : undefined
      const trail = j === len ? after : undefined
      // decisions 238 (d) and 159: the undeclared words as the Muyassar writes them are another ayah's that the row quotes (35:11 «ثم [جعل نسله]
      // من», 32:8), or its own ayah's quoted with a word of another (9:55 «أن يعذبهم», 9:85); only where the ayah's reading differs from the
      // Muyassar's text (inserted words, or a farther ayah), since plain words are matched above
      if (run.idx && run.full) {
        const lo = run.idx[i0] - run.idx[0]
        const hi = run.idx[j - 1] - run.idx[0]
        const full = run.full.slice(lo, hi + 1)
        const farther = run.refs.some((r) => !/\(own\)$/.test(r))
        if ((full.length > j - i0 || farther) && borrowed({ full, refs: run.refs }, spans)) continue
      }
      if (words.length >= n && !tooShort(words, n, lead, trail)) {
        out.push(piece(run, i0, j))
        continue
      }
      // decision 224 (a): the undeclared rest of a run the row declares in part, however short (decision 106), its excluded edges left out
      // (decision 184); save one or two words past a stop, when the other side reaches six (decision 71)
      if (!some || tooShort(words, 1, lead, trail) || pastStop(run, i0, j, n)) continue
      const p = piece(run, i0, j)
      if (exemptRest(run, i0, j)) opts.exempt?.push({ ...p, why: [...p.why, 'partial-exempt'] })
      else out.push({ ...p, why: [...p.why, 'partial'] })
    }
  }
  // decision 206 (b): a whole ayah restated and not declared in full, unless the runs reported above already hold its undeclared words. Its edges
  // are read as a run's (decisions 182, 184, 206 (a)): a leading preposition governed by the Muyassar's word before it, or a trailing particle
  // that opens the Muyassar's clause, is the Muyassar's, so the ayah is not restated whole
  const holds = (ws) => out.some((o) => ` ${o.words.join(' ')} `.includes(` ${ws.join(' ')} `))
  for (const w of whole) {
    if (tooShort(w.words, w.words.length, w.before, w.after)) continue
    // decision 223 (a): a reordered ayah is declared in the ayah's order (the ms row of 23:95 quotes the ayah), or by the Muyassar's Arabic kept
    const view = w.ayahOrder ? { words: w.ayahOrder } : w
    if (w.ayahOrder && keptIn({ words: w.words }, row.text ?? '')) continue
    const cov = runCoverage(view, spans, row.text ?? '', w.words.length)
    if (cov === null || cov.every(Boolean)) continue
    const open = []
    for (let i = 0; i < cov.length; i++) if (!cov[i] && (i === 0 || cov[i - 1])) open.push([i, cov.indexOf(true, i) < 0 ? cov.length : cov.indexOf(true, i)])
    if (!w.ayahOrder && open.every(([i, j]) => holds(w.words.slice(i, j)))) continue
    // the ayah's words the row leaves undeclared, when it declares a part of it (3:87 quotes all but «أولئك»)
    const undeclared = open.length === 1 && open[0][0] === 0 && open[0][1] === cov.length ? null : open.map(([i, j]) => view.words.slice(i, j).join(' '))
    // a reordered part keeps its text and the noun that names a pronoun in it (decision 240 (b): «يذكر [الأصنام]», 21:60)
    out.push({ ...piece(w, 0, w.words.length), ...(w.ayahOrder ? { text: w.text, inserted: w.inserted, ayahOrder: w.ayahOrder } : {}), ...(undeclared ? { undeclared } : {}) })
  }
  return out
}

export function scanOwn({ langs = MUYASSAR_LANGS, quran = loadQuran(), root = P('.') } = {}) {
  const per = {}
  for (const lang of langs) {
    const found = []
    const exempted = []
    let n = 0
    for (const row of rowsOf(lang, quran.muyassar, root)) {
      n++
      const exempt = []
      const runs = ownAyahRuns(row, quran, MIN_OWN_RUN, { exempt })
      if (exempt.length) exempted.push({ id: row.id, where: row.where, runs: exempt.map((r) => ({ run: r.text, words: r.words.length, refs: r.refs, why: r.why })) })
      if (runs.length) found.push({ id: row.id, where: row.where, runs: runs.map((r) => ({ run: r.text, words: r.words.length, refs: r.refs, inserted: r.inserted.map((g) => g.join(' ')), why: r.why, ...(r.undeclared ? { undeclared: r.undeclared } : {}) })) })
    }
    per[lang] = { scanned: n, found, exempt: exempted }
  }
  return per
}

async function main() {
  const a = process.argv.slice(2)
  const val = (f) => (a.includes(f) ? a[a.indexOf(f) + 1] : null)
  const langs = a.filter((x, i) => !x.startsWith('--') && a[i - 1] !== '--out' && a[i - 1] !== '--json')
  const per = scanOwn({ langs: langs.length ? langs : MUYASSAR_LANGS })
  if (val('--json')) fs.writeFileSync(val('--json'), JSON.stringify(per, null, 1))
  for (const [l, d] of Object.entries(per)) console.log(`${l}: ${d.scanned} texts, ${d.found.length} with a run, ${d.found.reduce((x, f) => x + f.runs.length, 0)} runs`)
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => (console.error(e), process.exit(1)))
