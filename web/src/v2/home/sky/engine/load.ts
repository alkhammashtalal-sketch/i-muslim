// «سماء» options: the sky's files (web/public/sky/), fetched only when an option is chosen (improvement 7). In the
// native apps they are inside the app; on the web each file, once fetched, is kept in the browser's Cache Storage
// («muslim-sky-v1») and read from there first, so the chosen sky works offline.
import type { ReteCal, SkyTime } from './astro'
import type { Catalog, Cons, Pixels } from './draw'
import type { Instrument, SkyData } from './scene'

export const SKY_BASE = '/sky/'
const CACHE = 'muslim-sky-v1'

async function get(path: string): Promise<Response> {
  const url = SKY_BASE + path
  const cs = typeof caches !== 'undefined' && location.protocol.startsWith('http') ? caches : null
  if (cs) {
    try {
      const c = await cs.open(CACHE)
      const hit = await c.match(url)
      if (hit) return hit
      const r = await fetch(url)
      if (r.ok) await c.put(url, r.clone())
      return r
    } catch {
      // Cache Storage refused (private mode): the network alone
    }
  }
  return fetch(url)
}
const json = async <T,>(p: string): Promise<T> => {
  const r = await get(p)
  if (!r.ok) throw new Error(`sky ${p}: ${r.status}`)
  return (await r.json()) as T
}
/** An image decoded straight from its bytes (createImageBitmap): no blob: URL, which the app's CSP (img-src 'self'
 *  data:) would refuse in the native apps. */
type Bitmap = CanvasImageSource & { width: number; height: number }
async function file(p: string): Promise<Blob> {
  const r = await get(p)
  if (!r.ok) throw new Error(`sky ${p}: ${r.status}`)
  return r.blob()
}
async function decode(p: string, blob: Blob): Promise<Bitmap> {
  if (typeof createImageBitmap === 'function') return createImageBitmap(blob)
  // no createImageBitmap: the file by its own same-origin URL (allowed by img-src 'self')
  const im = new Image()
  await new Promise<void>((ok, no) => {
    im.onload = () => ok()
    im.onerror = () => no(new Error(`sky ${p}: decode`))
    im.src = SKY_BASE + p
  })
  return im
}
const image = async (p: string): Promise<Bitmap> => decode(p, await file(p))
function pixels(im: Bitmap): Pixels {
  const c = document.createElement('canvas')
  c.width = im.width; c.height = im.height
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(im, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height)
  c.width = c.height = 0 // release the canvas's own buffer
  ;(im as ImageBitmap).close?.()
  return { w: d.width, h: d.height, data: d.data }
}
type Columns = { cons: string[]; hip: number[]; ra: number[]; de: number[]; mag: number[]; bv: (number | null)[]; con: number[]; dist: number[] }
export function catalog(j: Columns): Catalog {
  return { n: j.hip.length, hip: Int32Array.from(j.hip), ra: Float32Array.from(j.ra), de: Float32Array.from(j.de), mag: Float32Array.from(j.mag), bv: j.bv, con: Uint8Array.from(j.con), dist: Float32Array.from(j.dist), cons: j.cons }
}

/** add-on 0072-add157 §3 (names-ar.json, scripts/sky/names-ar-table.py): each constellation's Arabic name with its
 *  vowels and source, the local constellation names that are a myth's (by language, «*» all), and per star whether its
 *  d3-celestial «ar» is an Arabic name (with its vowels), the IAU name in Arabic letters, an omen's or a god's. */
export type NamesAr = {
  constellations: Record<string, { ar: string; voc: string; src: 'd3c' | 'sufi' | 'iau' }>
  consMyth: Record<string, string[]>
  stars: Record<string, { kind?: 'arabic' | 'translit' | 'omen' | 'myth'; voc?: string; iauMyth?: boolean }>
}
export type Names = { source: { iau: string; ar: string }; names: Record<string, { iau: string; ar: string; bayer: string }>; ar2?: NamesAr }
export type SkyBundle = SkyData & { names: Names; consInfo: Cons; srcStars: string; files: Record<SkyImage, Blob> }

/** The pictures drawn as they are (the rings, the clouds, the hour's sky). Only those the look on screen needs are kept
 *  decoded (skyImages): decoded, all eleven take about 68 MB, which an old phone's web view feels (Android 10, v11). */
export const SKY_IMAGES = ['zaman-ring', 'rete-khalil', 'rete-maghribi', 'cloud-kl-night', 'cloud-rg-night', 'cloud-kl-day', 'cloud-rg-day', 'sky-fajr', 'sky-day', 'sky-maghrib', 'sky-cloudy'] as const
export type SkyImage = (typeof SKY_IMAGES)[number]

/** What the scene draws for this look, hour and weather (as scene.ts reads them: the frame or rete, the clouds of the
 *  day or the night, and the hour's photographed sky or the cloudy one). */
export function skyImagesFor(instrument: Instrument, time: SkyTime, weather: string | undefined, photo: string | undefined): SkyImage[] {
  const day = time === 'day' || time === 'fajr'
  const out: SkyImage[] = [instrument === 'zaman' ? 'zaman-ring' : `rete-${instrument}`, day ? 'cloud-kl-day' : 'cloud-kl-night', day ? 'cloud-rg-day' : 'cloud-rg-night']
  const wet = weather === 'cloudy' || weather === 'rain'
  const ph = wet ? (time === 'night' ? null : 'cloudy') : photo
  if (ph) out.push(`sky-${ph}` as SkyImage)
  return out
}

const queue = new WeakMap<SkyBundle, Promise<void>>()
/** Decodes the pictures in `want` that are not decoded yet, then lets go of the others. One at a time per bundle, so a
 *  quick change of look or hour never closes a picture another call is about to draw. */
export function skyImages(d: SkyBundle, want: readonly SkyImage[]): Promise<void> {
  const next = (queue.get(d) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const need = want.filter((n) => !d.img[n])
    const got = await Promise.all(need.map((n) => decode(`${n}.webp`, d.files[n])))
    need.forEach((n, i) => (d.img[n] = got[i]))
    for (const n of Object.keys(d.img)) {
      if (want.includes(n as SkyImage)) continue
      const im = d.img[n]
      delete d.img[n]
      ;(im as ImageBitmap).close?.()
    }
  })
  queue.set(d, next)
  return next
}

let loading: Promise<SkyBundle> | null = null
/** Everything the three options draw at zoom 1 (the deep catalogue comes later, on zoom: loadDeep). */
export function loadSky(): Promise<SkyBundle> {
  if (loading) return loading
  loading = (async () => {
    const [stars, cons, names0, ar2, cal, ring, ...ims] = await Promise.all([
      json<Columns & { source: string }>('stars.json'),
      json<Cons>('constellations.json'),
      json<Names>('names.json'),
      // a new file (not names.json, which browsers may hold in the sky's cache); without it the names show as before,
      // still with no omen's or god's name (info.ts shownNames)
      json<NamesAr>('names-ar.json').catch(() => undefined),
      json<Record<'khalil' | 'maghribi', ReteCal & { rimOuter: number }>>('rete-calibration.json'),
      json<SkyData['ring']>('zaman-ring.json'),
      image('milkyway.webp'),
      image('moon-lroc.webp'),
      ...SKY_IMAGES.map((n) => file(`${n}.webp`)),
    ])
    const [mw, moon, ...blobs] = ims as [Bitmap, Bitmap, ...Blob[]]
    const names: Names = ar2 ? { ...names0, ar2 } : names0
    const khalil = cal.khalil, maghribi = cal.maghribi
    if (!khalil.rimOuter) khalil.rimOuter = khalil.rcap
    return {
      stars: catalog(stars),
      cons,
      consInfo: cons,
      names,
      srcStars: stars.source,
      mw: pixels(mw),
      moonTex: pixels(moon),
      img: {},
      files: Object.fromEntries(SKY_IMAGES.map((n, i) => [n, blobs[i]])) as Record<SkyImage, Blob>,
      cal: { khalil, maghribi },
      ring,
    }
  })()
  loading.catch(() => (loading = null))
  return loading
}
let deep: Promise<Catalog> | null = null
/** The fainter stars (V 5.5–7.0, 12 689 of them), on the first zoom. */
export function loadDeep(): Promise<Catalog> {
  deep ??= json<Columns>('stars-deep.json').then(catalog)
  deep.catch(() => (deep = null))
  return deep
}

// ---- «السماء» (add-on 0072-add220 §4): the full sky needs none of the instruments' files (no rete, no ring, no
// calibration). Its catalogue and names first (for the night and the cards), the Moon's map; each picture only when the
// hour and the weather draw it, decoded then and let go when no longer drawn; the Milky Way only at night.
export type FullBundle = { stars: Catalog; consInfo: Cons; names: Names; srcStars: string; moonTex: Pixels }
let full: Promise<FullBundle> | null = null
export function loadFull(): Promise<FullBundle> {
  full ??= (async () => {
    const [stars, cons, names0, ar2, moon] = await Promise.all([
      json<Columns & { source: string }>('stars.json'),
      json<Cons>('constellations.json'),
      json<Names>('names.json'),
      json<NamesAr>('names-ar.json').catch(() => undefined),
      image('moon-lroc.webp'),
    ])
    return { stars: catalog(stars), consInfo: cons, names: ar2 ? { ...names0, ar2 } : names0, srcStars: stars.source, moonTex: pixels(moon) }
  })()
  full.catch(() => (full = null))
  return full
}
/** The pictures the full sky may draw: the hour's photographs, the cloud layers, and the open day's wisps (the Main
 *  board's own `cloud-wisp` and `cloud-alto`, its files as they are). */
export const FULL_PICTURES = ['sky-fajr', 'sky-day', 'sky-maghrib', 'sky-cloudy', 'cloud-kl-day', 'cloud-rg-day', 'cloud-kl-night', 'cloud-rg-night', 'cloud-wisp', 'cloud-alto'] as const
export type FullPicture = (typeof FULL_PICTURES)[number]
const decoded = new Map<FullPicture, Promise<Bitmap>>()
/** These pictures decoded (each fetched once, from the sky's cache first); the others let go. */
export async function fullPictures(want: readonly FullPicture[]): Promise<Partial<Record<FullPicture, Bitmap>>> {
  for (const [n, p] of decoded)
    if (!want.includes(n)) {
      decoded.delete(n)
      p.then((im) => (im as ImageBitmap).close?.(), () => {})
    }
  const out: Partial<Record<FullPicture, Bitmap>> = {}
  await Promise.all(
    want.map(async (n) => {
      let p = decoded.get(n)
      if (!p) {
        p = image(`${n}.webp`)
        p.catch(() => decoded.delete(n))
        decoded.set(n, p)
      }
      out[n] = await p
    }),
  )
  return out
}
let mwFull: Promise<Pixels> | null = null
/** The Milky Way's map (NASA SVS), read into pixels once, for the night. */
export function loadMilkyWay(): Promise<Pixels> {
  mwFull ??= image('milkyway.webp').then(pixels)
  mwFull.catch(() => (mwFull = null))
  return mwFull
}
