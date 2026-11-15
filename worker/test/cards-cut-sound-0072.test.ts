// Decisions 75 §1 and 81 (the independent review of add-on 0072-add171, and Talal's add-on 0072-add111 §1 over it): a text
// cut between words never leaves a card ending on a word that opens a clause and needs what follows (a conditional or
// interrogative particle, a relative pronoun, a preposition, and the particles that take what follows), nor a word or
// two into a quotation; and a hadith's isnad is never alone on a card: the matn starts on the isnad's card, the card
// ending at the latest stop, clause or pause it holds, else at the latest word it may end on. HadeethEnc 2758 in
// «زليج» and «إزنيق»: the first card ended «يقول: «مَنْ», and the next, «حَجَّ لِلهِ فَلَمْ يَرْفُثْ…», read as a
// statement; now «…يقول: «مَنْ حَجَّ لِلهِ» | «فَلَمْ يَرْفُثْ…». For every design (../../web/src/v2/cards/model.ts
// soundCut, spansOf `sound`, layoutOf): a layout whose cards all end well is kept as it was, so no set gets a card more.
import { beforeAll, describe, expect, it } from 'vitest'
import { draw, load, model } from './cards-harness'
import { HAS_HADITH, hadithLines, hadithLinesOf } from './hadith-data'
import type { Deck, Section, Shape, Style } from '../../web/src/v2/cards/model'

beforeAll(load)

const WINDOWS: Style[] = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik']
const SHAPES: Shape[] = ['post', 'story', 'snap', 'square']
type Row = Record<string, unknown>
const asHadith = (r: Row) => ({ id: String(r.id), lang: String(r.lang), title: (r.title as string) ?? null, text: String(r.hadeeth), intro: null, attribution: (r.attribution as string) ?? null, grade: (r.grade as string) ?? null, explanation: (r.explanation as string) ?? null, hints: ((r.hints as string[]) ?? []).filter((h) => h.trim()), words: [], reference: null, categories: [], class: null, tier: null, version: (r.version as string) ?? null, mawquf: false, url: '' })
async function deckOf(id: string, lang: 'ar' | 'ur' = 'ar'): Promise<Deck> {
  const { hadithDeck } = await import('../../web/src/v2/cards/decks')
  const rows = hadithLinesOf([id]).map((l) => JSON.parse(l) as Row)
  const ar = asHadith(rows.find((r) => r.lang === 'ar')!)
  const tr = rows.find((r) => r.lang === lang && lang !== 'ar')
  return hadithDeck((tr ? { ar, tr: asHadith(tr) } : { ar }) as never, lang)
}
/** A text without its marks (the data's harakat in their own order). */
const plain = (t: string) => t.replace(/[\u064B-\u065F\u0670]/g, '')
/** Where each card of a block but its last ends, in the block's text. */
function ends(x: { cards: { text: string; block: unknown }[][] }, block: unknown): number[] {
  const pieces = x.cards.flat().filter((p) => p.block === block)
  let at = 0
  return pieces.slice(0, -1).map((p) => (at += p.text.length))
}

describe('a card cut between words ends where it reads, the isnad never alone (decisions 75 and 81)', () => {
  it('soundCut: not after a word that opens a clause, nor a word or two into a quotation; after a stop or a pause always', () => {
    const t = 'عن أبي هريرة رضي الله عنه قال: سمعت النبي صلى الله عليه وسلم يقول: «مَنْ حَجَّ لِلهِ فَلَمْ يَرْفُثْ وَلَمْ يَفْسُقْ رَجَعَ كَيَوْمِ وَلَدَتْهُ أُمُّهُ».'
    const after = (w: string) => t.indexOf(w) + w.length + 1
    expect(model.soundCut(t, t.indexOf('«'))).toBe(true) // before the quotation: «يقول:»
    expect(model.soundCut(t, after('«مَنْ'))).toBe(false) // the condition's particle, its quotation's first word
    expect(model.soundCut(t, after('حَجَّ'))).toBe(false) // the quotation's second word
    expect(model.soundCut(t, after('فَلَمْ'))).toBe(false) // «لم» with a joined «ف»: it takes the verb after it
    expect(model.soundCut(t, after('يَرْفُثْ'))).toBe(true)
    expect(model.soundCut(t, after('قال:'))).toBe(true) // a pause
    expect(model.soundCut(t, after('أبي'))).toBe(true)
    // prepositions with their marks and alif maqsura, the others' words
    for (const w of ['عَلَى', 'إِلَى', 'فِي', 'وَعَنْ', 'الَّذِي', 'إِذَا', 'فَإِنَّ', 'حَتَّى', 'عِنْدَ', 'ثُمَّ', 'أَفَمَنْ']) expect(model.soundCut(`كلمة ${w} كلمة`, `كلمة ${w} `.length), w).toBe(false)
    for (const w of ['of', 'The', 'whoever', 'if', 'کے', 'اگر', 'جو']) expect(model.soundCut(`word ${w} word`, `word ${w} `.length), w).toBe(false)
    for (const w of ['رَجَعَ', 'الصَّلَاةَ', 'prayer', 'نماز']) expect(model.soundCut(`كلمة ${w} كلمة`, `كلمة ${w} `.length), w).toBe(true)
  })

  it.skipIf(!HAS_HADITH)('HadeethEnc 2758 (Arabic and Urdu): no card ends on «مَنْ», the isnad never alone; in «زليج» and «إزنيق» the first card «…يقول: «مَنْ حَجَّ لِلهِ», the next «فَلَمْ يَرْفُثْ…», in two cards as before', async () => {
    for (const lang of ['ar', 'ur'] as const) {
      const deck = await deckOf('2758', lang)
      const sec = deck.sections.find((s) => s.id === 'hadith')!
      const block = sec.blocks[0]
      const lock = model.isnadEnd(block.text)
      for (const style of [...WINDOWS, 'manuscript', 'paper', 'geometry'] as Style[])
        for (const shape of SHAPES) {
          const m = draw.measureFor(deck, shape, style)
          const x = model.layoutSectionX(sec, m)
          if (!x.fits) continue
          const pieces = x.cards.flat().filter((p) => p.block === block)
          expect(pieces.map((p) => p.text).join('')).toBe(block.text)
          expect(pieces[0].text.length, `${lang} ${style} ${shape}: the isnad alone`).toBeGreaterThan(lock)
          for (const p of ends(x, block)) expect(model.soundCut(block.text, p), `${lang} ${style} ${shape}: …${block.text.slice(p - 24, p)}`).toBe(true)
        }
      // the review's cards (before-after-*.png): the post of «تشجير», «زليج» and «إزنيق», and «إزنيق»'s story. «تشجير»'s
      // post, its window clear of the pendant now (decision 75 §4), holds this set no more: drawn in «المخطوطة» (decision 72)
      for (const [style, shape] of [['tashjir', 'post'], ['zellige', 'post'], ['iznik', 'post'], ['iznik', 'story']] as [Style, Shape][]) {
        const m = draw.measureFor(deck, shape, style)
        const x = model.layoutSectionX(sec, m)
        const pieces = x.cards.flat().filter((p) => p.block === block)
        if (lang === 'ar' && style !== 'tashjir') expect(x.fits, `${style} ${shape}`).toBe(true)
        if (!x.fits) continue
        expect(pieces.length).toBe(2)
        // HadeethEnc's text has no mark inside the matn («… وَلَمْ يَفْسُقْ رَجَعَ …»): the latest word the first card holds
        // and may end on, the condition's verb and its «لِلهِ» with it
        expect(plain(pieces[0].text).trim().endsWith('يقول: «من حج لله'), pieces[0].text).toBe(true)
        expect(plain(pieces[1].text).startsWith('فلم يرفث'), pieces[1].text).toBe(true)
        // the cut before it ended after «مَنْ», in as many cards
        const was = model.layoutOf(sec, m, false).cards.flat().filter((p) => p.block === block)
        expect(plain(was[0].text).trim().endsWith('«من')).toBe(true)
        expect(was.length).toBe(pieces.length)
      }
    }
  }, 300_000)

  // Decision 81 by a measure of the letter (a card holds `room` letters, drawn smaller up to a twentieth more), on a stand-in
  // of plain words in a hadith's shape (no religious text): an isnad of 87 letters, then a matn in «…» that opens with
  // «مَنْ», its first clause ending at a comma, its second long, with no mark, and with «الَّذِي» in it.
  it('the isnad never alone; a card cut again ends at the latest stop it holds (a measure by the letter)', () => {
    const isnad = 'عن فلان بن فلان قال: سمعت فلانا يقول في مجلس من المجالس للناس وهو قائم بين أصحابه: '
    const words = (k: string, n: number) => Array.from({ length: n }, (_, i) => `${k}${i + 1}`).join(' ')
    const text = `${isnad}«مَنْ ${words('لفظ', 6)}، ${words('كلمة', 4)} الَّذِي ${words('قول', 30)}».`
    const block = { kind: 'quote' as const, text, lang: 'ar', dir: 'rtl' as const, by: 'صحيح', source: 'مصدر', big: true }
    const sec: Section = { id: 'h', label: 'الحديث', heading: 'الحديث', blocks: [block], tone: 'hadith' }
    const lock = model.isnadEnd(text)
    expect(text.slice(lock).startsWith('«مَنْ')).toBe(true)
    const len = (t: string) => [...t].length
    const toComma = len(text.slice(0, text.indexOf('، ') + 1))
    const toWho = len(text.slice(0, text.indexOf('الَّذِي') + 'الَّذِي'.length))
    const toMan = len(text.slice(0, text.indexOf('«مَنْ') + '«مَنْ'.length))
    const measure = (room: number, minWords?: number) => ({ piece: (_b: unknown, t: string) => len(t), fits: (_b: unknown, t: string) => len(t) <= room * 1.05, room, gap: 0, words: true, minWords }) as never
    let stops = 0
    // the window designs' measure (its cards hold their least words, here 3): their cut between words fills each card
    // (no spreading), so the first cut ended on «الَّذِي» where the card held it
    for (const room of [toMan + 12, toMan + 20, toComma + 6, toWho, toWho + 3]) {
      const x = model.layoutOf(sec, measure(room, 3))
      const pieces = x.cards.flat()
      expect(pieces.map((p) => p.text).join('')).toBe(text)
      expect(pieces[0].text.length, `${room}: the isnad alone`).toBeGreaterThan(lock)
      for (const p of ends(x, block)) expect(model.soundCut(text, p), `${room}: …${text.slice(p - 24, p)}`).toBe(true)
      // a card cut again ends at the comma, where it holds it (the first cut: «…الَّذِي»)
      const was = model.layoutOf(sec, measure(room, 3), false).cards.flat()
      if (!model.soundCut(text, was[0].text.length) && room >= toComma) {
        expect(pieces[0].text.trim().endsWith('لفظ6،'), `${room}: ${pieces[0].text.slice(-30)}`).toBe(true)
        stops++
      }
    }
    expect(stops).toBeGreaterThan(0)
    // a card that holds the isnad and «مَنْ لفظ1» and no more, even drawn smaller: the isnad with the matn's first words
    // still (decision 75 had «…أصحابه:» alone); a window design (its least words) does not hold the set (decision 72)
    const tight = toMan + 6
    const was = model.layoutOf(sec, measure(tight), false).cards.flat()
    expect(model.soundCut(text, was[0].text.length)).toBe(false)
    const x = model.layoutOf(sec, measure(tight))
    expect(x.cards.flat()[0].text.length).toBeGreaterThan(lock)
    expect(model.layoutOf(sec, measure(tight, 6)).fits).toBe(false)
  })

  // Conditional hadiths of HadeethEnc whose cut ended on their condition's particle or their quotation's first words in
// some window: «مَا مَنَعَكِ» (2753), «إِذَا» (2936), «مَنْ حَلَفَ» (2980), «مَنْ لَبِسَ» (2986), «لو» (2989), and a
// matn with no « that opened with «إِنَّ» (3143)
  it.skipIf(!HAS_HADITH)('other conditional hadiths: every card of each ends where it reads, in every design and shape that holds it', async () => {
    let cuts = 0
    for (const id of ['2753', '2936', '2980', '2986', '2989', '3143']) {
      const deck = await deckOf(id)
      const sec = deck.sections.find((s) => s.id === 'hadith')!
      const block = sec.blocks[0]
      let was = 0
      for (const style of [...WINDOWS, 'manuscript'] as Style[])
        for (const shape of SHAPES) {
          const m = draw.measureFor(deck, shape, style)
          const x = model.layoutSectionX(sec, m)
          if (!x.fits) continue
          expect(x.cards.flat().filter((p) => p.block === block).map((p) => p.text).join('')).toBe(block.text)
          for (const p of ends(x, block)) {
            cuts++
            expect(model.soundCut(block.text, p), `${id} ${style} ${shape}: …${block.text.slice(p - 24, p)}`).toBe(true)
          }
          const old = model.layoutOf(sec, m, false)
          if (ends(old, block).some((p) => !model.soundCut(block.text, p))) was++
        }
      // each of them was cut badly somewhere before
      expect(was, id).toBeGreaterThan(0)
    }
    expect(cuts).toBeGreaterThan(40)
  }, 300_000)

  it.skipIf(!HAS_HADITH)('no set gets a card more where every card of its cut already ended well; where one did not, every card ends well now', async () => {
    const { hadithDeck } = await import('../../web/src/v2/cards/decks')
    // the Arabic hadiths whose matn opens with a condition (the first 120 of HadeethEnc's order)
    const rows = hadithLines('ar')
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Row)
      .filter((r) => /«\s*(?:مَ?نْ?|إِذَا|إذا|إِنْ|إن|مَا|ما|لَوْ|لو)\s/.test(String(r.hadeeth ?? '')))
      .slice(0, 120)
    expect(rows.length).toBe(120)
    let same = 0
    let changed = 0
    for (const r of rows) {
      const deck = hadithDeck({ ar: asHadith(r) } as never, 'ar')
      const sec: Section = deck.sections.find((s) => s.id === 'hadith')!
      const block = sec.blocks[0]
      for (const style of [...WINDOWS, 'manuscript'] as Style[])
        for (const shape of ['post', 'story', 'square'] as Shape[]) {
          const m = draw.measureFor(deck, shape, style)
          const old = model.layoutOf(sec, m, false)
          const now = model.layoutOf(sec, m)
          const texts = (x: typeof old) => x.cards.map((c) => c.map((p) => p.text))
          if (ends(old, block).every((p) => model.soundCut(block.text, p))) {
            same++
            expect(texts(now), `${r.id} ${style} ${shape}`).toEqual(texts(old))
            expect(now.fits).toBe(old.fits)
          } else {
            changed++
            if (now.fits) for (const p of ends(now, block)) expect(model.soundCut(block.text, p), `${r.id} ${style} ${shape}: …${block.text.slice(p - 24, p)}`).toBe(true)
          }
        }
    }
    expect(same).toBeGreaterThan(1000)
    expect(changed).toBeGreaterThan(50)
  }, 600_000)
})

// The review's own board: the Urdu set of 2758 in «إزنيق»'s story (family-iznik.png, its card 3 of 21 began «حَجَّ لِلَّهِ»)
it.skipIf(!HAS_HADITH)('the Urdu set of 2758 in «إزنيق»\'s story: no card of the hadith begins «حَجَّ»', async () => {
  const deck = await deckOf('2758', 'ur')
  const pages = draw.layoutFor(deck, 'story', deck.sections, 'iznik')
  const firsts = pages.flatMap((p) => (p.kind === 'body' && p.section.id === 'hadith' ? p.pieces.map((x) => x.text) : []))
  expect(firsts.length).toBeGreaterThan(0)
  for (const t of firsts) expect(t.startsWith('حَجَّ')).toBe(false)
}, 300_000)
