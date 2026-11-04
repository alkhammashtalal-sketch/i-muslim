// «سماء» options: the sky's files (web/public/sky/), fetched only when an option is chosen (improvement 7). In the
// native apps they are inside the app; on the web each file, once fetched, is kept in the browser's Cache Storage
// («muslim-sky-v1») and read from there first, so the chosen sky works offline.
import type { ReteCal } from './astro'
import type { Catalog, Cons, Pixels } from './draw'
import type { SkyData } from './scene'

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
async function image(p: string): Promise<Bitmap> {
  const r = await get(p)
  if (!r.ok) throw new Error(`sky ${p}: ${r.status}`)
  const blob = await r.blob()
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

export type Names = { source: { iau: string; ar: string }; names: Record<string, { iau: string; ar: string; bayer: string }> }
export type SkyBundle = SkyData & { names: Names; consInfo: Cons; srcStars: string }

let loading: Promise<SkyBundle> | null = null
/** Everything the three options draw at zoom 1 (the deep catalogue comes later, on zoom: loadDeep). */
export function loadSky(): Promise<SkyBundle> {
  if (loading) return loading
  loading = (async () => {
    const [stars, cons, names, cal, ring, ...ims] = await Promise.all([
      json<Columns & { source: string }>('stars.json'),
      json<Cons>('constellations.json'),
      json<Names>('names.json'),
      json<Record<'khalil' | 'maghribi', ReteCal & { rimOuter: number }>>('rete-calibration.json'),
      json<SkyData['ring']>('zaman-ring.json'),
      ...['milkyway', 'moon-lroc', 'zaman-ring', 'rete-khalil', 'rete-maghribi', 'cloud-kl-night', 'cloud-rg-night', 'cloud-kl-day', 'cloud-rg-day', 'sky-fajr', 'sky-day', 'sky-maghrib', 'sky-cloudy'].map((n) => image(`${n}.webp`)),
    ])
    const [mw, moon, zr, rk, rm, kln, rgn, kld, rgd, sf, sd, sm, sc] = ims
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
      img: { 'zaman-ring': zr, 'rete-khalil': rk, 'rete-maghribi': rm, 'cloud-kl-night': kln, 'cloud-rg-night': rgn, 'cloud-kl-day': kld, 'cloud-rg-day': rgd, 'sky-fajr': sf, 'sky-day': sd, 'sky-maghrib': sm, 'sky-cloudy': sc },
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
