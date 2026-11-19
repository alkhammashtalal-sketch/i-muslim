// The any-language layer's routes (add-on 0072-add179 §1, add-on 0072-add181): one entry for worker/src/index.ts.
//   GET  /api/anylang/ui        a world language's interface, part by part (ui.ts)
//   POST /api/anylang/text      an explanation in a world language, on its first request (content.ts)
//   POST /api/anylang/probe     the model quality test's door, in its local preview alone (probe.ts)
// Before migration 0019 is applied the first two answer 200 with nothing made (status «capped»): the app shows the
// English, never an error.
import type { Env } from '../index'
import { handleText } from './content'
import { handleProbe } from './probe'
import { handleUi } from './ui'

export async function handleAnylang(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/anylang/')) return null
  return (await handleUi(request, env, url)) ?? (await handleText(request, env, url)) ?? (await handleProbe(request, env, url))
}
