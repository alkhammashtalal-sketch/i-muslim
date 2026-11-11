// Types for reader-lang.js (the lessons' ayat and hadiths in the reader's language, add-on 0072-add160 §أ6).
export type LangItem = { shown: string; src?: string; key?: string; version?: string | null; translator?: string; sha?: { text: string; footnotes?: string } }
/** web/src/lessons/langs/<code>.json (scripts/lessons/langs.mjs) */
export type LessonLangData = {
  lang: string
  ayat: Record<string, LangItem>
  hadith: Record<string, LangItem>
  count: { ayat: { human: number; en: number }; hadith: { human: number; en: number; ar: number }; parts: { en: number; ar: number } }
}
type Wait = { s: 'wait' } | { s: 'none' }
export type ReaderLang = {
  lang: string | null
  hasHadith(id: string): boolean
  hasAyah(id: string): boolean
  need(o: unknown): Promise<unknown> | null
  hadith(id: string): { s: 'ok'; text: string; version: string | null; url: string } | Wait
  ayah(id: string): { s: 'ok'; text: string; translator: string | null; version: string | null; key: string | null; footnotes: string | null } | Wait
}
export declare const FALLBACK: unique symbol
export declare function createReaderLang(o: {
  langData: LessonLangData | null
  fetchHadith: (id: string, lang: string) => Promise<unknown>
  fetchMeaning: (id: string, lang: string) => Promise<unknown>
}): ReaderLang
export declare const needBoth: (a: Promise<unknown> | null, b: Promise<unknown> | null) => Promise<unknown> | null
