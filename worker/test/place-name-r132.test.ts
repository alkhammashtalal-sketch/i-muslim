import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { NAMES_EDITION, searchCities, type Place } from '../../web/src/daily/location'
import { cityName, findName, loadCities, localCityName, oneEntry, placeNameIn, typedNames, underCity } from '../../web/src/v2/daily/place'
import type { Lang } from '../../shared/api'

// 1.3.2 item 2.3 (decision 443; rescued by add-on 0072-add287 §1 from r132-ui 3fd3bfb64): a city picked in one language
// kept that language's name («Riyadh» in the Chinese interface). Now the name is looked up again in the interface
// language from the list's own GeoNames names (decision 13), and a place saved in this language keeps its name.
const GEO = path.resolve(import.meta.dirname, '../../web/public/geo')
const src = (f: string) => fs.readFileSync(path.resolve(import.meta.dirname, '../..', f), 'utf8')

describe('placeNameIn', () => {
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
  const riyadh: Place = { lat: 24.688, lng: 46.722, timeZone: 'Asia/Riyadh', name: 'Riyadh', nameLang: 'en', source: 'city', country: 'SA' }

  it('a city picked in English is named again in each other interface', async () => {
    expect(await placeNameIn(riyadh, 'zh' as Lang)).toBe('利雅德')
    expect(await placeNameIn(riyadh, 'ja' as Lang)).toBe('リヤド')
    expect(await placeNameIn(riyadh, 'ru' as Lang)).toBe('Эр-Рияд')
    expect(await placeNameIn(riyadh, 'hi' as Lang)).toBe('रियाद')
    expect(await placeNameIn(riyadh, 'ar' as Lang)).toBe('الرياض')
  })
  it('in the language it was saved in, the saved name as it is (no lookup)', async () => {
    const before = vi.mocked(globalThis.fetch).mock.calls.length
    expect(await placeNameIn({ ...riyadh, name: 'Mon Riyad' }, 'en' as Lang)).toBe('Mon Riyad')
    expect(vi.mocked(globalThis.fetch).mock.calls.length).toBe(before)
  })
  it('a place saved before nameLang (no language) is named again too', async () => {
    const { nameLang: _, ...old } = riyadh
    expect(await placeNameIn(old, 'zh' as Lang)).toBe('利雅德')
  })
  it('a city not in the list keeps the name it was saved with; a language with no GeoNames name keeps the list name', async () => {
    expect(await placeNameIn({ ...riyadh, lat: 1, lng: 2 }, 'zh' as Lang)).toBe('Riyadh')
    expect(await placeNameIn(riyadh, 'en' as Lang)).toBe('Riyadh')
  })
  it('a located place: its nearest city in the language, or null', async () => {
    expect(await placeNameIn({ lat: 24.69, lng: 46.72, timeZone: 'Asia/Riyadh', source: 'gps' }, 'ja' as Lang)).toBe('リヤド')
    expect(await placeNameIn({ lat: 0, lng: -30, timeZone: 'UTC', source: 'gps' }, 'ja' as Lang)).toBeNull()
  })
})

// The coordinator, 25 December 2026: «اسم المدينة: «القدس» وحدها… وإن صار الاسمان متطابقين فمدخل واحد في القائمة».
describe('al-Quds', () => {
  const real = globalThis.fetch
  const served = async (u: string | URL | Request) => {
    const p = String(u)
    const f = p === '/geo/cities.json' ? path.join(GEO, 'cities.json') : p.startsWith('/geo/names/') ? path.join(GEO, 'names', path.basename(p)) : null
    return f && fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response('not found', { status: 404 })
  }
  beforeAll(() => void (globalThis.fetch = vi.fn(served) as typeof fetch))
  afterAll(() => void (globalThis.fetch = real))
  const quds: Place = { lat: 31.769, lng: 35.216, timeZone: 'Asia/Jerusalem', source: 'city', country: 'IL' }
  const east: Place = { lat: 31.783, lng: 35.234, timeZone: 'Asia/Hebron', source: 'city', country: 'PS' }

  it('one name in Arabic, picked or located, and one entry in the list; its three rows by their own names elsewhere', async () => {
    const rows = await loadCities()
    const find = (q: string, lang: Lang) => oneEntry(searchCities(rows, q, 30, (r) => localCityName(r, lang)), lang).map((r) => cityName(r, lang))
    expect(find('القدس', 'ar')).toEqual(['القدس'])
    expect(find('jerusalem', 'ar')).toEqual(['القدس'])
    expect(find('east jeru', 'ar')).toEqual(['القدس'])
    expect(find('jerusalem', 'en')).toEqual(['Jerusalem'])
    expect(find('east jeru', 'en')).toEqual(['East Jerusalem'])
    for (const p of [quds, east]) expect(await placeNameIn(p, 'ar')).toBe('القدس')
    expect(await placeNameIn({ lat: 31.7781, lng: 35.2354, timeZone: 'Asia/Jerusalem', source: 'gps' }, 'ar')).toBe('القدس')
    expect(JSON.stringify(rows)).not.toContain('أورسالم')
  })
  it('in Persian, Urdu and Kurdish the word their readers use, and not the source’s other one; a place saved with that is named again', async () => {
    const rows = await loadCities()
    for (const [lang, name, was] of [['fa', 'قدس', 'اورشلیم'], ['ur', 'القدس', 'یروشلم'], ['ku', 'قودس', 'ئورشەلیم']] as const) {
      expect(await placeNameIn(quds, lang as Lang), lang).toBe(name)
      expect(searchCities(rows, name, 30, (r) => localCityName(r, lang as Lang)).map((r) => r[0]), lang).toContain('Jerusalem')
      expect(await findName({ ...quds, name: was, nameLang: lang }, lang as Lang), lang).toEqual({ name, read: true })
      expect(fs.readFileSync(path.join(GEO, 'names', `${lang}.json`), 'utf8'), lang).not.toContain(was)
    }
    expect(await placeNameIn(east, 'ur' as Lang)).toBe('مشرقی القدس')
  })
  it('the names Persian and Urdu readers may still type find it, under the name that is shown, and no other city', async () => {
    const rows = await loadCities()
    for (const [lang, typed, shown] of [['fa', 'اورشلیم', 'قدس'], ['ur', 'یروشلم', 'القدس']] as const) {
      await placeNameIn(quds, lang as Lang) // its names are in
      const found = oneEntry(searchCities(rows, typed, 30, (r) => typedNames(r, lang as Lang)), lang as Lang)
      expect(found.map((r) => cityName(r, lang as Lang)), lang).toEqual([shown])
      expect(underCity(found[0], lang as Lang), lang).toBe('Jerusalem')
    }
    // in no other language, and by no other row
    expect(searchCities(rows, 'یروشلم', 30, (r) => typedNames(r, 'fa' as Lang))).toEqual([])
    expect(searchCities(rows, 'یروشلم', 30, (r) => typedNames(r, 'ar'))).toEqual([])
  })
  it('two cities of one name far from each other stay two entries', async () => {
    const rows = await loadCities()
    const all = searchCities(rows, 'tripoli', 30).filter((r) => r[0] === 'Tripoli')
    expect(all.length).toBe(2)
    expect(oneEntry(all, 'en').length).toBe(2)
  })
  it('who saved the city with an earlier name has it named again, once; the times’ place itself is not touched', async () => {
    for (const [p, was] of [[quds, 'أورسالم'], [east, 'القدس الشرقية']] as const) {
      expect(await findName({ ...p, name: was, nameLang: 'ar' }, 'ar')).toEqual({ name: 'القدس', read: true })
      // the name kept with its edition is not asked for again
      const before = vi.mocked(globalThis.fetch).mock.calls.length
      expect(await findName({ ...p, name: 'كما حُفظ', nameLang: 'ar', nameEd: NAMES_EDITION.ar }, 'ar')).toEqual({ name: 'كما حُفظ', read: true })
      expect(vi.mocked(globalThis.fetch).mock.calls.length).toBe(before)
    }
    // the other languages' names are as they were: nothing is asked of who reads in them
    expect(await findName({ ...quds, name: 'Mon Jérusalem', nameLang: 'fr' }, 'fr' as Lang)).toEqual({ name: 'Mon Jérusalem', read: true })
  })
  it('a list that does not come (the web with no network): the old name is shown and not kept as this language’s', async () => {
    vi.resetModules()
    const again = await import('../../web/src/v2/daily/place')
    globalThis.fetch = vi.fn(async () => Promise.reject(new TypeError('offline'))) as typeof fetch
    expect(await again.findName({ ...quds, name: 'Jerusalem', nameLang: 'en' }, 'ar')).toEqual({ name: 'Jerusalem', read: false })
    // the list alone came, not the language's names: the same
    globalThis.fetch = vi.fn(async (u: string | URL | Request) => (String(u) === '/geo/cities.json' ? served(u) : Promise.reject(new TypeError('offline')))) as typeof fetch
    expect(await again.findName({ ...quds, name: 'القدس', nameLang: 'ar', nameEd: 2 }, 'tr' as Lang)).toEqual({ name: 'Jerusalem', read: false })
    const source = src('web/src/v2/daily/place.tsx')
    expect(source).toMatch(/&& name && read && now && [^\n]* savePlace\(\{ \.\.\.now, name, nameLang: lang, nameEd: NAMES_EDITION\[lang\] \}\)/)
  })
})

describe('the callers', () => {
  it('the picker saves the language with the name; the widget file, the sky scene and every place line use the lookup', () => {
    const place = src('web/src/v2/daily/place.tsx')
    expect(place).toMatch(/name: cityName\(r, lang\), nameLang: lang, nameEd: NAMES_EDITION\[lang\], source: 'city'/)
    expect(src('web/src/native/widget-data.ts')).toMatch(/placeNameIn\(place, lang\)/)
    expect(src('web/src/v2/home/sky/SkyTop.tsx')).toMatch(/usePlaceName\(place\)/)
    expect(src('web/src/v2/home/sky/SkyTop.tsx')).not.toMatch(/place\?\.name \?\?/)
  })
})
