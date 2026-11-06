// Loading a later language's strings (pack-core.ts) when it is chosen: each pack is its own chunk of the app's build
// (inside the iOS/Android app, a file of the app itself; on the web, precached with the rest), so the ten and Arabic
// first never carry the later languages' strings, and a phone in one of them reads only its own.
import { isPackLang } from '../../../shared/langs'
import { hasPack, registerPack, type Pack } from './pack-core'

const FILES = import.meta.glob<Pack>('./packs/*.json', { import: 'default' })

/** Loads the language's pack once; true when its strings are ready (or it needs none). */
export async function loadPack(code: string): Promise<boolean> {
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
