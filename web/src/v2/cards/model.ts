// «اصنع كروت» (add-on 0072-add30 §1): a set of cards to post on Instagram or Snapchat, made by code from what the
// screen already shows, with no model and no network at the time of making. This file is the pure part: what a set
// holds, how a text is cut into sentences, and how the blocks are laid out into cards. Drawing is ./draw.ts; the
// builder sheet is ./CardsSheet.tsx. Tested in worker/test/cards-0072.test.ts.
//
// The rules (§1 «التقسيم»):
//   - an ayah is never cut: it is one unit, drawn smaller when it is long, on a card of its own when it must be (in the
//     two illuminated designs alone, an ayah longer than the cartouche is cut after a waqf mark, add-on 0072-add104 §1);
//   - a hadith, a quoted saying, a tafsir and the app's own explanation are cut after a complete sentence; a sentence
//     longer than a card after a joined clause («، و…»), then after a pause («،» «؛» «:»); never inside «…», {…}, ﴿…﴾,
//     (…), […], “…” or "…"; never drawn under its least size (./legible.ts, add-on 0072-add162 §1): what does not fit
//     goes on more cards; a part with no stop a card holds is, as the very last resort, cut between two words with «يتبع»
//     on its card (outside every quotation in a tafsir, add-on 0072-add163 §٤), and a set a design still cannot hold is
//     drawn in «المخطوطة», «الورق» or «الهندسة» (./CardsSheet.tsx, the last resort only): no section is ever left out;
//   - every card carries the source of every text on it, and the app's explanation carries its title on every card
//     it appears on;
//   - the first card is the cover, the last the closing card («مسلم» · App Store, the QR code, the icon);
//   - no limit to the cards of a set (add-on 0072-add162 §2): over Instagram's 20 photos a post, a set made for a post
//     or a square is laid out as several posts, each with its own cover and closing card (postsOf); a story, posted
//     card by card on Instagram and Snapchat, is one run.
// No text is altered: the parts of a cut text, joined, are the text exactly (sentences(t).join('') === t).

import { numberLocale } from '../../i18n/digits'
import { minPx, POST_LIMIT } from './legible'

export type Dir = 'rtl' | 'ltr'
/** The four shapes (add-on 0072-add163 §٤ الوضوح 2): an Instagram post 3:4, «قصة إنستغرام» and «سناب» (both 9:16, each
 *  with its own app's bands kept clear, ./legible.ts SAFE), and the square. */
export type Shape = 'post' | 'story' | 'snap' | 'square'
export const SHAPES: Shape[] = ['post', 'story', 'snap', 'square']
/** A 9:16 shape, posted card by card (no posts of 20). */
export const isStory = (s: Shape) => s === 'story' || s === 'snap'
/** «حجم الخط في الكروت» (add-on 0072-add163 §٤ الخطوط 7): the body's size, 52, 60 or 68 px on the 1080 px card; every
 *  other text in proportion, none ever under its least (./legible.ts). */
export type FontSize = 'normal' | 'large' | 'larger'
export const BODY_PX: Record<FontSize, number> = { normal: 52, large: 60, larger: 68 }
/** «خط الأردو: نسخ / نستعليق» (add-on 0072-add163 §٤ الخطوط 6; add-on 0072-add165 §٣, Talal's word): Urdu in the
 *  design's naskh by default in every design, or in Nastaliq when the person chooses it. */
export type UrduFace = 'nastaliq' | 'naskh'
export type CardOpts = { size: FontSize; urdu: UrduFace }
export const DEFAULT_OPTS: CardOpts = { size: 'normal', urdu: 'naskh' }
/** The three designs (add-on 0072-add39): «المخطوطة» (the default), «الورق», «الهندسة»; the two illuminated ones
 *  (add-ons 0072-add103 §1, 0072-add104 §1, ./illuminated.ts): «تذهيب» and «ورق الذهب»; the five of r7 (add-on
 *  0072-add107 §1, ./designs-r7.ts): «تشجير», «النجمة المملوكية», «زليج», «إزنيق», «كوفي»; and the ten of add-on
 *  0072-add162 §٤ (./styles/, the approved mockups, two renamed by add-on 0072-add163 §٤): «السدو», «الرقعة», «الليل»,
 *  «المحراب», «الرخام», «الصحراء», «البسيط», «الفجر», «الواحة», «النستعليق»; «السدو» of them removed by Talal's
 *  decision of 18 November (add-on 0072-add202), «الروشان» in its place. Each its kit. */
export type Style = 'manuscript' | 'paper' | 'geometry' | 'tadhhib' | 'goldleaf' | 'tashjir' | 'mamluk' | 'zellige' | 'iznik' | 'iznik2' | 'kufic' | 'roshan' | 'ruqaa' | 'night' | 'mihrab' | 'marble' | 'desert' | 'simple' | 'dawn' | 'oasis' | 'nastaliq' | 'andalus' | 'madinah'
/** The picker's order: the three, the seven drawn from the art, the ten. */
export const STYLES: Style[] = ['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik2', 'iznik', 'kufic', 'roshan', 'ruqaa', 'night', 'mihrab', 'marble', 'desert', 'simple', 'dawn', 'oasis', 'nastaliq', 'andalus', 'madinah']
/** «الهندسة» colours a card by what is on it: a name emerald, an ayah blue, a hadith, a saying or an explanation brick,
 *  a lesson emerald, an answer of «اسأل» blue. */
export type Tone = 'name' | 'ayah' | 'hadith' | 'lesson' | 'answer'

export const SIZES: Record<Shape, { w: number; h: number }> = {
  post: { w: 1080, h: 1440 },
  story: { w: 1080, h: 1920 },
  snap: { w: 1080, h: 1920 },
  square: { w: 1080, h: 1080 },
}
/** Instagram's limit of photos in one post: a longer set is made as several posts (postsOf, add-on 0072-add162 §2). */
export { POST_LIMIT }

/** The meaning of an ayah in the reader's language, from our sources (QuranEnc, the Ayat archive, Sahih International). */
/** `footnotes`: the translation's own footnotes, given with it by its source, which its «[1]» marks refer to. */
export type Meaning = { text: string; lang: string; dir: Dir; by: string; footnotes?: string }

export type Block =
  /** An ayah from D1: its text, its number for the marker, its place, and its source line; never cut. `at`: its sura
   *  and ayah; `glyphs`: the ayah in its page's font where the reader has it (add-on 0072-add167, ./page-face.ts), its
   *  own glyphs joined, its end mark with them, drawn in place of the text on a card that holds the ayah whole. */
  | { kind: 'ayah'; text: string; num: string; ref: string; source: string; meaning?: Meaning | null; label?: string; at?: [number, number]; glyphs?: { family: string; text: string } }
  /** A quoted text (a hadith, a saying of the Salaf, a scholar's words, a tafsir, a fatwa): Arabic in the text face
   *  unless `lang` says otherwise; `by` is «قال فلان» or the grade with the takhrij; `source` the book or site. */
  | { kind: 'quote'; text: string; lang: string; dir: Dir; by?: string; source: string; /** the parts of that line, where it has more than one: a saying alone on its card has them one under the other (./draw.ts heroPlan) */ lines?: string[]; label?: string; context?: string; /** the main quoted text of its card (a hadith, a saying), in the large face */ big?: boolean; /** a hadith's translation (HadeethEnc's): when a sentence of its quoted speech is longer than a card holds even drawn smaller, the speech is cut as the hadith's own is (add-on 0072-add134, as add-on 0072-add112 §3), never otherwise */ speech?: boolean; /** the words to say of a dhikr (all-pages-1224 §3), in the large face with no isnad before them: a «قال:» inside them is the narrator's («أَوْ قَالَ:», HadeethEnc 3293), never an isnad's end the first card must reach; and they are cut at their own pauses alone, never between two words: a design that cannot hold them so leaves the set to a last resort */ said?: boolean; /** an Arabic text of «شارك كبطاقة» (all-pages-1224 §3): no card ends between a condition and its answer, nor beside «أو قال» (partsCondition) */ joined?: boolean }
  /** The app's own words (a lesson's «ماذا تفعل», the name's «أثره في قلبك», the answer's generated explanation): under
   *  their `title` on every card (the section's heading when it is the same, else a line of its own over the text), with
   *  `note` («شرح أعدّه التطبيق») where the screen shows one. */
  | { kind: 'explain'; title: string; text: string; lang: string; dir: Dir; note?: string }

/** A section the person can keep or leave out, and move. `heading` is drawn at the top of its cards. `href`: the place
 *  in the app its text comes from (a path of ../../quran/route.ts), for «افتحه في التطبيق» (add-on 0072-add169 §١). */
export type Section = { id: string; label: string; heading: string; blocks: Block[]; tone?: Tone; href?: string }

export type Deck = {
  /** The cover's title: «اسم الله الحفيظ», «سورة البقرة، ٢٥٥», the lesson's step. */
  title: string
  /** A small line over the title on the cover («اسم الله لليوم», the lesson's name). */
  kicker?: string
  /** A name of Allah, drawn inside the shamsa on the cover. */
  shamsaName?: string
  /** The interface language: the cards' own words (the numbering, the headings) are in it. */
  lang: string
  dir: Dir
  /** «النص بالعربية» in the interface's language above a quoted Arabic text, outside Arabic; null in Arabic. */
  quoteNote?: string | null
  sections: Section[]
  /** The cover's colour in «الهندسة» (and a section's when it names none). */
  tone: Tone
  /** A short name for the files. */
  fileBase: string
  /** The place in the app the set comes from (a path), for «افتحه في التطبيق» on a card with no place of its own
   *  (add-on 0072-add169 §١); none: the screen that opened the builder. */
  href?: string
}

// MARK: - Where a text may be cut

/** The quoting marks a text is never cut inside: «…» a quotation, {…} and ﴿…﴾ an ayah quoted in a tafsir, (…) an ayah
 *  or a quotation in Ibn Kathir («( … ) [سورة : رقم]») and the hadiths, […] its reference, “…” a quotation; and the
 *  straight "…" with which al-Saʿdi, Ibn Kathir and HadeethEnc quote a hadith (see guarded). */
const PAIRS: Record<string, string> = { '«': '»', '{': '}', '﴿': '﴾', '(': ')', '[': ']' }

/** For each position p of the text (0..length), whether a cut there falls inside a quoting pair: some matched opener
 *  before p whose closer is at p or after. Computed over the whole text, so a sentence that starts inside a quotation
 *  opened before it is still inside it. Each kind is matched on its own (its closer closes the nearest open mark of its
 *  kind, whatever marks of other kinds lie between), so a stray or crossed mark of one kind never unguards another. The
 *  straight «"», its own opener and closer, pairs in turn within a paragraph whose count of it is even. A «, ﴿ or { never
 *  closed guards to the end of its paragraph (HadeethEnc 2940 opens the hadith with « and never closes it); a ( or [
 *  never closed, or a closer never opened, guards nothing. */
export function guarded(text: string): Uint8Array {
  const diff = new Int32Array(text.length + 2)
  const mark = (o: number, c: number) => {
    diff[o + 1]++
    diff[c + 1]--
  }
  for (const [o, c] of Object.entries(PAIRS)) {
    const open: number[] = []
    for (let i = 0; i < text.length; i++)
      if (text[i] === o) open.push(i)
      else if (text[i] === c && open.length) mark(open.pop()!, i)
    // «…», ﴿…﴾ and {…} left open (HadeethEnc 2940): to the end of the paragraph, never a cut inside what they open.
    if (o === '«' || o === '﴿' || o === '{')
      for (const at of open) {
        const e = text.indexOf('\n', at)
        mark(at, (e < 0 ? text.length : e) - 1)
      }
  }
  for (let a = 0; a <= text.length; ) {
    let b = text.indexOf('\n', a)
    if (b < 0) b = text.length
    const q: number[] = []
    for (let i = a; i < b; i++) if (text[i] === '"') q.push(i)
    if (q.length % 2 === 0) for (let k = 0; k < q.length; k += 2) mark(q[k], q[k + 1])
    // “…” within its paragraph, either mark opening by where it stands (after a space, the paragraph's start or a
    // colon, before a letter) and closing otherwise: HadeethEnc's Urdu writes ”…“ (10108: «فرمایا ”إذا صمت“ یعنی»), and
    // read as “…” across paragraphs its quotations' outsides were guarded, so a sentence of 330 letters could not be cut
    // (add-on 0072-add162: at the least sizes no card held it).
    const st: number[] = []
    for (let i = a; i < b; i++) {
      if (text[i] !== '“' && text[i] !== '”') continue
      const opens = (i === a || /[\s:،(«\[]/.test(text[i - 1])) && i + 1 < b && !/\s/.test(text[i + 1])
      if (opens) st.push(i)
      else if (st.length) mark(st.pop()!, i)
    }
    a = b + 1
  }
  const inside = new Uint8Array(text.length + 1)
  let d = 0
  for (let p = 0; p <= text.length; p++) {
    d += diff[p]
    inside[p] = d > 0 ? 1 : 0
  }
  return inside
}

// A sentence ends at «.» «!» «?» «؟» «۔» «।» (and «…»), with any closing mark after it, then a space or the end; or at a
// line break. A full stop between digits («1.5») or before a letter with no space is not an end.
const END = /[.!?؟۔।…]+[»"”’')\]）}﴾]*(?=\s|$)|\n+/g
/** A clause of Arabic prose: «،» or «؛», then a joined clause that opens with «و» «ف» «ثم» «أو» «بل» «لكن». */
const CLAUSE = /[،؛]\s+(?=و|ف|ثم\s|أو\s|بل\s|لكن)/g
/** The last resort before leaving a text out: any «،» «؛» or «:» with a space after it. */
const PAUSE = /[،؛:]\s+/g
/** In the app's words, the end of a quoted item: its reference's «)» or «]» before the next quotation (the last resort). */
const ITEM = /[)\]](?=\s+[«\[(])/g
/** The marks a hadith's matn is quoted with in HadeethEnc, made plain as the last resort (spansOf `speech`). */
const LOOSE_MATN = /[«»"“”()]/g
/** A pause in another script than Arabic: «,» or «;» before a space, or the CJK «，» «；» «：» «、» and «。» (the last resort). */
const FOREIGN = /[,;](?=\s)|[，；：、。！？]/g
/** In a hadith, after an ayah's reference «… } [الفتح: 24] حتى بلغ …»: where a clause of its narrative goes on. */
const REF = /\]\s+/g

/** The cut positions of one kind in text[from, to), each after the mark and the spaces after it, never inside a pair. */
function cutsOf(text: string, inside: Uint8Array, re: RegExp, from = 0, to = text.length): number[] {
  const out: number[] = []
  re.lastIndex = from
  for (let m = re.exec(text); m && m.index < to; m = re.exec(text)) {
    let p = m.index + m[0].length
    while (p < to && /\s/.test(text[p])) p++
    if (p > from && p < to && !inside[p]) out.push(p)
    if (re.lastIndex <= m.index) re.lastIndex = m.index + 1
  }
  return out
}

/** A span cut at the given positions: the parts, joined, are the span. */
const splitAt = (from: number, to: number, cuts: number[]): [number, number][] => {
  const out: [number, number][] = []
  let a = from
  for (const c of cuts) if (c > a && c < to) (out.push([a, c]), (a = c))
  out.push([a, to])
  return out
}

/** The text cut after each complete sentence, never inside a quoting pair; the spaces after an end stay with the
 *  sentence before it, so the parts joined are the text exactly. A text with no end is one sentence. */
export function sentences(text: string): string[] {
  const inside = guarded(text)
  return splitAt(0, text.length, cutsOf(text, inside, END)).map(([a, b]) => text.slice(a, b)).filter((x, _i, all) => x.length > 0 || all.length === 1)
}

/** A by-line (a hadith's grade and takhrij) as the designs drawn from the art write it: one paragraph, its own line
 *  breaks (HadeethEnc's, one a narration of a hadith of several) taken as spaces, every letter as it is (add-on
 *  0072-add158 §2.3; ./draw.ts rowsIll). */
export const byLine = (t: string) => t.replace(/[ \t]*\n\s*/g, ' ')

/** One unit of a text in the layout: its span in the text. */
type Span = [number, number]

// Where an ayah may be cut, in the illuminated designs only (add-on 0072-add104 §1, the approved r3): after a waqf
// mark, never inside a word. First the marks where stopping is good or required: ۗ (qalā), ۘ (the meem) and ۚ (jeem,
// r3's cut of Ayat al-Kursi after «بِإِذْنِهِ ۚ»); then, only if a part is still longer than a card, ۖ (ṣalā). Never at
// ۙ («لا»: do not stop) nor ۛ (the paired marks, a stop at one of the two only). The mark stays with the words before it.
const WAQF_STOP = /[\u06D7\u06D8\u06DA](?=\s)/g
const WAQF_SALA = /\u06D6(?=\s)/g

// MARK: - A cut between words that reads (decisions 75 and 81)

/** The words a card cut between words never ends on (decision 75: HadeethEnc 2758's card ended «يقول: «مَنْ», and the
 *  next, «حَجَّ لِلهِ فَلَمْ يَرْفُثْ…», read as a statement, not a condition): a word that opens a clause and needs what
 *  follows. A conditional or interrogative particle, a relative pronoun, a preposition, and the particles, conjunctions
 *  and adverbs that take what follows them («لم» «أن» «ثم» «عند»…). Arabic without its marks, its alif's hamza and a
 *  joined و or ف (as `bare` reads a word); the like in English and Urdu, the other languages of the cards' checks. */
const OPENERS = new Set(
  [
    // Arabic: conditional and interrogative particles, relative pronouns
    'من ما مهما متى ايان اين اينما انى حيثما كيفما اذ اذا اذما ان لو لولا لوما كلما لما هل ماذا لماذا كيف كم اي ايها ايتها يا الذي التي الذين اللذان اللذين اللتان اللتين اللاتي اللائي اللواتي',
    // Arabic: prepositions, and the adverbs and nouns that take a genitive
    'في على الى عن حتى منذ مذ رب خلا عدا حاشا لدى لدن عند بين قبل بعد مع تحت فوق دون نحو خلف امام وراء حول سوى غير كل بعض مثل ذو ذات ذوي اولو اولي',
    // Arabic: particles and conjunctions that take what follows
    'لم لن كي لكي قد سوف لكن ليت لعل الا اما ثم او ام بل لا',
    // English
    'a an the and or but nor if whoever whomever whatever whichever wherever whenever who whom whose which that what when where whether while because although though unless until till since as than not of in on at to for from with by about into onto upon over under between among through during before after without within against toward towards like his her its their our your my',
    // Urdu: conditional, relative and interrogative words, conjunctions (the spaced «و» of «بوس و کنار» too), the
    // demonstratives and determiners that take the noun after them («اس دوران», «یہ بات», «ہر», «ایک», «اپنے»), and the
    // postpositions and the genitive's «کا/کی/کے», which the next word completes (the review of decision 75: «…جیسے بوس و»,
    // «…حج کیا اور اس»)
    'اگر جو جس جن جنہوں جنہیں جسے جب جہاں جیسے کیا کون کیوں کیسے کہاں کب کہ اور و یا لیکن مگر بلکہ تاکہ چونکہ کیونکہ کا کی کے اے',
    'اس ان اسی انہی یہ وہ یہی وہی ایسے ایسی ایسا ویسے ہر ایک کوئی کسی کچھ اپنے اپنی اپنا میں سے پر کو نے تک',
  ].flatMap((x) => x.split(' ').map((w) => bare(w))),
)
/** A word as OPENERS lists it: no quoting mark before it, no Arabic mark, its alif's hamza and its yā's dots as one. */
function bare(w: string): string {
  return w
    .replace(/^[«“"'([{﴿]+/, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .toLowerCase()
}
/** Whether a word opens a clause (OPENERS), also with a joined «و» or «ف» («فَلَمْ», «وَإِذَا», «أَفَمَنْ»). */
const opens = (w: string) => {
  const b = bare(w)
  return OPENERS.has(b) || (/^[وف]/.test(b) && OPENERS.has(b.slice(1))) || (/^ا[وف]/.test(b) && OPENERS.has(b.slice(2)))
}
/** The quotation marks no card ends a word or two into (decision 75). */
const QUOTES: [string, string][] = [
  ['«', '»'],
  ['“', '”'],
]

/** Whether a card may end at position `p` of a text cut between words (decisions 75 and 81): after a stop, a clause or a
 *  pause always; after a word, not when the word opens a clause and needs what follows (OPENERS), and not inside a
 *  quotation that opened in the card's last two words. A hadith's isnad never ends its card alone: its matn starts on
 *  the isnad's card (add-on 0072-add111 §1, decision 81), so a card holds the isnad and the matn to its first such end. */
export function soundCut(t: string, p: number): boolean {
  const before = t.slice(0, p).trimEnd()
  const at = before.search(/\S+$/)
  if (at < 0) return true
  const word = before.slice(at)
  if (/[.!?؟۔।…،؛:,;»”"')\]}﴾]$/.test(word)) return true
  for (const [o, c] of QUOTES) {
    const q = before.lastIndexOf(o)
    if (q >= 0 && before.indexOf(c, q) < 0 && before.slice(q + 1).trim().split(/\s+/).filter(Boolean).length <= 2) return false
  }
  return !opens(word)
}

// MARK: - A condition and its answer (all-pages-1224 §3, the review of 24 December)

/** Arabic letters without their marks, every letter as it is (the alif's hamza kept: «إن» is not «أن»). */
const plainAr = (t: string) => t.replace(/[\u064B-\u065F\u0670\u0640]/g, '')
/** The words that open a condition, alone or after a joined «و» or «ف». */
const COND = /^[وف]?(?:إن|إذا|لو|لئن|كلما|متى|مهما|أينما|حيثما|من)$/
/** «إن» before one of these is «إنّ» written without its marks, no condition. */
const NOUNISH = /^(?:ال|لل|في$|من$|على$|لك$|له$|لي$|هذا$|هذه$|ذلك$|رسول)/
/** «أو قال», «أو:»: the narrator's doubt, which belongs to the word before it and to what follows it. */
const DOUBT_NEXT = /^[-–—(«\s]*أو(?:\s+(?:كما\s+)?قال|\s*:)/
const DOUBT_LAST = /(?:^|[\s(«-])أو(?:\s+(?:كما\s+)?قال)?\s*:?\s*$/

/** Whether a cut at `c` of an Arabic text parts a condition from its answer («وإن أرسلتها، | فاحفظها»), or the narrator's
 *  «أو قال» from what it doubts. The condition is open from its word («إن», «إذا», «مَن», «لو»…) to its answer: a word
 *  joined to «ف», or, after a pause, a clause that is not joined to the condition by «و», «أو» or «ثم». Where the answer
 *  has no «ف» and no pause before it («إذا صعدنا كبّرنا»), the clause is kept whole and the cut is taken earlier. «إن
 *  شاء الله» asks for no answer; «إنّ» and «مِن» are no conditions. */
export function partsCondition(t: string, c: number): boolean {
  if (DOUBT_NEXT.test(plainAr(t.slice(c, c + 40))) || DOUBT_LAST.test(plainAr(t.slice(0, c)))) return true
  const head = t.slice(0, c).trimEnd()
  // a full stop closes the condition with the sentence
  if (/[.!?؟][»"”')\]}﴾]*$/.test(head)) return false
  const from = Math.max(...['.', '!', '?', '؟', '\n'].map((x) => head.lastIndexOf(x))) + 1
  /** The sentence so far, a clause after another, each with the pause before it. */
  const clauses = [...head.slice(from).matchAll(/(^|[،؛:,;]+)([^،؛:,;]*)/g)].map((m) => ({ after: m[1], raw: m[2].split(/\s+/).filter(Boolean) })).filter((x) => x.raw.length)
  const bareWord = (w: string) => plainAr(w).replace(/^[«"“'([{﴿-]+|[»"”')\]}﴾-]+$/g, '')
  // a word joined to the answer's «ف»: not «في» and the like, nor a condition of its own («فإن»)
  const answers = (w: string) => /^ف(?![\u064F\u0650])/.test(w.replace(/^[«"“'(]+/, '')) && !/^(?:في|فيه|فيها|فيهم|فيهن|فيك|فوق|فلان|فلانا)$/.test(bareWord(w)) && !COND.test(bareWord(w))
  for (let k = clauses.length - 1; k >= 0; k--) {
    const { raw, after } = clauses[k]
    for (let i = raw.length - 1; i >= 0; i--) {
      const w = bareWord(raw[i])
      if (!COND.test(w)) continue
      const next = bareWord(raw[i + 1] ?? '')
      if (/إن$/.test(w) && (/ن[\u064B-\u0650]*\u0651/.test(raw[i]) || NOUNISH.test(next) || /^شاء?$/.test(next))) continue
      // «مَن» by its fatha; with no marks, only at the head of a sentence, a speech or a quotation
      if (/من$/.test(w) && !/م\u064E/.test(raw[i]) && (/[\u064B-\u0652]/.test(raw[i]) || i > 0 || !(k === 0 || after.includes(':') || /^[«"“(]/.test(raw[0])) || NOUNISH.test(next))) continue
      if (raw.slice(i + 2).some(answers)) return false
      return clauses.slice(k + 1).every((x) => !x.raw.some(answers) && /^(?:و|أو$|ثم$)/.test(bareWord(x.raw[0])))
    }
  }
  return false
}

/** The units of a block, from the largest cut to the smallest, only as small as a card needs: an ayah whole (or, when
 *  `splitAyah` and it is longer than a card, by its waqf marks); any other text by its sentences; a sentence longer than
 *  a card by its joined clauses; one still longer by its pauses («،» «؛» «:»). Never inside «…», {…}, ﴿…﴾, (…) or […],
 *  which are guarded over the whole text. `sound` (decisions 75 and 81, layoutSectionX asks it only where a card of the
 *  cut without it ends badly): a cut between words only where soundCut allows it, the isnad still never alone. */
export function spansOf(block: Block, fits: (text: string, first: boolean) => boolean, splitAyah = false, speech = false, words = false, sound = false): Span[] {
  const t = block.text
  if (block.kind === 'ayah') {
    if (!splitAyah || fits(t, true)) return [[0, t.length]]
    const none = new Uint8Array(t.length + 1)
    let spans: Span[] = [[0, t.length]]
    for (const re of [WAQF_STOP, WAQF_SALA]) spans = spans.flatMap(([a, b]) => (fits(t.slice(a, b), a === 0) ? [[a, b] as Span] : splitAt(a, b, cutsOf(t, none, re, a, b))))
    return spans.filter(([a, b]) => b > a)
  }
  // A hadith (a quote in the large face): its isnad never stands alone on a card, the matn starts on the same card
  // (no cut before the matn), and a long matn may be cut inside its own «…» like any text (add-on 0072-add111 §1;
  // decision 81: Talal's rule over decision 75's «cut before «»).
  const hadith = block.kind === 'quote' && !!block.big
  const lock = hadith && !block.said ? isnadEnd(t) : 0
  const inside = guarded(hadith ? openMatn(t) : t)
  // a dhikr's card never ends at a colon either: «أَوْ قَالَ:» stays with what it says
  const colon = (c: number) => block.kind === 'quote' && !!block.said && /[:：]\s*$/.test(t.slice(0, c))
  // nor between a condition and its answer, in the texts of «شارك كبطاقة»
  const joined = block.kind === 'quote' && !!block.joined
  const open = (cs: number[]) => cs.filter((c) => c > lock && !colon(c))
  const after = (cs: number[]) => (joined ? open(cs).filter((c) => !partsCondition(t, c)) : open(cs))
  // a cut between words (decisions 75 and 81): only where it reads, and never before the matn starts
  const between = (cs: number[]) => (sound ? open(cs).filter((c) => soundCut(t, c)) : open(cs))
  let spans = splitAt(0, t.length, after(cutsOf(t, inside, END)))
  for (const re of hadith ? [CLAUSE, PAUSE, REF] : [CLAUSE, PAUSE])
    spans = spans.flatMap(([a, b]) => (fits(t.slice(a, b), a === 0) ? [[a, b] as Span] : splitAt(a, b, after(cutsOf(t, inside, re, a, b)))))
  // A hadith with a speech in its narrative longer than a card (al-Hudaybiya, HadeethEnc 66342): as a last resort the
  // speech's own «…» is cut at its sentences, then its clauses, then its pauses, so no hadith is left off its cards
  // (add-on 0072-add112 §3); an ayah quoted in it ({…}, ﴿…﴾) is still never cut.
  // `speech` (layoutSectionX asks it only when a card cannot hold the hadith otherwise, even drawn smaller): a matn quoted
  // with HadeethEnc's other marks, "…", “…” or (…) (3012: «مرفوعاً: "ما بعث الله من نبي …"», 3064: «قال: (شُكِيَ …)»),
  // cut inside them as inside «…»; without it such a hadith was left off the cards of «تذهيب» and «تشجير» (add-on
  // 0072-add158 §2.3). An ayah quoted in it ({…}, ﴿…﴾) and a reference ([…]) are still never cut.
  if (hadith) {
    const loose = guarded(t.replace(speech ? LOOSE_MATN : /[«»]/g, ' '))
    for (const re of [END, CLAUSE, PAUSE])
      spans = spans.flatMap(([a, b]) => (fits(t.slice(a, b), a === 0) ? [[a, b] as Span] : splitAt(a, b, after(cutsOf(t, loose, re, a, b)))))
    // and an isnad so long that it and the matn's first clause fill more than a card (al-Hudaybiya in «تشجير»): its
    // first piece cut between the matn's words, the isnad still with the matn's first word on its card (a dhikr's words
    // have no isnad: `said`)
    if (!block.said) spans = spans.flatMap(([a, b]) => (a > 0 || fits(t.slice(a, b), true) ? [[a, b] as Span] : splitAt(a, b, between(cutsOf(t, loose, /\s+/g, a, b)))))
  }
  // A hadith's translation that a card cannot hold even drawn smaller (layoutSectionX asks): its quoted speech ("…",
  // “…”, «…») cut at its sentences, then its clauses, then its pauses, as the hadith's own; an ayah quoted in it ({…},
  // ﴿…﴾) still never. And the app's own words (add-on 0072-add158 §2.3): the name's «أثره في قلبك», whose deep reading
  // quotes al-Saʿdi at length in «…», was left off the cards of seven designs; its quotations cut so as the last resort,
  // every card of it under its title and its note.
  if (speech && ((block.kind === 'quote' && block.speech) || block.kind === 'explain')) {
    const loose = guarded(t.replace(/[«»"“”]/g, ' '))
    // the app's words: first between its quoted items, after a quotation's reference «…» (السعدي، ص183) | «…»
    for (const re of block.kind === 'explain' ? [END, ITEM, CLAUSE, PAUSE] : [END, CLAUSE, PAUSE])
      spans = spans.flatMap(([a, b]) => (fits(t.slice(a, b), a === 0) ? [[a, b] as Span] : splitAt(a, b, cutsOf(t, loose, re, a, b))))
  }
  // The last resort for any text (layoutSectionX asks it only when no card holds the text otherwise, even drawn
  // smaller): the pauses of other scripts, «, » «; » and the CJK «，» «；» «：» «、» with its full stop «。», which END and
  // PAUSE do not know; never inside a quoting pair, as above. HadeethEnc's English explanation of 10108 has a sentence of
  // 325 letters joined by commas alone, which left it off «تذهيب» (add-on 0072-add158 §2.3).
  if (speech) {
    const g = hadith ? guarded(t.replace(LOOSE_MATN, ' ')) : (block.kind === 'quote' && block.speech) || block.kind === 'explain' ? guarded(t.replace(/[«»"“”]/g, ' ')) : inside
    spans = spans.flatMap(([a, b]) => (fits(t.slice(a, b), a === 0) ? [[a, b] as Span] : splitAt(a, b, after(cutsOf(t, g, FOREIGN, a, b)))))
  }
  // The very last resort (Measure `words`, add-on 0072-add162 §2: no section is ever left out, and no text drawn under
  // its least size): a part with no end, clause or pause a card holds (Ibn Kathir on 5:92, chains of narrators of 20,000
  // letters with no stop) is cut between two words, never inside a word, and its card says «يتبع» (draw.ts).
  //  - A tafsir, a saying, the app's words: only between words outside every quotation (add-on 0072-add163 §٤ fix 7),
  //    never inside a hadith or a saying quoted in it («…», "…", “…»), an ayah quoted in it ({…}, ﴿…﴾, Ibn Kathir's
  //    (…)) nor a reference ([…]).
  //  - A hadith, or its translation, is cut inside its own quoted speech as at its sentences (add-on 0072-add112 §3), an
  //    ayah quoted in it ({…}, ﴿…﴾) never.
  // An ayah itself is never cut so.
  if (speech && words) {
    const own = hadith || (block.kind === 'quote' && block.speech)
    const g = own ? guarded(t.replace(/[«»"“”()[\]]/g, ' ')) : guarded(t)
    // a condition longer with its answer than a card holds: at its own pauses, before any cut between two words
    if (joined) spans = spans.flatMap(([a, b]) => (fits(t.slice(a, b), a === 0) ? [[a, b] as Span] : splitAt(a, b, open(cutsOf(t, g, PAUSE, a, b)))))
    spans = spans.flatMap(([a, b]) => (fits(t.slice(a, b), a === 0) ? [[a, b] as Span] : splitAt(a, b, between(cutsOf(t, g, /\s+/g, a, b)))))
  }
  return spans.filter(([a, b]) => b > a)
}

/** Whether a piece of a block stops inside a sentence (cut between two words, the last resort of spansOf `words`): its
 *  card says «يتبع». Not the block's last piece, and not one that ends after a stop, a clause or a pause. */
export const continues = (block: Block, text: string): boolean => {
  if (block.kind === 'ayah') return false
  const end = text.trimEnd()
  if (!end || block.text.trimEnd().endsWith(end)) return false
  return !/[.!?؟۔।…،؛:,;，；：、。！？»"”')\]）}﴾]$/.test(end)
}

/** Where a hadith's isnad ends: after the first «:» of its first 400 characters not followed by the chain going on
 *  (أخبرني، حدثنا، سمعت، عن، أن، قال: «عن معمر قال: أخبرني الزهري قال: أخبرني عروة … قالا: خرج»), the spaces after it
 *  with it, so no card ends at the isnad's last colon; at its matn's « (within its first 300) when every colon before it
 *  goes on with the chain («قال: قال رسول الله ﷺ: «…»); 0 if neither. A narrative hadith's isnad ends at its narrator's
 *  «قال:» («عن أبي هريرة قال: جاء رجل … فقال: يا رسول الله … قال: «أمك»»), not at the Prophet's words further on
 *  (add-on 0072-add134: HadeethEnc 4182, 133 characters that could not be cut, left the hadith off «تشجير»). */
export function isnadEnd(text: string): number {
  const q = text.indexOf('«')
  const matn = q > 0 && q < 300 ? q : -1
  const past = (c: number) => {
    let p = c + 1
    while (p < text.length && /\s/.test(text[p])) p++
    return p
  }
  let last = 0
  for (let c = text.indexOf(':'); c > 0 && c < (matn >= 0 ? matn : 400); c = text.indexOf(':', c + 1)) {
    last = past(c)
    const next = text.slice(last, last + 24).replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    if (!CHAIN.test(next)) return Math.min(last, matn >= 0 ? matn : last)
  }
  return matn >= 0 ? matn : last
}
/** The chain going on after a colon of the isnad (its words without their marks). */
const CHAIN = /^(?:و?(?:أخبر|حدث|سمع|قال|يقول|عن\s|أن\s|أنه\s|أنها\s))/

/** The text with its matn's own «…» (the first «, opening within its first 300 characters, and the » that closes it)
 *  made plain, so the matn may be cut at its sentences; every other quotation inside it stays guarded. */
function openMatn(text: string): string {
  const q = text.indexOf('«')
  if (q < 0 || q >= 300) return text
  let depth = 0
  for (let i = q; i < text.length; i++) {
    if (text[i] === '«') depth++
    else if (text[i] === '»' && --depth === 0) return `${text.slice(0, q)} ${text.slice(q + 1, i)} ${text.slice(i + 1)}`
  }
  return text
}

/** A sentence's clauses (after «،» or «؛» and a joined clause), guarded over the sentence; for the tests. */
export function clauses(sentence: string): string[] {
  return splitAt(0, sentence.length, cutsOf(sentence, guarded(sentence), CLAUSE)).map(([a, b]) => sentence.slice(a, b))
}

// MARK: - Layout

/** One piece of a block on a card: the whole block, or some of its units (`part` of `parts`); `units` how many. */
export type Piece = { block: Block; text: string; part: number; parts: number; first: boolean; last: boolean; units: number }
/** Where a card lies in its post (add-on 0072-add162 §2): post `post` of `posts` (1-based), the card `at` (0-based) of
 *  the post's `size` cards, and `first` its first card's number in the whole set (1-based), for «المنشور ٢ (٢١–٤٠)». */
export type PostPos = { post: number; posts: number; at: number; size: number; first: number }
export type Page =
  | { kind: 'cover'; pos?: PostPos }
  | { kind: 'body'; section: Section; pieces: Piece[]; /** the section's first card */ head: boolean; pos?: PostPos }
  | { kind: 'closing'; pos?: PostPos }

/** How much room a piece takes on a card, in pixels at the card's base sizes (./draw.ts measures with the canvas; the
 *  tests with a fixed width per character). */
export type Measure = {
  /** The height of a piece with its label, its lines, its by-line and source (and the ayah's meaning). */
  piece: (block: Block, text: string, first: boolean, section: Section) => number
  /** Whether a piece too tall at the base sizes fits when drawn smaller, down to the smallest size a card allows. */
  fits: (block: Block, text: string, first: boolean, section: Section) => boolean
  /** The room on a card for the pieces: under the heading, above the foot. */
  room: number
  /** The room for a section whose heading takes more than one line of the head (./draw.ts headed); else `room`. */
  roomOf?: (section: Section) => number
  /** The space between two pieces on one card. */
  gap: number
  /** The illuminated designs (add-on 0072-add104 §1): an ayah longer than the cartouche holds at its size is cut after
   *  a waqf mark, as the approved r3 cut Ayat al-Kursi; every other design keeps an ayah whole. */
  splitAyah?: boolean
  /** A text with no other cut a card holds is cut between words as the last resort (spansOf `words`, add-on 0072-add162
   *  §2), so no section is left out: every design since the seven drawn from the art have their larger frames
   *  (add-on 0072-add163 §٤). */
  words?: boolean
  /** A design whose text cards are its cover's window grown (add-on 0072-add171): a text cut between words only where
   *  each of its cards but the last holds this many words at the least. A card of a word or two is no card: the set is
   *  drawn in the design that holds it (the builder's last resort, with its line), decision 72. */
  minWords?: number
  /** Whether another of the set's last resorts («المخطوطة», «الورق», «الهندسة», add-on 0072-add172 §٤) holds a text
   *  whole on one card (its isnad with its matn), at its least sizes if it must: a design that cannot does not hold the
   *  section, and the set is drawn in the first that does (decision 83). Where none does, the matn is cut inside it in
   *  every design, the isnad on its first card (add-on 0072-add111 §1). */
  wholeElsewhere?: (block: Block, text: string, section: Section) => boolean
  /** One of the three last resorts themselves («المخطوطة», «الورق», «الهندسة»): they hold every text at their least
   *  sizes (add-on 0072-add158 §2.3, add-on 0072-add162 §2), so where another of them holds a text whole and this one
   *  cannot, it still lays it out, cut as any text no card holds whole, and says so (`elsewhere`): the builder then
   *  draws the set in the one that holds it whole (unfitIn `whole`), and here only when none does (cards255). */
  lastResort?: boolean
  /** `fits` for a whole matn (add-on 0072-add172 §٤): as `fits`, but an ayah in a design whose short lines are drawn
   *  larger is held only at its least (64 px), so it stays the card's largest text (CLAUDE.md §11). */
  fitsWhole?: (block: Block, text: string, first: boolean, section: Section) => boolean
}

/** The smallest scale any card's text is drawn at (of its base size): no text is ever drawn under its role's least size
 *  (./legible.ts minPx; draw.ts floors each text at it, add-on 0072-add162 §1), and a long text's scale stops where the
 *  design's largest body text reaches 45 px: at the lowest, the paper's ayah of 72 px, 45 / 72. It was 0.6, which drew
 *  a source line of 28 px at 17 px (6 points on a phone). Kept for the tests' measures by the letter. */
export const MIN_SCALE = minPx('body') / 72

/** The units of a block that may stand on a card apart (an ayah whole, any other text by its sentences). */
export const unitsOf = (b: Block): string[] => (b.kind === 'ayah' ? [b.text] : sentences(b.text))

/** Each section's layout for a measure, laid out once: the default choice, the sections left out and the set all ask
 *  for it (add-on 0072-add134: the builder laid every section out four times at each design). A Measure is a pure
 *  function of its design, size and set (./draw.ts measureFor keeps one for each). */
const layouts = new WeakMap<Measure, WeakMap<Section, Layout>>()

/** A section's layout: its cards, whether every unit of it fits a card, and (a last resort's, Measure `lastResort`)
 *  whether a text of it is cut here that another last resort holds whole on one card. */
export type Layout = { cards: Piece[][]; fits: boolean; elsewhere?: boolean }

/** A section's cards, and whether every unit of it fits a card (else it is left out of the set). */
export function layoutSectionX(section: Section, m: Measure): Layout {
  let bySection = layouts.get(m)
  if (!bySection) layouts.set(m, (bySection = new WeakMap()))
  let got = bySection.get(section)
  if (!got) bySection.set(section, (got = layoutOf(section, m)))
  return got
}

/** A section's layout, not kept (layoutSectionX keeps it); `sound` false lays it out as before decisions 75, 81 and
 *  83 (add-on 0072-add172 §٤), for the tests that compare the two. */
export function layoutOf(section: Section, m: Measure, sound = true): Layout {
  const room = m.roomOf?.(section) ?? m.room
  const cards: Piece[][] = []
  let cur: Piece[] = []
  let used = 0
  let fits = true
  let elsewhere = false
  const close = () => {
    if (cur.length) cards.push(cur)
    cur = []
    used = 0
  }
  // An ayah with its meaning that one card cannot hold at its size: the ayah alone, then its meaning on the next card,
  // under the ayah's place and with its translator as its source (the meaning is never cut from its ayah's reference).
  const blocks = section.blocks.flatMap((b): Block[] =>
    b.kind === 'ayah' && b.meaning && m.piece(b, b.text, true, section) > room
      ? [
          { ...b, meaning: null },
          { kind: 'quote', text: b.meaning.text, lang: b.meaning.lang, dir: b.meaning.dir, by: b.ref, source: b.meaning.by },
        ]
      : [b],
  )
  for (const block of blocks) {
    const cut = (speech: boolean, words = false, sound = false) => spansOf(block, (text, first) => m.piece(block, text, first, section) <= room, m.splitAyah, speech, words, sound).map(([a, b]) => block.text.slice(a, b))
    /** Whether a card holds each unit, drawn smaller if it must. Once one is found that none does, the others are not
     *  tried at every smaller size (add-on 0072-add134). */
    const held = (us: string[]) => us.every((u, k) => m.piece(block, u, k === 0, section) <= room || m.fits(block, u, k === 0, section))
    // A short matn is never cut (add-on 0072-add172 §٤, decision 83): a hadith's or a saying's (a quote in the large face)
    // or an ayah that one card holds, at the least sizes if it must (45 px), goes whole on one card, its isnad with it:
    // the whole text on one card; else, where another last resort holds it so, this design does not hold the section
    // (the set drawn there). The isnad is never alone on a card (add-on 0072-add111 §1, Talal's rule: cards255 took out
    // §٤'s third step, «the isnad on one card and the matn whole on the next», which left 10108's isnad alone on its
    // first card in «الهندسة» and «الورق»). Only a text no card holds whole is cut inside its matn, at its stops
    // (decision 75), the isnad on its first card (decision 81). The three last resorts never leave it out for that: they
    // cut it as well and say so (Measure `lastResort`, add-on 0072-add158 §2.3).
    const matnAt = block.kind === 'ayah' ? 0 : block.kind === 'quote' && block.big ? (block.said ? 0 : isnadEnd(block.text)) : -1
    let whole: string[] | null = null
    if (sound && fits && matnAt >= 0) {
      const t = block.text
      const holds = (x: string, first: boolean) => m.piece(block, x, first, section) <= room || (m.fitsWhole ?? m.fits)(block, x, first, section)
      if (holds(t, true)) whole = [t]
      else if (m.wholeElsewhere?.(block, t, section)) {
        if (!m.lastResort) return { cards: [], fits: false }
        elsewhere = true
      }
    }
    let units = whole ?? cut(false)
    let speech = false
    let byWords = false
    // A unit that a card cannot hold even drawn smaller: the section does not go on cards (never a text off its card);
    // a hadith's translation is cut inside its quoted speech first (Block speech), a hadith inside its matn's "…", and
    // any text at the pauses of another script (spansOf `speech`, add-on 0072-add158 §2.3).
    if (fits && !whole && !held(units)) {
      units = cut(true)
      speech = true
      if (!held(units) && m.words && (m.lastResort || !(block.kind === 'quote' && block.said))) {
        // a window design (decision 72): where not even a card of its least words holds, the section is not held, and
        // no cut between words is measured (on a long tafsir it is thousands of measures)
        const head = block.text.trim().split(/\s+/).slice(0, m.minWords ?? 0).join(' ')
        if (m.minWords && m.piece(block, head, true, section) > room && !m.fits(block, head, true, section)) return { cards: [], fits: false }
        units = cut(true, true)
        byWords = true
      }
      if (!held(units)) fits = false
    }
    /** The runs of units over the cards (`fresh`: the card that holds a text already is closed first). `stops` (the
     *  cut made again, decision 81): a card ends at the latest stop, clause or pause it holds, and only where it holds
     *  none, at the latest word it may end on. */
    const pack = (units: string[], stops = false) => {
      const h = (from: number, n: number) => m.piece(block, units.slice(from, from + n).join(''), from === 0, section)
      const stopAt = (i: number) => /[.!?؟۔।…،؛:,;][»”"')\]}﴾]*$/.test(units[i].trimEnd())
      /** Runs of units from `from`, each as many as `cap` holds (one at least). */
      const greedy = (from: number, cap: number) => {
        const out: [number, number][] = []
        for (let i = from; i < units.length; ) {
          let n = 0
          while (i + n < units.length && h(i, n + 1) <= cap) n++
          // the latest stop it holds, the text's last unit aside
          if (stops && i + n < units.length) for (let k = n; k >= 1; k--) if (stopAt(i + k - 1)) {
            n = k
            break
          }
          n = Math.max(1, n)
          out.push([i, n])
          i += n
        }
        return out
      }
      const runs: [number, number][] = []
      let i = 0
      let fresh = false
      // On a card that already holds a text: as much as its room left holds, the rest on fresh cards.
      if (cur.length) {
        let n = 0
        while (n < units.length && used + m.gap + h(0, n + 1) <= room) n++
        if (n) runs.push([0, n])
        else fresh = true
        i = n
      }
      // On fresh cards: as few as the greedy fill needs, the units spread evenly over them (no full card and a near-empty
      // one after it).
      if (i < units.length) {
        const fill = greedy(i, room)
        let best = fill
        // spread evenly over the cards, but not a window design's cut between words (its cards hold their least words)
        if (fill.length > 1 && !(byWords && m.minWords)) {
          const total = h(i, units.length - i)
          for (let cap = Math.ceil(total / fill.length); cap < room; cap += Math.max(8, Math.round(room * 0.02))) {
            const g = greedy(i, cap)
            if (g.length <= fill.length) {
              best = g
              break
            }
          }
        }
        // An ayah cut at its waqf marks (the illuminated designs): the fewest cards, the parts as even as the marks allow
        // (r3: Ayat al-Kursi in two, after «بِإِذْنِهِ ۚ»), not full cards and a short last one.
        if (block.kind === 'ayah' && m.splitAyah && fill.length > 1) best = evenRuns(i, fill.length, h, (from, n) => units.slice(from, from + n).join('').length, units.length, room) ?? best
        runs.push(...best)
      }
      return { runs, fresh, h }
    }
    let { runs, fresh, h } = pack(units)
    // A card cut between words that ends on a word opening a clause, or a word or two into a quotation (decision 75):
    // the text cut again only where a card may end (spansOf `sound`), each card at the latest stop it holds, else the
    // latest word it may end on (decision 81), if a card holds each of its units. Where every card of the first cut ends
    // well, it is kept as it was: no set gets a card more for this. A window design whose cards cannot so end does not
    // hold the section (its set drawn in «المخطوطة», decision 72); the designs it falls back to keep the first cut.
    if (sound && !whole && block.kind !== 'ayah' && runs.slice(0, -1).some(([from, n]) => !soundCut(block.text, units.slice(0, from + n).join('').length))) {
      const again = cut(speech, byWords, true)
      if (held(again)) {
        units = again
        ;({ runs, fresh, h } = pack(units, true))
      } else if (m.minWords) fits = false
    }
    if (fresh) close()
    if (byWords && m.minWords && runs.slice(0, -1).some(([from, n]) => units.slice(from, from + n).join('').trim().split(/\s+/).length < m.minWords!)) fits = false
    runs.forEach(([from, n], k) => {
      if (k > 0) close()
      const text = units.slice(from, from + n).join('')
      const gap = cur.length ? m.gap : 0
      cur.push({ block, text, part: k + 1, parts: runs.length, first: from === 0, last: from + n === units.length, units: n })
      used += gap + h(from, n)
    })
  }
  close()
  return elsewhere ? { cards, fits, elsewhere } : { cards, fits }
}

/** Units from..total in exactly k runs, each at most `room` high: the highest run as low as can be, then the longest
 *  run's letters as few as can be (heights come in whole lines); null if none. */
function evenRuns(from: number, k: number, h: (from: number, n: number) => number, len: (from: number, n: number) => number, total: number, room: number): [number, number][] | null {
  type Best = { worst: number; most: number; runs: [number, number][] }
  const memo = new Map<string, Best | null>()
  const better = (a: Best, b: Best | null) => !b || a.worst < b.worst || (a.worst === b.worst && a.most < b.most)
  const best = (i: number, r: number): Best | null => {
    const key = `${i}:${r}`
    if (memo.has(key)) return memo.get(key)!
    let out: Best | null = null
    if (r === 1) {
      const x = h(i, total - i)
      out = x <= room ? { worst: x, most: len(i, total - i), runs: [[i, total - i]] } : null
    } else
      for (let n = 1; i + n <= total - (r - 1); n++) {
        const x = h(i, n)
        if (x > room) break
        const rest = best(i + n, r - 1)
        if (!rest) continue
        const cand: Best = { worst: Math.max(x, rest.worst), most: Math.max(len(i, n), rest.most), runs: [[i, n], ...rest.runs] }
        if (better(cand, out)) out = cand
      }
    memo.set(key, out)
    return out
  }
  return best(from, k)?.runs ?? null
}

/** The section's pieces, laid out on as few cards as fit (see layoutSectionX). */
export const layoutSection = (section: Section, m: Measure): Piece[][] => layoutSectionX(section, m).cards
/** Whether every text of the section fits a card at this size and design. */
export const sectionFits = (section: Section, m: Measure): boolean => layoutSectionX(section, m).fits

/** The whole set: the cover, each chosen section's cards in the chosen order, the closing card; with `batch` (a post or
 *  a square), as many posts of 20 cards at most as it needs, each with its cover and closing card (postsOf). A section
 *  no card holds (sectionFits false) cannot be drawn: the builder never makes a set of it in that design (unfitIn). */
export function layoutDeck(sections: Section[], m: Measure, batch = false): Page[] {
  const body: Extract<Page, { kind: 'body' }>[] = []
  for (const s of sections) {
    const x = layoutSectionX(s, m)
    if (x.fits) x.cards.forEach((pieces, i) => body.push({ kind: 'body', section: s, pieces, head: i === 0 }))
  }
  return postsOf(body, batch ? POST_LIMIT : Infinity)
}

/** The body cards as posts of `limit` cards at most, each its cover, as many body cards as fit with the cover and the
 *  closing card (18 for Instagram's 20), its closing card: «المنشور ١ (١–٢٠)», «المنشور ٢ (٢١–٤٠)» (add-on 0072-add162
 *  §2). Nothing left out: the body cards, joined, are the cards given, in their order. One post when they fit one. */
export function postsOf(body: Extract<Page, { kind: 'body' }>[], limit = POST_LIMIT): Page[] {
  const per = Math.max(1, limit - 2)
  const posts = Math.max(1, Math.ceil(body.length / per))
  const out: Page[] = []
  for (let k = 0; k < posts; k++) {
    const run = body.slice(k * per, (k + 1) * per)
    const size = run.length + 2
    const first = out.length + 1
    const pos = (at: number): PostPos => ({ post: k + 1, posts, at, size, first })
    out.push({ kind: 'cover', pos: pos(0) })
    run.forEach((p, i) => out.push({ ...p, pos: pos(i + 1) }))
    out.push({ kind: 'closing', pos: pos(size - 1) })
  }
  return out
}

/** A card's number and its post's count, for «٣ من ٢٠»: within its post (each post stands alone on Instagram). */
export const numberIn = (pages: Page[], i: number): { i: number; n: number } => {
  const pos = pages[i]?.pos
  return pos ? { i: pos.at + 1, n: pos.size } : { i: i + 1, n: pages.length }
}

/** Each card's own key in the set (add-on 0072-add276 §8): the cover and the closing card by their post, a text card by
 *  its section and its first words; the same key again gets its count. A card left out of the set keeps its key while
 *  the person changes the design or the size, as long as the same card is laid out. */
export function cardKeys(pages: Page[]): string[] {
  const seen = new Map<string, number>()
  return pages.map((p) => {
    const base =
      p.kind === 'body'
        ? `body|${p.section.id}|${p.pieces.length}|${p.pieces[0]?.part ?? 0}|${(p.pieces[0]?.text ?? '').slice(0, 32)}`
        : `${p.kind}|${p.pos?.post ?? 1}`
    const k = seen.get(base) ?? 0
    seen.set(base, k + 1)
    return k ? `${base}#${k}` : base
  })
}

/** The set as it is saved and shared, the cards the person unchecked left out (add-on 0072-add276 §8): every card its
 *  number again within what is kept («٣ من ٢٠» counts the kept cards), each post its own count, an empty post gone and
 *  the posts counted again. Nothing left out: the same array, so nothing is drawn again. */
export function keepCards(pages: Page[], keep: (i: number) => boolean): Page[] {
  const kept = pages.map((p, i) => ({ p, i })).filter((x) => keep(x.i))
  if (kept.length === pages.length) return pages
  if (!kept.some((x) => x.p.pos)) return kept.map((x) => x.p)
  const postOf = (p: Page) => p.pos?.post ?? 1
  const posts = [...new Set(kept.map((x) => postOf(x.p)))]
  const out: Page[] = []
  posts.forEach((post, k) => {
    const run = kept.filter((x) => postOf(x.p) === post)
    const first = out.length + 1
    run.forEach((x, at) => out.push({ ...x.p, pos: { post: k + 1, posts: posts.length, at, size: run.length, first } }))
  })
  return out
}

/** The posts of a set: each its number, its first and last card in the whole set, for the builder's list. */
export const postRanges = (pages: Page[]): { post: number; posts: number; from: number; to: number }[] => {
  const out: { post: number; posts: number; from: number; to: number }[] = []
  pages.forEach((p, i) => {
    if (p.kind === 'cover') out.push({ post: p.pos?.post ?? 1, posts: p.pos?.posts ?? 1, from: i + 1, to: i + 1 })
    if (out.length) out[out.length - 1].to = i + 1
  })
  return out
}

/** The sections of a choice that no card holds at this size and design (a unit longer than the frame holds at the
 *  least sizes, with no cut the rules allow): never dropped from the set silently; the builder offers only the designs
 *  that hold every section chosen (add-on 0072-add162 §2). `whole`: and those a last resort holds only cut where
 *  another holds their text whole on one card (Layout `elsewhere`, decision 83). */
export const unfitIn = (sections: Section[], m: Measure, whole = false): string[] =>
  sections
    .filter((s) => {
      const x = layoutSectionX(s, m)
      return !x.fits || (whole && !!x.elsewhere)
    })
    .map((s) => s.id)

/** The design a set is drawn in (add-on 0072-add162 §2, add-on 0072-add172 §٤): the chosen one where it holds every
 *  section, each text whole where any last resort holds it whole; else the first of the last resorts, in their order,
 *  that holds the set so; else the first that holds it at all (the chosen one if it does), its texts cut. `unfit`: the
 *  chosen design's sections, for the builder's line («لا يسع هذه المجموعة»), empty when it is drawn in the chosen one. */
export function drawnIn<S extends string>(sections: Section[], style: S, lastResorts: readonly S[], measure: (style: S) => Measure): { drawn: S; unfit: string[] } {
  const mine = unfitIn(sections, measure(style), true)
  if (!mine.length) return { drawn: style, unfit: [] }
  const other = lastResorts.find((st) => st !== style && !unfitIn(sections, measure(st), true).length) ?? [style, ...lastResorts].find((st) => !unfitIn(sections, measure(st)).length)
  if (other === style) return { drawn: style, unfit: [] }
  return { drawn: other ?? style, unfit: mine }
}

/** Whether the sheet can show its set (device pass add158 §2.2): only once the set has come AND its faces are loaded,
 *  since the sections are listed and chosen only then. Before that it says «تُصنع الكروت…»; on Android 10 the faces
 *  take seconds, and the sheet said «اختر قسمًا واحدًا على الأقل.» over an empty list meanwhile, as if the person had to
 *  do something. */
export const setReady = <D>(deck: D | null, fontsFor: D | null): deck is D => deck !== null && fontsFor === deck

/** The sections kept by default: every one, in its order (add-on 0072-add162 §2: no limit, none dropped silently; a set
 *  over 20 cards is made as several posts). `_m` kept for the callers: the measure no longer chooses. */
export function defaultChoice(sections: Section[], _m?: Measure): string[] {
  return sections.map((s) => s.id)
}

// MARK: - Numbering

/** A number in the interface's digits, as the interface writes its numbers (i18n numberLocale): Arabic-Indic in
 *  Arabic, the language's own default elsewhere (Bengali digits in Bengali, Latin in the others). */
export const digitsOf = (lang: string, n: number): string => {
  try {
    return new Intl.NumberFormat(numberLocale(lang), { useGrouping: false }).format(n)
  } catch {
    return String(n)
  }
}

/** The corner's «١ من ٥» in the interface's language and digits. */
export const cornerOf = (lang: string, of: string, i: number, n: number) => of.replace('{i}', digitsOf(lang, i)).replace('{n}', digitsOf(lang, n))
