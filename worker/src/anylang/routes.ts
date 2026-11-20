// The any-language layer's routes (add-on 0072-add179 §1, add-on 0072-add181): one entry for worker/src/index.ts.
//   GET  /api/anylang/pack      a world language's static pack: its interface and short content, one download (pack.ts)
//   GET  /api/anylang/ui        a world language's interface, part by part (ui.ts)
//   POST /api/anylang/text      an explanation in a world language, on its first request (content.ts)
//   POST /api/anylang/names     a name's explanation, item by item, with its ayah and hadith runs kept (rich.ts)
//   POST /api/anylang/lessons   a scholar's words in a lesson, the same way (rich.ts)
//   POST /api/anylang/adhkar    the scholars' note under a dhikr, the same way (rich.ts)
//   POST /api/anylang/probe     the model quality test's door, in its local preview alone (probe.ts)
// Before migration 0019 is applied all but the probe answer 200 with nothing made (status «capped»): the app shows the
// English, never an error. The warm-up that fills the packs is an admin route (warm.ts, admin.ts).
// Money (spend.ts): every model call of these routes and of the warm-up counts in one lifetime total, refused for good at
// $35 (add-on 0072-add211 §2), besides the daily $3 and the shared $50 monthly budget; a refused request answers 200
// «capped» with what is stored, else the English. The on-demand long texts wait for the warm-up's phases 1 and 2
// (anylang.json onDemandLong). «اسأل» (/api/ask) is not part of this cap: it stays inside the $50 monthly budget. The
// probe's door opens only in its local preview (no D1, no assets; probe.ts probeOpen), never on a deployed environment
// (decision 220 (ب)): its calls cannot count in the total, and its paid scripts are not run after the 1.3 deploy without
// Talal's word. A text the models fail twice on request is never paid for again (spend.ts failedOut, decision 220 (ج)).
import type { Env } from '../index'
import { handleText } from './content'
import { handlePack } from './pack'
import { handleProbe } from './probe'
import { handleRich } from './rich'
import { handleUi } from './ui'

export async function handleAnylang(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/anylang/')) return null
  return (await handlePack(request, env, url)) ?? (await handleUi(request, env, url)) ?? (await handleText(request, env, url)) ?? (await handleRich(request, env, url)) ?? (await handleProbe(request, env, url))
}
