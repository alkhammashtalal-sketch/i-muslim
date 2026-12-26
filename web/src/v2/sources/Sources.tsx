// «المصادر والشكر» at /sources (reply 0033 §أ3; boards Sources and SourcesN): every source the app uses, from the one
// registry data/sources.json, grouped as on the board; a row opens its sheet; «نتابع إصداراتهم» with the date of the
// last monthly check (from the Worker, never written by hand); «وجدت خطأ؟» opens «أبلغ عن خطأ» without a place; the
// du'a at the foot as on the board. Opened from the settings and from every «عن المصدر» sheet. Its first card opens
// «عن الترجمات» (add-on 0072-add160 §ج5).
import { countSepOf, dotZero } from '../../i18n/digits'
import { useQfExtras } from '../../quran/qf-extras'
import { lazy, Suspense, useEffect, useState } from 'react'
import type { Lang, SourcesStatus } from '../../../../shared/api'
import { useI18n, type Strings } from '../../i18n'
import { fmt } from '../../quran/format'
import { IconChevronEnd } from '../answer/icons'
import { openToday, Screen } from '../daily/Screen'
import { InStyle } from '../in-style'
import { isVersion, versionText } from '../update/version-text'
import { getSourcesStatus } from './api'
import { GroupIconOf, IconFlag, IconHeart, IconSync } from './icons'
import { dateText, GROUPS, isProper, SOURCES, takeText, text, type Source } from './registry'
import { TRANSLATIONS_PATH } from './place'
import { RIYAD_PATH } from '../riyad/riyad-model'
import { RIYAD } from '../riyad/strings-riyad'
import { ReportErrorSheet } from './ReportError'
import { SourceInfoSheet } from './SourceInfoSheet'
import { SOURCES_UI, type SourcesStrings } from './strings'
import { LatinRuns } from './latin-runs'
import { useInk } from '../use-ink'
import { SOURCES_INK } from '../ink-frames-rules8'
import './sources.css'

// Markazi Text's line, the font of «حبر» (theme/InkCredit.tsx; relay/w1/topics/design-system-ink.md §3), in a build with
// VITE_THEME_INK=on only: off, the du'a below folds to the element it was and the chunk is not in the build.
const InkCredit = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/InkCredit')) : null
// And the page itself in «حبر» (theme/about/SourcesInk.tsx): this screen's own content, handed to its drawing there.
const SourcesInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/about/SourcesInk')) : null

/** What the row shows at its end: an update waiting, else the version, else the fetch date (no version API). */
function rowMeta(src: Source, lang: Lang, s: SourcesStrings, t: Pick<Strings, 'versionLine'>, status: SourcesStatus | null) {
  if (status?.pending.some((p) => p.source === src.id)) return <span className="sr-badge">{s.pending}</span>
  const v = src.version ?? src.versions?.[lang]
  if (v && isVersion(v)) return <span className="sr-ver">{fmt(t.versionLine, { v: versionText(v, lang) })}</span>
  if (v)
    return (
      <bdi dir="ltr" className="sr-ver">
        {v}
      </bdi>
    )
  if (src.versionFrom) return null
  const last = src.fetched?.[src.fetched.length - 1]
  return last ? <span className="sr-date">{dateText(last, lang)}</span> : null
}

function Row({ src, onOpen, status }: { src: Source; onOpen: (s: Source) => void; status: SourcesStatus | null }) {
  const { lang, t } = useI18n()
  const s = SOURCES_UI[lang]
  const meta = rowMeta(src, lang, s, t, status)
  return (
    <button type="button" className="sr-row" aria-haspopup="dialog" onClick={() => onOpen(src)} data-source={src.id}>
      {/* The row's grid is on this span, not the button: WebView 74 (Android 10) lays no grid inside a <button>. */}
      <span className="sr-row-in">
      <span className="sr-row-text">
        <span className="sr-row-name">{isProper(src.name) ? <bdi dir="ltr">{text(src.name, lang)}</bdi> : text(src.name, lang)}</span>
        {/* A photo's row carries its credit word for word (reply 0047 §1); what it is used for is in its sheet. */}
        <span className="sr-row-sub">
          {src.credit ? (
            isProper(src.credit) ? (
              <bdi dir="ltr">{text(src.credit, lang)}</bdi>
            ) : (
              <LatinRuns text={text(src.credit, lang)} />
            )
          ) : (
            <>
              {src.by && <LatinRuns text={`${text(src.by, lang)}: `} />}
              <LatinRuns text={takeText(src, lang)} />
              {src.tail && (
                <>
                  {countSepOf(lang)}
                  {src.tailLabel === 'licence' && `${s.licenceWord} `}
                  <bdi dir="ltr">{src.tail.replace(' · ', dotZero(lang) ? ', ' : ' · ')}</bdi>
                </>
              )}
            </>
          )}
        </span>
      </span>
      {meta && <span className="sr-row-meta">{meta}</span>}
      <span className="sr-row-chev">
        <IconChevronEnd />
      </span>
      </span>
    </button>
  )
}

/** Whether this build's search by root data comes from that source (vite.config.ts `__ROOTS_DATA__`). */
const rootsFrom = (source: string) => typeof __ROOTS_DATA__ !== 'undefined' && Array.isArray(__ROOTS_DATA__) && __ROOTS_DATA__.includes(source)

export function Sources() {
  // The status carries the meaning translation of the reader's content language (reply 0033 §أ1, §أ3).
  const { lang, content } = useI18n()
  const s = SOURCES_UI[lang]
  const [status, setStatus] = useState<{ lang: string; value: SourcesStatus } | null>(null)
  const [open, setOpen] = useState<Source | null>(null)
  const [report, setReport] = useState(false)
  const live = status?.lang === content ? status.value : null
  // Quran Foundation's row (add-on 0072-add71) only while its reciters and pages, or its word meanings in Persian and
  // Tamil (worker/src/qf-wbw.ts), are on; the page is otherwise as it was.
  const qf = useQfExtras()
  // each row's name and line centred together in the row by their ink (CLAUDE.md §8; ink-frames-rules8.ts): the page's
  // main watched, from its first paragraph
  const ink = useInk(true, SOURCES_INK)
  // Search by root's sources (add-on 0072-add144 §2, add-on 0072-add147 §2) only in a build whose data comes from them.
  const shownSource = (x: Source) => (x.flag === 'calendar' ? import.meta.env.VITE_POLISH_CALENDAR === 'on' : x.flag === 'roots' || x.flag === 'roots-qac' ? rootsFrom(x.flag === 'roots' ? 'qul' : 'qac-0.4') : x.flag !== 'qf' || qf.reciters || qf.pages || qf.wbw)

  useEffect(() => {
    let alive = true
    getSourcesStatus(content).then(
      (value) => alive && setStatus({ lang: content, value }),
      () => undefined, // offline or not yet migrated: the page stands on the registry alone
    )
    return () => {
      alive = false
    }
  }, [content])

  const page = (
    <Screen title={s.title}>
      <p className="sr-intro" ref={ink}>
        {s.intro}
      </p>
      {/* «عن الترجمات» (add-on 0072-add160 §ج5): which texts people translated and who, which a machine did, and
          what is still in Arabic, in the reader's language. */}
      <div className="sr-card sr-list">
        <a
          className="sr-row"
          href={TRANSLATIONS_PATH}
          data-testid="about-translations-entry"
          onClick={(e) => {
            e.preventDefault()
            openToday(TRANSLATIONS_PATH)
          }}
        >
          <span className="sr-row-in">
            <span className="sr-row-text">
              <span className="sr-row-name">{s.aboutTr}</span>
              <span className="sr-row-sub">{s.aboutTrSub}</span>
            </span>
            <span className="sr-row-chev">
              <IconChevronEnd />
            </span>
          </span>
        </a>
      </div>
      {/* The books the app reads in full (decision 420): «رياض الصالحين», opened by its own path (../riyad). */}
      <div className="sr-card sr-list">
        <a
          className="sr-row"
          href={RIYAD_PATH}
          data-testid="riyad-entry"
          onClick={(e) => {
            e.preventDefault()
            openToday(RIYAD_PATH)
          }}
        >
          <span className="sr-row-in">
            <span className="sr-row-text">
              <span className="sr-row-name">{RIYAD[lang].title}</span>
              <span className="sr-row-sub">{RIYAD[lang].author}</span>
            </span>
            <span className="sr-row-chev">
              <IconChevronEnd />
            </span>
          </span>
        </a>
      </div>
      {GROUPS.map((g) => (
        <section key={g.id} className="sr-group" aria-labelledby={`sr-g-${g.id}`}>
          <div className="sr-group-h">
            <span aria-hidden="true">
              <GroupIconOf icon={g.icon} />
            </span>
            <h2 id={`sr-g-${g.id}`}>{text(g.name, lang)}</h2>
          </div>
          <div className="sr-card sr-list">
            {SOURCES.filter((x) => x.group === g.id && shownSource(x)).map((src) => (
              <Row key={src.id} src={src} onOpen={setOpen} status={live} />
            ))}
          </div>
        </section>
      ))}

      <section className="sr-card sr-follow" aria-labelledby="sr-follow-h">
        <span className="sr-follow-icon" aria-hidden="true">
          <IconSync />
        </span>
        <div>
          <h2 id="sr-follow-h">{s.followTitle}</h2>
          <p>
            {s.followBody}
            {live?.checked_at && (
              <>
                {' '}
                <span className="sr-checked">{fmt(s.lastCheck, { date: dateText(live.checked_at, lang) })}</span>
              </>
            )}
          </p>
        </div>
      </section>

      <section className="sr-card sr-err" aria-labelledby="sr-err-h">
        <h2 id="sr-err-h">{s.errTitle}</h2>
        <p>{s.errBody}</p>
        <button type="button" className="sr-btn sr-btn-primary" aria-haspopup="dialog" onClick={() => setReport(true)}>
          <IconFlag />
          {s.report}
        </button>
      </section>

      {import.meta.env.VITE_THEME_INK === 'on' && InkCredit ? (
        <>
          <Suspense fallback={null}>
            <InkCredit />
          </Suspense>
          <p className="sr-dua">
            <span aria-hidden="true">
              <IconHeart />
            </span>
            <span>{s.dua}</span>
          </p>
        </>
      ) : (
        <p className="sr-dua">
          <span aria-hidden="true">
            <IconHeart />
          </span>
          <span>{s.dua}</span>
        </p>
      )}

      <SourceInfoSheet source={open} onClose={() => setOpen(null)} status={live} />
      <ReportErrorSheet open={report} onClose={() => setReport(false)} />
    </Screen>
  )
  return SourcesInk ? <InStyle ink={<SourcesInk title={s.title}>{page.props.children}</SourcesInk>} ornate={page} /> : page
}
