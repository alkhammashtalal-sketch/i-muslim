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

/** A quote left in Arabic inside a left-to-right meaning (decision 133: the words of an ayah or hadith with no human
 *  translation in the language stay Arabic between «»): set apart right to left, so its words and its marks keep their
 *  order across a line break. In a right-to-left language (fa, ur, ps, ku) the line is already right to left, and a
 *  quote there may be the language's own words. */
const ARABIC_QUOTE = /(«[^«»]*[\u0600-\u06ff][^«»]*»)/
const withArabicQuotes = (text: string) =>
  text.split(ARABIC_QUOTE).map((part, i) =>
    i % 2 ? (
      <bdi key={i} lang="ar" dir="rtl" data-testid="name-meaning-ar">
        {part}
      </bdi>
    ) : (
      part
    ),
  )

/** `pronOnly`: the pronunciation alone (the book's small grid; the meaning is in the name's sheet). */
export function NameGloss({ name, n, place, file, lang, pronOnly = false }: { name: string; n?: number; place: Place; file: NamesI18nFile | null; lang: string; pronOnly?: boolean }) {
  const { s, num } = useTools()
  const g0 = glossOf(file, lang, name, n)
  const g = g0 && pronOnly ? (g0.pron ? { ...g0, meaning: null, machine: false, human: null, refs: undefined } : null) : g0
  if (!g) return null
  const dir = glossDir(lang)
  const Tag = place === 'list' ? 'span' : 'div'
  const Line = place === 'list' ? 'span' : 'p'
  // In the list the row is itself the link to the name's page: no link inside a link (an <a> in an <a> is invalid, and
  // the screen reader and the tap reach only one), so the credit and the evidence's reference are its text there; the
  // name's page carries their links.
  const src = (href: string, text: string, key?: string, testId?: string) =>
    place === 'list' ? (
      <span key={key} className="ng-src" data-testid={testId}>
        {text}
      </span>
    ) : (
      <a key={key} className="ng-src" href={href} target="_blank" rel="noopener noreferrer" data-testid={testId}>
        {text} ↗
      </a>
    )
  return (
    <Tag className={`ng ng-${place}`} data-testid="name-gloss" data-place={place}>
      {g.pron && (
        <Line className="ng-pron" lang={g.arabicScript ? 'ar' : g.tag} dir={g.arabicScript ? 'rtl' : dir} data-testid="name-pron">
          {g.pron}
        </Line>
      )}
      {g.meaning && (
        <Line className="ng-mean" lang={g.tag} dir={dir} data-testid="name-meaning" data-machine={g.machine ? 'true' : undefined}>
          {dir === 'ltr' ? withArabicQuotes(g.meaning) : g.meaning}
          {g.machine && <M2Mark />}
          {g.human && src(g.human.url, [g.human.book, g.human.translator].filter(Boolean).join(' · '))}
          {g.refs?.map((r) => src(r.url, `${s.hadithSource} · ${fill(s.hadithNo, { n: num(Number(r.id)) })}`, r.id, 'name-evidence-ref'))}
        </Line>
      )}
    </Tag>
  )
}
