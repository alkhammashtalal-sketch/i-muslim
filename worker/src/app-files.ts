// The static files the iOS/Android app reads through /api/ with the connection (reply 0037 §3.4; shared/app-files.ts):
//   GET /api/config/hijri               → web/public/config/hijri.json
//   GET /api/reviewed/:lang/:sura/:aya  → web/public/explain/:lang/:sura_:aya.json (404 when not published)
// Answered with the deployed static file's own bytes, read from this Worker's assets (env.ASSETS): no copy to keep in
// step, no D1 read. A short cache, so a new Hijri offset or a withdrawn translation reaches the app within minutes.
// CORS comes from index.ts, as for every /api/* answer.
//   GET /config/hijri.json              → the same file for the web page (wrangler.jsonc run_worker_first): an Eid's
// `on: true` leaves the server only from its announcement's hour, by the server's clock (hijri-file.ts), on both paths. What
// was announced this evening is laid over it first (HIJRI_ANNOUNCED, hijri-announced.ts).
import { appFileOf } from '../../shared/app-files'
import { withAnnounced } from './hijri-announced'
import { hijriFileAt } from './hijri-file'
import type { Env } from './index'

export const APP_FILE_CACHE = 'public, max-age=300'

const HIJRI_FILE = 'config/hijri.json'

const notFound = () =>
  new Response(JSON.stringify({ ok: false, error: 'not_found' }), { status: 404, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

/** The answer to one of these routes, or null when the request is not one of them. */
export async function handleAppFiles(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (request.method !== 'GET') return null
  const file = url.pathname === `/${HIJRI_FILE}` ? HIJRI_FILE : appFileOf(url.pathname)
  if (!file) return null
  const res = await env.ASSETS.fetch(new Request(new URL(`/${file}`, url.origin).href))
  // A missing file is answered with the app's index.html (not_found_handling: single-page-application): not JSON.
  if (!res.ok || !/\bjson\b/.test(res.headers.get('content-type') ?? '')) return notFound()
  const body = file === HIJRI_FILE ? hijriFileAt(withAnnounced(await res.text(), env.HIJRI_ANNOUNCED), Date.now()) : await res.arrayBuffer()
  return new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': APP_FILE_CACHE } })
}
