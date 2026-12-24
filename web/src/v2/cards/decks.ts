// «اصنع كروت» (add-on 0072-add30 §1): the sets of the screens that have the button, made from what each screen shows,
// as it shows it. Every quoted text is the screen's own string from our data (D1, HadeethEnc, Shamela, the lessons'
// checked slices), never rewritten; the meaning of an ayah in the reader's language only from our sources (QuranEnc,
// the Ayat archive, Sahih International), and the hadith's translation only HadeethEnc's: no machine translation of a
// religious text (CLAUDE.md §4). The headings, the labels and the numbering are the interface's own words.
import { incompleteHadith } from '../../../../shared/incomplete-hadiths'
import type { AnswerResponse, Lang, PassageResponse, Quote, SuraResponse, TafsirText } from '../../../../shared/api'
import { arabicDigits, displayRef, fmt, numFmt } from '../../quran/format'
import { ANSWER } from '../answer/strings'
import { bookTitle, sourceOfQuote } from '../answer/sources'
import { READING } from '../reading/strings'
import { quoteNote, sepOf } from '../daily/arabic-marks'
import type { ToolHadith } from '../daily/api'
import type { TrSource } from '../daily/tr-source'
import { TOOLS } from '../daily/strings-tools'
import { NAME_CARD } from '../daily/names/strings-name-card'
import { NAME_DAY } from '../daily/names/strings-name-day'
import { heartOf, meaningHadithRef, meaningHadithShown, quoteAttribution, quoteSite, quoteSource, shownQuotes } from '../daily/names/name-card-model'
import { readingPieces, type NameEnriched, type NameEntry, type NameReadings } from '../daily/names/name-day-api'
import type { Loaded } from '../daily/names/NameEntry'
import type { NameGlossData } from '../daily/names/name-i18n'
import { salafAttribution, salafSource, type SalafCard } from '../daily/salaf/salaf-model'
import { arabicIndicIn } from '../daily/arabic-marks'
import { isWeak, type Hadith, type HadithPair } from '../hadith/api'
import { HADITH } from '../hadith/strings'
import { HOME } from '../home/strings'
import { contentDir } from '../lang/served'
import { anyMachine, lineBeside, type Method2File } from '../method2/m2-model'
import type { Block, Deck, Dir, Meaning, Section } from './model'
import { qudsiShareable, shareable } from './shareable'
import { cardsStrings } from './strings'

const RTL = new Set(['ar', 'ur', 'fa', 'he'])
export const dirOf = (lang: string): Dir => (RTL.has(lang.split('-')[0]) ? 'rtl' : 'ltr')
const L = <T>(table: Record<Lang, T>, lang: string): T => table[lang as Lang] ?? table.ar
const AR_SEP = sepOf('ar')
/** The places «افتحه في التطبيق» opens (add-on 0072-add169 §١), as ../../quran/route.ts writes them (not imported: the
 *  worker's tests read this file without the router). */
const quranPath = (sura: number, aya: number) => `/quran/${sura}/${aya}`
const hadithPath = (id: string) => `/hadith/${id}`

function base(lang: string, title: string, fileBase: string, sections: Section[], extra: Partial<Deck> & { tone: Deck['tone'] }): Deck {
  return { title, lang, dir: dirOf(lang), quoteNote: quoteNote(lang), sections: sections.filter((s) => s.blocks.length), fileBase, ...extra }
}

/** The meaning of an ayah outside Arabic, as the ayah's panel shows it: the reader's language from our sources, else
 *  Sahih International; none in Arabic. */
export function meaningOf(p: Pick<Quote, 'meaning' | 'text_en'>, lang: string): Meaning | null {
  if (lang === 'ar') return null
  if (p.meaning?.text) {
    // Its footnote marks («[1]»): kept with the footnotes on a card after the ayah when the source gives them with the
    // translation; else taken off the card, the footnotes staying in the reader (add-on 0072-add115 §3).
    const notes = p.meaning.footnotes?.trim()
    const marked = FOOTNOTE_MARK.test(p.meaning.text)
    const text = marked && !notes ? p.meaning.text.replace(FOOTNOTE_BEFORE_STOP, '').replace(FOOTNOTE_MARKS, '') : p.meaning.text
    return { text, lang: p.meaning.lang, dir: dirOf(p.meaning.lang), by: p.meaning.translator, ...(marked && notes ? { footnotes: notes } : {}) }
  }
  if (p.text_en) return { text: p.text_en, lang: 'en', dir: 'ltr', by: 'Sahih International' }
  return null
}

/** A translation's footnote mark, «[1]», and every one of them with the space before it. */
const FOOTNOTE_MARK = /\[\d+\]/
const FOOTNOTE_MARKS = /\s*\[\d+\]/g
/** A mark before a comma or a stop, with the spaces about it: «چاہے[1] ،» becomes «چاہے،». */
const FOOTNOTE_BEFORE_STOP = /\s*\[\d+\]\s*(?=[،,.۔])/g

/** The footnotes of an ayah's meaning, when it has them: their text as the source gives it, under «حواشي الترجمة», by
 *  its translator (add-on 0072-add115 §3). */
function footnotesOf(ayah: Block, lang: string): Block | null {
  const m = ayah.kind === 'ayah' ? ayah.meaning : null
  return m?.footnotes ? { kind: 'quote', text: m.footnotes, lang: m.lang, dir: m.dir, label: cardsStrings(lang).footnotes, source: m.by } : null
}

/** The ayah, and after it the footnotes of its meaning on their own card(s) (a quoted ayah among other texts). */
function withFootnotes(ayah: Block, lang: string): Block[] {
  const n = footnotesOf(ayah, lang)
  return n ? [ayah, n] : [ayah]
}

/** The footnotes as a section of their own, right after the ayah's (the ayah's panel, «اسأل»): the ayah and its meaning
 *  keep one post when the footnotes are long, and the person keeps or leaves the footnotes as any section. */
function footnotesSection(ayah: Block, lang: string, id: string, tone: Section['tone']): Section[] {
  const n = footnotesOf(ayah, lang)
  const label = cardsStrings(lang).footnotes
  return n ? [{ id, label, heading: label, blocks: [n], tone }] : []
}

/** The ayah's place in Arabic, as on its image: «سورة البقرة ✦ ٢٥٥». */
const ayahRef = (suraName: string, aya: number) => `سورة ${suraName}${AR_SEP}${arabicDigits(aya)}`

function ayahBlock(p: PassageResponse, lang: string, label?: string): Block | null {
  const a = p.ayah
  if (!a) return null
  const r = L(READING, lang)
  return { kind: 'ayah', text: p.text, num: arabicDigits(a.aya), ref: ayahRef(a.suraName, a.aya), source: `${r.srcMushaf}${sepOf(lang)}${r.srcKsu}`, meaning: meaningOf(p, lang), label, at: [a.sura, a.aya] }
}

/** A tafsir's text as stored, its name and the electronic Mushaf as its source line. */
function tafsirBlock(x: TafsirText, name: string, lang: string): Block | null {
  if (x.empty || !x.text?.trim()) return null
  const r = L(READING, lang)
  return { kind: 'quote', text: (x.paragraphs?.length ? x.paragraphs : [x.text]).join('\n'), lang: 'ar', dir: 'rtl', source: `${name}${sepOf(lang)}${r.srcKsu}` }
}

/** A HadeethEnc hadith (the tools' form): the Arabic with its grade and takhrij, then HadeethEnc's own translation. */
function hadithBlocks(h: ToolHadith, lang: string, label?: string): Block[] {
  const t = L(TOOLS, lang)
  const by = [h.grade, h.attribution].filter(Boolean).join(AR_SEP)
  const out: Block[] = [{ kind: 'quote', text: h.text, lang: 'ar', dir: 'rtl', by: by || undefined, source: t.hadithSource, label, big: true }]
  const tr = lang !== 'ar' ? h.translation : undefined
  if (tr?.text) out.push({ kind: 'quote', text: tr.text, lang: tr.lang, dir: dirOf(tr.lang), source: t.hadithSource, label: t.translationLabel, speech: true })
  return out
}

// MARK: - The ayah and its tafsir (the reader's ayah panel)

export function ayahDeck(p: PassageResponse, lang: string, extra: { katheer?: TafsirText | null } = {}): Deck | null {
  const a = p.ayah
  const ayah = ayahBlock(p, lang)
  if (!a || !ayah) return null
  const r = L(READING, lang)
  const ref = ayahRef(a.suraName, a.aya)
  const sections: Section[] = [{ id: 'ayah', label: r.ayahHeading, heading: r.ayahHeading, blocks: [ayah], tone: 'ayah' }, ...footnotesSection(ayah, lang, 'footnotes', 'ayah')]
  const taf: [TafsirText | undefined | null, string, string][] = [
    [p.tafsir?.find((x) => x.key === 'muyassar'), 'muyassar', r.srcMuyassar],
    [p.tafsir?.find((x) => x.key === 'saadi'), 'saadi', r.srcSaadi],
    [extra.katheer ?? p.tafsir?.find((x) => x.key === 'katheer'), 'katheer', r.srcKatheer],
  ]
  for (const [x, id, name] of taf) {
    const b = x && tafsirBlock(x, name, lang)
    if (b) sections.push({ id, label: name, heading: name, blocks: [b], tone: 'ayah' })
  }
  return base(lang, ref, `muslim-cards-${a.sura}-${a.aya}`, sections, { tone: 'ayah', href: quranPath(a.sura, a.aya) })
}

// MARK: - «اسأل»

/** `t`: the interface's words for the generated explanation (its title, its tag, the machine translation badge). */
export type ExplainWords = { plainExplanation: string; generatedTag: string; badgeMT: string }

/** `translations`: HadeethEnc's translation of each hadith by its id, in the reader's content language, when it came. */
export function answerDeck(res: AnswerResponse, question: string, lang: string, t: ExplainWords, translations: Record<string, { lang: string; text: string } | null> = {}): Deck {
  const a = L(ANSWER, lang)
  const r = L(READING, lang)
  const s = cardsStrings(lang)
  const sections: Section[] = []
  res.quotes.forEach((q, i) => {
    // an answer kept from before may still quote a hadith whose text the source has incomplete: not passed on
    if (q.hadith && incompleteHadith(q.hadith.id)) return
    const label = displayRef(q.ref, lang as Lang)
    const blocks: Block[] = []
    if (q.kind === 'ayah') {
      const m = q.id.match(/^quran:(\d{1,3}):(\d{1,3})$/)
      const aya = m ? Number(m[2]) : 0
      blocks.push({ kind: 'ayah', text: q.text, num: arabicDigits(aya), ref: label, source: `${a.srcMushaf}${sepOf(lang)}${a.viaKsuShort}`, meaning: meaningOf(q, lang), ...(m ? { at: [Number(m[1]), aya] as [number, number] } : {}) })
    } else if (q.hadith) {
      const by = [q.grade, q.hadith.attribution && q.hadith.attribution.trim() !== q.ref.trim() ? q.hadith.attribution : q.ref].filter(Boolean).join(AR_SEP)
      blocks.push({ kind: 'quote', text: q.text, lang: 'ar', dir: 'rtl', by, source: a.srcHadith, big: true })
      const tr = lang !== 'ar' ? translations[q.hadith.id] : undefined
      if (tr?.text) blocks.push({ kind: 'quote', text: tr.text, lang: tr.lang, dir: dirOf(tr.lang), source: a.srcHadith, label: L(TOOLS, lang).translationLabel, speech: true })
    } else {
      const src = sourceOfQuote(q)
      const book = src === 'book239' || src === 'tawhid' || src === 'riyad' ? bookTitle(q.ref) : ''
      // a hadith of Riyad al-Salihin (decision 420): HadeethEnc's attribution where it has one, the book and IslamHouse's edition
      const via = src === 'riyad' ? a.viaIslamHouse : a.viaShamela
      blocks.push({ kind: 'quote', text: q.text, lang: 'ar', dir: 'rtl', by: q.riyad?.attribution || q.grade || (book ? undefined : label), source: book ? `${label}${sepOf(lang)}${via}` : a.srcHadith })
    }
    // its place in the app (add-on 0072-add169 §١): the ayah in the Mushaf, the hadith on its page
    const at = blocks[0]?.kind === 'ayah' ? blocks[0].at : undefined
    const href = at ? quranPath(at[0], at[1]) : q.hadith?.id && /^\d{1,7}$/.test(q.hadith.id) ? hadithPath(q.hadith.id) : undefined
    sections.push({ id: `q${i}`, label, heading: label, blocks, tone: q.kind === 'ayah' ? 'ayah' : 'hadith', ...(href ? { href } : {}) })
    if (q.kind === 'ayah') sections.push(...footnotesSection(blocks[0], lang, `n${i}`, 'ayah'))
    if (q.kind === 'ayah' && q.tafsirExcerpt?.trim()) {
      const name = r.srcMuyassar
      sections.push({ id: `t${i}`, label: `${name}${sepOf(lang)}${label}`, heading: name, blocks: [{ kind: 'quote', text: q.tafsirExcerpt, lang: 'ar', dir: 'rtl', by: label, source: `${name}${sepOf(lang)}${r.srcKsu}` }], tone: 'ayah' })
    }
  })
  // The generated explanation, when the answer shows one: the app's words, under its title and tag on every card.
  const ansLang = (res.answer_lang ?? lang).split('-')[0].toLowerCase()
  const gen = [res.direct?.text, ...res.explanation.map((x) => x.text)].filter((x): x is string => !!x?.trim())
  if (gen.length) {
    const note = [t.generatedTag, res.machineTranslated ? t.badgeMT : ''].filter(Boolean).join(sepOf(lang))
    sections.push({ id: 'explain', label: t.plainExplanation, heading: t.plainExplanation, blocks: [{ kind: 'explain', title: t.plainExplanation, text: gen.join('\n'), lang: ansLang, dir: dirOf(ansLang), note }], tone: 'hadith' })
  }
  const title = question.trim() || s.fromSources
  return base(lang, title, 'muslim-cards-answer', sections, { kicker: s.fromSources, tone: 'answer' })
}

// MARK: - «اسم من أسماء الله» (the card and its page)

export type NameDeckData = { entry: NameEntry; count: number; readings?: NameReadings; sunnah?: ToolHadith | null } & NameEnriched

/** The name's gloss outside Arabic (add-on 0072-add177 §3د, the coordinator's item after add-on 0072-add204): its
 *  pronunciation and its short meaning in the reader's language, where reviewed rows exist (../daily/names/name-i18n.ts),
 *  with the interface's «ترجمة آلية» for `mark` when the meaning is ours. */
export type NameDeckGloss = NameGlossData & { mark: string }

export function nameDeck(d: NameDeckData, parts: Loaded[], lang: string, today: boolean, gloss?: NameDeckGloss | null): Deck {
  const c = L(NAME_CARD, lang)
  const nd = L(NAME_DAY, lang)
  const e = d.entry
  const isEvidence = (x: Loaded) => (x.kind === 'ayah' ? x.id === e.ayah || x.id === e.meaningAyah : x.id === e.hadith)
  const quoted = (x: Loaded, label?: string): Block[] => (x.kind === 'ayah' ? [ayahBlock(x.p, lang, label)].filter((b): b is Block => !!b).flatMap((b) => withFootnotes(b, lang)) : hadithBlocks(x.h, lang, label))
  const evLabel = (x: Loaded) => (x.kind === 'ayah' && x.id === e.meaningAyah && x.id !== e.ayah ? nd.meaningAyah : undefined)
  const quoteBlock = (q: ReturnType<typeof shownQuotes>[number]): Block => {
    const site = quoteSite(q.url)
    const src = `${quoteSource(q, lang === 'ar')}${site ? `${AR_SEP}${site}` : ''}`
    return { kind: 'quote', text: q.text, lang: 'ar', dir: 'rtl', by: [quoteAttribution(q), q.via].filter(Boolean).join(AR_SEP), source: src, context: q.context }
  }
  const sections: Section[] = []
  const sec = (id: string, heading: string, blocks: Block[], tone: Section['tone']) => sections.push({ id, label: heading, heading, blocks, tone })
  const toneOf = (bs: Block[]): Section['tone'] => (bs[0]?.kind === 'ayah' ? 'ayah' : 'hadith')
  const ev = parts.filter(isEvidence).flatMap((x) => quoted(x, evLabel(x)))
  sec('evidence', c.evidence, ev, toneOf(ev))
  const sunnah = meaningHadithShown(meaningHadithRef(d.meaningHadith), d.sunnah)
  sec('meaning', c.meaning, [...(sunnah ? hadithBlocks(sunnah, lang, c.meaningSunnah) : []), ...shownQuotes(d.meaning).map(quoteBlock)], 'name')
  sec('salaf', c.salaf, shownQuotes(d.salaf).map(quoteBlock), 'hadith')
  const heart = heartOf(d)
  if (heart) {
    const flat = (t: string) =>
      readingPieces(t)
        .map((x) => x.text)
        .join('')
    const ar = NAME_DAY.ar
    const paras = heart.kind === 'heart' ? heart.paragraphs.map(flat) : [`${ar.meaningLabel} ${flat(heart.readings.meaning)}`, `${ar.easyLabel} ${flat(heart.readings.easy)}`, ar.deepLabel, ...heart.readings.deep.map(flat)]
    // The app's own words: Arabic in every interface, under «أثره في قلبك» and the fixed line on every card.
    sec('heart', c.heart, [{ kind: 'explain', title: c.heart, text: paras.join('\n'), lang: 'ar', dir: 'rtl', note: nd.madeHeading }], 'hadith')
  }
  const duas = parts.filter((x) => !isEvidence(x)).flatMap((x) => quoted(x, x.label))
  sec('dua', c.dua, duas, toneOf(duas))
  const taf = parts.find((x): x is Extract<Loaded, { kind: 'ayah' }> => x.kind === 'ayah' && !!x.tafsir && !!x.p.tafsir?.some((t) => t.key === 'saadi' || t.key === 'katheer'))
  if (taf) {
    const r = L(READING, lang)
    const saadi = taf.p.tafsir?.find((t) => t.key === 'saadi')
    const katheer = taf.p.tafsir?.find((t) => t.key === 'katheer')
    const by = taf.p.ayah ? ayahRef(taf.p.ayah.suraName, taf.p.ayah.aya) : undefined
    const sb = saadi && tafsirBlock(saadi, r.srcSaadi, lang)
    const kb = katheer && tafsirBlock(katheer, r.srcKatheer, lang)
    if (sb && sb.kind === 'quote') sec('tafsir', `${c.tafsir}${sepOf(lang)}${r.srcSaadi}`, [{ ...sb, by }], 'ayah')
    if (kb && kb.kind === 'quote') sec('katheer', `${c.tafsir}${sepOf(lang)}${r.srcKatheer}`, [{ ...kb, by }], 'ayah')
  }
  // Outside Arabic, under the name: its pronunciation on the cover (in the title's place under the name), and its
  // meaning the set's first card, its pronunciation over it, marked «ترجمة آلية» when it is ours or credited to its book
  const g = lang !== 'ar' ? gloss : null
  if (g?.meaning) {
    const head = g.pron ?? e.name
    const note = g.machine ? g.mark : g.human ? [g.human.book, g.human.translator].filter(Boolean).join(sepOf(lang)) : undefined
    sections.unshift({ id: 'gloss', label: head, heading: head, blocks: [{ kind: 'explain', title: head, text: g.meaning, lang, dir: dirOf(lang), ...(note ? { note } : {}) }], tone: 'name' })
  }
  return base(lang, g?.pron ?? `اسم الله ${e.name}`, `muslim-cards-name-${e.n}`, sections, { kicker: today ? c.today : c.other, shamsaName: e.name, tone: 'name', href: `/today/name/${e.n}` })
}

// MARK: - «من أقوال السلف»

export function salafDeck(card: SalafCard, lang: string, title: string): Deck {
  const block: Block = { kind: 'quote', big: true, text: card.text, lang: 'ar', dir: 'rtl', by: salafAttribution(card), source: `${arabicIndicIn(salafSource(card))}${AR_SEP}المكتبة الشاملة` }
  return base(lang, card.topic, `muslim-cards-salaf-${card.n}`, [{ id: 'saying', label: title, heading: title, blocks: [block], tone: 'hadith' }], { kicker: title, tone: 'hadith' })
}

// MARK: - The hadith page (add-on 0072-add104 §2)

/** HadeethEnc's name and the row's version, as its terms ask (the source named, with its version number). */
function hadeethEncSource(row: Pick<Hadith, 'version'>, lang: string): string {
  const name = L(TOOLS, lang).hadithSource
  const v = row.version?.replace(/^v/, '')
  return v ? `${name}${sepOf(lang)}${fmt(L(HADITH, lang).sourceVersion, { v })}` : name
}

/** A hadith's set, from HadeethEnc's fields only, each as stored: the hadith with its grade and takhrij (and, outside
 *  Arabic, HadeethEnc's own translation of it under the Arabic); «المعنى الإجمالي», HadeethEnc's explanation; «من فوائد
 *  الحديث», its benefits, one paragraph each. Outside Arabic, the explanation and the benefits in HadeethEnc's
 *  translation come first when it has them (as the page shows them), the Arabic after them; with no translation, the
 *  Arabic alone. Nothing is machine translated, rewritten or shortened: a long text is cut over cards after complete
 *  sentences by the layout. `pair.tr`: the row of the page's content language, when the page shows it. A weak,
 *  fabricated or mixed hadith has no set (rule 10: shown on its page with its warning, never passed on alone), nor one
 *  whose text the source has incomplete (shared/incomplete-hadiths.json). */
export function hadithDeck(pair: HadithPair, lang: string, opts: { today?: boolean; m2?: Method2File | null; content?: string; mark?: string } = {}): Deck | null {
  const { ar } = pair
  if (isWeak(ar) || incompleteHadith(ar.id) || !ar.text?.trim()) return null
  const tr = lang !== 'ar' && pair.tr && pair.tr.lang !== 'ar' ? pair.tr : undefined
  const h = L(HADITH, lang)
  const c = cardsStrings(lang)
  const trLabel = L(TOOLS, lang).translationLabel
  const trDir = tr ? contentDir(tr.lang) : 'ltr'
  const by = [ar.grade, ar.attribution].filter(Boolean).join(AR_SEP)
  const hadith: Block[] = [{ kind: 'quote', text: ar.text, lang: 'ar', dir: 'rtl', by: by || undefined, source: hadeethEncSource(ar, lang), big: true }]
  // The «grade · takhrij» line in the reader's language under the Arabic one (add-on 0072-add163 §ب): HadeethEnc's
  // row's own wording, else the reviewed method 2 line with its mark «ترجمة آلية»; the Arabic line stays as it is.
  const content = opts.content ?? lang
  const beside = lang !== 'ar' && content !== 'ar' ? lineBeside(ar, tr && tr.lang === content ? tr : null, opts.m2 ?? null, content) : null
  const besideText = beside ? [beside.grade, beside.attribution].filter(Boolean).join(sepOf(content)) + (anyMachine(beside) && opts.mark ? ` (${opts.mark})` : '') : ''
  // HadeethEnc's translation: its quoted speech cut only when a card could not hold it otherwise (model.ts Block speech)
  if (tr?.text?.trim()) hadith.push({ kind: 'quote', text: tr.text, lang: tr.lang, dir: trDir, by: besideText || undefined, source: hadeethEncSource(tr, lang), label: trLabel, speech: true })
  else if (besideText)
    hadith.push({ kind: 'quote', text: besideText, lang: content, dir: contentDir(content), source: anyMachine(beside) ? (opts.mark ?? hadeethEncSource(ar, lang)) : hadeethEncSource(ar, lang) })
  const sections: Section[] = [{ id: 'hadith', label: h.hadith, heading: h.hadith, blocks: hadith, tone: 'hadith' }]
  const meaning = (row: Hadith, translated: boolean): Block[] =>
    row.explanation?.trim() ? [{ kind: 'quote', text: row.explanation, lang: row.lang, dir: translated ? trDir : 'rtl', source: hadeethEncSource(row, lang), label: translated ? trLabel : undefined }] : []
  // The benefits as stored, each its own paragraph (the layout cuts between them first): none joined, none numbered.
  const benefits = (row: Hadith, translated: boolean): Block[] => {
    const hints = row.hints.filter((x) => x.trim())
    return hints.length ? [{ kind: 'quote', text: hints.join('\n'), lang: row.lang, dir: translated ? trDir : 'rtl', source: hadeethEncSource(row, lang), label: translated ? trLabel : undefined }] : []
  }
  // The Arabic sections are named so in the list beside a translated one («المعنى الإجمالي · النص بالعربية»).
  const arTag = (label: string, has: boolean) => (has && quoteNote(lang) ? `${label}${sepOf(lang)}${quoteNote(lang)}` : label)
  const sec = (id: string, heading: string, blocks: Block[], label = heading) => sections.push({ id, label, heading, blocks, tone: 'hadith' })
  const trMeaning = tr ? meaning(tr, true) : []
  const trBenefits = tr ? benefits(tr, true) : []
  sec('meaning-tr', c.hadithMeaning, trMeaning)
  sec('benefits-tr', h.benefits, trBenefits)
  sec('meaning', c.hadithMeaning, meaning(ar, false), arTag(c.hadithMeaning, trMeaning.length > 0))
  sec('benefits', h.benefits, benefits(ar, false), arTag(h.benefits, trBenefits.length > 0))
  // The cover: HadeethEnc's own title of the hadith (the translated row's outside Arabic, when it has one).
  const title = (tr?.title?.trim() || ar.title?.trim() || h.hadith) as string
  return base(lang, title, `muslim-cards-hadith-${ar.id}`, sections, { kicker: opts.today ? L(HOME, lang).hadithDayTitle : h.sourceName, tone: 'hadith', ...(/^\d{1,7}$/.test(ar.id) ? { href: hadithPath(ar.id) } : {}) })
}

// MARK: - «رياض الصالحين» in the library (decision 420)

/** A hadith of Riyad al-Salihin as a set (Talal 1 Dec 10:33: «كروت المشاركة: الحديث بأبوابه»): the hadith's Arabic as
 *  the edition prints it, with its number, its chapter's title (the book's and the chapter's, the edition's words) and
 *  HadeethEnc's grade and attribution of the same hadith where it has one (never the editor's footnotes); under it, outside Arabic, the human translation of the same hadith from that
 *  language's book (or the English book's, so marked by the screen's `trNote`), with its book's credit. Nothing is
 *  machine translated or rewritten. A hadith HadeethEnc grades weak has no set (rule 10). */
export function riyadDeck(
  h: { n: number; text: string; grade?: string; attribution?: string; weak?: boolean },
  where: { kitab: string | null; bab: string; babN: number },
  lang: string,
  opts: { title: string; hadithN: string; tr?: { text: string; lang: string; credit: string; label: string } | null; href?: string },
): Deck | null {
  if (h.weak || !h.text.trim()) return null
  const source = `${['رياض الصالحين', where.kitab, where.bab].filter(Boolean).join(AR_SEP)}${AR_SEP}${arabicIndicIn(String(h.n))}`
  const by = [h.grade, h.attribution].filter(Boolean).join(AR_SEP)
  const blocks: Block[] = [{ kind: 'quote', text: h.text, lang: 'ar', dir: 'rtl', by: by || undefined, source, big: true }]
  if (opts.tr?.text.trim()) blocks.push({ kind: 'quote', text: opts.tr.text, lang: opts.tr.lang, dir: contentDir(opts.tr.lang), source: opts.tr.credit, label: opts.tr.label, speech: true })
  return base(lang, where.bab, `muslim-cards-riyad-${h.n}`, [{ id: 'hadith', label: opts.hadithN, heading: opts.hadithN, blocks, tone: 'hadith' }], {
    kicker: opts.title,
    tone: 'hadith',
    ...(opts.href ? { href: opts.href } : {}),
  })
}

// MARK: - The adhkar, the occasions, the new Muslim's steps and the qudsi hadith (all-pages-1224 §3)

/** The grade and the takhrij in the reader's language beside the Arabic, as the page's line under them shows it (TrSource);
 *  `mark`: the interface's «ترجمة آلية», where a part of it is a reviewed method 2 line. */
const besideLine = (b: TrSource | null | undefined, mark?: string): string => {
  if (!b) return ''
  const line = [b.grade, b.attribution].filter(Boolean).join(sepOf(b.lang))
  return line && mark && (b.machine?.grade || b.machine?.attribution) ? `${line} (${mark})` : line
}
const besideBlock = (b: TrSource, line: string, source: string): Block => ({ kind: 'quote', text: line, lang: b.lang, dir: contentDir(b.lang), source })

/** The hadith's number, the version where the page has it, and HadeethEnc's name: the page's source line, its name last,
 *  so a narrow frame breaks the line inside the name and not before a separator. */
const hadithNoSource = (id: string, version: string | null | undefined, lang: string) => {
  const v = version?.replace(/^v/, '')
  return [fmt(L(TOOLS, lang).hadithNo, { n: numFmt(lang as Lang)(Number(id)) }), v ? fmt(L(HADITH, lang).sourceVersion, { v }) : '', L(TOOLS, lang).hadithSource].filter(Boolean).join(sepOf(lang))
}

/** A hadith as a tool's page shows it (../daily/api.ts ToolHadith, ../daily/hadith-client.ts HadithView). */
export type ShownHadith = { id: string; text: string; grade: string | null; attribution: string | null; version?: string | null; translation?: { lang: string; text: string } | null }

/** What a page shows of one dhikr, for its set. Every text is the page's own string. */
export type DhikrCard = {
  /** for the file's name: «morning-3008», «travel-0» */
  key: string
  /** the cover: the list's or the situation's name, and the small line over it */
  title: string
  kicker: string
  /** our line over the words, with the times the hadith states («تقول في الصباح ثلاث مرات:») */
  intro: string
  /** the words in the box, letter for letter (boxText); empty for a dhikr that is a recitation alone */
  words: string
  /** «بلفظ الحديث» over an action's wording */
  label?: string
  /** the narration whose wording the box takes, in Arabic («بلفظ الترمذي (٣٣٩١)», 0072-add79 §1) */
  wording?: string
  /** our line where the box is built by the replacement the hadith names (0049-add1 أ) */
  composed?: string
  grade: string | null
  attribution: string | null
  /** HadeethEnc's number and version of the dhikr's hadith */
  hadith: string
  version?: string | null
  /** the meaning the page shows under the words, a human translation, and its credit; none in Arabic */
  meaning?: { text: string; lang: string; dir: Dir; label: string; credit: string } | null
  /** the page's own line where no approved translation of the dhikr is in the reader's language (`meaning` is then the
   *  English edition's, or none): on the card as on the page, so the Arabic never goes out with nothing said */
  none?: string | null
  /** HadeethEnc's own human translation of the dhikr's whole hadith in the reader's language, for a dhikr with no meaning
   *  of its own there: in place of that line and of the English */
  hadithTr?: { lang: string; text: string } | null
  beside?: TrSource | null
  mark?: string
  /** a dhikr that is reading the Quran: its ayat, whole suras or a part, as the box shows them */
  suras?: { sura: SuraResponse; from?: number; to?: number }[]
  /** the hadith that names a recitation: its text with its own grade (never the ayat's) */
  evidence?: ShownHadith | null
}

/** One dhikr as a set: our line with the count at the head of its cards, the words as the box has them, the grade, the
 *  takhrij and HadeethEnc's number under them, then the meaning in the reader's language with its book's credit. A
 *  recitation: its ayat, each with its place, then the hadith that names it, or no set at all. None where its hadith is
 *  not shared (./shareable.ts: sahih alone, and neither incomplete nor held back). */
export function dhikrDeck(d: DhikrCard, lang: string): Deck | null {
  if (!shareable({ id: d.hadith, grade: d.grade, attribution: d.attribution })) return null
  const evidence = d.evidence?.text.trim() && shareable(d.evidence) ? d.evidence : null
  // the ayat of a recitation never go out without the hadith that names it (it did not arrive, or its grade)
  if (!d.words.trim() && !evidence) return null
  const heading = d.intro.replace(/\s*[:：]\s*$/, '')
  const sections: Section[] = []
  const line = lang === 'ar' ? '' : besideLine(d.beside, d.mark)
  const source = hadithNoSource(d.hadith, d.version, lang)
  if (d.words.trim()) {
    const blocks: Block[] = [
      { kind: 'quote', text: d.words, lang: 'ar', dir: 'rtl', by: [d.wording, d.grade, d.attribution].filter(Boolean).join(AR_SEP), source: d.composed ? `${source}${sepOf(lang)}${d.composed}` : source, label: d.label, big: true, said: true, joined: true },
    ]
    // outside Arabic: the dhikr's own meaning in the reader's language; else HadeethEnc's translation of its hadith; else
    // the page's line that there is none yet, and under it the English edition's where the page shows it
    const tr = lang === 'ar' || (d.meaning && !d.none) || !d.hadithTr?.text.trim() ? null : d.hadithTr
    const m = lang === 'ar' || tr || !d.meaning?.text.trim() ? null : d.meaning
    if (tr) blocks.push({ kind: 'quote', text: tr.text, lang: tr.lang, dir: contentDir(tr.lang), by: line && d.beside!.lang === tr.lang ? line : undefined, source, label: L(TOOLS, lang).translationLabel, speech: true })
    else if (lang !== 'ar' && d.none) blocks.push({ kind: 'explain', title: m ? '' : L(TOOLS, lang).hisnLabel, text: d.none, lang, dir: dirOf(lang) })
    if (m) blocks.push({ kind: 'quote', text: m.text, lang: m.lang, dir: m.dir, by: line && d.beside!.lang === m.lang ? line : undefined, source: m.credit, label: m.label, speech: true })
    if (line && d.beside!.lang !== (tr ?? m)?.lang) blocks.push(besideBlock(d.beside!, line, source))
    sections.push({ id: 'dhikr', label: heading, heading, blocks, tone: 'hadith', href: hadithPath(d.hadith) })
  }
  for (const { sura, from = 1, to = Infinity } of d.suras ?? []) {
    const r = L(READING, lang)
    const name = `سورة ${sura.name}`
    const blocks = sura.ayat
      .filter((a) => a.aya >= from && a.aya <= to)
      .flatMap((a, i): Block[] => {
        const meaning = meaningOf({ meaning: a.meaning ? { lang: sura.meaning_lang ?? lang, text: a.meaning, translator: sura.meaning_translator ?? '' } : undefined, text_en: a.text_en }, lang)
        // the basmala before a whole sura, as the page and the reader write it, over its first ayah
        return withFootnotes({ kind: 'ayah', text: a.text, num: arabicDigits(a.aya), ref: ayahRef(sura.name, a.aya), source: `${r.srcMushaf}${sepOf(lang)}${r.srcKsu}`, meaning, label: i === 0 && from === 1 ? (sura.basmala ?? undefined) : undefined, at: [sura.n, a.aya] }, lang)
      })
    sections.push({ id: `sura-${sura.n}`, label: `${heading}${sepOf(lang)}${name}`, heading, blocks, tone: 'ayah', href: quranPath(sura.n, from) })
  }
  if (evidence) {
    const h = L(HADITH, lang).hadith
    sections.push({ id: 'hadith', label: h, heading: sections.length ? h : heading, blocks: toolHadithBlocks(evidence, lang, d.beside, d.mark), tone: 'hadith', href: hadithPath(evidence.id) })
  }
  if (!sections.length) return null
  return base(lang, d.title, `muslim-cards-dhikr-${d.key}`, sections, { kicker: d.kicker, tone: 'hadith' })
}

/** A hadith the tools' pages show whole (ToolParts HadithBlock): the Arabic with its grade and takhrij, HadeethEnc's
 *  number and version, its own translation, and the line of the language's row beside the Arabic one. */
function toolHadithBlocks(h: ShownHadith, lang: string, beside?: TrSource | null, mark?: string): Block[] {
  const source = hadithNoSource(h.id, h.version, lang)
  const line = lang === 'ar' ? '' : besideLine(beside, mark)
  const blocks: Block[] = [{ kind: 'quote', text: h.text, lang: 'ar', dir: 'rtl', by: [h.grade, h.attribution].filter(Boolean).join(AR_SEP), source, big: true, joined: true }]
  const tr = lang === 'ar' ? undefined : h.translation
  if (tr?.text?.trim()) blocks.push({ kind: 'quote', text: tr.text, lang: tr.lang, dir: contentDir(tr.lang), by: line || undefined, source, label: L(TOOLS, lang).translationLabel, speech: true })
  else if (line) blocks.push(besideBlock(beside!, line, source))
  return blocks
}

/** The hadith of an occasion's or a reminder's page, or of an adhkar category, as its page shows it; `title`: the page's
 *  (the occasion's name, the hadith's title). None where it is not shared (./shareable.ts: its grade, a text the source
 *  has incomplete, one held back). */
export function toolHadithDeck(h: ShownHadith, lang: string, o: { title: string; kicker?: string; beside?: TrSource | null; mark?: string }): Deck | null {
  if (!h.text.trim() || !shareable(h)) return null
  const heading = L(HADITH, lang).hadith
  return base(lang, o.title, `muslim-cards-hadith-${h.id}`, [{ id: 'hadith', label: heading, heading, blocks: toolHadithBlocks(h, lang, o.beside, o.mark), tone: 'hadith' }], {
    kicker: o.kicker,
    tone: 'hadith',
    ...(/^\d{1,7}$/.test(h.id) ? { href: hadithPath(h.id) } : {}),
  })
}

/** Friday's reminder (data/reminder-friday.json, sunnah.com): the hadith whole, as the page opens it, with its grade and
 *  who graded it, the book with its number, and the site. Arabic in every language (CLAUDE.md §4). */
export function fridayDeck(f: { text: string; gradeAr: string; source: string }, book: string, lang: string, title: string): Deck | null {
  if (!f.text.trim() || !shareable({ id: null, grade: f.gradeAr })) return null
  const heading = L(HADITH, lang).hadith
  return base(lang, title, 'muslim-cards-friday', [{ id: 'hadith', label: heading, heading, blocks: [{ kind: 'quote', text: f.text, lang: 'ar', dir: 'rtl', by: [f.gradeAr, book].join(AR_SEP), source: f.source, big: true, joined: true }], tone: 'hadith' }], { tone: 'hadith' })
}

/** A text of a new Muslim's step (../../starter/new-muslim/texts.ts), as its page reads it. */
export type StepText =
  | { kind: 'ayah'; sura: number; aya: number; name: string; text: string; textEn: string; muyassar: string; meaning?: Quote['meaning'] | null }
  | { kind: 'hadith'; id: string; text: string; grade: string; attribution: string; version: string; tr?: { lang: string; text: string; grade: string; attribution: string; version: string } | null }

/** A step's texts as a set, one section a text in the step's order: the ayah with its meaning (in Arabic, al-Muyassar
 *  after it, as the step shows it), the hadith with its grade, takhrij and HadeethEnc's translation. Our own words of
 *  the step are not on it. */
export function stepDeck(texts: StepText[], lang: string, o: { id: string; title: string; kicker: string; href: string }): Deck | null {
  const r = L(READING, lang)
  const sections = texts.flatMap((x, i): Section[] => {
    if (x.kind === 'ayah') {
      const ref = ayahRef(x.name, x.aya)
      const href = quranPath(x.sura, x.aya)
      const ayah: Block = { kind: 'ayah', text: x.text, num: arabicDigits(x.aya), ref, source: `${r.srcMushaf}${sepOf(lang)}${r.srcKsu}`, meaning: meaningOf({ meaning: x.meaning ?? undefined, text_en: x.textEn }, lang), at: [x.sura, x.aya] }
      const out: Section[] = [{ id: `t${i}`, label: ref, heading: r.ayahHeading, blocks: [ayah], tone: 'ayah', href }, ...footnotesSection(ayah, lang, `n${i}`, 'ayah')]
      if (lang === 'ar' && x.muyassar.trim()) out.push({ id: `m${i}`, label: `${r.srcMuyassar}${AR_SEP}${ref}`, heading: r.srcMuyassar, blocks: [{ kind: 'quote', text: x.muyassar, lang: 'ar', dir: 'rtl', by: ref, source: `${r.srcMuyassar}${AR_SEP}${r.srcKsu}` }], tone: 'ayah', href })
      return out
    }
    if (!shareable(x)) return []
    const h = L(HADITH, lang).hadith
    const tr = x.tr
    const beside = tr && (tr.grade !== x.grade || tr.attribution !== x.attribution) ? { lang: tr.lang, grade: tr.grade, attribution: tr.attribution } : null
    return [{ id: `t${i}`, label: h, heading: h, blocks: toolHadithBlocks({ id: x.id, text: x.text, grade: x.grade, attribution: x.attribution, version: x.version, translation: tr ? { lang: tr.lang, text: tr.text } : null }, lang, beside), tone: 'hadith', href: hadithPath(x.id) }]
  })
  return sections.length ? base(lang, o.title, `muslim-cards-step-${o.id}`, sections, { kicker: o.kicker, tone: 'lesson', href: o.href }) : null
}

/** The qudsi hadith as its card shows it (../home/qudsi): the text as stored with its grade, its takhrij in words the
 *  source line (no book named, add-on 0072-add225 §1), what the entry adds in the same way, then HadeethEnc's own
 *  translation and explanation where it has the hadith, each from HadeethEnc. No takhrij in words, so no source to
 *  write: no set, as for a grade that is not shared (./shareable.ts); its image stays. */
export function qudsiDeck(item: { n: number; text: string; grade: string; takhrij: string; more: { text: string; takhrij?: string; grade?: string }[] }, he: HadithPair | null, lang: string, o: { title: string; kicker: string }): Deck | null {
  const takhrij = item.takhrij.trim()
  if (!qudsiShareable(item, he)) return null
  const heading = L(HADITH, lang).hadith
  const blocks: Block[] = [{ kind: 'quote', text: item.text, lang: 'ar', dir: 'rtl', by: item.grade, source: takhrij, big: true, joined: true }]
  for (const x of item.more) if (x.text.trim() && x.takhrij?.trim() && shareable({ id: null, grade: x.grade, attribution: x.takhrij })) blocks.push({ kind: 'quote', text: x.text, lang: 'ar', dir: 'rtl', by: x.grade, source: x.takhrij, big: true, joined: true })
  const enc = he ? hadithDeck(he, lang) : null
  const tr = enc?.sections[0].blocks.slice(1) ?? []
  const about = enc?.sections.filter((x) => x.id === 'meaning-tr' || (x.id === 'meaning' && lang === 'ar')) ?? []
  return base(lang, o.title, `muslim-cards-qudsi-${item.n}`, [{ id: 'hadith', label: heading, heading, blocks: [...blocks, ...tr], tone: 'hadith' }, ...about], { kicker: o.kicker, tone: 'hadith', href: `/today/qudsi/${item.n}` })
}
