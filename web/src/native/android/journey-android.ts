// Android's part of the welcome journey (permission-journey.ts, Talal 10 Dec 21:22): «Alarms & reminders» and «Do Not
// Disturb» access are pages in the system's settings, not prompts. Opened only from the person's tap («موافق، ابدأ» for
// the exact alarm, the card's button for both), then read again when the person comes back. Android only (CLAUDE.md
// §14): called behind isAndroid() from permission-journey-device.ts; iOS never loads it.
import { App } from '@capacitor/app'
import type { PermState } from '../permission-journey'
import { AdhanService, dndAllowed, exactAllowed } from './adhan-alarm'

/** How long the journey waits for the person to come back from the settings page. */
export const BACK_WAIT_MS = 120_000

/** The app is back in front (or the wait is over). */
function backInApp(ms = BACK_WAIT_MS): Promise<void> {
  return new Promise((resolve) => {
    let done = false
    let handle: { remove: () => Promise<void> } | null = null
    const end = () => {
      if (done) return
      done = true
      clearTimeout(t)
      void handle?.remove()
      resolve()
    }
    const t = setTimeout(end, ms)
    void App.addListener('resume', end).then((h) => {
      handle = h
      if (done) void h.remove()
    })
  })
}

/** For the journey: a page not yet granted is one the journey may open once ('prompt'). */
export const exactForJourney = async (): Promise<PermState> => ((await exactAllowed()) ? 'granted' : 'prompt')
/** For the cards: not granted is refused. */
export const exactNow = async (): Promise<PermState> => ((await exactAllowed()) ? 'granted' : 'denied')
export const dndNow = async (): Promise<PermState> => ((await dndAllowed()) ? 'granted' : 'denied')

/** Opens «Alarms & reminders» for this app and answers once the person is back. */
export async function openExact(): Promise<PermState> {
  const back = backInApp()
  await AdhanService.openExactSettings()
  await back
  return exactNow()
}
/** Opens «Do Not Disturb» access and answers once the person is back. */
export async function openDnd(): Promise<PermState> {
  const back = backInApp()
  await AdhanService.openDndSettings()
  await back
  return dndNow()
}
