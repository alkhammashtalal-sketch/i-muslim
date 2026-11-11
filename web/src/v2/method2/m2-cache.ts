// Method 2's per-language file (data/method2/web/<lang>.json), read when that language is the reader's, as the
// language packs are (web/src/i18n/pack-load.ts) and «أذكار المواقف»'s grades (mawaqif-langs.ts): each language is its
// own chunk of the build, the main bundle carries none, and Arabic reads nothing. The list of the languages with the
// salaf card is a few bytes and read at once, so the card knows whether to show before its words arrive. No React here:
// the notifications' planner (web/src/native/reminders.ts) reads it too.
import index from '../../../../data/method2/web/index.json'
import type { Method2File } from './m2-model'

const FILES = import.meta.glob<Method2File>('../../../../data/method2/web/[a-z][a-z].json', { import: 'default' })
const fileOf = (lang: string) => FILES[`../../../../data/method2/web/${lang}.json`]

/** The languages whose salaf card is wired (reviewed). */
export const SALAF_LANGS: ReadonlySet<string> = new Set(index.salaf)

export const LOADED = new Map<string, Method2File | null>()
const PENDING = new Map<string, Promise<Method2File | null>>()

/** The language's file once (null: Arabic, or a language with nothing reviewed yet). */
export function loadMethod2(lang: string): Promise<Method2File | null> {
  if (LOADED.has(lang)) return Promise.resolve(LOADED.get(lang)!)
  const f = lang === 'ar' ? undefined : fileOf(lang)
  if (!f) {
    LOADED.set(lang, null)
    return Promise.resolve(null)
  }
  let p = PENDING.get(lang)
  if (!p) {
    p = f().then(
      (v) => (LOADED.set(lang, v), PENDING.delete(lang), v),
      // the chunk could not be read: the Arabic alone this time, and the next opening tries again
      () => (PENDING.delete(lang), null),
    )
    PENDING.set(lang, p)
  }
  return p
}

/** The file if it is already read (the notifications' planner, which cannot wait). */
export const peekMethod2 = (lang: string): Method2File | null => LOADED.get(lang) ?? null

