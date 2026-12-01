// The hadith's translation from an-Nawawi's Forty on IslamHouse (add-ons 0072-add177 §3أ, 0072-add178 §2; the first
// rule, add-on 0072-add160): the same hadith in the reader's language from the language's book, a human translation,
// verbatim and line by line, from data/processed/forty-meanings/<code>.json (outside git; a tree without it shows the Arabic as before) (scripts/ingest/islamhouse-forty-build.py), matched by
// the hadith's number and its Arabic text. Shown under the Arabic, which stays; credited with the book's title, its
// translator and IslamHouse, linked to the item's page, as IslamHouse's policy asks (.claude/skills/sources-terms).
// Each language its own chunk, read when the Forty opens in it; Arabic reads nothing.
import { BookLink } from '../../library/BookLink'
import { LIB } from '../../library/strings-library'
import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { contentDir } from '../lang/served'
import { useTools } from '../daily/ToolParts'
import '../daily/tools.css'
import { fortyCredit, fortyRow, type FortyFile } from './forty-meanings-model'

const FILES = import.meta.glob<FortyFile>('../../../../data/processed/forty-meanings/*.json', { import: 'default' })

/** The reader's content language's book, once read (null: Arabic, or no book matched in the language). */
export function useFortyMeanings(): FortyFile | null {
  const { content } = useI18n()
  const [got, setGot] = useState<{ lang: string; file: FortyFile | null } | null>(null)
  useEffect(() => {
    let alive = true
    const f = content === 'ar' ? undefined : FILES[`../../../../data/processed/forty-meanings/${content}.json`]
    if (!f) setGot({ lang: content, file: null })
    else
      f().then(
        (file) => alive && setGot({ lang: content, file }),
        () => alive && setGot({ lang: content, file: null }),
      )
    return () => {
      alive = false
    }
  }, [content])
  return got?.lang === content ? got.file : null
}

export function FortyMeaning({ file, id }: { file: FortyFile | null; id: string }) {
  const { s } = useTools()
  const { lang } = useI18n()
  const row = fortyRow(file, id)
  if (!file || !row) return null
  return (
    <div className="dhikr-hisn wd-forty-meaning" data-testid={`forty-meaning-${id}`}>
      <p className="lbl">
        <span data-human="">{s.humanTr}</span>
      </p>
      <p className="txt" lang={file.lang} dir={contentDir(file.lang)} style={{ whiteSpace: 'pre-line' }}>
        {row.text}
      </p>
      <p className="src">
        <a href={file.source.url} target="_blank" rel="noopener noreferrer" data-testid="forty-credit">
          {fortyCredit(file)}
        </a>
        {/* The book in «المكتبة» (Talal 1 Dec 10:33, item 4). */}
        {' · '}
        <BookLink id="forty">{LIB[lang].inLibrary}</BookLink>
      </p>
    </div>
  )
}
