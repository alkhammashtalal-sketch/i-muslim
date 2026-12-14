// «فضل الذهاب إلى المسجد» (relay/w1/topics/mosques-premium.md, addendum 14 Dec 18:40 items 4 and 7): HadeethEnc 5436 as
// data/mosque-virtue.json holds it (scripts/mosques/build-virtue-5436.mjs: the API's own bytes, the quote cut between «…»
// by bytes, the grade and the attribution as its fields, each language's own translation whole). The same pattern as the
// reminders' hadiths (native/reminders.ts REMINDER_VIRTUE): one switch; off, the build carries none of its text. Its check:
// worker/test/mosques-premium-140.test.ts pins the entry's SHA-256 and the quote's bytes, and
// web/scripts/mosques-virtue-dist-check.mjs looks for the quote in a build (there with VITE_POLISH_MOSQUES=on, never
// without). No machine translation: a language HadeethEnc lacks keeps the Arabic alone, as a hadith without that
// translation does (worker/src/hadith.ts), and the card links to the hadith's own page.
import data from '../../../../../data/mosque-virtue.json'

export const MOSQUE_VIRTUE: boolean = true
export type MosqueHadith = typeof data
export const MOSQUE_HADITH: MosqueHadith | null = MOSQUE_VIRTUE ? data : null
export const VIRTUE_PATH = `/hadith/${data.id}`

/** HadeethEnc's own translation of the hadith in `lang`, whole, or null (none in that language, or Arabic). */
export const virtueTranslation = (lang: string, h: MosqueHadith | null = MOSQUE_HADITH): string | null =>
  lang === 'ar' || !h ? null : ((h.translations as Record<string, { hadeeth: string } | undefined>)[lang]?.hadeeth ?? null)

/** The lines a leave alert carries after its own (the reminders' pattern, native/reminders.ts hadithLines): the Arabic
 *  quote in «…», HadeethEnc's translation in the reader's language when it has one, then the grade and the attribution
 *  as the Arabic row gives them. None with the switch off. */
export function virtueLines(lang: string, h: MosqueHadith | null = MOSQUE_HADITH): string[] {
  if (!h) return []
  const tr = virtueTranslation(lang, h)
  return [`«${h.quote.text}»`, ...(tr ? [tr] : []), `${h.grade} · ${h.attribution}`]
}
