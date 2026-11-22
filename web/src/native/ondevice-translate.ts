// «ترجمة فورية» (add-ons 0072-add242 §2, add243 §2): the iPhone's own on-device translation (Apple's Translation
// framework, iOS 18 and later) through the app's local plugin OnDeviceTranslation (web/ios/App/App/
// OnDeviceTranslationPlugin.swift). Nothing here calls a network: the system translates on the device (the first time
// it may show its own sheet to download the language, then it works offline).
//   - iOS only: on the web and on Android the plugin is not there, so the button is never registered (Android gets ML
//     Kit at its release, add242 §2.6). Below iOS 18 the plugin answers ios18: false: nothing either.
//   - the pair ar → the interface language is asked of LanguageAvailability at every open of the app (the answers are
//     forgotten when the app comes back to the front), never asking the person to download anything to know.
import { Capacitor, registerPlugin } from '@capacitor/core'

export type PairStatus = 'installed' | 'supported' | 'unsupported'
type Plugin = {
  availability(o: { source: string; target: string }): Promise<{ ios18: boolean; status: PairStatus }>
  translate(o: { source: string; target: string; lines: string[] }): Promise<{ lines: string[] }>
  supportedLanguages(): Promise<{ languages: string[] }>
}
export const PLUGIN_NAME = 'OnDeviceTranslation'
const OnDeviceTranslation = registerPlugin<Plugin>(PLUGIN_NAME)

/** The source of every text this translates: the Arabic that stands in. */
export const SOURCE_LANG = 'ar'

/** The app's language code as Apple's Locale.Language reads it (Chinese is the simplified script the app shows). */
export const appleLang = (code: string): string => ({ zh: 'zh-Hans' })[code] ?? code

/** Whether this can be here at all: the iOS app with the plugin built in (not the web, not Android, not an older build). */
export const instantPossible = (): boolean => Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable(PLUGIN_NAME)

/** iOS 18 or later (the plugin says so; false on any error). Asked once per launch. */
let ios18: Promise<boolean> | null = null
export function instantOs(): Promise<boolean> {
  if (!instantPossible()) return Promise.resolve(false)
  ios18 ??= OnDeviceTranslation.availability({ source: SOURCE_LANG, target: 'en' }).then(
    (r) => r.ios18 === true,
    () => false,
  )
  return ios18
}

/** The pair's status per target, for this open of the app (and the answers already in, read without waiting). */
const pairs = new Map<string, Promise<PairStatus>>()
const known = new Map<string, PairStatus>()
/** The pair's status if already answered in this open of the app, else undefined (so a row drawn again never flickers). */
export const knownPair = (target: string): PairStatus | undefined => known.get(target)
export function pairStatus(target: string): Promise<PairStatus> {
  if (!target || target === SOURCE_LANG || !instantPossible()) return Promise.resolve('unsupported')
  let p = pairs.get(target)
  if (!p) {
    p = OnDeviceTranslation.availability({ source: SOURCE_LANG, target: appleLang(target) }).then(
      (r) => (r.ios18 && (r.status === 'installed' || r.status === 'supported') ? r.status : 'unsupported'),
      () => 'unsupported' as const,
    )
    void p.then((s) => known.set(target, s))
    pairs.set(target, p)
  }
  return p
}
/** At every return of the app to the front: ask again (a language may have been downloaded or removed meanwhile). */
export function forgetPairs() {
  pairs.clear()
  known.clear()
}

/** One translation at a time (the plugin hosts one session over the web view). */
let queue: Promise<unknown> = Promise.resolve()
/** Translates the Arabic lines into `target`, in order. Rejects when the person closes the download sheet, or on failure. */
export function translateLines(lines: string[], target: string): Promise<string[]> {
  const run = () => OnDeviceTranslation.translate({ source: SOURCE_LANG, target: appleLang(target), lines }).then((r) => r.lines)
  const p = queue.then(run, run)
  queue = p.catch(() => undefined)
  return p
}

/** For the dev step of relay/w1/0072-review-queue/ondevice-translate-langs.md: the system's list on this device. */
export async function supportedLanguages(): Promise<string[]> {
  if (!instantPossible()) return []
  try {
    return (await OnDeviceTranslation.supportedLanguages()).languages
  } catch {
    return []
  }
}

/** For the tests: forget every answer. */
export function resetInstantForTests() {
  ios18 = null
  pairs.clear()
  known.clear()
  queue = Promise.resolve()
}
