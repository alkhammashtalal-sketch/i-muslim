// Add-on 0072-add115 on the cards (web/src/v2/cards): §1 a section longer than one post is not chosen, with its line,
// in the ten languages; §3 a translation's footnote marks «[1]»: with the footnotes on a card after the ayah when the
// source gives them, else off the card.
import { describe, expect, it } from 'vitest'
import { ayahDeck, meaningOf } from '../../web/src/v2/cards/decks'
import { CARDS, fill } from '../../web/src/v2/cards/strings'
import type { PassageResponse } from '../../shared/api'

// Al-Junagarhi's Urdu meaning of 2:255 as QuranEnc gives it (its marks and its two footnotes, cut short here).
const UR = {
  lang: 'ur',
  text: 'اللہ تعالیٰ ہی معبود برحق ہے ... مگر جتنا وه چاہے[1] ، اس کی کرسی کی وسعت[2] نے زمین و آسمان کو گھیر رکھا ہے',
  translator: 'محمد جوناگڑھی',
  version: '1.1.3',
  footnotes: '[1] یہ آیت الکرسی ہے ...\n[2] كُرْسِيٌّ سے بعض نے ...',
  source_key: 'urdu_junagarhi',
}
const p = (meaning: typeof UR | Omit<typeof UR, 'footnotes'>) =>
  ({ id: 'quran:2:255', kind: 'ayah', text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ', text_en: 'Allah', ref: '', url: '', verified: true, ayah: { sura: 2, aya: 255, suraName: 'البقرة', page: 42 }, meaning }) as unknown as PassageResponse

describe('§3 the footnote marks of a translation', () => {
  it('given with their footnotes: the marks kept, the footnotes a section of their own right after the ayah, by its translator', () => {
    const d = ayahDeck(p(UR), 'ur')!
    expect(d.sections.map((s) => s.id)).toEqual(['ayah', 'footnotes'])
    const [ayah] = d.sections[0].blocks
    expect(ayah.kind === 'ayah' && ayah.meaning?.text).toBe(UR.text)
    expect(d.sections[1].label).toBe(CARDS.ur.footnotes)
    expect(d.sections[1].blocks).toEqual([{ kind: 'quote', text: UR.footnotes, lang: 'ur', dir: 'rtl', label: CARDS.ur.footnotes, source: UR.translator }])
  })
  it('without footnotes: the marks off the card, nothing else of the translation changed', () => {
    const { footnotes: _, ...bare } = UR
    const m = meaningOf(p(bare), 'ur')!
    expect(m.text).not.toMatch(/\[\d+\]/)
    expect(m.text).toBe('اللہ تعالیٰ ہی معبود برحق ہے ... مگر جتنا وه چاہے، اس کی کرسی کی وسعت نے زمین و آسمان کو گھیر رکھا ہے')
    expect(ayahDeck(p(bare), 'ur')!.sections.map((s) => s.id)).toEqual(['ayah'])
  })
  it('a translation with no marks: no footnote card even when footnotes come with it', () => {
    const plain = { ...UR, text: 'اللہ تعالیٰ ہی معبود برحق ہے' }
    expect(meaningOf(p(plain), 'ur')).toEqual({ text: plain.text, lang: 'ur', dir: 'rtl', by: UR.translator })
    expect(ayahDeck(p(plain), 'ur')!.sections.map((s) => s.id)).toEqual(['ayah'])
  })
})

describe('§1 and §3: the builder’s new words in the ten languages', () => {
  // Add-on 0072-add162 §2 replaced «a section over one post is not chosen» and its button back to one post: no limit,
  // a set over 20 cards is made as several posts (worker/test/cards-legible-0072-add162.test.ts); their words here.
  it('the posts of a long set (part, group, note), the footnotes’ heading', () => {
    for (const [lang, s] of Object.entries(CARDS)) {
      for (const k of ['partOf', 'postGroup', 'postsNote', 'styleTooSmall', 'noStyleHolds', 'continues', 'footnotes'] as const) expect(s[k].trim(), `${lang} ${k}`).not.toBe('')
      expect(fill(s.partOf, { i: 1, n: 3 }), lang).not.toMatch(/\{[in]\}/)
      expect(fill(s.postGroup, { k: 2, a: 21, b: 40 }), lang).not.toMatch(/\{[kab]\}/)
      expect(fill(s.styleTooSmall, { name: 'x', other: 'y' }), lang).not.toMatch(/\{(name|other)\}/)
    }
    expect(Object.keys(CARDS)).toHaveLength(10)
  })
})
