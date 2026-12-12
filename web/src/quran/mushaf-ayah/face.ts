// The page-font face of one ayah (add-on 0072-add167; decision 35 of decisions-1.3), loaded only after the ayah is
// already shown in the Complex's text, never waited for at start. Which print, as the Mushaf reader itself would draw it:
//   1. the print chosen in the reader, when its package is on this device;
//   2. else any print whose package is on this device (1439, then 1422, then 1405);
//   3. else, where the reader chose «بخط صفحات طبعة ١٤٢٢هـ» (the 1422 glyphs, an opt-in that loads its page fonts
//      online, quran/qcf.ts), the 1422 print online.
// Nothing else: no page font is fetched for a reader who has neither (decision 35: the Complex's Hafs font then).
// The page and its words are the reader's own (mushaf/pages.ts drawPage: Quran Foundation's glyphs, every word matched
// to the Complex's Uthmanic word letter for letter, the 1439 print on its printed lines), and the ayah's own words are
// taken out of them (glyphs.ts ayahParts); one page that does not come or does not match: null.
import { colourFontsHere } from '../mushaf/colour-fonts'
import { edition, getMushafPrefs, isEditionKey, type Edition, type EditionKey } from '../mushaf/editions'
import { packages, type PrintKey } from '../mushaf/packages'
import { drawPage, familyOf, visitMemory } from '../mushaf/pages'
import { paletteName } from '../mushaf/palettes'
import { qcfTextOn } from '../qcf'
import { pageOf } from '../../v2/reading/meta'
import { loadMushaf } from '../uthmani'
import { ayahParts, otherPage, type AyahPart } from './glyphs'

export type FacePart = AyahPart & { family: string; palette?: string }
export type QcfFace = { edition: EditionKey; parts: FacePart[] }

const ORDER: PrintKey[] = ['v4', 'v2', 'v1']

/** The print to draw the ayah in, or null (the Complex's text stays). */
export async function facePrint(): Promise<Edition | null> {
  const p = packages()
  await p.load().catch(() => undefined)
  const here = async (k: PrintKey) => p.view(k).status === 'ready' && (k !== 'v4' || (await colourFontsHere()))
  const chosen = getMushafPrefs().edition
  if (isEditionKey(chosen) && (await here(chosen))) return edition(chosen)
  for (const k of ORDER) if (await here(k)) return edition(k)
  if (qcfTextOn()) return edition('v2')
  return null
}

// The ayah's glyph codes, which may come from the regular API (the 1422 glyphs online, no package): held in this
// visit's memory only, a day at most, as the pages they come from (pages.ts visitMemory; QF's terms §3.1).
const memo = visitMemory<string, Promise<QcfFace | null>>()

/** The ayah in its page's font: its own words on each page it is on, each page with its font family (and, for the
 *  1439 colour fonts, the plain palette on light paper: the card's paper stays light at night too). */
export function qcfFace(sura: number, aya: number): Promise<QcfFace | null> {
  const key = `${sura}:${aya}`
  let f = memo.get(key)
  if (!f) {
    f = (async (): Promise<QcfFace | null> => {
      const e = await facePrint()
      if (!e) return null
      const hafs = await loadMushaf('hafs').catch(() => null)
      const count = hafs?.suras[sura - 1]?.ayat[aya - 1]?.words.length
      if (!count) return null
      const start = pageOf(sura, aya)
      const first = await drawPage(e, start)
      if (!first.ok) return null
      const pages = [{ page: start, words: first.words }]
      // An ayah that a page break cuts: the page after it (its end mark is there) or before it (its first word).
      const other = otherPage(first.words, sura, aya, start)
      if (other !== null) {
        const d = await drawPage(e, other)
        if (!d.ok) return null
        if (other > start) pages.push({ page: other, words: d.words })
        else pages.unshift({ page: other, words: d.words })
      }
      const parts = ayahParts(pages, sura, aya, count)
      if (!parts) return null
      return {
        edition: e.key,
        parts: parts.map((x) => {
          const family = familyOf(e.font, x.page)
          return { ...x, family, palette: e.tajweed ? paletteName(family, 'off', 'white') : undefined }
        }),
      }
    })().catch(() => null)
    f.then((v) => {
      if (!v) memo.delete(key)
    })
    memo.set(key, f)
  }
  return f
}
