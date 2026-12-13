// The adhkar's vibration (relay/w1/topics/adhkar-focus.md G4.4), through the app's one haptics module (native/haptics.ts:
// the iPhone's Taptic Engine in the app, navigator.vibrate in a browser that has it): a light tap with each press on the
// counter, the success pattern when the count is complete, and again at the end of the list; off by the switch in the
// settings (HapticsSetting.tsx), kept on this device, on until then.
import { buzz, canBuzz } from '../../../../native/haptics'
import { deviceStorage } from '../../../../storage/device'

/** The vibration's choices, one field per screen that has one (the adhkar's today). */
export const HAPTICS_KEY = 'muslim.haptics.v1'

export function adhkarHaptics(): boolean {
  try {
    const v = JSON.parse(deviceStorage.getItem(HAPTICS_KEY) ?? 'null') as { adhkar?: boolean } | null
    return v?.adhkar !== false
  } catch {
    return true
  }
}

export function setAdhkarHaptics(on: boolean) {
  try {
    deviceStorage.setItem(HAPTICS_KEY, JSON.stringify({ adhkar: on }))
  } catch {
    // no storage: the choice is not kept, the vibration stays on
  }
}

export type Feel = 'tap' | 'done' | 'end'
/** buzz's lengths: under 50 ms a light impact, 100 ms and over the success notification (native/haptics.ts). */
export const FEEL_MS: Record<Feel, number> = { tap: 10, done: 120, end: 200 }

/** One feeling, when the reader has not switched them off and the device can give it. */
export function feel(kind: Feel) {
  if (adhkarHaptics() && canBuzz()) buzz(FEEL_MS[kind])
}
