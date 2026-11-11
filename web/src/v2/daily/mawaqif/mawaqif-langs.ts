// «أذكار المواقف»'s grades and takhrij in the reader's language (add-on 0072-add160): HadeethEnc's row of each hadith
// in that language, verbatim, from data/mawaqif-grades/<code>.json (scripts/daily/mawaqif-grades-build.mjs). Each
// language is its own chunk of the build, read when that language is the reader's, as the language packs are
// (web/src/i18n/pack-load.ts): the main bundle carries none of them, and Arabic reads nothing.
import { useEffect, useState } from 'react'
import type { MawaqifTrFile } from '../tr-source'

export { mawaqifTrOf } from '../tr-source'

const FILES = import.meta.glob<MawaqifTrFile>('../../../../../data/mawaqif-grades/*.json', { import: 'default' })
const fileOf = (lang: string) => FILES[`../../../../../data/mawaqif-grades/${lang}.json`]

const LOADED = new Map<string, MawaqifTrFile | null>()
const PENDING = new Map<string, Promise<MawaqifTrFile | null>>()

/** The language's file once (null: Arabic, or a language HadeethEnc has none of these hadiths in). */
export function loadMawaqifTr(lang: string): Promise<MawaqifTrFile | null> {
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

/** The reader's language's file, once it is read (the Arabic lines show at once; this line joins them). */
export function useMawaqifTr(lang: string): MawaqifTrFile | null {
  const [got, setGot] = useState<{ lang: string; file: MawaqifTrFile | null } | null>(null)
  useEffect(() => {
    let alive = true
    if (!LOADED.has(lang)) void loadMawaqifTr(lang).then((file) => alive && setGot({ lang, file }))
    return () => {
      alive = false
    }
  }, [lang])
  return LOADED.get(lang) ?? (got?.lang === lang ? got.file : null)
}
