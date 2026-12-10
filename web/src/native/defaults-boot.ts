// The launch's part of «كل شيء يعمل من أول فتح» (first-run-defaults.ts), small and with no plugin, for main-native.tsx and
// App.tsx: the install's kind recorded once and the stored keys noted as the person's, before the first render; and
// whether the journey (v2/journey/Journey.tsx) shows after «ابدأ». Nothing at all while DEFAULTS_LIVE is off.
import { deviceStorage, storageEntries } from '../storage/device'
import { classifyInstall, DEFAULTS_LIVE, noteTouched } from './first-run-defaults'
import { JOURNEY_KEY, journeyDue, readLedger } from './permission-journey'
import { isNative } from './platform'

/** After the storage and iCloud are loaded, before the app is drawn (the settings write themselves on the first render). */
export function bootDefaults(live = DEFAULTS_LIVE) {
  if (!live || !isNative()) return
  try {
    classifyInstall(deviceStorage, [...storageEntries().keys()])
    noteTouched(deviceStorage)
  } catch {}
}

/** «ابدأ» was pressed: the journey comes now (the app, the flag on, not yet ended on this device). */
export function journeyWanted(live = DEFAULTS_LIVE): boolean {
  if (!live || !isNative()) return false
  try {
    return journeyDue(readLedger(deviceStorage.getItem(JOURNEY_KEY)), true)
  } catch {
    return false
  }
}
