// Under «معنى الاسم عند العلماء», outside Arabic (add-on 0072-add177 §3د, tier 2): the name's explanation in the
// reader's language from an IslamHouse book translated by people, as the book gives it, with its title, author,
// translator and link; folded, its title the summary (a native disclosure: the keyboard and the screen reader know it).
// An ayah the book quotes in Arabic is its reference, opening it in our Mushaf (the Quran's text only from our data).
import { useEffect, useState, type MouseEvent } from 'react'
import { useI18n } from '../../../i18n'
import { numFmt } from '../../../quran/format'
import { navigate, quranPath } from '../../../quran/route'
import { ayahRefOf, bookSectionsOf, loadNamesBooks, peekNamesBooks, type NamesBooksFile } from './name-books'

export function NameBooks({ n, open }: { n: number; open: boolean }) {
  const { content, lang } = useI18n()
  const [file, setFile] = useState<NamesBooksFile | null>(() => peekNamesBooks(content))
  useEffect(() => {
    let alive = true
    loadNamesBooks(content).then((f) => alive && setFile(f))
    return () => {
      alive = false
    }
  }, [content])
  const sections = bookSectionsOf(content === 'ar' ? null : file, n)
  if (!sections.length) return null
  const num = numFmt(lang)
  const dir = content === 'ur' || content === 'fa' || content === 'ps' || content === 'ku' ? 'rtl' : 'ltr'
  const go = (s: number, a: number) => (e: MouseEvent) => {
    e.preventDefault()
    navigate(quranPath(s, a))
  }
  const byBook = new Map<number, typeof sections>()
  for (const s of sections) byBook.set(s.book.item, [...(byBook.get(s.book.item) ?? []), s])
  return (
    <>
      {[...byBook.values()].map((list) => {
        const b = list[0].book
        return (
          <details key={b.item} className="nb" open={open} lang={content} dir={dir} data-testid="name-islamhouse-book" data-item={b.item}>
            <summary className="nb-head">
              <span className="nb-title">{b.title}</span>
              <span className="nb-by">{[...b.author, ...b.translator.filter((t) => !b.author.includes(t))].join(' · ')}</span>
            </summary>
            {list.map((s) => (
              <section key={s.id} className="nb-sec">
                <p className="nb-h">{s.heading}</p>
                {s.paras.map((p, i) => {
                  if ('t' in p) return <p key={i}>{p.t}</p>
                  const r = 'ayah' in p ? ayahRefOf(p.ayah) : null
                  return r ? (
                    <p key={i} className="nb-ayah">
                      <a href={quranPath(r[0], r[1])} onClick={go(r[0], r[1])}>
                        ﴿{num(r[0])}:{num(r[1])}﴾
                      </a>
                    </p>
                  ) : null
                })}
              </section>
            ))}
            <p className="nb-src">
              <a className="text-link" href={b.url} target="_blank" rel="noopener noreferrer">
                IslamHouse · {b.title} ↗
              </a>
            </p>
          </details>
        )
      })}
    </>
  )
}
