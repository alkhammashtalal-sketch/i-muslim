// «معناه» (item A2 of 1.3; decisions-1.3 #82): the reviewed translation of HadeethEnc's explanation and benefits for one
// hadith in one language, read when its page opens, never before (nothing at start-up waits for it).
// Where it is read, as the reviewed al-Muyassar (web/src/quran/reviewed.ts; reply 0037 §3.4): the web build reads the
// static file /sharh/{lang}/{hadith}.json; the iOS/Android app (API_BASE set) reads the server's copy at
// /api/sharh/{lang}/{hadith} with the connection, and what it kept or its own copy without it
// (web/src/native/offline.ts, the 'file' route of shared/app-files.ts). A missing file (404) means no translation.
import { SHARH_LANGS } from '../../../../shared/app-files'
import { API_BASE, api } from '../../api/base'
import { readSharhFile, type SharhFile } from './sharh-m2-model'

export type { SharhFile, SharhRow } from './sharh-m2-model'

const memo = new Map<string, Promise<SharhFile | null>>()

/** The address of one hadith's file: the static file on the web, the /api/ route in the app. */
export const sharhHref = (lang: string, hadith: string) => (API_BASE ? api(`/api/sharh/${lang}/${hadith}`) : `/sharh/${lang}/${hadith}.json`)

/** The published «معناه» of a hadith in a language, or null (Arabic, a language with none, not published, offline). */
export function getSharhM2(hadith: string, lang: string): Promise<SharhFile | null> {
  if (lang === 'ar' || !SHARH_LANGS.includes(lang) || !/^[1-9]\d{0,6}$/.test(hadith)) return Promise.resolve(null)
  const key = `${lang}/${hadith}`
  let p = memo.get(key)
  if (!p) {
    p = fetch(sharhHref(lang, hadith))
      .then(async (r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? readSharhFile(await r.json(), hadith, lang) : null))
      .catch(() => {
        // No answer at all (offline, and neither kept nor in the app): asked again next time, not remembered as none.
        memo.delete(key)
        return null
      })
    memo.set(key, p)
  }
  return p
}
