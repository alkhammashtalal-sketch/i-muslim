// The hadiths «شارك كبطاقة» never passes on, by HadeethEnc's number (shared/unshared-hadiths.json says which and why).
// Read in one place, web/src/v2/cards/shareable.ts: neither the button nor a set. Their pages are as they were.
import data from './unshared-hadiths.json'

const IDS = new Set(data.ids.map((x) => x.id))
/** `id`: HadeethEnc's number, or a passage's id («hadith:6177»). */
export const unsharedHadith = (id: string): boolean => IDS.has(id.replace(/^hadith:/, ''))
