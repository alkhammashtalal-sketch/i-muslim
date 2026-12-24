// The last place read in each sura, on this device only (the reader's one last place, prefs.ts `last`, goes with iCloud
// as before). Written sparingly by useReader.ts: when the reading rests, on leaving the sura, and when the page hides.
import { deviceStorage } from '../../storage/device'
import { loadPrefs, savePrefs } from '../prefs'
import { cleanPlaces, placeOf, withPlace, type LastRead, type Places } from './model'

const KEY = 'muslim.reader.places.v1'

function load(): Places {
  try {
    return cleanPlaces(JSON.parse(deviceStorage.getItem(KEY) ?? '{}'))
  } catch {
    return {}
  }
}
function lastRead(): LastRead | undefined {
  const { last, at } = loadPrefs()
  return last && { ...last, at: Date.parse(at?.last ?? '') || 0 }
}

/** The ayah this sura opens at when its link names none. */
export const lastPlace = (sura: number) => placeOf(load(), lastRead(), sura)

/** Remembers the ayah at the top of the screen; `finished`: the sura's end was on the screen. */
export function rememberPlace(sura: number, aya: number, finished: boolean) {
  const last = loadPrefs().last
  const moved = last?.sura !== sura || last.aya !== aya
  if (moved) savePrefs({ last: { sura, aya } })
  // after it, so that the sura's own place is the newer of the two
  try {
    const places = load()
    if (!moved && places[String(sura)]?.[0] === (finished ? 1 : aya)) return
    deviceStorage.setItem(KEY, JSON.stringify(withPlace(places, sura, aya, finished, Date.now())))
  } catch {
    // storage unavailable: the reader still works, it just won't remember
  }
}
