// «الحديث القدسي لليوم» (add-ons 0072-add217–add219, 0072-add225; decisions 231, 251(أ)), a card of «يومك» in the
// family of «حديث اليوم» (../DayCard.tsx HadithOfDay). No book anywhere (add-on 0072-add225 §1: no book name, author,
// Shamela link, chapter heading or footnote).
//   - folded by default (add-on 0072-add177 §0), it opens in place; its header: the title, the narrator line from the
//     text («عَنْ أَبِي هُرَيْرَةَ رضي الله عنه»), then «حديث ١٢ من ١٦٤» in the language's digits with the grade badge
//     and the takhrij in words. Outside Arabic the line is the start of HadeethEnc's own translation, and the grade has
//     its wording in the language beside it;
//   - opened: the count line, the hadith whole as stored (CLAUDE.md §3 rule 4: the cleaning Talal ordered is done in
//     the data, scripts/ingest/qudsi-build.mjs), its grade and takhrij (rule 10), what the entry adds in the same way,
//     then «شارك»;
//   - outside Arabic, HadeethEnc's own translation of the same hadith in the reader's language (human, never a machine
//     translation of the hadith, CLAUDE.md §4), with its grade and takhrij in that language; where it has none, our
//     reviewed «معناه» (the standing rule, add-on 0072-add177 §2). The Worker gives no hadith the reader cannot
//     understand, so a language never sees the Arabic alone;
//   - HadeethEnc's explanation, where the review matched the hadith there, folded under «الشرح», with its link.
// «شارك» shares the text (the hadith, its grade and takhrij, and the translation where there is one) through the
// system's sheet (../../../native/share.ts); with no sheet it is copied.
import { useEffect, useId, useState } from 'react'
import { webOrigin } from '../../../api/base'
import { useI18n } from '../../../i18n'
import { shareLink } from '../../../native/share'
import { fmt, numFmt } from '../../../quran/format'
import { GradeBadge } from '../../hadith/GradeBadge'
import { getSharhM2, type SharhFile } from '../../hadith/sharh-m2'
import { SharhM2 } from '../../hadith/SharhM2'
import { HADITH } from '../../hadith/strings'
import { NAME_DAY } from '../../daily/names/strings-name-day'
import { contentDir } from '../../lang/served'
import { CompactCard, isCompact, SealQuote, useCardView } from '../yourday/Card'
import { glimpse } from '../yourday/glimpse'
import { getQudsiToday, type QudsiDay } from './api'
import { QUDSI } from './strings-qudsi'
import './qudsi.css'

export function QudsiOfDay() {
  const { t, lang, content } = useI18n()
  const s = QUDSI[lang]
  const h = HADITH[lang]
  const view = useCardView()
  const titleId = useId()
  const [got, setGot] = useState<{ content: string; day: QudsiDay } | null>(null)
  const [m2, setM2] = useState<{ id: string; file: SharhFile | null } | null>(null)
  const [copied, setCopied] = useState(false)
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
  const num = numFmt(lang)
  const count = fmt(s.count, { n: num(item.n), m: num(day.m) })
  const badge = <GradeBadge h={{ grade: item.grade, class: 'sahih' }} alt={tr?.grade} altLang={tr?.lang} />

  if (isCompact(view)) {
    const sub = (
      <span className="qd-sub" data-testid="qudsi-sub">
        <span className="qd-n">{count}</span>
        <span className="qd-said">
          {badge}{' '}
          <span className="qd-takhrij" lang="ar" dir="rtl">
            {item.takhrij}
          </span>
        </span>
      </span>
    )
    return tr ? (
      <CompactCard seal={<SealQuote />} title={s.title} line={glimpse(tr.text, 60)} lineLang={tr.lang} under={sub} testId="qudsi-compact" />
    ) : (
      <CompactCard seal={<SealQuote />} title={s.title} line={item.narrator ?? glimpse(item.text, 48)} lineAr under={sub} testId="qudsi-compact" />
    )
  }
  const explanation = (tr ?? (content === 'ar' ? he?.ar : null))?.explanation?.trim() || null
  const heRow = tr ?? he?.ar ?? null
  const share = async () => {
    const lines = [item.text, `${item.takhrij} — ${item.grade}`]
    for (const x of item.more) lines.push('', x.text, ...(x.grade ? [`${x.takhrij ?? ''} — ${x.grade}`.trim()] : []))
    if (tr) lines.push('', tr.text, [tr.grade, tr.attribution].filter(Boolean).join(' · '))
    const text = lines.join('\n').trim()
    const url = heRow?.url ?? `${webOrigin()}/`
    try {
      if ((await shareLink({ title: s.title, text, url }, { text, lang })) === 'shared') return
      await navigator.clipboard.writeText(`${text}\n${url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // closed by the reader
    }
  }
  return (
    <article className="dc-card dc-hadith-card qd-card" aria-labelledby={titleId} data-testid="qudsi-day" data-n={item.n}>
      <h2 className="dc-title" id={titleId}>
        {s.title}
      </h2>
      <p className="qd-count" data-testid="qudsi-count">
        <span className="qd-n">{count}</span>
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
      <div className="qd-actions">
        <button type="button" className="qd-share" onClick={() => void share()} data-testid="qudsi-share">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M12 3v12" />
            <path d="m7.5 7.5 4.5-4.5 4.5 4.5" />
            <path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
          </svg>
          <span>{NAME_DAY[lang].share}</span>
        </button>
        <span className="sr-only" aria-live="polite">
          {copied ? t.copied : ''}
        </span>
      </div>
    </article>
  )
}
