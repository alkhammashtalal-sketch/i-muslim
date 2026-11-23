// The device side of «بأي صوت ينبّهك وقت الصلاة؟» (adhan-sheet.ts, add-on 0072-add172 §٣): loaded only inside the
// iOS/Android app, when the sheet opens (AdhanSoundSheet.tsx). The opening of the adhan is the same verified file the
// settings use (alert-sounds-device.ts prepareSounds: our server's /sounds/manifest.json, SHA-256 and length checked);
// nothing here waits at start: the sheet asks only once it is open.
import { loadAdhanPrefs, saveAdhanPrefs, type AdhanPrefs } from './adhan-prefs'
import { applySheetChoice, fullOffered, type SheetChoice } from './adhan-sheet'
import { saveSoundPrefs, usable, type Ready } from './alert-sounds'
import { AlertSounds, deviceReady, prepareSounds, serverManifest } from './alert-sounds-device'
import { fullId } from './adhan-sound'
import { stopAdhan, toggleAdhan } from '../v2/daily/adhan-player'
import { platform } from './platform'

const os = (): 'ios' | 'android' | null => {
  const p = platform()
  return p === 'web' ? null : p
}

let ready: Ready = {}
/** What the phone holds now, and whether the full adhan is offered for the five prayers. Never throws. */
export async function sheetState(): Promise<{ opening: boolean; full: boolean }> {
  const p = os()
  if (!p) return { opening: false, full: false }
  // The opening the app carries (add-on 0072-add245 §1.3) counts as on the phone: nothing to download.
  ready = await deviceReady().then((r) => r.ready, () => ({}))
  const m = await serverManifest().catch(() => null)
  return { opening: !!ready['adhan-short'], full: !!m && fullOffered(m, p) }
}

let inflight: Promise<boolean> | null = null
/** The opening's file onto the phone (with the Fajr one beside it), one download however many ask. */
export function fetchOpening(lang: string): Promise<boolean> {
  if (ready['adhan-short']) return Promise.resolve(true)
  inflight ??= prepareSounds('adhan', lang)
    .then((r) => {
      ready = { ...ready, ...r }
      return !!r['adhan-short']
    })
    .catch(() => false)
    .finally(() => {
      inflight = null
    })
  return inflight
}

/** «تم»: the choice saved, the opening fetched when it needs it, then the alerts planned (adhan-sheet.ts). */
export function chooseSound(choice: SheetChoice, lang: string, onWaiting?: (w: boolean) => void) {
  return applySheetChoice(choice, loadAdhanPrefs(), {
    save: (sound, prefs: AdhanPrefs) => {
      saveSoundPrefs({ prayer: sound })
      saveAdhanPrefs(prefs)
    },
    hasOpening: () => !!ready['adhan-short'],
    download: () => fetchOpening(lang),
    plan: async (full) => {
      const d = await import('./device')
      // The full adhan asks the system for its alarms from this tap (iOS 26 AlarmKit); nothing else is asked.
      if (full) return d.applyAdhanPrefs(loadAdhanPrefs(), lang, true)
      return d.rescheduleAlerts(lang)
    },
    onWaiting,
  })
}

/** «استمع»: the opening, inside the app, from the verified file on the phone; until it is there, the same recording
 *  from our server for the opening's length (as the settings' «استمع» does). Only from the person's tap. `seconds`:
 *  how long the opening lasts (the local player says nothing when it ends). */
export async function previewOpening(key: string, volume: number): Promise<{ how: 'local' | 'stream' | 'failed'; seconds: number }> {
  const p = os()
  if (!p) return { how: 'failed', seconds: 0 }
  const m = await serverManifest().catch(() => null)
  const seconds = (m && usable(m, 'adhan-short', p)?.files[p]?.seconds) || 20
  const name = ready['adhan-short']
  if (name) {
    const r = await AlertSounds.preview({ name, volume }).catch(() => ({ ok: false }))
    if (r.ok) return { how: 'local', seconds }
  }
  const f = m ? usable(m, fullId('dhuhr', 'doha'), p)?.files[p] : undefined
  if (!f) return { how: 'failed', seconds: 0 }
  toggleAdhan(key, f.path, { volume, stopAfter: seconds })
  return { how: 'stream', seconds }
}

export function stopPreview() {
  stopAdhan()
  void AlertSounds.stopPreview().catch(() => undefined)
}
