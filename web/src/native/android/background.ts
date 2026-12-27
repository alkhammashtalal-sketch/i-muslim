// Android only (CLAUDE.md §14): whether the system lets the app work while it is closed. Some makers stop closed apps to save
// the battery, whatever Android's own rules say, and drop their alarms with them, or give the app no word of a restart
// (dontkillmyapp.com; Honor says it of alarm apps: honor.com/mea/support/content/en-us00423197). An app can read Android's own
// answers (native: adhan/AdhanAlarmPlugin.java `background`), never the maker's switch, so on such a device the row of
// «فحص الأذان» says plainly that it cannot be known, and the card of the times page is shown once.
import { AdhanService } from './adhan-alarm'
import type { PermState } from '../permission-journey'

export type Background = {
  /** The person or the system restricted the app's background work (ActivityManager.isBackgroundRestricted): alarms do not ring. */
  restricted: boolean
  /** The app is out of the battery's saving (PowerManager.isIgnoringBatteryOptimizations). */
  exempt: boolean
  /** The maker and the brand, in small letters. */
  maker: string
}

/** Makers with a switch of their own for an app that starts by itself, which no app can read. */
export const OWN_SWITCH = ['honor', 'huawei', 'xiaomi', 'redmi', 'poco', 'oppo', 'realme', 'vivo', 'iqoo', 'tecno', 'infinix', 'itel', 'asus', 'meizu', 'letv', 'leeco'] as const
/** Makers that put an app not opened for some days to sleep, unless it is out of the battery's saving. */
export const PUT_TO_SLEEP = ['samsung', 'oneplus'] as const

const words = (b: Background) => b.maker.toLowerCase().split(/[^a-z]+/)
/** true: it works closed; false: it does not; null: the maker may stop it, and the app cannot know. Yes is said of Google's own phones,
 *  and of the second list's once out of the battery's saving; of a maker in neither list the app does not know (dontkillmyapp.com names
 *  Nokia, Sony, Motorola, Lenovo, Wiko and others of them: the independent review of 27 December). */
export function worksClosed(b: Background): boolean | null {
  if (b.restricted) return false
  const w = words(b)
  if (OWN_SWITCH.some((m) => w.includes(m))) return null
  if (PUT_TO_SLEEP.some((m) => w.includes(m))) return b.exempt ? true : null
  return w.includes('google') ? true : null
}

const said = (): Promise<Background | undefined> =>
  AdhanService.background()
    .then((b) => (typeof b?.maker === 'string' ? b : undefined))
    .catch(() => undefined)

/** As the phone says now; undefined where it does not answer (the row and the card say nothing). */
export const closedNow = (): Promise<boolean | null | undefined> => said().then((b) => b && worksClosed(b))

/** For the card: refused where Android itself says it does not work closed, and on a device of the two lists where it cannot be known (that
 *  card, once answered, does not come again: permission-journey-device.ts openCard). A maker in neither list has the row alone. */
export const backgroundNow = async (): Promise<PermState> => {
  const b = await said()
  if (!b) return 'unsupported'
  const w = worksClosed(b)
  if (w === null) return [...OWN_SWITCH, ...PUT_TO_SLEEP].some((m) => words(b).includes(m)) ? 'denied' : 'unsupported'
  return w ? 'granted' : 'denied'
}
