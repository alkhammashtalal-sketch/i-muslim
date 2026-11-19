import { createContext, useContext } from 'react'
import type { Lang } from '../../../shared/api'
import { isInterfaceLang, LANG_REGISTRY, langEntry } from '../../../shared/langs'
import ar from './ar'
import bn from './bn'
import en, { type Strings } from './en'
import es from './es'
import fr from './fr'
import hi from './hi'
import id from './id'
import ms from './ms'
import tr from './tr'
import { overlayLang, withPacks } from './pack-core'
import ur from './ur'

export type { Strings }

/** The languages the interface can be shown in today (shared/langs.ts: the built ones), each by its own name. */
export const LANGS: { code: Lang; native: string; dir: 'rtl' | 'ltr'; reviewed: boolean }[] = LANG_REGISTRY.filter((l) => isInterfaceLang(l.code)).map(
  ({ code, native, dir, reviewed }) => ({ code, native, dir, reviewed }),
)

// The ten's strings beside Arabic; the later languages' from their packs (pack-core.ts).
export const STRINGS: Record<Lang, Strings> = withPacks<Strings>('web/src/i18n#STRINGS', { ar, en, ur, id, ms, tr, fr, es, bn, hi })

/** A language's registry entry (any language of shared/langs.ts, built or waiting). */
export const langMeta = (code: Lang) => langEntry(code)!
/** A language the interface can be shown in today. */
export const isLang = (v: unknown): v is Lang => isInterfaceLang(v)

/** `lang` is the interface language; `content` the language of the sources' translations (the ayat's meanings,
 *  al-Mukhtasar, HadeethEnc), the same as `lang` or any other served language with the English interface (reply 0033
 *  §أ1). Generated explanations and answers stay in `lang`. */
/** `world`: a world language of the any-language layer while it is the interface (web/src/anylang/overlay.ts): `lang`
 *  is then 'en', whose tables read the world language's strings, and `content` the reader's support language. */
export const I18nContext = createContext<{ lang: Lang; t: Strings; content: string; packGen?: number; world?: string | null }>({ lang: 'ar', t: ar, content: 'ar' })
export const useI18n = () => useContext(I18nContext)

/** Whether the interface text is a machine translation to be marked «ترجمة آلية»: every language but the two reviewed
 *  ones, and a world language of the any-language layer, whose interface rides on English's (pack-core.ts setOverlay). */
export const machineUi = (lang: Lang): boolean => overlayLang() !== null || !langEntry(lang)?.reviewed

export const levelLabel = (t: Strings, level: 'A' | 'B' | 'C' | 'D') =>
  ({ A: t.levelA, B: t.levelB, C: t.levelC, D: t.levelD })[level]

// Each language's own digits (add-on 0072-add152 §1): src/i18n/digits.ts.
export { digitsIn, numberLocale, numberingSystem, toWesternDigits } from './digits'
