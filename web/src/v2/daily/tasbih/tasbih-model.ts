// The tasbih's words, steps and saved state, shared by the screen (Tasbih.tsx) and the iOS widgets (reply 0046,
// web/src/native/widget-data.ts), so both count the same words the same way. The words are cut at run time from
// sahih hadiths (data/tasbih-after-prayer.json: 5475 and 10947), and «بعد الصلاة» follows hadith 10948 word for word.
import data from '../../../../../data/tasbih-after-prayer.json'
import { cutVerbatim } from '../verbatim'
import { deviceStorage } from '../../../storage/device'

export type Limit = 33 | 100 | 0
export type TasbihSaved = { day: string; total: number; word: number; limit: Limit; n: number; custom: string; vibrate: boolean; after: boolean; step: number }
export const TASBIH_KEY = 'muslim.tasbih.v1'
export const tasbihToday = () => new Date().toLocaleDateString('en-CA')
export const TASBIH_DEFAULTS: TasbihSaved = { day: tasbihToday(), total: 0, word: 0, limit: 33, n: 0, custom: '', vibrate: true, after: false, step: 0 }
export const TASBIH_HADITHS = [...new Set([data.id, ...data.words.map((w) => w.id)])]

export function loadTasbih(): TasbihSaved {
  try {
    const v = { ...TASBIH_DEFAULTS, ...(JSON.parse(deviceStorage.getItem(TASBIH_KEY) ?? '{}') as Partial<TasbihSaved>) }
    return v.day === tasbihToday() ? v : { ...v, day: tasbihToday(), total: 0 }
  } catch {
    return TASBIH_DEFAULTS
  }
}

/** One tap on the count, the same for the screen in both its designs (Tasbih.tsx, polish/tasbih/TasbihPremium.tsx):
 *  the state after it and the vibration it asks for (ms: 15 a tap, 200 the end of a round; null none). After the prayer
 *  it goes 33, 33, 33, then the hundredth, each step moving on by itself and the last one staying done; a free count
 *  stays full at its limit and starts again at one on the next tap. The saved state's shape is not changed by it. */
export function tasbihTap(v: TasbihSaved, steps: readonly { count: number }[]): { v: TasbihSaved; buzz: 15 | 200 | null } {
  if (v.after) {
    const lim = steps[v.step]?.count ?? 1
    const last = v.step >= steps.length - 1
    if (last && v.n >= lim) return { v, buzz: null }
    const n = v.n + 1
    if (n < lim) return { v: { ...v, total: v.total + 1, n }, buzz: 15 }
    return { v: last ? { ...v, total: v.total + 1, n } : { ...v, total: v.total + 1, n: 0, step: v.step + 1 }, buzz: 200 }
  }
  const n = v.limit && v.n >= v.limit ? 1 : v.n + 1
  return { v: { ...v, total: v.total + 1, n }, buzz: v.limit && n === v.limit ? 200 : 15 }
}

/** A count shown as the lone Arabic zero, «٠» or «۰», which the fonts draw as a small dot (tasbih-premium.md item 4):
 *  the screen draws it larger so it reads as a zero. */
export const isDotZero = (shown: string) => /^[٠۰]$/.test(shown)

/** The words, with the source's own diacritics, cut from the hadith texts. */
export const tasbihWords = (texts: Record<string, { text: string }>) =>
  data.words.map((w) => {
    const located = cutVerbatim(texts[w.id].text, w.phrase)
    return located && w.cut ? cutVerbatim(located, w.cut) : located
  })

/** «بعد الصلاة»: 33, 33, 33, then the hundredth, as hadith 10948 words them. */
export const tasbihSteps = (texts: Record<string, { text: string }>) =>
  data.steps.map((x) => ({ words: cutVerbatim(texts[data.id].text, x.phrase), label: x.label ? cutVerbatim(texts[data.id].text, x.label) : null, count: x.count }))

/** The other narration of the session on the lock screen (add-on 0072-add19 §3): hadith 6259, 33, 33, then 34, each
 *  step's word cut from its text. */
export const TASBIH_ALT_ID = data.alt.id
export const tasbihAltSteps = (texts: Record<string, { text: string }>) =>
  data.alt.steps.map((x) => ({ words: cutVerbatim(texts[data.alt.id].text, x.phrase), label: cutVerbatim(texts[data.alt.id].text, x.label), count: x.count }))
