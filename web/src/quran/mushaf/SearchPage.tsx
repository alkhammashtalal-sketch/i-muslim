import { lazy, useEffect, useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import { fmt, numFmt } from '../format'
import { navigate, mushafPagePath } from '../route'
import { addMushafFont, loadMushaf, mushafFamily, mushafInfo, type MushafData } from '../uthmani'
import { IcSearch } from '../../v2/reading/icons'
import { PageHead } from '../../v2/reading/ui'
import { useSuras } from '../../v2/reading/useSuraNames'
import { InStyle, useApart } from '../../v2/in-style'
import { ROOTS } from './root-strings'
import { loadRoots, rootLabel, type RootsData } from './roots'
import { searchRoot, searchWords, setLit, type Hit } from './search'
import { MORE, MUSHAF } from './strings'

// «البحث في القرآن» (add-on 0072-add130 §1.6, the v130 design): by word, in the Complex's Hafs text, each result the
// ayah as the Complex writes it with the found words marked; a result opens its page with those words lit. «الجذر»
// (add-on 0072-add144 §2) is an extra choice with the same results, on the roots of roots.ts; while their data is not
// here it says it waits for it, as before, and the search by word is unchanged. Its data comes from QUL alone today
// (add-on 0072-add147 §2), so the line under the results names QUL and its link, and the ayat whose words QUL splits
// differently (some words with no root here); a build with the corpus's file names the corpus, as add144 §2 built it.

// The page in «حبر» (theme/reader/SearchInk.tsx), in a build with VITE_THEME_INK=on only; in any other it is null
// (v2/in-style.tsx), and a result's place is parted by the dot as before (in-style.tsx useApart).
const SearchInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/reader/SearchInk')) : null

const CORPUS_SITE = 'https://corpus.quran.com'
const QUL_SITE = 'https://qul.tarteel.ai/resources/morphology/76'
/** Arabic set inside another language's sentence, isolated so its letters and the numbers beside it keep their order. */
const iso = (t: string) => `\u2068${t}\u2069`
/** «الحجر ٧ والصافات ١٣٠»: a list in the interface language's way (a plain comma where Intl.ListFormat is missing). */
function listText(items: string[], lang: string) {
  try {
    return new Intl.ListFormat(lang, { type: 'conjunction' }).format(items)
  } catch {
    return items.join(lang === 'ar' || lang === 'ur' ? '، ' : ', ')
  }
}

export function SearchPage() {
  const { lang } = useI18n()
  const m = MORE[lang]
  const s = MUSHAF[lang]
  const r = ROOTS[lang]
  const num = numFmt(lang)
  const apart = import.meta.env.VITE_THEME_INK === 'on' ? useApart() : null
  const [tab, setTab] = useState<'word' | 'root'>('word')
  const [q, setQ] = useState('')
  const [data, setData] = useState<MushafData | null>(null)
  const [roots, setRoots] = useState<RootsData | 'missing' | null>(null)
  const suras = useSuras()
  useEffect(() => {
    addMushafFont('hafs')
    loadMushaf('hafs').then(setData, () => setData(null))
  }, [])
  useEffect(() => {
    if (tab === 'root' && roots === null) loadRoots(mushafInfo('hafs').v).then(setRoots, () => setRoots('missing'))
  }, [tab, roots])
  const res = useMemo(() => (data && tab === 'word' ? searchWords(data, q, { limit: 200 }) : null), [data, q, tab])
  const rootRes = useMemo(() => (data && tab === 'root' && roots && roots !== 'missing' ? searchRoot(data, roots, q, { limit: 200 }) : null), [data, roots, q, tab])
  const name = (n: number) => suras?.find((x) => x.n === n)?.name ?? num(n)
  const open = (h: Hit) => {
    setLit(h.page, [h])
    navigate(mushafPagePath(h.page))
  }
  const rootsHere = roots !== null && roots !== 'missing'
  // The corpus is in the data only when its file was there at build time (scripts/ingest/roots-build.mjs).
  const withCorpus = rootsHere && roots.sources.includes('qac-0.4')
  const results = (hits: Hit[], two: string[] = []) => (
    <ol className="ms-results">
      {hits.map((h) => {
        const a = data!.suras[h.sura - 1].ayat[h.aya - 1]
        const notes = h.words.filter((w) => two.includes(`${h.sura}:${h.aya}:${w}`))
        return (
          <li key={`${h.sura}:${h.aya}`}>
            <button type="button" className="ms-result" onClick={() => open(h)}>
              {apart ? (
                <span className="small">{apart(`${lang === 'ar' ? `سورة ${name(h.sura)}` : fmt(s.headerLabel, { name: name(h.sura) })} · ${num(h.aya)} · ${fmt(s.pageN, { n: num(h.page) })}`)}</span>
              ) : (
                <span className="small">
                  {lang === 'ar' ? `سورة ${name(h.sura)}` : fmt(s.headerLabel, { name: name(h.sura) })} · {num(h.aya)} · {fmt(s.pageN, { n: num(h.page) })}
                </span>
              )}
              <span className="ms-ayah" lang="ar" dir="rtl" style={{ fontFamily: `'${mushafFamily('hafs')}'` }} aria-hidden="true">
                {a.words.map((w, i) => (
                  <span key={i}>
                    {h.words.includes(i + 1) ? <mark>{w}</mark> : w}{' '}
                  </span>
                ))}
              </span>
              {rootsHere &&
                notes.map((w) => {
                  const [ra, rb] = roots.two![`${h.sura}:${h.aya}:${w}`]
                  return (
                    <span key={w} className="small ms-root-two" data-testid="root-two">
                      {fmt(r.rootTwo, { word: iso(a.words[w - 1]), a: iso(ra ?? r.rootNoRoot), b: iso(rb ?? r.rootNoRoot) })}
                    </span>
                  )
                })}
            </button>
          </li>
        )
      })}
    </ol>
  )
  const page = (
    <div className="rd-page mushaf-search">
      <PageHead title={m.searchTitle} onBack={() => navigate('/quran')} />
      <div className="segmented" role="radiogroup" aria-label={m.searchTitle}>
        {(['word', 'root'] as const).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={tab === t} onClick={() => setTab(t)}>
            {t === 'word' ? m.byWord : m.byRoot}
          </button>
        ))}
      </div>
      <div className="rd-search" role="search" dir="rtl">
        <IcSearch />
        <input
          type="search"
          dir="rtl"
          lang="ar"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tab === 'root' && rootsHere ? r.rootHint : m.searchHint}
          aria-label={tab === 'root' && rootsHere ? r.rootHint : m.searchHint}
          data-testid="quran-search"
        />
      </div>
      {tab === 'root' ? (
        roots === 'missing' ? (
          <p className="small" role="status">
            {m.rootMissing}
          </p>
        ) : (
          rootRes && (
            <>
              <p className="small" role="status" data-testid="search-count">
                {rootRes.root ? fmt(r.rootResults, { root: iso(rootLabel(rootRes.root)), n: num(rootRes.total), m: num(rootRes.ayat) }) : q.trim().length >= 2 && !rootRes.suggest.length ? r.rootNone : ''}
              </p>
              {rootRes.suggest.length > 0 && (
                <div className="ms-root-suggest" data-testid="root-suggest">
                  <p className="small">{r.rootSuggest}</p>
                  <div className="rd-chips">
                    {rootRes.suggest.map((k) => (
                      <button key={k} type="button" className="rd-chip" lang="ar" dir="rtl" aria-label={fmt(r.rootChip, { root: rootLabel(k) })} onClick={() => setQ(rootLabel(k))}>
                        {rootLabel(k)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {results(rootRes.hits, rootRes.two)}
              {rootsHere && roots.gaps && roots.gaps.length > 0 && (
                <p className="small" data-testid="root-gaps">
                  {fmt(r.rootGaps, {
                    list: listText(
                      [...new Set(roots.gaps.map((g) => g.split(':').slice(0, 2).join(':')))].map((g) => {
                        const [sura, aya] = g.split(':').map(Number)
                        const t = `${name(sura)} ${num(aya)}`
                        return lang === 'ar' ? t : iso(t)
                      }),
                      lang,
                    ),
                  })}
                </p>
              )}
              <p className="small" data-testid="root-source">
                {withCorpus ? r.rootFrom : r.rootFromQul}{' '}
                <a href={withCorpus ? CORPUS_SITE : QUL_SITE} target="_blank" rel="noreferrer">
                  {withCorpus ? r.rootSite : r.rootSiteQul}
                </a>
              </p>
            </>
          )
        )
      ) : (
        res && (
          <>
            <p className="small" role="status" data-testid="search-count">
              {q.trim().length >= 2 ? (res.total ? fmt(m.results, { n: num(res.total) }) : m.noResults) : ''}
            </p>
            {results(res.hits)}
            <p className="small">{m.textFrom}</p>
          </>
        )
      )}
    </div>
  )
  return SearchInk ? (
    <InStyle
      ink={
        <SearchInk title={m.searchTitle} onBack={() => navigate('/quran')}>
          {page.props.children}
        </SearchInk>
      }
      ornate={page}
    />
  ) : (
    page
  )
}
