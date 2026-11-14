// The ayah of a set in its page's font (add-on 0072-add167): where the reader has the page font (a print on this
// device, or the 1422 glyphs chosen), each ayah block gets its own glyphs from the reader's page data
// (quran/mushaf-ayah/face.ts: its words on its page, matched to the King Fahd Complex's text, none of its neighbours'),
// and a card that holds it whole draws them in place of the text (draw.ts). Each design keeps its frame. Not waited for
// long: what has not come in WAIT_MS stays in the Complex's face, as before. The 1439 print's colour fonts are not drawn
// on a card (a canvas draws a colour font in its first palette, the tajweed colours), nor an ayah over two pages.
import type { Lang } from '../../../../shared/api'
import { WORD } from '../../quran/word-strings'
import type { Block, Deck } from './model'

const WAIT_MS = 1500
type AyahBlock = Extract<Block, { kind: 'ayah' }>

export async function withPageFaces(deck: Deck, wait = WAIT_MS): Promise<Deck> {
  const ayat = deck.sections.flatMap((s) => s.blocks).filter((b): b is AyahBlock => b.kind === 'ayah' && !!b.at)
  if (!ayat.length) return deck
  const m = await import('../../quran/mushaf-ayah/face').catch(() => null)
  if (!m) return deck
  const late = new Promise<null>((r) => setTimeout(() => r(null), wait))
  const found = new Map<string, AyahBlock['glyphs']>()
  await Promise.all(
    ayat.map(async (b) => {
      const k = `${b.at![0]}:${b.at![1]}`
      const f = await Promise.race([m.qcfFace(b.at![0], b.at![1]).catch(() => null), late])
      if (!f || f.edition === 'v4' || f.parts.length !== 1) return
      const part = f.parts[0]
      found.set(k, { family: part.family, text: part.words.map((w) => w.c).join(' ') })
    }),
  )
  if (!found.size) return deck
  return {
    ...deck,
    sections: deck.sections.map((s) => ({
      ...s,
      blocks: s.blocks.map((b) => {
        const g = b.kind === 'ayah' && b.at ? found.get(`${b.at[0]}:${b.at[1]}`) : undefined
        // its source then the Complex's (the glyphs are matched to its text), as the ayah panel names it
        return g && b.kind === 'ayah' ? { ...b, glyphs: g, source: (WORD[deck.lang as Lang] ?? WORD.en).source } : b
      }),
    })),
  }
}
