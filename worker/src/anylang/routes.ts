// The any-language layer's routes (add-on 0072-add179 §1, add-on 0072-add181): one entry for worker/src/index.ts.
//   POST /api/anylang/probe     the model quality test's door, in its local preview alone (probe.ts)
import type { Env } from '../index'
import { handleProbe } from './probe'

export async function handleAnylang(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/anylang/')) return null
  return handleProbe(request, env, url)
}
