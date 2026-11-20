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
// In «يومك» (add-on 0072-add220 §3, add-on 0072-add225 §1): the widget's later-page header (the lapis with the stars of
// seed 22 off its middle 60 %, the title in Amiri, «حديث N من M» from the data), the gold band, then folded the narrator's
// line from the text with the grade badge and the takhrij in words; open the hadith whole, its grade and takhrij,
// HadeethEnc's translation and explanation where it has the hadith, and «شارك» (QudsiShare.tsx, 1080 × 1350, signed
// «مسلم» alone). No book, author, Shamela link, chapter heading or footnote anywhere (add-on 0072-add225 §1).
import { useEffect, useId, useState } from 'react'
import { useI18n } from '../../../i18n'
import { fmt, numFmt } from '../../../quran/format'
import { GradeBadge } from '../../hadith/GradeBadge'
import { getSharhM2, type SharhFile } from '../../hadith/sharh-m2'
import { SharhM2 } from '../../hadith/SharhM2'
import { HADITH } from '../../hadith/strings'
import { contentDir } from '../../lang/served'
import { useCardView } from '../yourday/Card'
import { glimpse } from '../yourday/glimpse'
import { WIDGET_STRINGS } from '../../../native/widget-strings'
import { langDir } from '../../../../../shared/langs'
import { Badge, CardBody, CardButton, FoldButton, GoldBand, OpenMark, Pill, ShareIcon, WSky, wModeOf, type WMode } from '../wcard/WCard'
import { countLine, narratorLine, takhrijWords } from '../wcard/wcard-model'
import { HOME_CARDS } from '../yourday/strings'
import { getQudsiToday, type QudsiDay, type QudsiItem } from './api'
import { QudsiShareSheet } from './QudsiShare'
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
  const num = numFmt(lang)
  const mode = wModeOf(view)
  if (mode !== 'old') return <QudsiW day={day} item={item} tr={tr} mode={mode} m2={m2File && m2Row ? { file: m2File, row: m2Row } : null} />
  const explanation = (tr ?? (content === 'ar' ? he?.ar : null))?.explanation?.trim() || null
  const heRow = tr ?? he?.ar ?? null
  return (
    <article className="dc-card dc-hadith-card qd-card" aria-labelledby={titleId} data-testid="qudsi-day" data-n={item.n}>
      <h2 className="dc-title" id={titleId}>
        {s.title}
      </h2>
      <p className="qd-count" data-testid="qudsi-count">
        <span className="qd-n">{fmt(s.of, { n: num(item.n), m: num(day.m) })}</span>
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

type Extra = QudsiItem & { narrator?: string | null; takhrijWords?: string | null }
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
  const x = item as Extra
  const he = day.he
  // «حديث N من M»: the count from the data (decision 236(ب): no data, no card).
  const count = countLine(s.of, item.n, day.m, num) ?? ''
  const narr = narratorLine(item.text, x.narrator)
  // Outside Arabic the grade and attribution of HadeethEnc's own translation, in the language; else the book's in words.
  const grade = tr?.grade?.trim() || item.grade
  const gradeLang = tr?.grade?.trim() ? tr.lang : 'ar'
  const takhrij = tr?.attribution?.trim() || takhrijWords(x, he?.ar.attribution)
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
                  {narr ?? glimpse(item.text, 40)}
                </span>
              )}
              <span className="wc-foot">
                <span className="wc-grade">
                  <Badge lang={gradeLang}>{grade}</Badge>
                  <span className="wc-meta" lang={takhrijLang} dir={langDir(takhrijLang as never)} data-testid="qudsi-takhrij">
                    {takhrij}
                  </span>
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
          {item.text}
        </span>
        <span className="wc-grade" style={{ marginTop: 10 }} data-testid="qudsi-grade">
          <Badge>{item.grade}</Badge>
          <span className="wc-meta" lang="ar" dir="rtl">
            {takhrijWords(x, he?.ar.attribution)}
          </span>
        </span>
        {item.more.map((m, k) => (
          <span className="qd-more" key={k} style={{ display: 'block' }}>
            <span className="wc-ar" lang="ar" dir="rtl">
              {m.text}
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
      </span>
      {sharing && (
        <QudsiShareSheet
          open={sharing}
          onClose={() => setSharing(false)}
          title={s.title}
          fileBase={`qudsi-${item.n}`}
          input={{
            title: s.title,
            count,
            text: item.text,
            grade: item.grade,
            takhrij: takhrijWords(x, he?.ar.attribution),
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
