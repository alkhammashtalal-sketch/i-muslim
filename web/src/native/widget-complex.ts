// The King Fahd Complex's Uthmanic text of an ayah and its sura's title, from the Complex's file the app carries
// (add-on 0072-add167, decision 35; the same text as «آية اليوم» draws, mushaf-ayah/glyphs.ts complexText), or null.
// Shared by the ayah of the day (widget-data.ts) and, on iOS, the name of the day's ayah page (widget-names.ts, add-on
// 0072-add279 §1-ب: its waqf marks in their place in the Mushaf's font, as the reader shows them).
import { uthmaniSura } from '../quran/uthmani'
import { complexText } from '../quran/mushaf-ayah/glyphs'

export async function complexOf(sura: number, aya: number): Promise<{ text: string; title: string | null } | null> {
  try {
    const s = await uthmaniSura(sura, 'hafs')
    const a = s?.ayat[aya - 1]
    return a && a.aya === aya ? { text: complexText(a), title: s?.title ?? null } : null
  } catch {
    return null
  }
}
