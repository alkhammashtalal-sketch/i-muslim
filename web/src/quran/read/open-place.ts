// A place asked for in the mushaf (the day's portion, a quarter of a juz, a bookmark) opens as a place left does: its ayah at the
// top and nothing over the reading (the coordinator, 25 December 2026, item 16; the memorised pages since the same day). A link to
// an ayah (/quran/2/255) opens that ayah's panel, as it always did (CLAUDE.md §11).
import { pageOf } from '../../v2/reading/meta'
import { getMushafPrefs } from '../mushaf/editions'
import { readMode } from '../prefs'
import { mushafPagePath, navigate, quranPath } from '../route'
import { rememberPlace } from './places'

/** Opens the reader at an ayah, with no ayah's panel. */
export function openPlace(lang: string, sura: number, aya: number) {
  if (readMode(lang) === 'mushaf' && getMushafPrefs().edition !== 'text') {
    // By pages, in a print the reader chose: the ayah's page. The address names the page alone, so the ayah goes with the history's
    // entry, for the Indo-Pak mushaf's own pages and for the text, where the print turns out not to be drawn here (Quran.tsx).
    return navigate(mushafPagePath(pageOf(sura, aya)), { state: { place: [sura, aya] } })
  }
  rememberPlace(sura, aya, false)
  navigate(quranPath(sura))
}

/** The ayah that `openPlace` asked for with a page's address, or undefined: the page alone was asked for. */
export function placeAsked(page: number): [number, number] | undefined {
  const p = (history.state as { place?: unknown } | null)?.place
  if (!Array.isArray(p) || p.length !== 2 || !p.every((n) => Number.isInteger(n) && n > 0)) return undefined
  const [sura, aya] = p as [number, number]
  return pageOf(sura, aya) === page ? [sura, aya] : undefined
}
