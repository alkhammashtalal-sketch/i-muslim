import { useEffect, useState } from 'react'
import { Rose } from '../components/Ornaments'
import { useI18n } from '../i18n'
import { getExplainStatus, postExplain, type ExplainResult } from '../quran/api'
import { fmt } from '../quran/format'
import './trust.css'
import { ListenText } from '../listen/Listen'
import { explainOffered, METHOD2_DRAFT_LANGS } from '../../../shared/langs'
import { isPaidWorldLang } from '../../../shared/world-langs'

type Props = {
  /** Passage id: an ayah (explained from al-Muyassar) or a book passage (explained from its own text). */
  id: string
  /** Name of what the explanation is made from, in the interface language when we have it (e.g. t.tafsirMuyassar). */
  sourceName: string
  sourceUrl: string
}

/**
 * Rule 12 (CLAUDE.md §3): the text first; a generated explanation only on request. The button reads «بسّط لي» in
 * Arabic and «اشرح لي بلغتي» in the other languages. The box is labelled «شرح آلي», plus «ترجمة آلية» outside
 * Arabic and English, plus «تجريبي» in mock mode, with a link to its source. Hidden when the server switch is off, and
 * in the languages it is not offered in (shared/langs.ts EXPLAIN_LANGS).
 */
export function ExplainBox({ id, sourceName, sourceUrl }: Props) {
  const { t, lang, world } = useI18n()
  const [enabled, setEnabled] = useState(false)
  const [anylang, setAnylang] = useState(false)
  // a world language (add-on 0072-add179 §1): asked in it once the Worker says it explains in the world languages, else
  // in English (the interface's carrier), as before
  // (not one of the 16 with the English interface, add-on 0072-add216 §1: English's explanation for them)
  const asked = world && anylang && isPaidWorldLang(world) ? world : lang
  const [state, setState] = useState<{ key: string; r: ExplainResult | 'loading' } | null>(null)
  const key = `${id}|${asked}`

  useEffect(() => {
    let alive = true
    getExplainStatus().then((s) => {
      if (!alive) return
      setEnabled(s.enabled)
      setAnylang(!!s.anylang)
    })
    return () => {
      alive = false
    }
  }, [])

  // The 32 (shared/langs.ts EXPLAIN_LANGS; add-on 0072-add178 §3.8), and a world language through its carrier. The
  // eight drafts only once the Worker says it reviews their explanations (`anylang`, the deploy of add179): before it,
  // its answer would be a refusal, so no button, as before.
  if (!enabled || !explainOffered(lang) || ((METHOD2_DRAFT_LANGS as readonly string[]).includes(lang) && !anylang)) return null
  const cur = state?.key === key ? state.r : null
  const run = async () => {
    setState({ key, r: 'loading' })
    const r = await postExplain(id, asked)
    setState((s) => (s?.key === key ? { key, r } : s))
  }

  if (!cur)
    return (
      <button type="button" className="btn explain-btn" onClick={run}>
        <Rose size={22} />
        {lang === 'ar' ? t.simplify : t.explainMine}
      </button>
    )
  if (cur === 'loading')
    return (
      <p className="small" role="status">
        {t.readerLoading}
      </p>
    )
  if ('error' in cur)
    return (
      <p className="card-body" role="alert">
        {
          {
            rate_limited: t.errRateLimited,
            answers_limited: t.errAnswersLimited,
            burst: t.errBurst,
            monthly_cap: t.errMonthlyCap,
            unavailable: t.explainUnavailable,
          }[cur.error]
        }
      </p>
    )
  return (
    <section className="explain-box" aria-label={fmt(t.explainFrom, { source: sourceName })}>
      <p className="section-label explain-title">{fmt(t.explainFrom, { source: sourceName })}</p>
      <div className="badges">
        <span className="badge">{t.machineExplanation}</span>
        {((lang !== 'ar' && lang !== 'en') || asked !== lang) && <span className="badge badge-mt">{t.badgeMT}</span>}
        {cur.mock && <span className="badge">{t.demoTag}</span>}
      </div>
      <p className="explanation" dir="auto">
        {cur.text}
      </p>
      {/* The machine explanation in the device's voice, in the interface language (add-on 0072-add14 §2). */}
      <ListenText text={cur.text} lang={asked} role="explanation" />
      <a className="text-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">
        {fmt(t.explainSourceLink, { source: sourceName })}
      </a>
    </section>
  )
}
