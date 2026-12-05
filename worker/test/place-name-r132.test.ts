import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Place } from '../../web/src/daily/location'
import { placeNameIn } from '../../web/src/v2/daily/place'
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

describe('the callers', () => {
  it('the picker saves the language with the name; the widget file, the sky scene and every place line use the lookup', () => {
    const place = src('web/src/v2/daily/place.tsx')
    expect(place).toMatch(/name: cityName\(r, lang\), nameLang: lang, source: 'city'/)
    expect(src('web/src/native/widget-data.ts')).toMatch(/placeNameIn\(place, lang\)/)
    expect(src('web/src/v2/home/sky/SkyTop.tsx')).toMatch(/usePlaceName\(place\)/)
    expect(src('web/src/v2/home/sky/SkyTop.tsx')).not.toMatch(/place\?\.name \?\?/)
  })
})
