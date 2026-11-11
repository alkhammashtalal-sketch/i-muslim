// The registered slots of what waits for the coordinator's file (add-on 0072-add163 §٢.1:
// ~/Downloads/sunnah-nawawi40-khatma-0072.json, not on this Mac on 11 November): the two hadiths of the khatma's length,
// al-Bukhari's number for «تعاهدوا», the rest of the Forty (42 in all), hadith 41 «حتى يكون هواه تبعًا» and Ibn Rajab's
// words. Empty, no text: when the file comes, its text is copied into ./pending.json letter by letter (with its book,
// number and grade), and the screens show it with no change to their code (worker/test/wird-0072.test.ts holds the
// slots empty until then).
import data from './pending.json'

/** A hadith copied from the file: its text, book, number and grade as the file has them, and the page it came from. */
export type PendingQuote = { book: string; number: number; text: string; grade: string; source: string }
export type Pending = {
  file: string
  sha256: string
  why: string
  /** «اقرأ القرآن في شهر… في سبع ولا تزد» and «لم يفقه من قرأ القرآن في أقل من ثلاث»: under the khatma's length. */
  khatma: PendingQuote[]
  taahaduBukhari: number | null
  forty: PendingQuote[]
  fortyTotal: number
  hadith41: PendingQuote | null
  ibnRajab: { text: string; book: string; url: string } | null
}
export const PENDING = data as Pending
