// The user's place for the daily screens (reply 0031-add10 §4): the browser's location on a tap only, or a city from
// the GeoNames list (public/geo/cities.json, CC BY 4.0, «© GeoNames» shown with the list). Kept on the device with
// web/src/daily/location.ts; never sent to our server (the mosques screen sends a ~1 km cell, nothing else).
import { useEffect, useMemo, useState } from 'react'
import type { Lang } from '../../../../shared/api'
import { Sheet } from '../../components/Sheet'
import { clearPendingPlace, locate, NAMES_EDITION, PLACE_EVENT, savedPlace, savePlace, searchCities, type CityRow, type Place } from '../../daily/location'
import { distanceM } from '../../daily/mosques'
import { useI18n } from '../../i18n'
import { TODAY } from './strings-today'

const EVENT = PLACE_EVENT

/** The saved place, kept in sync across the screens that use it. */
export function usePlace(): [Place | null, (p: Place) => void] {
  const [place, setPlace] = useState<Place | null>(() => savedPlace())
  useEffect(() => {
    const h = () => setPlace(savedPlace())
    window.addEventListener(EVENT, h)
    window.addEventListener('storage', h)
    return () => {
      window.removeEventListener(EVENT, h)
      window.removeEventListener('storage', h)
    }
  }, [])
  const update = (p: Place) => {
    savePlace(p)
    // the person chose a place: no «another city» question waits any more (add-on 0072-add174 §2)
    clearPendingPlace()
    setPlace(p)
    window.dispatchEvent(new Event(EVENT))
  }
  return [place, update]
}

type CityFile = { tz: string[]; rows: [string, string | 0, number, number, string, number, string?][] }
/** A row GeoNames puts at another city's place: its «King Faisal Military City», which is by Khamis Mushait, stands in Hafar
 *  al-Batin. It is that city in every language, so nobody takes its hours for their own (the coordinator, 25 December 2026). */
const STANDS_IN = { 'King Faisal Military City': 'Hafar Al-Batin' } as Record<string, string>
const standsIn = new Map<CityRow, CityRow>()
let cities: Promise<CityRow[]> | null = null
/** The city list, fetched from our own static file the first time it is needed. */
export function loadCities(): Promise<CityRow[]> {
  cities ??= fetch('/geo/cities.json')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r.json() as Promise<CityFile>
    })
    .then((f) => {
      const rows = f.rows.map((r): CityRow => [r[0], r[1] || null, r[2], r[3], r[4], f.tz[r[5]], 0, r[6]])
      for (const r of rows) {
        const at = r[4] === 'SA' && STANDS_IN[r[0]] && rows.find((o) => o[0] === STANDS_IN[r[0]] && o[4] === 'SA')
        if (!at) continue
        r[0] = at[0]
        r[1] = at[1]
        standsIn.set(r, at)
      }
      return rows
    })
  cities.catch(() => (cities = null))
  return cities
}

/** The languages with a file of city names in their own language (decision 13, decisions-1.3: GeoNames' alternate
 *  names, CC BY 4.0, scripts/daily/city-names.mjs → public/geo/names/<lang>.json). Arabic keeps the Arabic name of the
 *  list, English the list's own name. */
export const CITY_NAME_LANGS: readonly string[] = ['ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ru', 'zh', 'sw', 'ha', 'de', 'ps', 'uz', 'bs', 'so', 'am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az']
type NamesFile = { of: string; count: number; names: Record<string, string> }
const localNames = new Map<string, Map<CityRow, string>>()
const namesLoading = new Map<string, Promise<void>>()
/** The city names in a language, fetched with the list the first time they are needed (none for Arabic and English). */
export function loadCityNames(lang: Lang): Promise<void> {
  if (!CITY_NAME_LANGS.includes(lang)) return Promise.resolve()
  let p = namesLoading.get(lang)
  if (!p) {
    p = Promise.all([
      loadCities(),
      fetch(`/geo/names/${lang}.json`).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json() as Promise<NamesFile>
      }),
    ]).then(([rows, f]) => {
      // the indexes are the list's rows only when the file was built from this list
      if (f.count !== rows.length) return
      const m = new Map<CityRow, string>()
      for (const [i, n] of Object.entries(f.names)) if (rows[Number(i)]) m.set(rows[Number(i)], n)
      for (const [r, at] of standsIn) m.set(r, m.get(at) ?? at[0])
      localNames.set(lang, m)
    })
    p.catch(() => namesLoading.delete(lang))
    namesLoading.set(lang, p)
  }
  return p
}
/** The city's name in the reader's language where GeoNames has one (loadCityNames), else as before. */
export const localCityName = (r: CityRow, lang: Lang): string | undefined => localNames.get(lang)?.get(r)

/** What a reader may type for a city and never sees: al-Quds by the names Persian and Urdu had for it in the list until 25 December 2026
 *  (the coordinator, 26 December 2026 22:30, 7: accepted in the search, not shown). */
const ALSO_TYPED: Partial<Record<Lang, Readonly<Record<string, string>>>> = { fa: { Jerusalem: 'اورشلیم' }, ur: { Jerusalem: 'یروشلم' } }
/** The names a city is looked up by in a language, beside those of the list's row. */
export const typedNames = (r: CityRow, lang: Lang) => [localCityName(r, lang), ALSO_TYPED[lang]?.[r[0]]] as const

/** The city's name in the interface: the Arabic name GeoNames lists in the Arabic interface; in the other languages its
 *  name in that language where GeoNames has one (decision 13), else its own name. */
export const cityName = (r: CityRow, lang: Lang) => (lang === 'ar' && r[1] ? r[1] : (localCityName(r, lang) ?? r[0]))

/** What stands under a city's name in the picker: its Latin name where another is shown, and its country's code. Al-Quds has no
 *  code beside it (the coordinator's decision, 25 December 2026). */
export const underCity = (r: CityRow, lang: Lang): string =>
  [r[0] !== cityName(r, lang) && r[0], !/\bJerusalem$/.test(r[0]) && r[4]].filter(Boolean).join(' · ')

/** One entry for one city: rows of the list near each other that this language calls by one name are the first of them, the
 *  largest (al-Quds, its east and its west in Arabic; the coordinator, 25 December 2026). */
export const oneEntry = (found: CityRow[], lang: Lang): CityRow[] =>
  found.filter((r, i) => !found.slice(0, i).some((o) => cityName(o, lang) === cityName(r, lang) && distanceM({ lat: o[2], lng: o[3] }, { lat: r[2], lng: r[3] }) < 15_000))

/** The nearest listed city within 30 km of a position (to name a located place), or null; with a language, its names
 *  in that language are loaded first, so cityName gives them. */
export async function nearestCity(p: { lat: number; lng: number }, lang?: Lang): Promise<CityRow | null> {
  if (lang) await loadCityNames(lang).catch(() => undefined)
  const rows = await loadCities().catch(() => [] as CityRow[])
  let best: CityRow | null = null
  let bestD = 30_000
  for (const r of rows) {
    if (Math.abs(r[2] - p.lat) > 0.5 || Math.abs(r[3] - p.lng) > 0.5) continue
    const d = distanceM(p, { lat: r[2], lng: r[3] })
    if (d < bestD) (best = r), (bestD = d)
  }
  return best
}

/** A picked city's row in the list: the place keeps the row's own coordinates. */
const rowOf = (rows: CityRow[], p: Place) => rows.find((r) => r[2] === p.lat && r[3] === p.lng && (!p.country || r[4] === p.country)) ?? null

/** A city place whose coordinates are not quite its row's (saved by another build or a test with more decimals: «Taif» at
 *  21.2703, 40.4158 for the list's «Ta’if» at 21.27, 40.416 kept its Latin name in the Arabic interface; design-audit-1
 *  G1 #4): the nearest row of its country within `within` metres, else none. */
export function nearRow(rows: CityRow[], p: Place, within = 2000): CityRow | null {
  let best: CityRow | null = null
  let bestD = within
  for (const r of rows) {
    if ((p.country && r[4] !== p.country) || Math.abs(r[2] - p.lat) > 0.05 || Math.abs(r[3] - p.lng) > 0.05) continue
    const d = distanceM(p, { lat: r[2], lng: r[3] })
    if (d <= bestD) {
      best = r
      bestD = d
    }
  }
  return best
}

/** A saved name in Latin letters that the Arabic-script interface shows only once it is looked up (design-audit-1 G1 #4). */
const latinIn = (lang: Lang, name: string | undefined) => (lang === 'ar' || lang === 'ur') && !!name && /[A-Za-z]/.test(name)

/** A picked city's saved name stands: it was written in this language, and from its names as they are now. */
const named = (place: Place, lang: Lang) => place.source === 'city' && place.nameLang === lang && (place.nameEd ?? 1) >= (NAMES_EDITION[lang] ?? 1)

/** The place's name in a language (1.3.2 item 2.3, decision 443): a picked city's name was written in the language it was
 *  picked in («Riyadh» picked in English stayed Latin in the Chinese interface); here it is the list's name in this
 *  language where GeoNames has one (cityName), else the name it was saved with. A located place: its nearest city.
 *  `read`: the list came. A name found without it (the web with no network) is the old one: shown, never kept as this
 *  language's. */
export async function findName(place: Place, lang: Lang): Promise<{ name: string | null; read: boolean }> {
  if (named(place, lang)) return { name: place.name ?? null, read: true }
  if (place.source === 'city') {
    let read = true
    const missing = () => void (read = false)
    await loadCityNames(lang).catch(missing)
    // a city a little off its row's coordinates finds the row (design-audit-1 G1 #4), with VITE_POLISH_G1=on only
    if (import.meta.env.VITE_POLISH_G1 === 'on') {
      const rows = await loadCities().catch(() => (missing(), [] as CityRow[]))
      const near = rowOf(rows, place) ?? nearRow(rows, place)
      return { name: near ? cityName(near, lang) : (place.name ?? null), read }
    }
    const row = rowOf(await loadCities().catch(() => (missing(), [] as CityRow[])), place)
    return { name: row ? cityName(row, lang) : (place.name ?? null), read }
  }
  const r = await nearestCity(place, lang).catch(() => null)
  return { name: r ? cityName(r, lang) : null, read: true }
}
export const placeNameIn = async (place: Place, lang: Lang): Promise<string | null> => (await findName(place, lang)).name

/** The place's name for the interface: the chosen city in the interface language, or for a located place the nearest city
 *  if any. A picked city's name found again in a new language is kept with the place (savePlace, no event: the place is
 *  the same), so the list is not fetched again on the next start. */
export function usePlaceName(place: Place | null): string | null {
  const { lang } = useI18n()
  const [found, setFound] = useState<{ of: Place; lang: Lang; name: string | null } | null>(null)
  useEffect(() => {
    let alive = true
    if (place && !named(place, lang))
      void findName(place, lang).then(({ name, read }) => {
        if (!alive) return
        setFound({ of: place, lang, name })
        const now = savedPlace()
        if (place.source === 'city' && name && read && now && now.source === 'city' && now.lat === place.lat && now.lng === place.lng) savePlace({ ...now, name, nameLang: lang, nameEd: NAMES_EDITION[lang] })
      })
    return () => {
      alive = false
    }
  }, [place, lang])
  if (!place) return null
  if (found && found.of === place && found.lang === lang) return found.name
  if (import.meta.env.VITE_POLISH_G1 === 'on' && place.source === 'city' && place.nameLang !== lang && latinIn(lang, place.name)) return null
  return place.source === 'city' ? (place.name ?? null) : null
}

/** «حدّد مكانك»: the browser's location (on this tap only) or a city from the list. */
export function PlaceSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (p: Place) => void }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<CityRow[] | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    let alive = true
    Promise.all([loadCities(), loadCityNames(lang).catch(() => undefined)])
      .then(([r]) => alive && setRows(r))
      .catch(() => alive && setRows([]))
    return () => {
      alive = false
    }
  }, [open, lang])

  // searched by its name in the reader's language too (decision 13)
  const found = useMemo(() => (rows && q.trim() ? oneEntry(searchCities(rows, q, 30, (r) => typedNames(r, lang)), lang) : []), [rows, q, lang])

  const useMine = async () => {
    setBusy(true)
    setMsg(s.locating)
    try {
      const p = await locate()
      setMsg(null)
      onPick(p)
    } catch (e) {
      setMsg((e as Error).message === 'denied' ? s.denied : s.unavailable)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={s.placeTitle}>
      <div className="dt-place">
        <button type="button" className="dt-btn dt-btn-primary" onClick={useMine} disabled={busy}>
          <PinIcon />
          {s.useMyLocation}
        </button>
        {msg && (
          <p className="dt-note" role="status">
            {msg}
          </p>
        )}
        <label className="dt-search">
          <span className="sr-only">{s.searchCity}</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={s.searchCity} autoComplete="off" />
        </label>
        {rows === null && q.trim() && <p className="dt-note">{s.citiesLoading}</p>}
        {rows && q.trim() && found.length === 0 && <p className="dt-note">{s.noCity}</p>}
        {found.length > 0 && (
          <ul className="dt-city-list">
            {found.map((r) => (
              <li key={`${r[0]}|${r[2]}|${r[3]}`}>
                <button type="button" onClick={() => onPick({ lat: r[2], lng: r[3], timeZone: r[5], name: cityName(r, lang), nameLang: lang, nameEd: NAMES_EDITION[lang], source: 'city', country: r[4] })}>
                  <span className="dt-city-name">{cityName(r, lang)}</span>
                  {underCity(r, lang) && (
                    <span className="dt-city-sub" dir="ltr">
                      {underCity(r, lang)}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="dt-attrib">
          <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer" dir="ltr">
            {s.geonames}
          </a>
        </p>
      </div>
    </Sheet>
  )
}

export const PinIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.4" />
  </svg>
)
