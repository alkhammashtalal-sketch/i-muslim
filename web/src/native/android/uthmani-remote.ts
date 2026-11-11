import { API_BASE } from '../../api/base'
import { deviceBlobStore, getJson, putJson } from '../../quran/mushaf/blob-store'
import { onDemandOnAndroid } from './uthmani-paths'

// The Android app's riwayat on request (add-on 0072-add160 §ب12; uthmani-paths.ts): a file the app does not carry is
// read from the device once it was fetched, else fetched from the app's server (the same static file the web app
// serves, by its hash ?v=) and kept on the device for offline reading. A newer hash is fetched again; with no
// connection, the copy kept is read whatever its hash. Called only on Android (quran/uthmani-fetch.ts).

const type = (rel: string) => (rel.endsWith('.json') ? 'application/json' : 'font/ttf')
/** What the server answers for the file itself: not the app's page, which the Worker gives a missing path. */
const isFile = (rel: string, r: Response) => r.ok && (rel.endsWith('.json') ? /json/ : /font|ttf|octet-stream/).test(r.headers.get('content-type') ?? '')

/** `url`: an app path with its query («/uthmani/warsh.json?v=84b6…»), as the web app asks it. */
export async function androidUthmaniFetch(url: string): Promise<Response> {
  const u = new URL(url, 'https://app.invalid')
  const rel = u.pathname.slice(1)
  if (!onDemandOnAndroid(rel)) return fetch(url)
  const v = u.searchParams.get('v') ?? ''
  const store = deviceBlobStore()
  const kept = async () => {
    const b = await store.get(rel).catch(() => null)
    return b ? new Response(b, { headers: { 'content-type': type(rel) } }) : null
  }
  if ((await getJson<{ v: string }>(store, `${rel}.v.json`))?.v === v) {
    const hit = await kept()
    if (hit) return hit
  }
  let r: Response
  try {
    r = await fetch(`${API_BASE}${u.pathname}${u.search}`)
  } catch (e) {
    const hit = await kept()
    if (hit) return hit
    throw e
  }
  if (!isFile(rel, r)) return (await kept()) ?? r
  const bytes = await r.arrayBuffer()
  await store
    .put(rel, bytes)
    .then(() => putJson(store, `${rel}.v.json`, { v }))
    .catch(() => undefined)
  return new Response(bytes, { headers: { 'content-type': type(rel) } })
}

/** A riwaya's font from the device or the server (the app does not carry it), as a FontFace of its bytes. */
export async function androidFontFace(family: string, url: string, descriptors: FontFaceDescriptors): Promise<FontFace> {
  const r = await androidUthmaniFetch(url)
  if (!isFile(new URL(url, 'https://app.invalid').pathname.slice(1), r)) throw new Error(`uthmani font: not here`)
  return new FontFace(family, await r.arrayBuffer(), descriptors)
}
