// «عن الترجمات» at /today/translations (add-on 0072-add160 §ج5; CLAUDE.md §1, the first rule): for the reader's
// content language, plainly, what reaches them translated by people and by whom (with the source's name, version and
// link from data/sources.json), what by machine (the interface unless its language is reviewed, the lessons' own words,
// any other machine text the audit counts), and what is still in Arabic alone or with English only, with the counts of
// the language-barrier audit. Two fixed lines: the Arabic original is always shown; the ayah's and the hadith's text are
// never machine-translated. «أبلغ عن خطأ» opens the existing report on «ترجمة». Reached from «المصادر والشكر».
// The rows come from about-translations-model.ts (the data's facts); the words from ABOUT_TR.
import { lazy, useEffect, useState, type ReactNode } from 'react'
import { langEntry } from '../../../../shared/langs'
import { useI18n } from '../../i18n'
import { fmt, numFmt } from '../../quran/format'
import { Screen } from '../daily/Screen'
import { InStyle } from '../in-style'
import { uiName } from '../lang/served'
import { loadSummary, type TranslationsSummary } from './about-translations-data'
import { aboutModel, groupLabel, type Row as RowData } from './about-translations-model'
import { ABOUT_TR } from './about-translations-strings'
import { IconFlag } from './icons'
import { ReportErrorSheet } from './ReportError'
import { SOURCES_UI } from './strings'
import './sources.css'
import './about-translations.css'

// The page in «حبر» (theme/about/TranslationsInk.tsx), in a build with VITE_THEME_INK=on only; in any other it is null
// (v2/in-style.tsx).
const TranslationsInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/about/TranslationsInk')) : null

/** One line: what it is, who translated it, its source and version (a link), and how many. */
function Row({ kind, id, name, by, link, note, count }: RowData) {
  return (
    <li className="at-row" data-kind={kind} data-item={id}>
      <span className="at-row-name">{name}</span>
      {by && (
        <span className="at-row-by">
          <bdi>{by}</bdi>
        </span>
      )}
      {note && <span className="at-row-note">{note}</span>}
      {link && (
        <a className="at-link" href={link.href} target="_blank" rel="noopener noreferrer" data-source={link.source}>
          {link.label}
        </a>
      )}
      {count && <span className="at-row-count">{count}</span>}
    </li>
  )
}

function Section({ id, title, children }: { id: 'human' | 'machine' | 'barrier'; title: string; children: ReactNode }) {
  return (
    <section className="at-section" aria-labelledby={`at-${id}`} data-section={id}>
      <h2 id={`at-${id}`} className="at-h">
        {title}
      </h2>
      <div className="sr-card at-card">{children}</div>
    </section>
  )
}

export function AboutTranslations() {
  const { lang, content, t } = useI18n()
  const s = ABOUT_TR[lang]
  const ui = SOURCES_UI[lang]
  const num = numFmt(lang)
  const key = `${content}|${lang}`
  const [data, setData] = useState<{ key: string; c: TranslationsSummary | null; l: TranslationsSummary | null } | null>(null)
  const [report, setReport] = useState(false)

  useEffect(() => {
    let alive = true
    Promise.all([loadSummary(content), loadSummary(lang)]).then(([c, l]) => alive && setData({ key, c, l }))
    return () => {
      alive = false
    }
  }, [content, lang, key])

  const ready = data?.key === key ? data : null
  const model = ready ? aboutModel({ c: ready.c, l: ready.l, lang, content, s, t, num }) : null
  // the reading language by its own name when it is the interface's, else by its name in the interface language
  const name = content === lang ? (langEntry(content)?.native ?? uiName(content, lang)) : uiName(content, lang)

  const page = (
    <Screen title={s.title}>
      {content !== 'ar' && <p className="sr-intro">{fmt(s.intro, { lang: name })}</p>}

      <section className="sr-card at-card at-always" aria-labelledby="at-always" data-section="always">
        <h2 id="at-always" className="at-h">
          {s.alwaysTitle}
        </h2>
        <ul>
          <li>{s.alwaysArabic}</li>
          <li>{s.alwaysNoMt}</li>
          {/* the Arabic reader reads the originals: nothing of theirs is a translation */}
          {content === 'ar' && <li>{s.allOriginal}</li>}
        </ul>
      </section>

      {model && (
        <>
          {model.human.length > 0 && (
            <Section id="human" title={s.humanTitle}>
              <ul className="at-list">
                {model.human.map((r) => (
                  <Row key={r.id} {...r} />
                ))}
              </ul>
            </Section>
          )}

          {model.machine.length > 0 && (
            <Section id="machine" title={s.machineTitle}>
              <ul className="at-list">
                {model.machine.map((r) => (
                  <Row key={r.id} {...r} />
                ))}
              </ul>
            </Section>
          )}

          {content !== 'ar' && (
            <Section id="barrier" title={s.barrierTitle}>
              {!model.barrier ? (
                <p className="at-plain">{s.notMeasured}</p>
              ) : model.barrier.length === 0 ? (
                <p className="at-plain">{s.noneLeft}</p>
              ) : (
                <>
                  <p className="at-plain at-muted">{s.barrierNote}</p>
                  {model.barrier.map(({ field, rows }) => (
                    <div key={field} className="at-barrier" data-barrier={field}>
                      <h3 className="at-h3">{s[field]}</h3>
                      <ul className="at-counts">
                        {rows.map(({ group, n }) => (
                          <li key={group} data-group={group}>
                            <span>{groupLabel(s, group)}</span>
                            <span className="at-num">{num(n)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  <p className="at-plain at-muted at-small">{s.measured}</p>
                </>
              )}
            </Section>
          )}
        </>
      )}

      <section className="sr-card sr-err" aria-labelledby="at-err-h">
        <h2 id="at-err-h">{s.reportTitle}</h2>
        <p>{ui.errBody}</p>
        <button type="button" className="sr-btn sr-btn-primary" aria-haspopup="dialog" onClick={() => setReport(true)} data-testid="about-translations-report">
          <IconFlag />
          {ui.report}
        </button>
      </section>

      <ReportErrorSheet open={report} onClose={() => setReport(false)} kind="translation" />
    </Screen>
  )
  return TranslationsInk ? <InStyle ink={<TranslationsInk title={s.title}>{page.props.children}</TranslationsInk>} ornate={page} /> : page
}
