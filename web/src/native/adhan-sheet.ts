// «بأي صوت ينبّهك وقت الصلاة؟» (add-on 0072-add172 §٣, Talal's note of 14/11 22:34): the store edition's prayer alert
// came with no adhan, since the default was «صوت النظام» and «مطلع الأذان» was hidden in the settings until its file
// was downloaded. In 1.3 a bottom sheet asks once (AdhanSoundSheet.tsx, mounted by NativeDevice.tsx):
//   - when the prayer alerts are switched on for the first time (a bell of the five on the times page);
//   - and for a person who had them on before the update, once, at the first open after it (after the welcome page);
//     closing it keeps their choice as it was.
// Its choices: «مطلع الأذان» (marked, with a listen button that never plays by itself), «نغمة هادئة», «صوت النظام», and
// «الأذان كاملًا» (add-on 0072-add163 §٣) as a fourth when the server offers it for the five prayers. While the opening's
// file is not on the phone, «يُنزَّل الآن» stands beside it, and the choice takes effect by itself once it arrives.
// No Critical Alerts are asked anywhere (add-on 0072-add163 §٣.2).
// Pure (no Capacitor, no React): worker/test/adhan-sheet-0072-add172.test.ts.
import { usable, type SoundChoice, type SoundManifest } from './alert-sounds'
import { PRAYERS, type AdhanMode, type AdhanPrefs, type Prayer } from './adhan-prefs'
import { fullId, muezzinsFor } from './adhan-sound'

export type SheetChoice = 'adhan' | 'calm' | 'system' | 'full'

/** The shared code asks for the sheet with this event (the times page, after a bell is switched on). */
export const SHEET_EVENT = 'muslim:adhan-sheet'

/** The sheet's choices, in its order; the full adhan only when it is there. */
export const sheetChoices = (full: boolean): SheetChoice[] => (full ? ['adhan', 'calm', 'system', 'full'] : ['adhan', 'calm', 'system'])

/** What each choice is called: the settings' own words (adhan-strings.ts ADHAN_TEXT.modes). */
export const SHEET_MODE: Record<SheetChoice, AdhanMode> = { adhan: 'short', calm: 'calm', system: 'system', full: 'full' }

const FIVE = PRAYERS as readonly string[]
/** Whether the sheet is due: not shown before, and at least one of the five prayers' alerts on (sunrise and the daily
 *  portion are not a prayer's alert). The same rule serves the first switch and the first open after the update. */
export const shouldAsk = (bells: readonly string[], asked: boolean): boolean => !asked && bells.some((b) => FIVE.includes(b))

/** The full adhan is there for the five prayers on this phone: a recording the server offers approved for each. */
export const fullOffered = (m: SoundManifest, os: 'ios' | 'android' | 'web'): boolean =>
  os !== 'web' && PRAYERS.every((p) => muezzinsFor(m, p, os).some((z) => !!usable(m, fullId(p, z), os)))

/** The choice marked when the sheet opens: «مطلع الأذان», unless the person had already chosen a sound other than the
 *  phone's own (then theirs stays marked, so «تم» never changes it unawares). */
export function markedChoice(current: SoundChoice, prefs: AdhanPrefs, full: boolean): SheetChoice {
  if (full && PRAYERS.every((p) => prefs.modes[p] === 'full' || (p === 'fajr' && prefs.modes[p] === 'short'))) return 'full'
  return current === 'system' ? 'adhan' : current
}

/** The choice's settings: the one prayer sound of the settings, and each prayer's own choice. The sheet answers for
 *  all five, so a prayer's own choice gives way to it (the muezzin, the volume, the iqama and the voice stay); «الأذان
 *  كاملًا» sets the five to it, with «مطلع الأذان» under it where the full one cannot ring (adhan-sound.ts entrySound). */
export function settingsOf(choice: SheetChoice, prefs: AdhanPrefs): { sound: SoundChoice; prefs: AdhanPrefs } {
  // Fajr takes its «الصلاة خير من النوم» (add-on 0072-add275): the whole Fajr adhan is a choice of the Fajr row alone.
  if (choice === 'full') return { sound: 'adhan', prefs: { ...prefs, modes: Object.fromEntries(PRAYERS.map((p) => [p, p === 'fajr' ? 'short' : 'full'])) as Record<Prayer, AdhanMode> } }
  return { sound: choice, prefs: { ...prefs, modes: {} } }
}

/** The opening's file is needed on the phone (the full adhan rings it where the alarm cannot). */
export const needsOpening = (c: SheetChoice) => c === 'adhan' || c === 'full'

export type ApplyDeps = {
  /** Keep the choice now (so it stands after a restart, and the next planning fetches what it lacks). */
  save(sound: SoundChoice, prefs: AdhanPrefs): void
  /** The opening's verified file is on the phone. */
  hasOpening(): boolean
  /** Fetch it (one download however many ask); true once it is on the phone. */
  download(): Promise<boolean>
  /** Plan the alerts again with the saved choice (the full adhan: its alarms, asked from the person's tap). */
  plan(full: boolean): Promise<unknown>
  /** «يُنزَّل الآن» while the file is on its way. */
  onWaiting?(waiting: boolean): void
}

/**
 * «تم»: the choice is saved at once; when it needs the opening and the file is not on the phone yet, it waits for the
 * download, then plans the alerts with it, with nothing to reopen. If the download cannot finish now, the saved choice
 * stays and the phone's own sound stands in (soundFor) until a later planning (launch, return to the app) fetches it.
 */
export async function applySheetChoice(choice: SheetChoice, current: AdhanPrefs, deps: ApplyDeps): Promise<'applied' | 'waiting'> {
  const s = settingsOf(choice, current)
  deps.save(s.sound, s.prefs)
  let ok = true
  if (needsOpening(choice) && !deps.hasOpening()) {
    deps.onWaiting?.(true)
    ok = await deps.download().catch(() => false)
    deps.onWaiting?.(false)
  }
  await deps.plan(choice === 'full').catch(() => undefined)
  return ok ? 'applied' : 'waiting'
}

/** The line under «صوت تنبيه الصلاة» in the settings: the phone's state when the app can read it, else a fixed line
 *  of guidance. `state` null: not readable (today on both systems: no native reader of the ring/silent switch or of
 *  Focus exists in the app; see relay/w1/0072-review-queue/adhan-sheet-1.3/README.md). */
export function silentLine(state: 'silent' | 'sound' | null, t: { silentNow: string; silentMaybe: string }): string | null {
  if (state === 'silent') return t.silentNow
  if (state === 'sound') return null
  return t.silentMaybe
}
