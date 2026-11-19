// The Beautiful Names' explanation from IslamHouse books translated by people (add-on 0072-add177 §3د, tier 2), in the
// reader's language, from data/processed/names-books/web/<lang>.json (scripts/names/books-build.mjs; outside git, as
// every source's full text is, CLAUDE.md §7: present in the build where data/processed is). Each language is its own
// chunk, read when it is the reader's; a language with no book reads nothing. Pure, for the unit tests.
export type BookPara = { t: string } | { ayah: string } | { arabic: true }
export type NamesBooksFile = {
  books: { item: number; title: string; author: string[]; translator: string[]; publisher: string[]; url: string }[]
  sections: Record<string, { book: number; heading: string; paras: BookPara[] }>
  cards: Record<string, string[]>
}
export type CardBookSection = { id: string; heading: string; paras: BookPara[]; book: NamesBooksFile['books'][number] }

/** The book sections that explain a card, in the books' order, or [] (none, or Arabic). */
export function bookSectionsOf(file: NamesBooksFile | null | undefined, n: number): CardBookSection[] {
  if (!file) return []
  return (file.cards[String(n)] ?? []).flatMap((id) => {
    const s = file.sections[id]
    const book = s ? file.books[s.book] : undefined
    return s && book && s.paras.some((p) => 't' in p) ? [{ id, heading: s.heading, paras: s.paras, book }] : []
  })
}

/** «quran:55:29» → [55, 29], or null. */
export const ayahRefOf = (id: string): [number, number] | null => {
  const m = id.match(/^quran:(\d{1,3}):(\d{1,3})$/)
  return m ? [Number(m[1]), Number(m[2])] : null
}

const FILES = import.meta.glob<NamesBooksFile>('../../../../../data/processed/names-books/web/[a-z][a-z].json', { import: 'default' })
const LOADED = new Map<string, NamesBooksFile | null>()
export function loadNamesBooks(lang: string): Promise<NamesBooksFile | null> {
  if (LOADED.has(lang)) return Promise.resolve(LOADED.get(lang)!)
  const f = lang === 'ar' ? undefined : FILES[`../../../../../data/processed/names-books/web/${lang}.json`]
  if (!f) {
    LOADED.set(lang, null)
    return Promise.resolve(null)
  }
  return f().then(
    (v) => (LOADED.set(lang, v), v),
    () => null,
  )
}
export const peekNamesBooks = (lang: string) => LOADED.get(lang) ?? null
