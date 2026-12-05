// Loading a later language's strings (pack-core.ts) when it is chosen: each pack is its own chunk of the app's build
// (inside the iOS/Android app, a file of the app itself; on the web, precached with the rest), so the ten and Arabic
// first never carry the later languages' strings, and a phone in one of them reads only its own.
// With it, where this engine lacks the language's dates and numbers (Pashto, Hausa, Somali and Bosnian on Chrome and
// Android's web view), the FormatJS polyfill and CLDR's data for that language, also chunks of the app, so the first
// screen and the picker's choice are drawn with them (intl-polyfill.ts, add-on 0072-add159).
import { isPackLang } from '../../../shared/langs'
import { ensureIntl } from './intl-polyfill'
import { hasPack, registerPack, type Pack } from './pack-core'

const FILES = import.meta.glob<Pack>('./packs/*.json', { import: 'default' })

/** Loads the language's pack once, and the Intl polyfill where it needs one; true when its strings are ready (or it
 *  needs none). */
export async function loadPack(code: string): Promise<boolean> {
  // Chinese and Japanese: the Hijri month's names with the pack (hijri-named.ts; CLDR has only its number there), its own
  // chunk read alongside, and awaited before the first screen as the strings are
  const named = code === 'zh' || code === 'ja' ? import('./hijri-named').catch(() => undefined) : undefined
  const [ok] = await Promise.all([loadStrings(code), ensureIntl(code)])
  await named
  return ok
}

async function loadStrings(code: string): Promise<boolean> {
  if (!isPackLang(code) || hasPack(code)) return true
  const file = FILES[`./packs/${code}.json`]
  if (!file) return false
  try {
    registerPack(code, await file())
    return true
  } catch {
    // the chunk could not be read: the interface stays in English until the next try
    return false
  }
}
