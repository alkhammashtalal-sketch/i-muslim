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
// In «يومك» (add-on 0072-add220 §3, add-on 0072-add225 §1): the widget's later-page header (the lapis with the stars of
// seed 22 off its middle 60 %, the title in Amiri, «حديث N من M» from the data), the gold band, then folded the narrator's
// line from the text with the grade badge and the takhrij in words; open the hadith whole, its grade and takhrij,
// HadeethEnc's translation and explanation where it has the hadith, and «شارك» (QudsiShare.tsx, 1080 × 1350, signed
// «مسلم» alone). No book, author, Shamela link, chapter heading or footnote anywhere (add-on 0072-add225 §1).
// The narrator line, the count «حديث N من M» and the takhrij in words come from the Worker (worker/src/qudsi.ts).
// «شارك» shares the text with its reference (./api.ts qudsiShareText: the hadith, its takhrij and grade, the translation
// where there is one, and HadeethEnc's name and link where it has the hadith) through the system's sheet
// (../../../native/share.ts: in the app, then the app's line and the App Store link); with no sheet it is copied. In
// «يومك» the same text goes with the image (QudsiShareSheet).
import { useEffect, useId, useState, type ReactNode } from 'react'
import { webOrigin } from '../../../api/base'
import { useI18n } from '../../../i18n'
import { shareLink } from '../../../native/share'
import { fmt, numFmt } from '../../../quran/format'
import { adab } from '../../hadith/adab'
import { GradeBadge } from '../../hadith/GradeBadge'
import { getSharhM2, type SharhFile } from '../../hadith/sharh-m2'
import { SharhM2 } from '../../hadith/SharhM2'
import { HADITH } from '../../hadith/strings'
import { NAME_DAY } from '../../daily/names/strings-name-day'
import { contentDir } from '../../lang/served'
import { useCardView } from '../yourday/Card'
import { glimpse } from '../yourday/glimpse'
import { WIDGET_STRINGS } from '../../../native/widget-strings'
import { langDir } from '../../../../../shared/langs'
import { Badge, CardBody, CardButton, FoldButton, GoldBand, OpenMark, Pill, ShareIcon, WSky, wModeOf, type WMode } from '../wcard/WCard'
import { countLine } from '../wcard/wcard-model'
import { HOME_CARDS } from '../yourday/strings'
import { getQudsiNumber, getQudsiToday, qudsiShareText, type QudsiDay, type QudsiItem } from './api'
import { ShareAsCard } from '../../cards/ShareAsCard'
import { qudsiShareable } from '../../cards/shareable'
import { QudsiShareSheet } from './QudsiShare'
import { QUDSI } from './strings-qudsi'
import './qudsi.css'

/** `n`: the book's hadith n rather than the day's (/today/qudsi/<n>, a «قصة وفائدة» notification's tap, add-on
 *  0072-add246 §4.3), by the same rule; it is always shown whole there (no «يومك» frame).
 *  `why`: the qudsi page only. Where the language rule hides the hadith (no HadeethEnc translation and no reviewed
 *  «معناه» in the reader's language), one calm line says so instead of a blank page, once the lookups have finished
 *  (never while they load). The rule is the same: no Arabic hadith without its meaning, no machine translation. The
 *  home card keeps hiding itself.
 *  `lost`: the page's as well: what it says when the text did not arrive (the web with no connection), in place of a
 *  title with nothing under it. */
export function QudsiOfDay({ n, why = false, lost = null }: { n?: number; why?: boolean; lost?: ReactNode } = {}) {
  const { t, lang, content } = useI18n()
  const s = QUDSI[lang]
  const h = HADITH[lang]
  const view = useCardView()
  const titleId = useId()
  const [got, setGot] = useState<{ content: string; day: QudsiDay | null } | null>(null)
  const [m2, setM2] = useState<{ id: string; file: SharhFile | null } | null>(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    let alive = true
    ;(n ? getQudsiNumber(content, n) : getQudsiToday(content)).then(
      (day) => alive && setGot({ content, day }),
      () => alive && setGot({ content, day: null }),
    )
    return () => {
      alive = false
    }
  }, [content, n])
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
  // no file and no server's answer (a day with no number of hadith is the bundle's word for no file, ./api.ts)
  if (!day || (n !== undefined && !day.m)) return got?.content === content ? lost : null
  // The page's line where the language cannot show this hadith: only for a number the book has (a build without the
  // files gives m 0, and a number past the book is no hadith at all), and never in Arabic, which always shows it.
  const hiddenLine =
    why && content !== 'ar' && day.m > 0 && (n === undefined || n <= day.m) ? (
      <p className="qd-none" data-testid="qudsi-none">
        {s.none}
      </p>
    ) : null
  if (!item || !day.n) return hiddenLine
  const m2File = needM2 ? (m2?.id === he!.ar.id ? m2.file : undefined) : null
  const m2Row = m2File?.rows.sharh ?? null
  // outside Arabic: nothing until the meaning is known, and nothing at all without one (the page: its line, once known)
  if (content !== 'ar' && !tr && (m2File === undefined || !m2Row)) return m2File === undefined ? null : hiddenLine
  const num = numFmt(lang)
  const mode = wModeOf(view)
  if (mode !== 'old') return <QudsiW day={day} item={item} tr={tr} mode={mode} m2={m2File && m2Row ? { file: m2File, row: m2Row } : null} />
  const count = fmt(s.count, { n: num(item.n), m: num(day.m) })
  const explanation = (tr ?? (content === 'ar' ? he?.ar : null))?.explanation?.trim() || null
  const heRow = tr ?? he?.ar ?? null
  const share = async () => {
    const text = qudsiShareText(item, tr, heRow ? { name: h.sourceName, url: heRow.url } : null)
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
          {adab(item.text)}
        </p>
        <p className="qd-grade" lang="ar" dir="rtl" data-testid="qudsi-grade">
          {item.takhrij && <span className="qd-takhrij">{item.takhrij}</span>} <GradeBadge h={{ grade: item.grade, class: 'sahih' }} />
        </p>
        {item.more.map((x, k) => (
          <div className="qd-more" key={k}>
            <p className="qd-text" lang="ar" dir="rtl">
              {adab(x.text)}
            </p>
            {x.grade && (
              <p className="qd-grade" lang="ar" dir="rtl">
                {x.takhrij && <span className="qd-takhrij">{x.takhrij}</span>} <GradeBadge h={{ grade: x.grade, class: 'sahih' }} />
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
      <QudsiCards item={item} he={he} title={count} />
    </article>
  )
}

/** «شارك كبطاقة» (all-pages-1224 §3): the hadith in every design of the builder; «شارك» beside it keeps its own image. Not
 *  shown where the grade is not shared, or the entry has no takhrij in words, so no source to write on a card
 *  (cards/shareable.ts). */
function QudsiCards({ item, he, title, className }: { item: QudsiItem; he: QudsiDay['he']; title: string; className?: string }) {
  const { lang } = useI18n()
  if (!qudsiShareable(item, he)) return null
  return <ShareAsCard className={className} testId="qudsi-cards" make={async () => (await import('../../cards/decks')).qudsiDeck(item, he, lang, { title: QUDSI[lang].title, kicker: title })} />
}

type Tr = NonNullable<NonNullable<QudsiDay['he']>['tr']>

/** The card from the widget's pieces: folded, its open top, or its open body (see the file's head). */
function QudsiW({ day, item, tr, mode, m2 }: { day: QudsiDay; item: QudsiItem; tr: Tr | null; mode: WMode; m2: { file: SharhFile; row: NonNullable<SharhFile['rows']['sharh']> } | null }) {
  const { lang, content, t } = useI18n()
  const s = QUDSI[lang]
  const h = HADITH[lang]
  const w = WIDGET_STRINGS[lang]
  const H = HOME_CARDS[lang]
  const num = numFmt(lang)
  const [sharing, setSharing] = useState(false)
  const he = day.he
  // «حديث N من M»: the count from the data (decision 236(ب): no data, no card).
  const count = countLine(s.count, item.n, day.m, num) ?? ''
  // The narrator line and the takhrij in words as the Worker gives them (worker/src/qudsi-text.ts).
  const narr = item.narrator?.trim() || null
  // Outside Arabic the grade and attribution of HadeethEnc's own translation, in the language; else the Worker's.
  const grade = tr?.grade?.trim() || item.grade
  const gradeLang = tr?.grade?.trim() ? tr.lang : 'ar'
  const takhrij = tr?.attribution?.trim() || item.takhrij
  const takhrijLang = tr?.attribution?.trim() ? tr.lang : 'ar'
  const open = mode === 'head'
  if (mode === 'folded' || mode === 'preview' || mode === 'head')
    return (
      <CardButton mode={mode} className="wc-qudsicard" testId="qudsi-compact" part={open ? 'top' : 'whole'}>
        <WSky as="span" seed={22} clear={[{ x: 0.2, y: 0, w: 0.6, h: 1 }]} className="wc-linesky" testId="qudsi-sky">
          <span className="wc-skytitle">{s.title}</span>
          {count && (
            <span className="wc-skyline" data-testid="qudsi-count">
              {count}
            </span>
          )}
          {open && (
            <span className="wc-skyfold" style={{ top: '50%', transform: 'translateY(-50%)' }}>
              <OpenMark up sky />
            </span>
          )}
        </WSky>
        {!open && (
          <>
            <GoldBand />
            <span className="wc-pad">
              {/* Folded: the narrator's line from the text; outside Arabic the first words of HadeethEnc's translation. */}
              {tr ? (
                <span className="wc-narr" lang={tr.lang} dir={langDir(tr.lang as never)} style={{ fontFamily: 'inherit', fontSize: '1.0625rem' }} data-testid="qudsi-narrator">
                  {glimpse(tr.text, 60)}
                </span>
              ) : (
                <span className="wc-narr" lang="ar" dir="rtl" data-testid="qudsi-narrator">
                  {narr ?? glimpse(item.text, 48)}
                </span>
              )}
              <span className="wc-foot">
                <span className="wc-grade">
                  <Badge lang={gradeLang}>{grade}</Badge>
                  {takhrij && (
                    <span className="wc-meta" lang={takhrijLang} dir={langDir(takhrijLang as never)} data-testid="qudsi-takhrij">
                      {takhrij}
                    </span>
                  )}
                </span>
                <OpenMark />
              </span>
            </span>
          </>
        )}
      </CardButton>
    )
  const explanation = (tr ?? (content === 'ar' ? he?.ar : null))?.explanation?.trim() || null
  const heRow = tr ?? he?.ar ?? null
  return (
    <CardBody className="wc-qudsicard" testId="qudsi-day" label={s.title}>
      <GoldBand />
      <span className="wc-pad" style={{ padding: '16px 26px 18px' }} data-n={item.n}>
        {narr && (
          <span className="wc-narr-head" lang="ar" dir="rtl">
            {narr}
          </span>
        )}
        <span className="wc-ar" lang="ar" dir="rtl" style={{ marginTop: 8 }} data-testid="qudsi-text">
          {adab(item.text)}
        </span>
        <span className="wc-grade" style={{ marginTop: 10 }} data-testid="qudsi-grade">
          <Badge>{item.grade}</Badge>
          {item.takhrij && (
            <span className="wc-meta" lang="ar" dir="rtl">
              {item.takhrij}
            </span>
          )}
        </span>
        {item.more.map((m, k) => (
          <span className="qd-more" key={k} style={{ display: 'block' }}>
            <span className="wc-ar" lang="ar" dir="rtl">
              {adab(m.text)}
            </span>
            {m.grade && (
              <span className="wc-grade" style={{ marginTop: 8 }}>
                <Badge>{m.grade}</Badge>
                {m.takhrij && (
                  <span className="wc-meta" lang="ar" dir="rtl">
                    {m.takhrij}
                  </span>
                )}
              </span>
            )}
          </span>
        ))}
        {/* HadeethEnc's own translation of the same hadith in the content language (human), its grade and takhrij in it */}
        {tr && (
          <span className="wc-tr" style={{ display: 'block' }} data-testid="qudsi-tr">
            <span className="wc-h" style={{ display: 'block' }}>
              {h.translation}
            </span>
            <span lang={tr.lang} dir={contentDir(tr.lang)} style={{ display: 'block' }}>
              {tr.text}
            </span>
            {(tr.grade || tr.attribution) && (
              <span className="wc-src" lang={tr.lang} dir={contentDir(tr.lang)}>
                {[tr.grade, tr.attribution].filter(Boolean).join(' · ')}
              </span>
            )}
          </span>
        )}
        {!tr && m2 && (
          <span className="dc-hadith-tr" style={{ display: 'block' }} data-testid="qudsi-m2">
            <SharhM2 file={m2.file} row={m2.row} field="sharh" withSource />
          </span>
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
        <span className="wc-actions">
          <Pill onClick={() => setSharing(true)} testId="qudsi-share">
            <ShareIcon />
            {w.share}
          </Pill>
          <FoldButton label={fmt(H.fold, { name: s.title })} />
        </span>
        <QudsiCards item={item} he={he} title={count} className="wc-pill" />
      </span>
      {sharing && (
        <QudsiShareSheet
          open={sharing}
          onClose={() => setSharing(false)}
          title={s.title}
          fileBase={`qudsi-${item.n}`}
          text={qudsiShareText(item, tr, heRow ? { name: h.sourceName, url: heRow.url } : null)}
          input={{
            title: s.title,
            count,
            text: item.text,
            grade: item.grade,
            takhrij: item.takhrij,
            tr: tr ? { text: tr.text, lang: tr.lang, rtl: contentDir(tr.lang) === 'rtl' } : null,
            // the app's name alone in the language («مسلم», "Muslim"; CLAUDE.md §8), no icon
            sign: t.appName,
            rtl: langDir(lang) === 'rtl',
          }}
        />
      )}
    </CardBody>
  )
}
