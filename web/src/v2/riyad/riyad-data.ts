// The book's files (./riyad-model.ts), each its own chunk read when the book opens: the Arabic, and the reader's
// language's translated book (with the English one where it has none). Built outside git, so a checkout with no
// data/processed has none: the screen then says the book is not in this build.
import { useEffect, useState } from 'react'
import type { RiyadArabic, RiyadLang } from './riyad-model'

const FILES = import.meta.glob<RiyadArabic | RiyadLang>('../../../../data/processed/riyad-book/riyad-book-*.json', { import: 'default' })
const key = (lang: string) => `../../../../data/processed/riyad-book/riyad-book-${lang}.json`
const cache = new Map<string, Promise<unknown>>()

/** A language's file, or null where the build has none. */
export function loadRiyad<T extends RiyadArabic | RiyadLang>(lang: string): Promise<T | null> {
  const f = FILES[key(lang)]
  if (!f) return Promise.resolve(null)
  let p = cache.get(lang)
  if (!p) {
    p = f().catch(() => null)
    cache.set(lang, p)
  }
  return p as Promise<T | null>
}

/** The languages the build has a translated book in. */
export const riyadLangs = () =>
  Object.keys(FILES)
    .map((k) => k.match(/riyad-book-([a-z]{2,3})\.json$/)?.[1])
    .filter((x): x is string => !!x && x !== 'ar')

export type RiyadFiles = { ar: RiyadArabic | null; own: RiyadLang | null; en: RiyadLang | null; ready: boolean }

/** The Arabic book and the content language's (and English's) translation, once read. */
export function useRiyad(content: string): RiyadFiles {
  const [got, setGot] = useState<RiyadFiles & { lang: string }>({ lang: '', ar: null, own: null, en: null, ready: false })
  useEffect(() => {
    let alive = true
    Promise.all([
      loadRiyad<RiyadArabic>('ar'),
      content === 'ar' ? Promise.resolve(null) : loadRiyad<RiyadLang>(content),
      content === 'ar' ? Promise.resolve(null) : loadRiyad<RiyadLang>('en'),
    ]).then(([ar, own, en]) => alive && setGot({ lang: content, ar, own, en, ready: true }))
    return () => {
      alive = false
    }
  }, [content])
  return got.lang === content ? got : { ar: null, own: null, en: null, ready: false }
}
