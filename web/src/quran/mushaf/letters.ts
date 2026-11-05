// The letters a Quran word is compared by, for search by word (search.ts) and for checking that two sources' words are
// the same word (scripts/ingest/roots-build.mjs). No imports, so the build scripts can load it with node alone.

/** The letters a word is compared by: no marks (vowels, sukun, shadda, small letters, pause marks), no tatweel, no
 *  alif of any form and no lone hamza (the Uthmani script writes many alifs small, which everyday spelling writes in
 *  full), hamza seats to their letters, alif maqsura and ta marbuta to ya and ha. */
export function letters(word: string): string {
  return word
    .normalize('NFC')
    .replace(/[\p{M}ـۥۦ۞۩‌‍]/gu, '')
    .replace(/[اٱأإآءٲٳ]/g, '')
    .replace(/ؤ/g, 'و')
    .replace(/[ئىی]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}]/gu, '')
}
