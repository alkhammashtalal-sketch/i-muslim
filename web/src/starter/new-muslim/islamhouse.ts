// «المسلم الجديد» from IslamHouse in the reader's language (add-on 0072-add181 §4): IslamHouse's own pages for the new
// Muslim, opened on islamhouse.com, in every language IslamHouse has materials in. The two categories are IslamHouse's
// own, read from its category list in data/sources/islamhouse/en-cat-152181-books.html (fetched 3 November 2026):
// 179666 «Matters of New Muslim» and 49262 «How to Embrace Islam»; the language's materials from IslamHouse's API
// (shared/world-langs.json `islamhouse`, read 19 November 2026). Nothing of IslamHouse is copied into the app: a link,
// IslamHouse named (its written terms: the source named; sources-terms). The page shows the language's materials in the
// category, as IslamHouse's own URLs do: /<site language>/category/<id>/showall/<content language>/1/.
import { worldLang } from '../../../../shared/world-langs'

export const IH_CATEGORIES = [
  { id: 179666, key: 'ihMatters' },
  { id: 49262, key: 'ihEmbrace' },
] as const

/** The language whose IslamHouse pages the reader gets: their own where IslamHouse has materials in it, else the support
 *  language's, else none. */
export function ihLangFor(reader: string, support?: string): string | null {
  for (const c of [reader, support]) if (c && (worldLang(c)?.islamhouse ?? 0) > 0) return c
  return null
}

export const ihUrl = (lang: string, category: number) => `https://islamhouse.com/${lang}/category/${category}/showall/${lang}/1/`

export function islamHouseLinks(reader: string, support?: string): { key: (typeof IH_CATEGORIES)[number]['key']; href: string; lang: string }[] {
  const lang = ihLangFor(reader, support)
  return lang ? IH_CATEGORIES.map((c) => ({ key: c.key, href: ihUrl(lang, c.id), lang })) : []
}
