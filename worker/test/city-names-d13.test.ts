import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-expect-error: a plain .mjs script
import { build, chooseNames, GEO_CODES, inScript, listId, OURS } from '../../scripts/daily/city-names.mjs'
// @ts-expect-error: a plain .mjs script
import { ARABIC } from '../../scripts/daily/city-names-ar.mjs'
import { searchCities, type CityRow } from '../../web/src/daily/location'
import { cityName, CITY_NAME_LANGS, loadCityNames, loadCities, nearestCity } from '../../web/src/v2/daily/place'
import type { Lang } from '../../shared/api'

// Decision 13 (relay/w1/0072-review-queue/decisions-1.3.md): the city names in the reader's language from GeoNames'
// alternate names (alternateNamesV2, CC BY 4.0, the same source as the list), for our cities and languages only; the
// name where it exists, else today's (Arabic's and English's unchanged).
const ROOT = path.resolve(import.meta.dirname, '../..')
const GEO = path.join(ROOT, 'web/public/geo')
const citiesBuf = fs.readFileSync(path.join(GEO, 'cities.json'))
const rows = JSON.parse(citiesBuf.toString('utf8')).rows as [string, string | 0, number, number, string, number][]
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
  it('the Arabic names of ours are in the list, each of its own row', () => {
    let n = 0
    for (const [country, names] of Object.entries(ARABIC as Record<string, Record<string, string>>))
      for (const [name, ar] of Object.entries(names)) {
        const mine = rows.filter((r) => r[0] === name && r[4] === country)
        expect(mine.map((r) => r[1]), `${name} ${country}`).toEqual(mine.map(() => ar))
        n += mine.length
      }
    expect(n).toBeGreaterThanOrEqual(3)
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
})
