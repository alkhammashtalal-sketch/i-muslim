// The launch's part of «كل شيء يعمل من أول فتح» (first-run-defaults.ts), small and with no plugin, read by App.tsx: when
// this module is first evaluated (main-native.tsx has loaded the storage and iCloud before main.tsx, and nothing is
// drawn yet), the install's kind is recorded once and the stored keys noted as the person's; then whether the journey
// (v2/journey/Journey.tsx) shows after «ابدأ». Nothing at all while DEFAULTS_LIVE is off.
import { deviceStorage, storageEntries } from '../storage/device'
import { classifyInstall, DEFAULTS_LIVE, noteTouched, settleSoundQuestion } from './first-run-defaults'
import { JOURNEY_KEY, journeyDue, readLedger } from './permission-journey'
import { isNative } from './platform'

/** After the storage and iCloud are loaded, before the app is drawn (the settings write themselves on the first render). */
export function bootDefaults(live = DEFAULTS_LIVE) {
  if (!live || !isNative()) return
  try {
    const r = classifyInstall(deviceStorage, [...storageEntries().keys()])
    noteTouched(deviceStorage)
    // a fresh install's bells are on by default with the adhan as their sound: the sound sheet does not come. Nor on an
    // update while the journey is due: its settle() marks the sheet asked, and NativeDevice reads the question when it
    // mounts, so without this the sheet opens over the journey as «ابدأ» lowers the welcome (seen on the simulator).
    const due = journeyDue(readLedger(deviceStorage.getItem(JOURNEY_KEY)), true)
    if (r.kind === 'fresh' || due) settleSoundQuestion(deviceStorage)
  } catch {}
}
// at the first evaluation, before App draws (see the head)
bootDefaults()

/** «ابدأ» was pressed: the journey comes now (the app, the flag on, not yet ended on this device). */
export function journeyWanted(live = DEFAULTS_LIVE): boolean {
  if (!live || !isNative()) return false
  try {
    return journeyDue(readLedger(deviceStorage.getItem(JOURNEY_KEY)), true)
  } catch {
    return false
  }
}
