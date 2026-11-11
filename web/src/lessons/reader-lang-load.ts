// The reader's language's file of the lessons' ayat and hadiths (add-on 0072-add160 §أ6; ./reader-lang.js), loaded
// with the lesson's own words (./tr.ts), one language's file at a time: each is its own lazy chunk (named lesson-* by
// web/vite.config.ts, so it is not in the first visit's precache and is kept once opened).
import type { LessonLangData } from './reader-lang'

const FILES = import.meta.glob<LessonLangData>('./langs/[a-z][a-z].json', { import: 'default' })

/** The language's file, or null (Arabic and English, which the lessons show as reviewed, or no file). */
export async function loadReaderLang(lang: string): Promise<LessonLangData | null> {
  if (lang === 'ar' || lang === 'en') return null
  const f = FILES[`./langs/${lang}.json`]
  if (!f) return null
  try {
    const d = await f()
    return d && d.lang === lang ? d : null
  } catch {
    return null
  }
}
