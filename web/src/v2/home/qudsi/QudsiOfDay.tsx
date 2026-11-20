// «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218; decision 231), a card of «يومك» in the family of «حديث اليوم»
// (../DayCard.tsx HadithOfDay): compact by default (add-on 0072-add177 §0), its title and the hadith's first words; opened,
//   - the number line «١٢ من ١٦٤ — الصحيح المسند من الأحاديث القدسية، للعدوي» in the language's digits, the book's line a
//     link to the hadith's page on shamela.ws (add-on 0072-add218 §2);
//   - the hadith whole, as al-ʿAdawi gives it (CLAUDE.md §3 rule 4), then his takhrij and grade as written (rule 10),
//     and what the entry adds after it (another wording with its own grade line), in the book's order;
//   - outside Arabic, HadeethEnc's own translation of the same hadith in the reader's language (human, never a machine
//     translation of the hadith, CLAUDE.md §4), with its grade and takhrij in that language; where it has none, our
//     reviewed «معناه» (the standing rule, add-on 0072-add177 §2). The Worker gives no hadith the reader cannot
//     understand, so a language never sees the Arabic alone;
//   - HadeethEnc's explanation, where the review matched the hadith there, folded under «الشرح», with its source.
// No share button: «حديث اليوم» has none either (reply 0043 ب); a share card for it would be new design (add-on
// 0072-add217 §2 leaves it for later).
import { useEffect, useId, useState } from 'react'
import { useI18n } from '../../../i18n'
import { fmt, numFmt } from '../../../quran/format'
import { GradeBadge } from '../../hadith/GradeBadge'
import { getSharhM2, type SharhFile } from '../../hadith/sharh-m2'
import { SharhM2 } from '../../hadith/SharhM2'
import { HADITH } from '../../hadith/strings'
import { contentDir } from '../../lang/served'
import { CompactCard, isCompact, SealQuote, useCardView } from '../yourday/Card'
import { getQudsiToday, type QudsiDay } from './api'
import { QUDSI } from './strings-qudsi'
import './qudsi.css'

export function QudsiOfDay() {
  const { lang, content } = useI18n()
  const s = QUDSI[lang]
  const h = HADITH[lang]
  const view = useCardView()
  const titleId = useId()
  const [got, setGot] = useState<{ content: string; day: QudsiDay } | null>(null)
  const [m2, setM2] = useState<{ id: string; file: SharhFile | null } | null>(null)
  useEffect(() => {
    let alive = true
    getQudsiToday(content).then(
      (day) => alive && setGot({ content, day }),
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [content])
  const day = got?.content === content ? got.day : null
  const item = day?.item ?? null
  const he = day?.he ?? null
  const tr = content !== 'ar' && he?.tr?.text?.trim() ? he.tr : null
  const needM2 = !!item && !!he && content !== 'ar' && !tr
  useEffect(() => {
    let alive = true
    if (needM2 && he) void getSharhM2(he.ar.id, content).then((file) => alive && setM2({ id: he.ar.id, file }))
    return () => {
      alive = false
    }
  }, [needM2, he, content])
  if (!day || !item || !day.n) return null
  const m2File = needM2 ? (m2?.id === he!.ar.id ? m2.file : undefined) : null
  const m2Row = m2File?.rows.sharh ?? null
  // outside Arabic: nothing until the meaning is known, and nothing at all without one
  if (content !== 'ar' && !tr && (m2File === undefined || !m2Row)) return null
  if (isCompact(view))
    return tr ? (
      <CompactCard seal={<SealQuote />} title={s.title} glimpseOf={tr.text} lineLang={tr.lang} testId="qudsi-compact" />
    ) : (
      <CompactCard seal={<SealQuote />} title={s.title} glimpseOf={item.text} lineAr testId="qudsi-compact" />
    )
  const num = numFmt(lang)
  const explanation = (tr ?? (content === 'ar' ? he?.ar : null))?.explanation?.trim() || null
  const heRow = tr ?? he?.ar ?? null
  return (
    <article className="dc-card dc-hadith-card qd-card" aria-labelledby={titleId} data-testid="qudsi-day" data-n={item.n}>
      <h2 className="dc-title" id={titleId}>
        {s.title}
      </h2>
      <p className="qd-count" data-testid="qudsi-count">
        <span className="qd-n">{fmt(s.of, { n: num(item.n), m: num(day.m) })}</span>
        {' — '}
        <a className="qd-book" href={item.url} target="_blank" rel="noopener noreferrer" data-testid="qudsi-source">
          {s.source}
        </a>
      </p>
      <div className="qd-body">
        <p className="qd-text" lang="ar" dir="rtl" data-testid="qudsi-text">
          {item.text}
        </p>
        <p className="qd-grade" lang="ar" dir="rtl" data-testid="qudsi-grade">
          <span className="qd-takhrij">{item.takhrij}</span> <GradeBadge h={{ grade: item.grade, class: 'sahih' }} />
        </p>
        {item.more.map((x, k) => (
          <div className="qd-more" key={k}>
            <p className="qd-text" lang="ar" dir="rtl">
              {x.text}
            </p>
            {x.grade && (
              <p className="qd-grade" lang="ar" dir="rtl">
                <span className="qd-takhrij">{x.takhrij}</span> <GradeBadge h={{ grade: x.grade, class: 'sahih' }} />
              </p>
            )}
          </div>
        ))}
      </div>
      {/* HadeethEnc's own translation of the same hadith in the content language (human), its grade and takhrij in it */}
      {tr && (
        <div className="dc-hadith-tr" data-testid="qudsi-tr">
          <p className="dc-tr-label">{h.translation}</p>
          <p className="dc-tr-text" lang={tr.lang} dir={contentDir(tr.lang)}>
            {tr.text}
          </p>
          {(tr.grade || tr.attribution) && (
            <p className="qd-tr-by" lang={tr.lang} dir={contentDir(tr.lang)}>
              {[tr.grade, tr.attribution].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      )}
      {/* Where HadeethEnc has none in the language: our reviewed «معناه», its explanation translated and marked. */}
      {!tr && m2File && m2Row && (
        <div className="dc-hadith-tr" data-testid="qudsi-m2">
          <SharhM2 file={m2File} row={m2Row} field="sharh" withSource />
        </div>
      )}
      {explanation && heRow && (
        <details className="qd-sharh" data-testid="qudsi-sharh">
          <summary>{h.explanation}</summary>
          <p className="qd-sharh-text" lang={heRow.lang} dir={contentDir(heRow.lang)}>
            {explanation}
          </p>
          <a className="qd-he" href={heRow.url} target="_blank" rel="noopener noreferrer">
            {h.sourceName}
          </a>
        </details>
      )}
    </article>
  )
}
