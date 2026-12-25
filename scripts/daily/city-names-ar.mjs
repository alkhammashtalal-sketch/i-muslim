// The Arabic names of the city list that GeoNames' own column has not right. The list takes the first name in Arabic letters of
// GeoNames' cities15000 (geonames-build.mjs), a column that says no language: it gave Dubai in Urdu, Alexandria in Kurdish and
// London in Uyghur, and left Unaizah and Hafar al-Batin in Latin letters. Every name was read again on 25 December 2026, and
// those that change are in city-names-ar.tsv, one a row of the list (the coordinator's decision of that day):
//   row      the row in web/public/geo/cities.json, with its name and country beside it (cities-web.mjs refuses another's)
//   arabic   the name shown, or «—» where the source has no Arabic one: shown in Latin letters, as thousands of the list are
//   from     geonames  the name GeoNames labels Arabic (alternateNamesV2, CC BY 4.0), its preferred first
//            letters   a name there labelled with a language that spells it as Arabic does, in Arabic's own letters
//            known     GeoNames has none, or a mistaken one: the name Arabic readers know the city by, written here
//            review    put right as the table was read
//   also     the name the app showed before, where a reader may still look for it («استانبول»): it is searched, never shown
// al-Quds is one city with one name («القدس» وحدها); its three rows are one entry in the app (web/src/v2/daily/place.tsx).
import fs from 'node:fs'
import path from 'node:path'

const TABLE = path.join(import.meta.dirname, 'city-names-ar.tsv')

/** Only Arabic's own letters, a space and a hyphen, and the one mark that tells «عمّان» from «عُمان». */
const LETTERS = /^[ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىي -]+$/
export const isArabic = (name) => LETTERS.test(name === 'عمّان' ? 'عمان' : name)

/** The table: row → { name, country, arabic (null: Latin letters), from, also }. */
export function arabicNames(tsv = fs.readFileSync(TABLE, 'utf8')) {
  const of = new Map()
  for (const line of tsv.split('\n').slice(1)) {
    if (!line) continue
    const [row, name, country, arabic, from, also] = line.split('\t')
    of.set(Number(row), { name, country, arabic: arabic === '—' ? null : arabic, from, also: also || null })
  }
  return of
}

/** Lays the table over the list's rows ([name, Arabic, lat, lng, country, …], in the list's order). Gives each row's name to be
 *  searched beside the one shown, or null. Fails on a row that is not the table's, and on a name with a letter Arabic has not. */
export function layArabic(rows, table = arabicNames()) {
  for (const [i, t] of table) {
    if (rows[i]?.[0] !== t.name || rows[i][4] !== t.country) throw new Error(`city-names-ar.tsv: row ${i} is ${rows[i]?.[0]} (${rows[i]?.[4]}), not ${t.name} (${t.country})`)
    rows[i][1] = t.arabic
  }
  const odd = rows.map((r, i) => [i, r[0], r[1]]).filter(([, , ar]) => ar && !isArabic(ar))
  if (odd.length) throw new Error(`names with letters Arabic has not: ${odd.slice(0, 10).map((o) => o.join(' ')).join('; ')} (${odd.length}); write them in city-names-ar.tsv`)
  return rows.map((_, i) => table.get(i)?.also ?? null)
}
