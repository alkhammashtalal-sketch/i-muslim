// The hadiths whose text HadeethEnc has incomplete (shared/incomplete-hadiths.json says which and why). One rule for the
// Worker (what it chooses: worker/src/retrieve.ts, worker/src/hadith.ts) and the page (what may be shared, and the
// explanation shown whole: web/src/v2/hadith/HadithPage.tsx, web/src/v2/cards/decks.ts).
import data from './incomplete-hadiths.json'

const IDS = new Set(data.ids.map((x) => x.id))
/** `id`: HadeethEnc's number, or a passage's id («hadith:6406»). */
export const incompleteHadith = (id: string): boolean => IDS.has(id.replace(/^hadith:/, ''))
