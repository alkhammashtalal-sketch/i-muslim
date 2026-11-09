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
//     (…), […], “…” or "…"; a text that a card cannot hold even drawn smaller leaves its section out of the set, never off a card;
//   - every card carries the source of every text on it, and the app's explanation carries its title on every card
//     it appears on;
//   - the first card is the cover, the last the closing card («مسلم» ✦ App Store, the QR code, the icon);
//   - at most 20 cards in a set (Instagram's carousel limit).
// No text is altered: the parts of a cut text, joined, are the text exactly (sentences(t).join('') === t).

import { numberLocale } from '../../i18n/digits'

export type Dir = 'rtl' | 'ltr'
export type Shape = 'post' | 'story' | 'square'
/** The three designs (add-on 0072-add39): «المخطوطة» (the default), «الورق», «الهندسة»; and the two illuminated ones
 *  Talal approved from the third round (add-ons 0072-add103 §1, 0072-add104 §1): «تذهيب» and «ورق الذهب», the text
 *  inside the cartouche of the Cleveland Museum's frontispiece (./illuminated.ts); and the five of r7 (add-on
 *  0072-add107 §1, ./designs-r7.ts): «تشجير», «النجمة المملوكية», «زليج», «إزنيق», «كوفي». Ten, none removed. */
export type Style = 'manuscript' | 'paper' | 'geometry' | 'tadhhib' | 'goldleaf' | 'tashjir' | 'mamluk' | 'zellige' | 'iznik' | 'kufic'
/** «تشجير» as r8 drew it, approved by Talal (add-on 0072-add110). Ten, none removed. */
export const STYLES: Style[] = ['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'kufic']
/** «الهندسة» colours a card by what is on it: a name emerald, an ayah blue, a hadith, a saying or an explanation brick,
 *  a lesson emerald, an answer of «اسأل» blue. */
export type Tone = 'name' | 'ayah' | 'hadith' | 'lesson' | 'answer'

export const SIZES: Record<Shape, { w: number; h: number }> = {
  post: { w: 1080, h: 1440 },
  story: { w: 1080, h: 1920 },
  square: { w: 1080, h: 1080 },
}
/** Instagram's limit of photos in one post. */
export const MAX_CARDS = 20

/** The meaning of an ayah in the reader's language, from our sources (QuranEnc, the Ayat archive, Sahih International). */
/** `footnotes`: the translation's own footnotes, given with it by its source, which its «[1]» marks refer to. */
export type Meaning = { text: string; lang: string; dir: Dir; by: string; footnotes?: string }

export type Block =
  /** An ayah from D1: its text, its number for the marker, its place, and its source line; never cut. */
  | { kind: 'ayah'; text: string; num: string; ref: string; source: string; meaning?: Meaning | null; label?: string }
  /** A quoted text (a hadith, a saying of the Salaf, a scholar's words, a tafsir, a fatwa): Arabic in the text face
   *  unless `lang` says otherwise; `by` is «قال فلان» or the grade with the takhrij; `source` the book or site. */
  | { kind: 'quote'; text: string; lang: string; dir: Dir; by?: string; source: string; label?: string; context?: string; /** the main quoted text of its card (a hadith, a saying), in the large face */ big?: boolean; /** a hadith's translation (HadeethEnc's): when a sentence of its quoted speech is longer than a card holds even drawn smaller, the speech is cut as the hadith's own is (add-on 0072-add134, as add-on 0072-add112 §3), never otherwise */ speech?: boolean }
  /** The app's own words (a lesson's «ماذا تفعل», the name's «أثره في قلبك», the answer's generated explanation): under
   *  their `title` on every card (the section's heading when it is the same, else a line of its own over the text), with
   *  `note` («شرح أعدّه التطبيق») where the screen shows one. */
  | { kind: 'explain'; title: string; text: string; lang: string; dir: Dir; note?: string }

/** A section the person can keep or leave out, and move. `heading` is drawn at the top of its cards. */
export type Section = { id: string; label: string; heading: string; blocks: Block[]; tone?: Tone }

export type Deck = {
  /** The cover's title: «اسم الله الحفيظ», «سورة البقرة ✦ ٢٥٥», the lesson's step. */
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
}

// MARK: - Where a text may be cut

/** The quoting marks a text is never cut inside: «…» a quotation, {…} and ﴿…﴾ an ayah quoted in a tafsir, (…) an ayah
 *  or a quotation in Ibn Kathir («( … ) [سورة : رقم]») and the hadiths, […] its reference, “…” a quotation; and the
 *  straight "…" with which al-Saʿdi, Ibn Kathir and HadeethEnc quote a hadith (see guarded). */
const PAIRS: Record<string, string> = { '«': '»', '{': '}', '﴿': '﴾', '(': ')', '[': ']', '“': '”' }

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

/** The units of a block, from the largest cut to the smallest, only as small as a card needs: an ayah whole (or, when
 *  `splitAyah` and it is longer than a card, by its waqf marks); any other text by its sentences; a sentence longer than
 *  a card by its joined clauses; one still longer by its pauses («،» «؛» «:»). Never inside «…», {…}, ﴿…﴾, (…) or […],
 *  which are guarded over the whole text. */
export function spansOf(block: Block, fits: (text: string, first: boolean) => boolean, splitAyah = false, speech = false): Span[] {
  const t = block.text
  if (block.kind === 'ayah') {
    if (!splitAyah || fits(t, true)) return [[0, t.length]]
    const none = new Uint8Array(t.length + 1)
    let spans: Span[] = [[0, t.length]]
    for (const re of [WAQF_STOP, WAQF_SALA]) spans = spans.flatMap(([a, b]) => (fits(t.slice(a, b), a === 0) ? [[a, b] as Span] : splitAt(a, b, cutsOf(t, none, re, a, b))))
    return spans.filter(([a, b]) => b > a)
  }
  // A hadith (a quote in the large face): its isnad never stands alone on a card, the matn starts on the same card
  // (no cut before the matn), and a long matn may be cut inside its own «…» like any text (add-on 0072-add111 §1).
  const hadith = block.kind === 'quote' && !!block.big
  const lock = hadith ? isnadEnd(t) : 0
  const inside = guarded(hadith ? openMatn(t) : t)
  const after = (cs: number[]) => cs.filter((c) => c > lock)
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
    // first piece cut between the matn's words, the isnad still with the matn's first word on its card
    spans = spans.flatMap(([a, b]) => (a > 0 || fits(t.slice(a, b), true) ? [[a, b] as Span] : splitAt(a, b, after(cutsOf(t, loose, /\s+/g, a, b)))))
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
  return spans.filter(([a, b]) => b > a)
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
export type Page =
  | { kind: 'cover' }
  | { kind: 'body'; section: Section; pieces: Piece[]; /** the section's first card */ head: boolean }
  | { kind: 'closing' }

/** How much room a piece takes on a card, in pixels at the card's base sizes (./draw.ts measures with the canvas; the
 *  tests with a fixed width per character). */
export type Measure = {
  /** The height of a piece with its label, its lines, its by-line and source (and the ayah's meaning). */
  piece: (block: Block, text: string, first: boolean, section: Section) => number
  /** Whether a piece too tall at the base sizes fits when drawn smaller, down to the smallest size a card allows. */
  fits: (block: Block, text: string, first: boolean, section: Section) => boolean
  /** The room on a card for the pieces: under the heading, above the foot. */
  room: number
  /** The space between two pieces on one card. */
  gap: number
  /** The illuminated designs (add-on 0072-add104 §1): an ayah longer than the cartouche holds at its size is cut after
   *  a waqf mark, as the approved r3 cut Ayat al-Kursi; every other design keeps an ayah whole. */
  splitAyah?: boolean
}

/** The smallest a card's text is drawn (of its base size), when one text has the card alone. */
export const MIN_SCALE = 0.6

/** The units of a block that may stand on a card apart (an ayah whole, any other text by its sentences). */
export const unitsOf = (b: Block): string[] => (b.kind === 'ayah' ? [b.text] : sentences(b.text))

/** Each section's layout for a measure, laid out once: the default choice, the sections left out and the set all ask
 *  for it (add-on 0072-add134: the builder laid every section out four times at each design). A Measure is a pure
 *  function of its design, size and set (./draw.ts measureFor keeps one for each). */
const layouts = new WeakMap<Measure, WeakMap<Section, { cards: Piece[][]; fits: boolean }>>()

/** A section's cards, and whether every unit of it fits a card (else it is left out of the set). */
export function layoutSectionX(section: Section, m: Measure): { cards: Piece[][]; fits: boolean } {
  let bySection = layouts.get(m)
  if (!bySection) layouts.set(m, (bySection = new WeakMap()))
  let got = bySection.get(section)
  if (!got) bySection.set(section, (got = layoutOf(section, m)))
  return got
}

function layoutOf(section: Section, m: Measure): { cards: Piece[][]; fits: boolean } {
  const cards: Piece[][] = []
  let cur: Piece[] = []
  let used = 0
  let fits = true
  const close = () => {
    if (cur.length) cards.push(cur)
    cur = []
    used = 0
  }
  // An ayah with its meaning that one card cannot hold at its size: the ayah alone, then its meaning on the next card,
  // under the ayah's place and with its translator as its source (the meaning is never cut from its ayah's reference).
  const blocks = section.blocks.flatMap((b): Block[] =>
    b.kind === 'ayah' && b.meaning && m.piece(b, b.text, true, section) > m.room
      ? [
          { ...b, meaning: null },
          { kind: 'quote', text: b.meaning.text, lang: b.meaning.lang, dir: b.meaning.dir, by: b.ref, source: b.meaning.by },
        ]
      : [b],
  )
  for (const block of blocks) {
    const cut = (speech: boolean) => spansOf(block, (text, first) => m.piece(block, text, first, section) <= m.room, m.splitAyah, speech).map(([a, b]) => block.text.slice(a, b))
    /** Whether a card holds each unit, drawn smaller if it must. Once one is found that none does, the others are not
     *  tried at every smaller size (add-on 0072-add134). */
    const held = (us: string[]) => us.every((u, k) => m.piece(block, u, k === 0, section) <= m.room || m.fits(block, u, k === 0, section))
    let units = cut(false)
    // A unit that a card cannot hold even drawn smaller: the section does not go on cards (never a text off its card);
    // a hadith's translation is cut inside its quoted speech first (Block speech), a hadith inside its matn's "…", and
    // any text at the pauses of another script (spansOf `speech`, add-on 0072-add158 §2.3).
    if (fits && !held(units)) {
      units = cut(true)
      if (!held(units)) fits = false
    }
    const h = (from: number, n: number) => m.piece(block, units.slice(from, from + n).join(''), from === 0, section)
    /** Runs of units from `from`, each as many as `cap` holds (one at least). */
    const greedy = (from: number, cap: number) => {
      const out: [number, number][] = []
      for (let i = from; i < units.length; ) {
        let n = 0
        while (i + n < units.length && h(i, n + 1) <= cap) n++
        n = Math.max(1, n)
        out.push([i, n])
        i += n
      }
      return out
    }
    const runs: [number, number][] = []
    let i = 0
    // On a card that already holds a text: as much as its room left holds, the rest on fresh cards.
    if (cur.length) {
      let n = 0
      while (n < units.length && used + m.gap + h(0, n + 1) <= m.room) n++
      if (n) runs.push([0, n])
      else close()
      i = n
    }
    // On fresh cards: as few as the greedy fill needs, the units spread evenly over them (no full card and a near-empty
    // one after it).
    if (i < units.length) {
      const fill = greedy(i, m.room)
      let best = fill
      if (fill.length > 1) {
        const total = h(i, units.length - i)
        for (let cap = Math.ceil(total / fill.length); cap < m.room; cap += Math.max(8, Math.round(m.room * 0.02))) {
          const g = greedy(i, cap)
          if (g.length <= fill.length) {
            best = g
            break
          }
        }
      }
      // An ayah cut at its waqf marks (the illuminated designs): the fewest cards, the parts as even as the marks allow
      // (r3: Ayat al-Kursi in two, after «بِإِذْنِهِ ۚ»), not full cards and a short last one.
      if (block.kind === 'ayah' && m.splitAyah && fill.length > 1) best = evenRuns(i, fill.length, h, (from, n) => units.slice(from, from + n).join('').length, units.length, m.room) ?? best
      runs.push(...best)
    }
    runs.forEach(([from, n], k) => {
      if (k > 0) close()
      const text = units.slice(from, from + n).join('')
      const gap = cur.length ? m.gap : 0
      cur.push({ block, text, part: k + 1, parts: runs.length, first: from === 0, last: from + n === units.length, units: n })
      used += gap + h(from, n)
    })
  }
  close()
  return { cards, fits }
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

/** The whole set: the cover, each chosen section's cards in the chosen order (a section that does not fit is left out),
 *  the closing card. */
export function layoutDeck(sections: Section[], m: Measure): Page[] {
  const pages: Page[] = [{ kind: 'cover' }]
  for (const s of sections) {
    const x = layoutSectionX(s, m)
    if (x.fits) x.cards.forEach((pieces, i) => pages.push({ kind: 'body', section: s, pieces, head: i === 0 }))
  }
  pages.push({ kind: 'closing' })
  return pages
}

/** Whether the sheet can show its set (device pass add158 §2.2): only once the set has come AND its faces are loaded,
 *  since the sections are listed and chosen only then. Before that it says «تُصنع الكروت…»; on Android 10 the faces
 *  take seconds, and the sheet said «اختر قسمًا واحدًا على الأقل.» over an empty list meanwhile, as if the person had to
 *  do something. */
export const setReady = <D>(deck: D | null, fontsFor: D | null): deck is D => deck !== null && fontsFor === deck

/** The sections kept by default: in their order, those that fit, while the set stays within 20 cards. */
export function defaultChoice(sections: Section[], m: Measure): string[] {
  let total = 2
  const out: string[] = []
  for (const s of sections) {
    const x = layoutSectionX(s, m)
    if (!x.fits) continue
    const n = x.cards.length
    if (total + n > MAX_CARDS) continue
    total += n
    out.push(s.id)
  }
  return out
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
