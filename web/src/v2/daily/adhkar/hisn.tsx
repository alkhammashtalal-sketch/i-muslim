// The dhikr's meaning from «حصن المسلم» on IslamHouse (decision 15 of 1.3; the first rule, add-on 0072-add160): the
// translation paragraph of the same dhikr in the reader's language, a human translation, verbatim, from
// data/hisn-meanings/<code>.json (scripts/ingest/islamhouse-hisn-build.py). Shown under the Arabic, which stays; credited
// «Hisn al-Muslim · <translator or publisher> · IslamHouse» with the item's page, as IslamHouse's policy asks
// (.claude/skills/sources-terms). A dhikr with no confident match shows what it showed before. Each language is its own
// chunk, read when it is the reader's (as data/mawaqif-grades): the main bundle carries none, and Arabic reads nothing.
import { BookLink } from '../../../library/BookLink'
import { LIB } from '../../../library/strings-library'
import { useEffect, useState } from 'react'
import { useI18n } from '../../../i18n'
import { contentDir } from '../../lang/served'
import { useTools } from '../ToolParts'
import '../tools.css'
import { hisnCredit, hisnRow, type HisnFile } from './hisn-model'

export type { HisnFile }

const FILES = import.meta.glob<HisnFile>('../../../../../data/hisn-meanings/*.json', { import: 'default' })
const fileOf = (lang: string) => FILES[`../../../../../data/hisn-meanings/${lang}.json`]

const LOADED = new Map<string, HisnFile | null>()
const PENDING = new Map<string, Promise<HisnFile | null>>()

/** The language's file once (null: Arabic, or a language with no edition matched). */
export function loadHisn(lang: string): Promise<HisnFile | null> {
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
      // the chunk could not be read: no meaning this time, and the next opening tries again
      () => (PENDING.delete(lang), null),
    )
    PENDING.set(lang, p)
  }
  return p
}

/** The reader's content language's file, once it is read. */
export function useHisn(): HisnFile | null {
  const { content } = useI18n()
  const [got, setGot] = useState<{ lang: string; file: HisnFile | null } | null>(null)
  useEffect(() => {
    let alive = true
    if (!LOADED.has(content)) void loadHisn(content).then((file) => alive && setGot({ lang: content, file }))
    return () => {
      alive = false
    }
  }, [content])
  return LOADED.get(content) ?? (got?.lang === content ? got.file : null)
}

/** The meaning under a dhikr: `k` its key in the file («part:id», «id», «mq:<situation>-<index>»). Nothing when the
 *  file has no row for it. */
export function HisnMeaning({ file, k }: { file: HisnFile | null; k: string }) {
  const { s } = useTools()
  const { lang } = useI18n()
  const row = hisnRow(file, k)
  if (!file || !row) return null
  return (
    <div className="dhikr-hisn" data-testid={`hisn-${k}`}>
      <p className="lbl">
        {s.hisnLabel} · <span data-human="">{s.humanTr}</span>
      </p>
      <p className="txt" lang={file.lang} dir={contentDir(file.lang)}>
        {row.text}
      </p>
      <p className="src">
        <a href={file.source.url} target="_blank" rel="noopener noreferrer" data-testid="hisn-credit">
          {hisnCredit(s.hisnBook, file.source.by)}
        </a>
        {/* The book in «المكتبة» (Talal 1 Dec 10:33, item 4). */}
        {' · '}
        <BookLink id="hisn">{LIB[lang].inLibrary}</BookLink>
      </p>
    </div>
  )
}
