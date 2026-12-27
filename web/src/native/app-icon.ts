// «أيقونة التطبيق» (add-ons 0072-add30 §2, 0072-add31 §2 and 0072-add32 §3): the Home Screen icon, chosen in the
// settings among four: «المورّقة» (the primary icon, with its dark and tinted appearances), then the alternates, light
// only: «الصافية», «المؤطّرة» and «العاجية».
// The four are the iPhone's alone: the app's plugin AppIcon (web/ios/App/App/AppIconPlugin.swift) calls
// UIApplication.setAlternateIconName, and iOS shows its own notice of the change. The browser has none.
// And two of the occasions (Talal, 27 December 2026: «حتى أيقونة التطبيق لو تسوي لها شيء لرمضان وتتعدل تلقائيا مع دخلة رمضان أو
// العيد … وبعد العيد وبعد رمضان وكذا خلاص ترجع زي ما كانت»), never among the four: occasion-icon.ts alone sets them and takes
// them back. Android has the two as well, by aliases of the launcher's entry (AppIconPlugin.java).
import { registerPlugin } from '@capacitor/core'
import { platform } from './platform'

export type AppIconId = 'ornate' | 'classic' | 'framed' | 'ivory'

/** The four, in their order in the settings; `native` is the alternate icon set's name, null for the primary. */
export const APP_ICONS: { id: AppIconId; native: string | null; thumb: string }[] = [
  { id: 'ornate', native: null, thumb: '/app-icons/ornate.png' },
  { id: 'classic', native: 'AppIconClassic', thumb: '/app-icons/classic.png' },
  { id: 'framed', native: 'AppIconFramed', thumb: '/app-icons/framed.png' },
  { id: 'ivory', native: 'AppIconIvory', thumb: '/app-icons/ivory.png' },
]

/** The occasions' two (scripts/occasion-icons.py). */
export type OccIconId = 'ramadan' | 'eid'
export type AnyIconId = AppIconId | OccIconId
export const OCC_ICONS: { id: OccIconId; native: string; thumb: string }[] = [
  { id: 'ramadan', native: 'AppIconRamadan', thumb: '/app-icons/ramadan.webp' },
  { id: 'eid', native: 'AppIconEid', thumb: '/app-icons/eid.webp' },
]
export const isOccIcon = (id: AnyIconId | null | undefined): id is OccIconId => id === 'ramadan' || id === 'eid'

type Plugin = {
  get(): Promise<{ supported: boolean; name: string | null }>
  set(o: { name: string | null }): Promise<{ name: string | null }>
}
const AppIcon = registerPlugin<Plugin>('AppIcon')

/** The id of an alternate icon set's name; the primary for null or a name this build does not know. */
export const iconIdOf = (name: string | null | undefined): AnyIconId => [...APP_ICONS, ...OCC_ICONS].find((i) => i.native === (name ?? null))?.id ?? 'ornate'

/** The icon on the Home Screen now, or null where it cannot be changed (the browser, an older build). */
export async function currentAppIcon(): Promise<AnyIconId | null> {
  if (platform() === 'web') return null
  try {
    const r = await AppIcon.get()
    return r.supported ? iconIdOf(r.name) : null
  } catch {
    return null
  }
}

/** Sets the icon; iOS shows its own notice. True when the Home Screen now has it (Android: when it is kept, and the launcher takes it
 *  a moment after the app is left; AppIconPlugin.java). Android has the primary and the occasions' two, not the other three. */
export async function setAppIcon(id: AnyIconId): Promise<boolean> {
  const icon = [...APP_ICONS, ...OCC_ICONS].find((i) => i.id === id)
  if (!icon || platform() === 'web' || (platform() === 'android' && icon.native !== null && !isOccIcon(id))) return false
  try {
    const r = await AppIcon.set({ name: icon.native })
    return iconIdOf(r.name) === id
  } catch (e) {
    // the phone's own words, for its log: the person is told nothing, and the icon is tried again (occasion-icon.ts)
    console.warn('[icon] refused', id, e instanceof Error ? e.message : e)
    return false
  }
}
