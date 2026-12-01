// The hadith's translation from Riyad al-Salihin on IslamHouse (add-ons 0072-add177 §3أ, 0072-add178 §2; the first rule,
// add-on 0072-add160): where HadeethEnc has no translation of the hadith in the reader's language, the same hadith from
// the language's Riyad al-Salihin, a human translation, verbatim, from data/processed/riyad-meanings/<code>.json
// (outside git; scripts/ingest/islamhouse-riyad-build.py), matched by the book's number for it and its Arabic text.
// Shown under the Arabic, which stays; credited with the book's title, its translator and IslamHouse, linked to the
// item's page (.claude/skills/sources-terms). Each language its own chunk; Arabic reads nothing.
import { BookLink } from '../../library/BookLink'
import { LIB } from '../../library/strings-library'
import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { contentDir } from '../lang/served'
import { useTools } from '../daily/ToolParts'
import '../daily/tools.css'
import { riyadCredit, riyadRow, type RiyadFile } from './riyad-meanings-model'

const FILES = import.meta.glob<RiyadFile>('../../../../data/processed/riyad-meanings/*.json', { import: 'default' })

/** The reader's content language's book, once read (null: Arabic, or no book matched in the language). */
export function useRiyadMeanings(): RiyadFile | null {
  const { content } = useI18n()
  const [got, setGot] = useState<{ lang: string; file: RiyadFile | null } | null>(null)
  useEffect(() => {
    let alive = true
    const f = content === 'ar' ? undefined : FILES[`../../../../data/processed/riyad-meanings/${content}.json`]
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

export function RiyadMeaning({ file, id }: { file: RiyadFile | null; id: string }) {
  const { s } = useTools()
  const { lang } = useI18n()
  const row = riyadRow(file, id)
  if (!file || !row) return null
  return (
    <div className="dhikr-hisn hd-riyad-meaning" data-testid={`riyad-meaning-${id}`}>
      <p className="lbl">
        <span data-human="">{s.humanTr}</span>
      </p>
      <p className="txt" lang={file.lang} dir={contentDir(file.lang)} style={{ whiteSpace: 'pre-line' }}>
        {row.text}
      </p>
      <p className="src">
        <a href={file.source.url} target="_blank" rel="noopener noreferrer" data-testid="riyad-credit">
          {riyadCredit(file)}
        </a>
        {/* The book in «المكتبة» (Talal 1 Dec 10:33, item 4): this card shows Bulugh al-Maram's file too (bulugh-meanings.tsx). */}
        {' · '}
        <BookLink id={file.source.url.includes('/books/255802/') ? 'bulugh' : 'riyad'}>{LIB[lang].inLibrary}</BookLink>
      </p>
    </div>
  )
}
