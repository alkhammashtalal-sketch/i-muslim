// A listed language beyond the 32 whose interface was translated before release and ships inside the app
// (release 1.3.1, add-on 0072-add231 §2): web/src/anylang/ready-ui/<code>.json, a pack in the shape of the Worker's
// parts (table id → key → text). No Worker route, no model call, no spend: the file is a lazy chunk of the build, read
// once when the language is chosen, and English stands in for a string it lacks.
import { registerPack, hasPack, type Pack } from '../i18n/pack-core'

const FILES = import.meta.glob<Pack>('./ready-ui/*.json', { import: 'default' })

/** True when the app carries the language's interface. */
export const readyUi = (code: unknown): boolean => typeof code === 'string' && `./ready-ui/${code}.json` in FILES

/** Loads and registers it once; true when its strings are ready. */
export async function loadReadyUi(code: string): Promise<boolean> {
  if (hasPack(code)) return true
  const file = FILES[`./ready-ui/${code}.json`]
  if (!file) return false
  try {
    registerPack(code, await file())
    return true
  } catch {
    return false
  }
}
