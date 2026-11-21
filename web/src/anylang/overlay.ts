// A world language as the interface (add-on 0072-add179 §1, add-on 0072-add181 §3). The app's `lang` stays 'en' for
// every typed table and every path of the 32 (shared/langs.ts is unchanged), and while a world language is chosen:
//   - English's tables read its pack's strings (pack-core.ts setOverlay), English where a string has not arrived;
//   - numbers and dates take its tag and digits (digits.ts setWorldDigits);
//   - the root takes its lang, its direction from its script, and the font and line-break marks (layout.ts);
//   - the content (the meanings, the hadiths) is in the support language the reader keeps in the settings.
// Choosing one of the 32 again lifts all of it. Nothing here waits for the network: what is stored is drawn at once.
import type { Lang } from '../../../shared/api'
import { isEnglishUi, isWorldLang, supportOf, worldLang, type WorldLang } from '../../../shared/world-langs'
import { setWorldDigits } from '../i18n/digits'
import { overlayLang, packTable, setOverlay } from '../i18n/pack-core'
import { layoutOf, rootAttrs, type Layout } from './layout'
import { ANYLANG_AR, ANYLANG_EN, ANYLANG_TABLE_ID, type AnyKey } from './strings'
import { registerStored } from './ui-pack'
import { readyUi } from './ready-ui'
import { hasStaticUi, usesEnglishUi } from '../../../shared/static-ui'
import { loadStaticUi } from './static-ui'

/** The world language chosen, if any (a code no longer listed is dropped). */
export const worldOf = (code: unknown): WorldLang | null => (isWorldLang(code) ? worldLang(code)! : null)

/** Makes a world language the interface (null: the 32's own again). Returns its layout. One of the 16 with the English
 *  interface (add-on 0072-add216 §1) is English's own: no strings, digits or layout of its own. */
export function activateWorld(code: string | null): Layout | null {
  const w = worldOf(code)
  if (!w || (usesEnglishUi(w.code) && !readyUi(w.code))) {
    setOverlay(null)
    setWorldDigits(null)
    return null
  }
  // one of the 16 whose interface the app carries (ready-ui.ts, release 1.3.1): its own digits and strings, from the file
  if (isEnglishUi(w.code) && readyUi(w.code)) {
    setWorldDigits({ tag: w.tag, numbering: w.numbering })
    setOverlay(w.code)
    return layoutOf(w)
  }
  // its digits with its strings: from the start when some of its interface is stored, else once a part arrives (App)
  if (hasStaticUi(w.code)) void loadStaticUi(w.code)
  setWorldDigits(registerStored(w.code) || hasStaticUi(w.code) ? { tag: w.tag, numbering: w.numbering } : null)
  setOverlay(w.code)
  return layoutOf(w)
}

/** The world language's digits, once its interface has begun to arrive (App, on each part). */
export const worldDigitsOn = (l: Layout | null) => setWorldDigits(l ? { tag: l.tag, numbering: l.numbering } : null)

/** The root's lang, dir and marks for the interface (the world language's, or the 32's as before). */
export function applyRoot(root: HTMLElement, layout: Layout | null, own: { tag: string; dir: 'rtl' | 'ltr' }) {
  root.lang = layout?.tag ?? own.tag
  root.dir = layout?.dir ?? own.dir
  for (const [k, v] of Object.entries(rootAttrs(layout))) {
    if (v === null) root.removeAttribute(k)
    else root.setAttribute(k, v)
  }
}

/** One of the layer's own strings in the interface language: Arabic's, the world language's where its pack has it, else
 *  English's. `vars` fills {name} slots. */
export function anyText(key: AnyKey, lang: Lang, vars: Record<string, string> = {}): string {
  const w = overlayLang()
  const raw = lang === 'ar' ? ANYLANG_AR[key] : w && lang === 'en' ? (packTable(w, ANYLANG_TABLE_ID)?.[key] ?? ANYLANG_EN[key]) : ANYLANG_EN[key]
  return raw.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m)
}

/** The support language a reader of a world language starts with (its own meanings where the app serves them). */
export const defaultSupport = (code: string) => supportOf(code)
