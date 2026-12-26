// Two kinds of static files of web/public that the iOS/Android app reads from the server with the connection, and from
// its own copy without it (reply 0037 §3.4): before, the app carried them unchanged until its next store update.
//   GET /api/config/hijri               → config/hijri.json (the global Hijri offset, set after the announcement)
//   GET /api/reviewed/:lang/:sura/:aya  → explain/:lang/:sura_:aya.json (the reviewed al-Muyassar translations)
//   GET /api/sharh/:lang/:hadith        → sharh/:lang/:hadith.json («معناه»: HadeethEnc's explanation and benefits
//                                          translated by method 2 and reviewed, scripts/translate/publish-sharh-m2.mjs)
// The Worker answers these routes with the deployed files' own bytes (worker/src/app-files.ts); the app's offline layer
// falls back to the same file inside the app (web/src/native/offline.ts). The web build keeps reading the static files
// themselves, served without the Worker. One definition for both sides.

/** The languages the reviewed translations are published in: the nine interface languages besides Arabic, German and
 *  Portuguese (A1 batch 1), Hausa (add-on 0072-add178 §3.3, decision 146), and Somali, Amharic and Yoruba (add239 §1: their first reviewed files, the independent crossCheck of decision 169). Add a language here when its first reviewed
 *  file is published; native-app-0037 checks every published file is served. */
export const REVIEWED_LANGS: readonly string[] = ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'de', 'pt', 'ha', 'so', 'am', 'yo']

/** The languages «معناه» is published in (item A2 of 1.3): the 23 reviewed languages of method 2 (shared/langs.ts
 *  EXPLAIN_LANGS) but Arabic, then the seven of the eight drafts whose rows passed the Opus translation and the Sonnet
 *  crossCheck of decision 169 and were published (1.3.1: am, ha, ml, ps, so, ta, yo), and Kurdish, which has none yet: the app
 *  asks the server only for a language named here (web/src/v2/hadith/sharh-m2.ts), and 1.4.0 lives months with no update, so what is
 *  published later for Kurdish readers must find its way open. Written out: this file is read by the Worker and the app alike,
 *  with no import. */
export const SHARH_LANGS: readonly string[] = ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ru', 'zh', 'sw', 'de', 'uz', 'bs', 'tl', 'th', 'vi', 'ja', 'pt', 'it', 'az', 'am', 'ha', 'ml', 'ps', 'so', 'ta', 'yo', 'ku']

const n = (s: string, max: number) => {
  const v = Number(s)
  return v >= 1 && v <= max ? v : null
}

/** The file in web/public (no leading slash) that an /api/ path stands for, or null when it is not one of them. */
export function appFileOf(pathname: string): string | null {
  if (pathname === '/api/config/hijri') return 'config/hijri.json'
  const m = pathname.match(/^\/api\/reviewed\/([a-z]{2})\/([1-9]\d{0,2})\/([1-9]\d{0,2})$/)
  if (m && REVIEWED_LANGS.includes(m[1]) && n(m[2], 114) && n(m[3], 286)) return `explain/${m[1]}/${m[2]}_${m[3]}.json`
  const h = pathname.match(/^\/api\/sharh\/([a-z]{2})\/([1-9]\d{0,6})$/)
  if (h && SHARH_LANGS.includes(h[1])) return `sharh/${h[1]}/${h[2]}.json`
  return null
}
