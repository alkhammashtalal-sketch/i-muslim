// «مظهر يومك»: the top of «يومك». Kept with the other settings (imuslim.settings.v1, web/src/settings.ts), so it travels
// with them to iCloud and the backup file. Tiny on purpose: the settings and the app read only this file.
// - add-on 0072-add220 §4 and add221 §2: «السماء» (the real sky, full width, no instrument ring) is the new default.
// - add222 §1 (a standing rule): no look is ever removed. «الأصلي» (today's home), «السماء المرسومة» (the earlier drawn
//   design, add226 §1) and the three «سماء» instruments stay choices. A reader who chose a look keeps it; only a reader
//   on the old default (nothing stored: «الأصلي» was never written while it was the default) moves to «السماء».
// - add236 §4 (release 1.3.1): the seventh look, «السماء كلها» (`viewer`): the home shows «السماء» with a pill that opens the
//   full sky viewer; added, never replacing (add222). Under it the home is the sky's own, as under «السماء».
// - add223 «مظهر يومك» and «تراجع»: the six in this order, and the last three looks the reader left (`lookHistory`), so
//   «الشكل السابق» and the toast's «تراجع» can bring one back in one tap.
// - add-on 0072-add255 §2 (Talal 26 November, 14:19 «موافق», 14:25 «نضيفها في 1.3.1»): «السماء في المحراب» (`mihrab`, the
//   board HomeFinal2) is the new default, first in the list; every look before it stays (add222). A reader on the default
//   (nothing stored: the default is never written, settings.ts) moves to it; a reader who chose a look keeps it.
// - add255 §3: the other looks of today's boards, after the default and before the earlier ones: «المخطوطة المذهّبة ١»
//   (`codex1`, board PremiumCodex), «المخطوطة المذهّبة ٢» and «٣» (`codex2`, `codex3`) and «السماء الممتدّة ١، ٢، ٣» (`sky1`, `sky2`, `sky3`, boards PremiumSky, PremiumSky2, PremiumSky3). The mihrab's shape and the header's ornament are sub-options of the default (below).
export const HOME_LOOKS = ['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3', 'sky', 'original', 'drawn', 'khalil', 'zaman', 'maghribi', 'viewer'] as const
export type HomeLook = (typeof HOME_LOOKS)[number]
/** The looks of add255 (built from section skins in their own chunks): never drawn by the sky's engine. */
export const NEW_LOOKS = ['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3'] as const
export type NewLook = (typeof NEW_LOOKS)[number]
export const isNewLook = (look: HomeLook): look is NewLook => (NEW_LOOKS as readonly string[]).includes(look)
export const HOME_LOOK_DEFAULT: HomeLook = 'mihrab'
export const isHomeLook = (x: unknown): x is HomeLook => typeof x === 'string' && (HOME_LOOKS as readonly string[]).includes(x)
/** A stored value → the look; anything unknown (an older app, a typo, nothing) is the default, «السماء في المحراب». */
export const homeLookOf = (x: unknown): HomeLook => (isHomeLook(x) ? x : HOME_LOOK_DEFAULT)
/** The three looks drawn by the instruments' engine (their window and ring). */
export type InstrumentLook = 'khalil' | 'zaman' | 'maghribi'
export const isInstrument = (look: HomeLook): look is InstrumentLook => look === 'khalil' || look === 'zaman' || look === 'maghribi'
/** add226 §1: every look but «الأصلي» changes the sky alone; under it the newest prayer card, «يومك», cards and veil. */
export const changesSkyOnly = (look: HomeLook) => look !== 'original'

/** How many earlier looks are kept (add222 §2: «the last three looks»). */
export const LOOK_HISTORY_MAX = 3
/** A stored history → the looks it names, newest first, known looks only, no repeats, at most three. */
export function lookHistoryOf(x: unknown): HomeLook[] {
  if (!Array.isArray(x)) return []
  const out: HomeLook[] = []
  for (const v of x) if (isHomeLook(v) && !out.includes(v)) out.push(v)
  return out.slice(0, LOOK_HISTORY_MAX)
}
/** The settings' change when the reader picks `next` while on `current` with `history`: the look left goes first in
 *  the history (the one picked leaves it), so «ارجع إليه» always names the look just before this one. Choosing the
 *  look already on changes nothing. */
export function lookChange(current: HomeLook, history: readonly HomeLook[], next: HomeLook): { look: HomeLook; lookHistory: HomeLook[] } | null {
  if (next === current) return null
  const h = [current, ...history.filter((x) => x !== current && x !== next)].slice(0, LOOK_HISTORY_MAX)
  return { look: next, lookHistory: h }
}

// The qibla's mark on the compass looks (Talal's consolidated decision 1.2, 4 November 17:50): B, the flat seal, for
// everyone by default; A, the cube, the person's own choice in «مظهر يومك». Kept with the other settings on the device
// (`qibla` in imuslim.settings.v1), not written while it is the default.
export const QIBLA_STYLES = ['B', 'A'] as const
export type QiblaStyle = (typeof QIBLA_STYLES)[number]
export const QIBLA_DEFAULT: QiblaStyle = 'B'
/** A stored value → the style; anything unknown or absent is B. */
export const qiblaOf = (x: unknown): QiblaStyle => (x === 'A' || x === 'B' ? x : QIBLA_DEFAULT)
/** The looks that draw the qibla: the compass ring of options 1 and 3, and «السماء» on its horizon at night (add223
 *  NightHome; Muhammad Zaman's ring has none). */
export const drawsQibla = (look: HomeLook) => look === 'khalil' || look === 'maghribi' || look === 'sky' || look === 'viewer'

/** The looks whose home is «السماء» (the full sky at the top, add220 §4): «السماء» itself and «السماء كلها», which adds the
 *  pill that opens the viewer (release 1.3.1). */
export const isFullSky = (look: HomeLook): look is 'sky' | 'viewer' => look === 'sky' || look === 'viewer'

// add255 §3: the default look's two sub-options in «مظهر يومك», kept with the other settings (`arch`, `crest`; absent
// means the default, never written): the mihrab's shape («شكل المحراب») and the header's ornament («زينة الرأس»).
export const MIHRAB_ARCHES = ['lobed', 'iwan', 'band'] as const
export type MihrabArch = (typeof MIHRAB_ARCHES)[number]
export const MIHRAB_CRESTS = ['dawn', 'icon', 'crown'] as const
export type MihrabCrest = (typeof MIHRAB_CRESTS)[number]
export const archOf = (x: unknown): MihrabArch => ((MIHRAB_ARCHES as readonly unknown[]).includes(x) ? (x as MihrabArch) : 'lobed')
export const crestOf = (x: unknown): MihrabCrest => ((MIHRAB_CRESTS as readonly unknown[]).includes(x) ? (x as MihrabCrest) : 'dawn')
/** The skins the sub-options choose (sections/registry.ts), for the default look only. */
export const variantSkins = (look: HomeLook, arch: unknown, crest: unknown): { hero?: string; crest?: string } =>
  look === 'mihrab' ? { hero: `mihrab-${archOf(arch)}`, crest: `crest-${crestOf(crest)}` } : {}
