// The static interface pack of an englishUi language whose pack is complete (shared/static-ui.ts): its own JSON file of the
// app (a chunk of the build), registered like any pack; English where a key is missing (pack-core's own fallback). No network.
import { registerPack, hasPack, type Pack } from '../i18n/pack-core'

const FILES = import.meta.glob<Pack>('../../../scripts/anylang/ui-human-1.3.1/*.json', { import: 'default' })

export async function loadStaticUi(code: string): Promise<boolean> {
  if (hasPack(code)) return true
  const f = FILES[`../../../scripts/anylang/ui-human-1.3.1/${code}.json`]
  if (!f) return false
  try {
    registerPack(code, await f())
    return true
  } catch {
    return false
  }
}
