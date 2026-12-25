import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-expect-error: a plain .mjs script
import { build, chooseNames, GEO_CODES, inScript, listId, OURS } from '../../scripts/daily/city-names.mjs'
// @ts-expect-error: a plain .mjs script
import { arabicNames, isArabic, layArabic } from '../../scripts/daily/city-names-ar.mjs'
import { searchCities, type CityRow } from '../../web/src/daily/location'
import { cityName, CITY_NAME_LANGS, loadCityNames, loadCities, localCityName, nearestCity, oneEntry, placeNameIn, underCity } from '../../web/src/v2/daily/place'
import type { Lang } from '../../shared/api'

// Decision 13 (relay/w1/0072-review-queue/decisions-1.3.md): the city names in the reader's language from GeoNames'
// alternate names (alternateNamesV2, CC BY 4.0, the same source as the list), for our cities and languages only; the
// name where it exists, else today's (Arabic's and English's unchanged).
const ROOT = path.resolve(import.meta.dirname, '../..')
const GEO = path.join(ROOT, 'web/public/geo')
const citiesBuf = fs.readFileSync(path.join(GEO, 'cities.json'))
const rows = JSON.parse(citiesBuf.toString('utf8')).rows as [string, string | 0, number, number, string, number, string?][]
const of = listId(rows) as string
type NamesFile = { of: string; count: number; names: Record<string, string> }
const file = (l: string) => JSON.parse(fs.readFileSync(path.join(GEO, 'names', `${l}.json`), 'utf8')) as NamesFile

describe('the files', () => {
  it('one per language the app names, never Arabic or English', () => {
    const files = fs.readdirSync(path.join(GEO, 'names')).map((f) => f.replace(/\.json$/, '')).sort()
    expect(files).toEqual([...CITY_NAME_LANGS].sort())
    expect(files).toEqual(Object.keys(GEO_CODES).sort())
    expect(files).not.toContain('ar')
    expect(files).not.toContain('en')
  })
  // The coordinator, 25 December 2026 (15:19, item 17): a third of the list's Arabic names were not Arabic (Dubai in Urdu,
  // Alexandria in Kurdish, London in Uyghur). Every name in Arabic's own letters, and ten cities by name, so it cannot return.
  it('every Arabic name in Arabic\'s own letters alone, a space and a hyphen: no Persian, Urdu, Kurdish or Uyghur letter', () => {
    const odd = rows.map((r, i) => `${i} ${r[0]} ${r[1]}`).filter((_, i) => rows[i][1] && !/^[ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىي -]+$/.test(String(rows[i][1]).replace('عمّان', 'عمان')))
    expect(odd).toEqual([])
    for (const ch of 'پچژگکیەێۆڵۋېںٹڈڑےہھ') {
      expect(rows.filter((r) => String(r[1]).includes(ch)).map((r) => r[0]), ch).toEqual([])
      expect(isArabic(`لند${ch}ن`), ch).toBe(false)
    }
    // the name a city is also searched by, in the same letters
    expect(rows.filter((r) => r[6] !== undefined && !isArabic(r[6])).map((r) => r[6])).toEqual([])
    // and the script that builds the list refuses such a name
    expect(() => layArabic([['London', 'لأندأن', 51.5, -0.1, 'GB'], ['Dubai', 'دبئی', 25.2, 55.2, 'AE']], new Map())).toThrow('دبئی')
  })
  it.each([
    ['Makkah', 'SA', 'مكة المكرمة'],
    ['Madinah', 'SA', 'المدينة المنورة'],
    ['Dubai', 'AE', 'دبي'],
    ['Alexandria', 'EG', 'الإسكندرية'],
    ['Damascus', 'SY', 'دمشق'],
    ['Amman', 'JO', 'عمّان'],
    ['London', 'GB', 'لندن'],
    ['Istanbul', 'TR', 'إسطنبول'],
    ['Hafar Al-Batin', 'SA', 'حفر الباطن'],
    ['Unaizah', 'SA', 'عنيزة'],
    ['Eilat', 'IL', 'إيلات'],
  ])('%s (%s) is «%s»', (name, country, ar) => {
    expect(rows.filter((r) => r[0] === name && r[4] === country).map((r) => r[1])).toEqual([ar])
  })
  it('the names read again on 25 December 2026 are the list\'s, each of its own row; a table of another list is refused', () => {
    const table = arabicNames() as Map<number, { name: string; country: string; arabic: string | null; from: string; also: string | null }>
    expect(table.size).toBe(2534)
    for (const [i, t] of table) expect([rows[i][0], rows[i][4], rows[i][1] || null, rows[i][6] ?? null], String(i)).toEqual([t.name, t.country, t.arabic, t.also])
    expect(new Set([...table.values()].map((t) => t.from))).toEqual(new Set(['geonames', 'letters', 'known', 'review', 'none']))
    expect([...table.values()].filter((t) => (t.arabic === null) !== (t.from === 'none'))).toEqual([])
    expect(() => layArabic(rows.slice(1).map((r) => [...r]))).toThrow('city-names-ar.tsv: row')
  })
  // The third independent review (25 December 2026): Brookline in Massachusetts stood under Brooklyn's name, Meriden under Meridian's,
  // and two Saudi towns 794 km apart were both «تربة»: another city's hours, picked by its name.
  it('no Arabic name is that of two cities of one country, but of one city listed twice', () => {
    const fold = (n: string) => n.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()
    const rad = Math.PI / 180
    const km = (a: (typeof rows)[number], b: (typeof rows)[number]) => 12742 * Math.asin(Math.sqrt(Math.sin(((b[2] - a[2]) * rad) / 2) ** 2 + Math.cos(a[2] * rad) * Math.cos(b[2] * rad) * Math.sin(((b[3] - a[3]) * rad) / 2) ** 2))
    const seen = new Map<string, (typeof rows)[number]>()
    const two: string[] = []
    for (const r of rows) {
      if (!r[1]) continue
      const first = seen.get(`${r[4]} ${r[1]}`)
      if (!first) seen.set(`${r[4]} ${r[1]}`, r)
      else if (fold(first[0]) !== fold(r[0]) && km(first, r) > 25) two.push(`${r[1]}: ${first[0]} and ${r[0]} (${r[4]}), ${Math.round(km(first, r))} km`)
    }
    expect(two).toEqual([])
  })
  it.each([
    ['Brooklyn', 'US', 'بروكلين'],
    ['Brookline', 'US', 'بروكلاين'],
    ['Meridian', 'US', 'ميريديان'],
    ['Meriden', 'US', 'ميريدن'],
    ['Turabah', 'SA', 'تربة'],
    ['Turubah', 'SA', 'تربة حائل'],
    // other words altogether in the source, or the city's name in another age: found by it still, where it was right
    ['Cascavel', 'BR', 'كاسكافيل'],
    ['Palma', 'ES', 'بالما', 'ميورقة'],
    ['Shkodër', 'AL', 'شكودر', 'سكوتاري'],
  ])('%s (%s) is «%s»', (name, country, ar, also?: string) => {
    expect(rows.filter((r) => r[0] === name && r[4] === country).map((r) => [r[1], r[6]])).toContainEqual([ar, also])
  })
  it('each built from this list (its rows and count), its names in the language\'s letters and not the list\'s own', () => {
    for (const l of CITY_NAME_LANGS) {
      const f = file(l)
      expect(f.of, l).toBe(of)
      expect(f.count, l).toBe(rows.length)
      for (const [i, n] of Object.entries(f.names)) {
        expect(rows[Number(i)], `${l} ${i}`).toBeTruthy()
        expect(inScript(n, l), `${l} ${i} «${n}»`).toBe(true)
        expect(n, `${l} ${i}`).not.toBe(rows[Number(i)][0])
      }
    }
  })
  it.skipIf(!fs.existsSync(OURS))('equal to a rebuild from the staged GeoNames rows (data/raw/staging-1.3, outside git)', () => {
    const { files, unmatched } = build()
    expect(unmatched).toBe(0)
    for (const l of CITY_NAME_LANGS) expect(files[l], l).toEqual(file(l))
  })
})

describe('the rule', () => {
  // alternateNameId, geonameid, isolanguage, alternate name, isPreferredName, isShortName, isColloquial, isHistoric, from, to
  const row = (alt: number, id: number, code: string, name: string, pref = '', short = '', colloq = '', hist = '', to = '') => [alt, id, code, name, pref, short, colloq, hist, '', to].join('\t')
  it('never historic, colloquial or ended; preferred, then short, then the first listed', () => {
    const best = chooseNames(
      [
        row(1, 7, 'fr', 'Ancien', '1', '', '', '1'),
        row(2, 7, 'fr', 'Familier', '1', '', '1'),
        row(3, 7, 'fr', 'Fini', '1', '', '', '', '1990'),
        row(4, 7, 'fr', 'Premier'),
        row(5, 7, 'fr', 'Court', '', '1'),
        row(6, 7, 'fr', 'Préféré', '1'),
        row(8, 9, 'fr', 'Premier'),
        row(9, 9, 'fr', 'Second'),
        row(10, 11, 'fr', 'Court', '', '1'),
        row(11, 11, 'fr', 'Long'),
      ].join('\n'),
    ) as Map<string, { name: string }>
    expect(best.get('7|fr')?.name).toBe('Préféré')
    expect(best.get('9|fr')?.name).toBe('Premier')
    expect(best.get('11|fr')?.name).toBe('Court')
  })
  it('the language\'s own letters only, and its own code before a fallback one', () => {
    const best = chooseNames(
      [row(1, 7, 'ru', 'Riyadh', '1'), row(2, 7, 'ru', 'Эр-Рияд'), row(3, 8, 'zh', '利雅得', '1'), row(4, 8, 'zh-Hans', '利雅德'), row(5, 9, 'uz', 'Riyod', '1'), row(6, 10, 'ckb', 'ڕیاز')].join('\n'),
    ) as Map<string, { name: string }>
    expect(best.get('7|ru')?.name).toBe('Эр-Рияд')
    expect(best.get('8|zh')?.name).toBe('利雅德')
    expect(best.has('9|uz')).toBe(false) // Uzbek here is Cyrillic
    expect(best.get('10|ku')?.name).toBe('ڕیاز')
  })
})

describe('in the app', () => {
  const real = globalThis.fetch
  beforeAll(() => {
    globalThis.fetch = vi.fn(async (u: string | URL | Request) => {
      const p = String(u)
      const f = p === '/geo/cities.json' ? path.join(GEO, 'cities.json') : p.startsWith('/geo/names/') ? path.join(GEO, 'names', path.basename(p)) : null
      return f && fs.existsSync(f) ? new Response(fs.readFileSync(f), { headers: { 'content-type': 'application/json' } }) : new Response('not found', { status: 404 })
    }) as typeof fetch
  })
  afterAll(() => {
    globalThis.fetch = real
  })
  it('the name in the reader\'s language where it exists, else today\'s; Arabic and English as before', async () => {
    const list = await loadCities()
    const riyadh = list.find((r) => r[0] === 'Riyadh' && r[4] === 'SA')!
    expect(cityName(riyadh, 'ar')).toBe('الرياض')
    expect(cityName(riyadh, 'en')).toBe('Riyadh')
    expect(cityName(riyadh, 'ru')).toBe('Riyadh') // not loaded yet: today's
    await loadCityNames('ru')
    expect(cityName(riyadh, 'ru')).toBe('Эр-Рияд')
    await loadCityNames('uz')
    expect(cityName(riyadh, 'uz')).toBe('Riyadh') // no Cyrillic Uzbek name in GeoNames: today's
  })
  it('the located place is named in the reader\'s language, and the list is searched by that name too', async () => {
    const near = await nearestCity({ lat: 24.69, lng: 46.72 }, 'ja' as Lang)
    expect(near && cityName(near, 'ja')).toBe('リヤド')
    const list = (await loadCities()) as CityRow[]
    await loadCityNames('fr')
    const { localCityName } = await import('../../web/src/v2/daily/place')
    expect(searchCities(list, 'Pékin', 5, (r) => localCityName(r, 'fr')).map((r) => r[0])).toContain('Beijing')
    expect(searchCities(list, 'Pékin', 5)).toEqual([])
  })
  it('a city is found by the Arabic name it had before, and shown by the one it has', async () => {
    const list = await loadCities()
    const find = (q: string) => oneEntry(searchCities(list, q, 30), 'ar').map((r) => cityName(r, 'ar'))
    expect(find('استانبول')).toEqual(['إسطنبول'])
    expect(find('اسطنبول')).toEqual(['إسطنبول'])
    expect(find('شيكاجو')).toContain('شيكاغو')
    expect(find('بمبئي')).toEqual(['مومباي'])
    expect(find('القدس الشرقية')).toEqual(['القدس'])
    // a name that was another city's is not kept: «موسكو» stood for Mesquite, in Texas
    expect(find('موسكو')).toEqual(['موسكو'])
    expect(find('جحفية')).toEqual([])
  })
  it('under a city\'s name its Latin one and its country\'s code; beside al-Quds no code, in any language', async () => {
    const list = await loadCities()
    const of = (name: string) => list.find((r) => r[0] === name)!
    expect(underCity(of('Riyadh'), 'ar')).toBe('Riyadh · SA')
    expect(underCity(of('Riyadh'), 'en')).toBe('SA')
    for (const lang of ['ar', 'en', ...CITY_NAME_LANGS] as Lang[]) {
      await loadCityNames(lang)
      for (const name of ['Jerusalem', 'East Jerusalem', 'West Jerusalem']) expect(underCity(of(name), lang), `${lang} ${name}`).toBe(cityName(of(name), lang) === name ? '' : name)
    }
  })
  it('GeoNames\' «King Faisal Military City» stands in Hafar al-Batin: it is that city in every language, and is not found by its own name', async () => {
    const list = await loadCities()
    for (const lang of ['ar', 'en', ...CITY_NAME_LANGS] as Lang[]) {
      await loadCityNames(lang)
      const find = (q: string) => oneEntry(searchCities(list, q, 30, (r) => localCityName(r, lang)), lang)
      expect(find('king faisal'), lang).toEqual([])
      const [hafar, ...more] = find('hafar al')
      expect(more, lang).toEqual([])
      // who stands there, or picked it before, reads the city whose hours they are given
      const near = await nearestCity({ lat: 28.45, lng: 45.967 }, lang)
      expect(cityName(near!, lang), lang).toBe(cityName(hafar, lang))
      expect(await placeNameIn({ lat: 28.45, lng: 45.967, timeZone: 'Asia/Riyadh', source: 'city', country: 'SA', name: 'King Faisal Military City', nameLang: 'xx' }, lang), lang).toBe(cityName(hafar, lang))
    }
    expect(cityName((await nearestCity({ lat: 28.45, lng: 45.967 }, 'ar'))!, 'ar')).toBe('حفر الباطن')
  })
})
