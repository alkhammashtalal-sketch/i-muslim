import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import { fmt, numFmt } from '../format'
import { navigate, mushafPagePath } from '../route'
import { addMushafFont, loadMushaf, mushafFamily, type MushafData } from '../uthmani'
import { PageHead } from '../../v2/reading/ui'
import { useSuras } from '../../v2/reading/useSuraNames'
import { searchWords, setLit, type Hit } from './search'
import { MORE, MUSHAF } from './strings'

// «البحث في القرآن» (add-on 0072-add130 §1.6, the v130 design): by word, in the Complex's Hafs text, each result the
// ayah as the Complex writes it with the found words marked; a result opens its page with those words lit. «الجذر»
// waits for a roots dataset from the fixed sources (an open question): its tab says so, and finds nothing of its own.

export function SearchPage() {
  const { lang } = useI18n()
  const m = MORE[lang]
  const s = MUSHAF[lang]
  const num = numFmt(lang)
  const [tab, setTab] = useState<'word' | 'root'>('word')
  const [q, setQ] = useState('')
  const [data, setData] = useState<MushafData | null>(null)
  const suras = useSuras()
  useEffect(() => {
    addMushafFont('hafs')
    loadMushaf('hafs').then(setData, () => setData(null))
  }, [])
  const res = useMemo(() => (data && tab === 'word' ? searchWords(data, q, { limit: 200 }) : null), [data, q, tab])
  const name = (n: number) => suras?.find((x) => x.n === n)?.name ?? num(n)
  const open = (h: Hit) => {
    setLit(h.page, [h])
    navigate(mushafPagePath(h.page))
  }
  return (
    <div className="rd-page mushaf-search">
      <PageHead title={m.searchTitle} onBack={() => navigate('/quran')} />
      <div className="segmented" role="radiogroup" aria-label={m.searchTitle}>
        {(['word', 'root'] as const).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={tab === t} onClick={() => setTab(t)}>
            {t === 'word' ? m.byWord : m.byRoot}
          </button>
        ))}
      </div>
      <input className="field" type="search" dir="rtl" lang="ar" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m.searchHint} aria-label={m.searchHint} data-testid="quran-search" />
      {tab === 'root' ? (
        <p className="small" role="status">
          {m.rootMissing}
        </p>
      ) : (
        res && (
          <>
            <p className="small" role="status" data-testid="search-count">
              {q.trim().length >= 2 ? (res.total ? fmt(m.results, { n: num(res.total) }) : m.noResults) : ''}
            </p>
            <ol className="ms-results">
              {res.hits.map((h) => {
                const a = data!.suras[h.sura - 1].ayat[h.aya - 1]
                return (
                  <li key={`${h.sura}:${h.aya}`}>
                    <button type="button" className="ms-result" onClick={() => open(h)}>
                      <span className="small">
                        {lang === 'ar' ? `سورة ${name(h.sura)}` : fmt(s.headerLabel, { name: name(h.sura) })} · {num(h.aya)} · {fmt(s.pageN, { n: num(h.page) })}
                      </span>
                      <span className="ms-ayah" lang="ar" dir="rtl" style={{ fontFamily: `'${mushafFamily('hafs')}'` }} aria-hidden="true">
                        {a.words.map((w, i) => (
                          <span key={i}>
                            {h.words.includes(i + 1) ? <mark>{w}</mark> : w}{' '}
                          </span>
                        ))}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
            <p className="small">{m.textFrom}</p>
          </>
        )
      )}
    </div>
  )
}
