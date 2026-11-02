// Add-on 0072-add104 §2, «اصنع كروت» on the hadith page (web/src/v2/cards/decks.ts hadithDeck):
//   - HadeethEnc's fields only, each as stored: the hadith with its grade and takhrij, «المعنى الإجمالي» (its
//     explanation), «من فوائد الحديث» (its benefits);
//   - outside Arabic, HadeethEnc's own translation of each when its row has it, and the Arabic alone when it has none:
//     no text of the set is anything but a stored field (no machine translation, nothing rewritten or shortened);
//   - a long explanation is cut over cards after complete sentences, the pieces joined the text exactly;
//   - the section headings in the ten interface languages; no set for a weak hadith; «حديث اليوم» on the day's cover.
// The rows are data/samples/hadith.sample.jsonl (HadeethEnc 4560 in Arabic and English, as the loader stores them).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { hadithDeck } from '../../web/src/v2/cards/decks'
import { CARDS } from '../../web/src/v2/cards/strings'
import { layoutSection, MIN_SCALE, type Block, type Measure } from '../../web/src/v2/cards/model'
import type { Hadith, HadithPair } from '../../web/src/v2/hadith/api'
import { HADITH as HADITH_UI } from '../../web/src/v2/hadith/strings'
import { TOOLS } from '../../web/src/v2/daily/strings-tools'
import { HOME } from '../../web/src/v2/home/strings'
import type { Lang } from '../../shared/api'

type SampleRow = {
  id: string
  lang: string
  version: string | null
  title: string | null
  hadeeth: string
  hadeeth_intro: string | null
  attribution: string | null
  grade: string | null
  explanation: string | null
  hints: string[] | null
  reference: string | null
  categories: string[] | null
  class: string
  tier: string
  mawquf: boolean
}
const ROWS = fs
  .readFileSync(path.resolve(__dirname, '../../data/samples/hadith.sample.jsonl'), 'utf8')
  .split('\n')
  .filter((l) => l.trim())
  .map((l) => JSON.parse(l) as SampleRow)

/** A sample row as GET /api/hadith/:id returns it (worker/src/hadith.ts toHadith). */
const asHadith = (r: SampleRow): Hadith => ({
  id: r.id,
  lang: r.lang,
  title: r.title,
  text: r.hadeeth,
  intro: r.hadeeth_intro,
  attribution: r.attribution,
  grade: r.grade,
  explanation: r.explanation,
  hints: (r.hints ?? []).filter((h) => typeof h === 'string' && h.trim()),
  words: [],
  reference: r.reference,
  categories: r.categories ?? [],
  class: r.class,
  tier: r.tier,
  version: r.version,
  mawquf: r.mawquf,
  url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})
const row = (id: string, lang: string) => asHadith(ROWS.find((r) => r.id === id && r.lang === lang)!)
const AR = row('4560', 'ar')
const EN = row('4560', 'en')

const quotes = (bs: Block[]) => bs.filter((b): b is Extract<Block, { kind: 'quote' }> => b.kind === 'quote')
/** Every text a HadeethEnc row stores that a set may show: the hadith, the explanation, the benefits (as one text). */
const stored = (...rows: Hadith[]) => new Set(rows.flatMap((h) => [h.text, h.explanation ?? '', h.hints.join('\n')]).filter(Boolean))

describe('hadithDeck: HadeethEnc’s fields, each as stored', () => {
  it('Arabic: the hadith with its grade and takhrij, «المعنى الإجمالي», «من فوائد الحديث», in that order', () => {
    const d = hadithDeck({ ar: AR }, 'ar')!
    expect(d.sections.map((s) => s.id)).toEqual(['hadith', 'meaning', 'benefits'])
    expect(d.sections.map((s) => s.heading)).toEqual(['الحديث', 'المعنى الإجمالي', 'من فوائد الحديث'])
    const [h] = quotes(d.sections[0].blocks)
    expect(h.text).toBe(AR.text)
    expect(h.big).toBe(true)
    // The grade and the takhrij exactly as stored, nothing added to them.
    expect(h.by).toBe(`${AR.grade} ✦ ${AR.attribution}`)
    expect(d.sections[0].blocks).toHaveLength(1)
    expect(quotes(d.sections[1].blocks)[0].text).toBe(AR.explanation)
    // The benefits as stored, one paragraph each, none numbered: the paragraphs are the stored benefits.
    const b = quotes(d.sections[2].blocks)[0]
    expect(b.text.split('\n')).toEqual(AR.hints)
    // HadeethEnc named with its version on every text (its terms).
    for (const s of d.sections) for (const q of quotes(s.blocks)) expect(q.source).toBe('موسوعة الأحاديث النبوية المترجمة ✦ الإصدار 1.7.0')
    expect(d.title).toBe(AR.title)
    expect(d.kicker).toBe(HADITH_UI.ar.sourceName)
    expect(d.tone).toBe('hadith')
    expect(d.quoteNote).toBeNull()
    expect(d.fileBase).toBe('muslim-cards-hadith-4560')
  })

  it('English with HadeethEnc’s English row: its translation of the hadith, the explanation and the benefits, then the Arabic', () => {
    const d = hadithDeck({ ar: AR, tr: EN }, 'en')!
    expect(d.sections.map((s) => s.id)).toEqual(['hadith', 'meaning-tr', 'benefits-tr', 'meaning', 'benefits'])
    const [ar, en] = quotes(d.sections[0].blocks)
    expect(ar.text).toBe(AR.text)
    expect(ar.lang).toBe('ar')
    expect(ar.by).toBe(`${AR.grade} ✦ ${AR.attribution}`)
    expect(en.text).toBe(EN.text)
    expect(en.lang).toBe('en')
    expect(en.dir).toBe('ltr')
    expect(en.label).toBe(TOOLS.en.translationLabel)
    expect(quotes(d.sections[1].blocks)[0].text).toBe(EN.explanation)
    expect(quotes(d.sections[2].blocks)[0].text.split('\n')).toEqual(EN.hints)
    expect(quotes(d.sections[3].blocks)[0].text).toBe(AR.explanation)
    expect(quotes(d.sections[4].blocks)[0].text.split('\n')).toEqual(AR.hints)
    // The translated row's own version beside its texts; the Arabic row's beside the Arabic.
    expect(quotes(d.sections[1].blocks)[0].source).toBe('Encyclopedia of Translated Prophetic Hadiths · version 1.25.0')
    expect(quotes(d.sections[3].blocks)[0].source).toBe('Encyclopedia of Translated Prophetic Hadiths · version 1.7.0')
    // The Arabic sections are named so in the list beside the translated ones.
    expect(d.sections[3].label).toBe('Overall meaning · Text in Arabic')
    expect(d.sections[4].label).toBe('Benefits of the hadith · Text in Arabic')
    expect(d.sections[1].heading).toBe('Overall meaning')
    expect(d.title).toBe(EN.title)
    expect(d.quoteNote).toBe('Text in Arabic')
  })

  it('no translation in the reader’s language: the Arabic alone, nothing machine translated', () => {
    for (const lang of ['en', 'fr', 'ur', 'hi']) {
      const d = hadithDeck({ ar: AR }, lang)!
      expect(d.sections.map((s) => s.id)).toEqual(['hadith', 'meaning', 'benefits'])
      for (const s of d.sections) for (const q of quotes(s.blocks)) expect(q.lang).toBe('ar')
      // Without a translation beside it, the Arabic section is not tagged.
      expect(d.sections[1].label).toBe(CARDS[lang as 'en'].hadithMeaning)
    }
  })

  it('every text on the set is a field HadeethEnc stores, letter for letter (no other text, no machine translation)', () => {
    for (const [pair, lang] of [
      [{ ar: AR }, 'ar'],
      [{ ar: AR, tr: EN }, 'en'],
      [{ ar: AR }, 'tr'],
    ] as [HadithPair, string][]) {
      const ok = stored(pair.ar, ...(pair.tr ? [pair.tr] : []))
      for (const s of hadithDeck(pair, lang)!.sections) for (const b of s.blocks) expect(ok.has(b.text), `${lang} ${s.id}`).toBe(true)
    }
  })

  it('a translated row without benefits or explanation: those in Arabic alone, untagged', () => {
    const d = hadithDeck({ ar: AR, tr: { ...EN, hints: [], explanation: null } }, 'en')!
    expect(d.sections.map((s) => s.id)).toEqual(['hadith', 'meaning', 'benefits'])
    expect(d.sections[1].label).toBe('Overall meaning')
    expect(quotes(d.sections[0].blocks).map((q) => q.text)).toEqual([AR.text, EN.text])
  })

  it('an Arabic interface never shows a translated row, even if one is passed', () => {
    const d = hadithDeck({ ar: AR, tr: EN }, 'ar')!
    expect(d.sections.map((s) => s.id)).toEqual(['hadith', 'meaning', 'benefits'])
    expect(d.sections[0].blocks).toHaveLength(1)
  })

  it('a hadith with no explanation and no benefits: the hadith alone', () => {
    const d = hadithDeck({ ar: { ...AR, explanation: null, hints: ['  '] } }, 'ar')!
    expect(d.sections.map((s) => s.id)).toEqual(['hadith'])
  })

  it('no set for a weak, fabricated or mixed hadith (rule 10)', () => {
    for (const c of ['weak', 'mawdu', 'mixed']) expect(hadithDeck({ ar: { ...AR, class: c, grade: 'ضعيف' } }, 'ar')).toBeNull()
    expect(hadithDeck({ ar: { ...AR, class: 'hasan', grade: 'حسن' } }, 'ar')).not.toBeNull()
  })

  it('the day’s hadith says «حديث اليوم» on its cover', () => {
    expect(hadithDeck({ ar: AR }, 'ar', { today: true })!.kicker).toBe('حديث اليوم')
    expect(hadithDeck({ ar: AR, tr: EN }, 'en', { today: true })!.kicker).toBe(HOME.en.hadithDayTitle)
  })

  it('the headings in the ten interface languages', () => {
    const langs = Object.keys(CARDS) as Lang[]
    expect(langs).toHaveLength(10)
    for (const lang of langs) {
      const d = hadithDeck({ ar: AR }, lang)!
      const [h, m, b] = d.sections.map((s) => s.heading)
      expect(h).toBe(HADITH_UI[lang].hadith)
      expect(m).toBe(CARDS[lang].hadithMeaning)
      expect(b).toBe(HADITH_UI[lang].benefits)
      for (const x of [h, m, b]) expect(x.trim().length).toBeGreaterThan(0)
      if (lang !== 'ar') expect(m).not.toBe(CARDS.ar.hadithMeaning)
    }
  })
})

describe('hadithDeck on cards: a long explanation over several cards, never rewritten or shortened', () => {
  const est = (text: string) => Math.ceil(text.length / 30) * 40 + 60
  const measure = (room = 600): Measure => ({ room, gap: 20, piece: (_b, text) => est(text), fits: (_b, text) => est(text) * MIN_SCALE <= room })
  const long = ROWS.filter((r) => r.lang === 'ar' && (r.explanation?.length ?? 0) > 1000).map(asHadith)[0]
  it('the sample has a long explanation (HadeethEnc 4182)', () => expect(long?.id).toBe('4182'))
  it('cut after complete sentences, the pieces joined the explanation exactly; the benefits whole', () => {
    const d = hadithDeck({ ar: long }, 'ar')!
    const meaning = d.sections.find((s) => s.id === 'meaning')!
    const cards = layoutSection(meaning, measure())
    expect(cards.length).toBeGreaterThan(1)
    expect(cards.flat().map((p) => p.text).join('')).toBe(long.explanation)
    const benefits = d.sections.find((s) => s.id === 'benefits')!
    expect(
      layoutSection(benefits, measure())
        .flat()
        .map((p) => p.text)
        .join(''),
    ).toBe(long.hints.join('\n'))
  })
})
