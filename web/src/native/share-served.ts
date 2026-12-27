// The app's link as the server gives it (GET /api/app-version `share`, worker/src/config/app-version.json), from the last reply kept on
// the device (update-check.ts): null until the server has one, and on the web, where nothing is asked. So the app's own domain, the day
// Talal has one, reaches the shared texts and the codes with no update of the app (27 December 2026: 1.4.0 lives months with none).
import { deviceStorage } from '../storage/device'
import { parseUpdateState, UPDATE_KEY } from './update-rules'

export function servedShare(): string | null {
  try {
    return parseUpdateState(deviceStorage.getItem(UPDATE_KEY)).reply?.share ?? null
  } catch {
    return null
  }
}
