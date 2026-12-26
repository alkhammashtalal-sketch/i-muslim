// «يتوفر إصدار جديد» (Talal 10 Dec 14:36; relay/w1/topics/update-prompt.md §(ب)2): who decides the app's update
// screen is us, not the store alone. One small file, config/app-version.json, for both platforms: `latest`, `minimum`
// (the mandatory kind, only on Talal's word: null by default), `prompt_from` (a staged rollout reaches everyone before
// the screen invites them) and the store's page; and «ما الجديد» by version and language.
//   GET /api/app-version → { ios, android, notes, share }
// The request carries nothing about the person: no parameter is read (a query is ignored), no cookie, no header, and
// nothing is logged or stored; every device gets the same reply and compares its own version with it
// (web/src/native/update-rules.ts, whose parseReply also checks the file here, so both read one shape).
// Cached at the edge an hour and on the device by the app (its last reply, update-check.ts).
import config from './config/app-version.json'
import { parseReply, type AppVersionReply } from '../../web/src/native/update-rules'

const CACHE = 'public, max-age=3600, s-maxage=3600'

/** The reply from the file: what is not well formed is dropped (a version that is not x.y.z, a store link that is
 *  not https, a fourth line of notes). */
export const appVersionReply = (raw: unknown = config): AppVersionReply => parseReply(raw) ?? parseReply({})!

export function handleAppVersion(request: Request, url: URL): Response | null {
  if (url.pathname !== '/api/app-version') return null
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(JSON.stringify({ ok: false, error: 'method_not_allowed' }), {
      status: 405,
      headers: { 'content-type': 'application/json; charset=utf-8', allow: 'GET, HEAD', 'cache-control': 'no-store' },
    })
  }
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(appVersionReply()), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': CACHE },
  })
}
