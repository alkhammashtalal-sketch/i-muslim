// «شارك كبطاقة» of one dhikr (all-pages-1224 §3), for the adhkar's lists and reading mode, «أذكار المواقف», the adhkar
// page's sections and the Ramadan page's iftar dhikr: what the page shows of it, gathered as the page's own components
// draw it (Adhkar.tsx SayBox and DhikrCard, Words.tsx, DhikrSay.tsx, QuranBox.tsx), for ../../cards/decks.ts dhikrDeck.
// Nothing is written here: the words are boxText over the reviewed segments, the meaning is the human one under the box
// (never the reading made by rule), the grade and the takhrij are the item's.
import type { Lang } from '../../../../../shared/api'
import { getSura } from '../../../quran/api'
import { numFmt } from '../../../quran/format'
import { introOf } from '../adhkar/intro'
import { boxText as listBox, type AdhkarItem, type AdhkarPart, type QuranRange } from '../adhkar/adhkar-model'
import { arabicIndicIn, sepOf } from '../arabic-marks'
import { getHadith } from '../hadith-client'
import { fill, TOOLS } from '../strings-tools'
import type { TrSource } from '../tr-source'
import type { Deck } from '../../cards/model'
import type { DhikrCard } from '../../cards/decks'
import { glossCredit } from './DhikrSay'
import { boxText, type MawaqifStep, type Situation } from './mawaqif-model'
import { loadSayFiles } from './say-load'
import { meaningLine, type SayFiles } from './say-model'
import { MAWAQIF } from './strings-mawaqif'

/** The page's own state: its languages, the files of the meanings (read now when they have not come), the line of the
 *  language's row beside the grade, and the interface's «ترجمة آلية». */
export type ShareCtx = { lang: Lang; content: string; say: SayFiles | null; beside: TrSource | null; mark: string }

/** The meaning under the words, as DhikrSay shows it, with its label and its book's credit; none in Arabic. */
export function shownMeaning(k: string, say: SayFiles | null, lang: Lang): DhikrCard['meaning'] {
  const m = say && lang !== 'ar' ? meaningLine(k, say).meaning : null
  if (!m?.source || !m.edition) return null
  const s = TOOLS[lang]
  return { text: m.text, lang: m.lang, dir: m.dir, label: `${s.hisnLabel}${sepOf(lang)}${s.humanTr}`, credit: glossCredit(m.source, m.edition, s) }
}

/** A dhikr of the three lists. */
export function listCard(h: AdhkarItem, part: AdhkarPart, c: ShareCtx): DhikrCard {
  const s = TOOLS[c.lang]
  return {
    key: `${part}-${h.id}`,
    title: s.cat[part],
    kicker: s.adhkarTitle,
    intro: introOf(h, part, s, numFmt(c.lang)),
    words: h.quran ? '' : listBox(h.box),
    // in Arabic with the Arabic grade and takhrij it stands beside
    ...(h.wording ? { wording: arabicIndicIn(fill(TOOLS.ar.wordingOf[h.wording.book], { n: h.wording.n })) } : {}),
    ...(h.composed ? { composed: s.composedLine } : {}),
    grade: h.grade,
    attribution: h.attribution,
    hadith: h.id,
    version: h.version,
    meaning: h.quran ? null : shownMeaning(`${part}:${h.id}`, c.say, c.lang),
    beside: c.beside,
    mark: c.mark,
    evidence: h.quran ? h : null,
  }
}

/** A dhikr of a situation. */
export function situationCard(sit: Situation, step: MawaqifStep, c: ShareCtx): DhikrCard {
  const it = step.item
  return {
    key: `${sit.id}-${step.index}`,
    title: sit.name[c.lang],
    kicker: TOOLS[c.lang].adhkarTitle,
    intro: it.intro[c.lang],
    words: it.kind === 'quran' ? '' : boxText(it.segments),
    // «بلفظ الحديث» as the page writes it over an action's wording; and over words that hold the narrator's own («أو قال:»,
    // 3293), which the page sets smaller in their place and a card cannot
    ...(it.kind === 'action' || it.asides?.some(Boolean) ? { label: MAWAQIF[c.lang].hadithWording } : {}),
    grade: it.grade,
    attribution: it.attribution,
    hadith: it.hadith,
    meaning: it.kind === 'say' ? shownMeaning(`mq:${sit.id}-${step.index}`, c.say, c.lang) : null,
    beside: c.beside,
    mark: c.mark,
  }
}

/** The ayat a recitation shows (QuranBox), with their meaning outside Arabic; the long suras are buttons to the reader
 *  there (`links`), and only named here, by their hadith. */
async function surasOf(quran: QuranRange[] | undefined, links: boolean | undefined, content: string): Promise<DhikrCard['suras']> {
  if (!quran || links) return []
  const got = await Promise.all(quran.map(async (r) => ({ sura: await getSura(r.s, content !== 'ar', content), from: r.from, to: r.to })))
  // whole or not at all: a sura that did not arrive leaves none said without it
  if (got.some((x) => !x.sura)) throw new Error('sura')
  return got as DhikrCard['suras']
}

async function deckOf(card: DhikrCard, quran: QuranRange[] | undefined, links: boolean | undefined, c: ShareCtx): Promise<Deck | null> {
  const [suras, { dhikrDeck }] = await Promise.all([surasOf(quran, links, c.content), import('../../cards/decks')])
  return dhikrDeck({ ...card, suras }, c.lang)
}

const withSay = async (c: ShareCtx): Promise<ShareCtx> => (c.say || c.lang === 'ar' ? c : { ...c, say: await loadSayFiles(c.content) })

export async function listDeck(h: AdhkarItem, part: AdhkarPart, ctx: ShareCtx): Promise<Deck | null> {
  const c = await withSay(ctx)
  return deckOf(listCard(h, part, c), h.quran, h.quranLinks, c)
}

export async function situationDeck(sit: Situation, step: MawaqifStep, ctx: ShareCtx): Promise<Deck | null> {
  const c = await withSay(ctx)
  const it = step.item
  // a recitation's own hadith, read as «الحديث كاملًا» reads it
  const evidence = it.kind === 'quran' ? await getHadith(it.hadith, c.content) : null
  return deckOf({ ...situationCard(sit, step, c), evidence }, it.quran, it.quranLinks, c)
}
