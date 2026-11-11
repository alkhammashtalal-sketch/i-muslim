// «تنبيه قبل الصلاة» (add-on 0072-add68 §3, in the first batch of 1.2 by add-on 0072-add96 §4): a quiet notification
// 15 or 30 minutes before each of the five prayers, the user's choice, off by default, in plain words that only say
// which prayer and how long (no exhortation, no warning: add-on 0072-add68 «لا يُنفّذ»). It does not depend on the
// bells: it can be on with every bell off. Sunrise is not a prayer, so it has none. Local notifications only, planned
// with the rest (bells.ts planAlerts); nothing leaves the device. Pure, no Capacitor: worker/test/pre-prayer-0072.test.ts.

export type PrePrayer = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export type PreKind = 'preFajr' | 'preDhuhr' | 'preAsr' | 'preMaghrib' | 'preIsha'
/** One kind per prayer, so each alert of a day has its own id (bells.ts alertId). */
export const PRE_KINDS: readonly PreKind[] = ['preFajr', 'preDhuhr', 'preAsr', 'preMaghrib', 'preIsha']
export const PRE_PRAYER: Record<PreKind, PrePrayer> = { preFajr: 'fajr', preDhuhr: 'dhuhr', preAsr: 'asr', preMaghrib: 'maghrib', preIsha: 'isha' }
export const isPreKind = (k: unknown): k is PreKind => (PRE_KINDS as readonly unknown[]).includes(k)

/** The choice: the switch, and how long before (add-on 0072-add68 §3: «15 أو 30 دقيقة، باختيار المستخدم»; widened by
 *  add-on 0072-add163 §٣.7 to «قبل الأذان بـ5 أو 10 أو 15 أو 20 أو 30 دقيقة»). The default stays off at 15. */
export type PreAlert = { on: boolean; min: number }
export const PRE_MINUTES = [5, 10, 15, 20, 30] as const
export const PRE_DEFAULTS: PreAlert = { on: false, min: 15 }
export const preMinutes = (n: unknown) => ((PRE_MINUTES as readonly number[]).includes(n as number) ? (n as number) : PRE_DEFAULTS.min)
export const readPre = (v: Partial<PreAlert> | null | undefined): PreAlert => ({ on: v?.on === true, min: preMinutes(v?.min) })
