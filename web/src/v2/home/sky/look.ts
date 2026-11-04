// «مظهر يومك» (relay/w1/0072-talal-sky-options.md, improvement 6): the top of «يومك» as it is («الأصلي», the default,
// unchanged to the pixel) or one of the three «سماء» instruments. Kept with the other settings (imuslim.settings.v1,
// web/src/settings.ts), so it travels with them to iCloud and the backup file. Tiny on purpose: the default path loads
// nothing of the sky but this file.
export const HOME_LOOKS = ['original', 'khalil', 'zaman', 'maghribi'] as const
export type HomeLook = (typeof HOME_LOOKS)[number]
export const HOME_LOOK_DEFAULT: HomeLook = 'original'
export const isHomeLook = (x: unknown): x is HomeLook => typeof x === 'string' && (HOME_LOOKS as readonly string[]).includes(x)
/** A stored value → the look; anything unknown (an older app, a typo, nothing) is «الأصلي». */
export const homeLookOf = (x: unknown): HomeLook => (isHomeLook(x) ? x : HOME_LOOK_DEFAULT)
