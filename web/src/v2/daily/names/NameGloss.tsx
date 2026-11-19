// Under the Arabic name, outside Arabic (add-on 0072-add177 §3د): its pronunciation in the reader's script and its
// meaning in the reader's language (name-i18n.ts), on the name's card (home and page), in the names list and in the
// book's sheet. The name itself stays as it is above. Our meaning (method 2) carries «ترجمة آلية»; a human one its book
// and link. Nothing when the language has nothing reviewed: the Arabic name alone, as before.
import { useEffect, useState } from 'react'
import { useI18n } from '../../../i18n'
import { useTools } from '../ToolParts'
import { fill } from '../strings-tools'
import { M2Mark } from '../../method2/M2Mark'
import { glossDir, glossOf, loadNamesI18n, peekNamesI18n, type NamesI18nFile } from './name-i18n'

/** The reader's file: the language of the sources' translations (`content`), as the ayat's meanings are. */
export function useNamesI18n(): { lang: string; file: NamesI18nFile | null } {
  const { content } = useI18n()
  const [file, setFile] = useState<NamesI18nFile | null>(() => peekNamesI18n(content))
  useEffect(() => {
    let alive = true
    loadNamesI18n(content).then((f) => alive && setFile(f))
    return () => {
      alive = false
    }
  }, [content])
  return { lang: content, file: file?.lang === content ? file : null }
}

type Place = 'head' | 'list' | 'sheet'

/** `pronOnly`: the pronunciation alone (the book's small grid; the meaning is in the name's sheet). */
export function NameGloss({ name, n, place, file, lang, pronOnly = false }: { name: string; n?: number; place: Place; file: NamesI18nFile | null; lang: string; pronOnly?: boolean }) {
  const { s, num } = useTools()
  const g0 = glossOf(file, lang, name, n)
  const g = g0 && pronOnly ? (g0.pron ? { ...g0, meaning: null, machine: false, human: null, refs: undefined } : null) : g0
  if (!g) return null
  const dir = glossDir(lang)
  const Tag = place === 'list' ? 'span' : 'div'
  const Line = place === 'list' ? 'span' : 'p'
  return (
    <Tag className={`ng ng-${place}`} data-testid="name-gloss" data-place={place}>
      {g.pron && (
        <Line className="ng-pron" lang={g.arabicScript ? 'ar' : g.tag} dir={g.arabicScript ? 'rtl' : dir} data-testid="name-pron">
          {g.pron}
        </Line>
      )}
      {g.meaning && (
        <Line className="ng-mean" lang={g.tag} dir={dir} data-testid="name-meaning" data-machine={g.machine ? 'true' : undefined}>
          {g.meaning}
          {g.machine && <M2Mark />}
          {g.human && (
            <a className="ng-src" href={g.human.url} target="_blank" rel="noopener noreferrer">
              {[g.human.book, g.human.translator].filter(Boolean).join(' · ')} ↗
            </a>
          )}
          {g.refs?.map((r) => (
            <a key={r.id} className="ng-src" href={r.url} target="_blank" rel="noopener noreferrer" data-testid="name-evidence-ref">
              {s.hadithSource} · {fill(s.hadithNo, { n: num(Number(r.id)) })} ↗
            </a>
          ))}
        </Line>
      )}
    </Tag>
  )
}
