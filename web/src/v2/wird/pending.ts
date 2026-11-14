// The slots add-ons 0072-add163 §٢.1 and 0072-add165 §١ fill (./pending.json, written by scripts/wird/build-hadiths.mjs):
// the khatma's three hadiths and al-Bukhari's number for «تعاهدوا», from Talal's file of sunnah.com pages
// (data/sources/sunnah-0072/khatma-taahud.json, copied by him page by page: single hadiths with their links), and Ibn
// Rajab's words from shamela.ws, letter for letter with their pages: on hadith 41's grade («جامع العلوم والحكم») and on
// reading more in the virtuous times («لطائف المعارف»). worker/test/wird-0072.test.ts checks each against its file.
import data from './pending.json'

/** A hadith copied from Talal's file: its book and number, text, narrator and grade as the file has them, and its page. */
export type PendingQuote = { book: string; number: number; text: string; rawi: string; grade: string; source: string }
/** Ibn Rajab's words as shamela.ws's page has them, with his book, its volume and page in print, and the page's link. */
export type IbnRajabWords = { text: string; author: string; book: string; volume: number | null; page: number; url: string }
export type Pending = {
  file: string
  sha256: string
  why: string
  /** «اقرأ القرآن في شهر… فاقرأه في سبع ولا تزد على ذلك» and «لا يفقه / لم يفقه من قرأ القرآن في أقل من ثلاث». */
  khatma: PendingQuote[]
  taahaduBukhari: number | null
  fortyTotal: number
  /** Hadith 41 («حتى يكون هواه تبعًا»), HadeethEnc 66535, and Ibn Rajab's words on its grade. */
  hadith41: { id: string; n: number; ibnRajab: IbnRajabWords | null }
  /** On reading more in the virtuous times, under the khatma's hadiths. */
  ibnRajab: IbnRajabWords | null
}
export const PENDING = data as Pending
