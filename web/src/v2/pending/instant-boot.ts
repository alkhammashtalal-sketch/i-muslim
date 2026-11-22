// «ترجمة فورية» is registered in the row's slot (instant-slot.ts) only in the iPhone app with the plugin built in and on
// iOS 18 or later (add-on 0072-add242 §2.2, §2.6): on the web, on Android and below iOS 18 the slot stays empty and no
// error is shown. Called once by NativeDevice after launch (nothing at start waits for it); the pair is asked again at
// every return of the app to the front (add243 §2: LanguageAvailability on every open).
import { forgetPairs, instantOs, instantPossible } from '../../native/ondevice-translate'
import { registerInstantSlot } from './instant-slot'

let booted = false
export async function bootInstantTranslation(): Promise<boolean> {
  if (booted || !instantPossible()) return false
  booted = true
  if (!(await instantOs())) return false
  const { InstantButton } = await import('./InstantTranslate')
  registerInstantSlot(InstantButton)
  if (typeof document !== 'undefined')
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') forgetPairs()
    })
  return true
}

/** For the tests. */
export function resetInstantBoot() {
  booted = false
  registerInstantSlot(null)
}
