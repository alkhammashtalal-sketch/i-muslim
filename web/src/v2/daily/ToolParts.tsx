// Shared parts of the daily tools: the screen header, the source line and its «عن المصدر» sheet, the hadith's title
// (HadeethEnc's own, reply 0031-add16 §2), and the hadith block (the text in its gold frame, verbatim, with the
// highlighted words; its grade and attribution as in HadeethEnc; the encyclopedia's translation for the other
// languages; the source line). V2 rules 1, 4, 8.
import { BookLink } from '../../library/BookLink'
import { LIB } from '../../library/strings-library'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { IconChevronBack } from '../../components/Icons'
import { Sheet } from '../../components/Sheet'
import { useI18n } from '../../i18n'
import { numFmt } from '../../quran/format'
import { navigate } from '../../quran/route'
import type { ToolHadith } from './api'
import { hadeethEncUrl } from './api'
import { contentDir } from '../lang/served'
import { adab } from '../hadith/adab'
import { fill, TOOLS } from './strings-tools'
import { trSource, withMethod2, type TrSource } from './tr-source'
import { useMethod2 } from '../method2/m2-load'
import { versionText } from '../update/version-text'
import { M2Mark } from '../method2/M2Mark'
import { highlightParts } from './verbatim'

export function useTools() {
  const { lang, t } = useI18n()
  return { lang, t, s: TOOLS[lang], num: numFmt(lang) }
}

/** One header row with the language and the settings (design-audit-1 G1 #6), in a build with VITE_POLISH_G1=on only
 *  (v2/polish/flag.ts); in any other build this is null and the header is as it was. */
const PolishHead = import.meta.env.VITE_POLISH_G1 === 'on' ? lazy(() => import('../polish/head').then((m) => ({ default: m.PolishToolHead }))) : null

export function ToolHead({ title, sub }: { title: string; sub?: string }) {
  const { t } = useI18n()
  if (import.meta.env.VITE_POLISH_G1 === 'on' && PolishHead)
    return (
      <Suspense fallback={<div className="polish-head" aria-hidden="true" />}>
        <PolishHead title={title} sub={sub} />
      </Suspense>
    )
  return (
    <div className="tool-head">
      <button type="button" className="v2-icon-btn" aria-label={t.back} onClick={() => (history.length > 1 ? history.back() : navigate('/'))}>
        <IconChevronBack />
      </button>
      <div className="tool-head-text">
        <h1>{title}</h1>
        {sub && <p className="tool-head-sub">{sub}</p>}
      </div>
    </div>
  )
}

/** One light line under each part (V2 rule 1); a tap opens «عن المصدر», where the link to the site lives. */
/** `detail` begins with a word («الحديث ٣٠٠٨»), so «·» stands between two words (arabic-marks.ts). */
export function SourceLine({ name, detail, href, children, book }: { name: string; detail?: string; href?: string; children?: ReactNode; book?: string | null }) {
  const { s } = useTools()
  const { lang } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="tool-source" aria-label={fill(s.sourceAbout, { name: detail ? `${name} · ${detail}` : name })} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span>
          <b>{name}</b>
          {detail ? ` · ${detail}` : ''}
        </span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={name}>
        {children}
        {href && (
          <p>
            <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
              {s.openSource} ↗
            </a>
          </p>
        )}
        {/* The book in «المكتبة» (Talal 1 Dec 10:33, item 4). */}
        {book && (
          <p>
            <BookLink id={book} className="text-link" onGo={() => setOpen(false)}>
              {LIB[lang].inLibrary}
            </BookLink>
          </p>
        )}
      </Sheet>
    </>
  )
}

export function Highlighted({ text, phrases }: { text: string; phrases: string[] }) {
  return (
    <>
      {highlightParts(text, phrases).map((p, i) => (p.mark ? <mark key={i}>{adab(p.text)}</mark> : <span key={i}>{adab(p.text)}</span>))}
    </>
  )
}

/** The card's title (reply 0031-add16 §2, board Adhkar): HadeethEnc's own `title`, verbatim. Outside Arabic, the
 *  language row's title when the encyclopedia has one, else the Arabic title, marked as Arabic. */
export function HadithTitle({ h, id }: { h: ToolHadith; id?: string }) {
  const { lang } = useTools()
  const tr = lang !== 'ar' && h.translation?.title ? h.translation : undefined
  const title = tr ? tr.title : h.title
  if (!title) return null
  const l = tr ? tr.lang : 'ar'
  return (
    <h2 id={id} className="tool-title" lang={l} dir={contentDir(l)}>
      {title}
    </h2>
  )
}

/** The grade and the takhrij of the language's HadeethEnc row, verbatim, in a line of their own right after the Arabic
 *  ones (add-on 0072-add160, tr-source.ts); nothing where the language has no row. Its own class names, so the Arabic
 *  badge and takhrij stay the only `.tool-badge` and `.tool-muted` of their line. */
export function TrSourceLine({ tr, tier }: { tr: TrSource | null; tier?: string }) {
  if (!tr) return null
  // a part from method 2 (add-on 0072-add163 §ب) carries `data-machine`, and the line the «ترجمة آلية» mark
  const machine = !!tr.machine && (tr.machine.grade || tr.machine.attribution)
  return (
    <div className="tool-src-tr" lang={tr.lang} dir={contentDir(tr.lang)} data-testid="src-tr">
      {tr.grade && (
        <span className={`tool-badge-tr${tier === '3' ? ' hasan' : ''}`} data-tr="grade" {...(tr.machine?.grade ? { 'data-machine': '' } : {})}>
          {tr.grade}
        </span>
      )}
      {tr.attribution && (
        <span className="tool-muted-tr" data-tr="attribution" {...(tr.machine?.attribution ? { 'data-machine': '' } : {})}>
          {tr.attribution}
        </span>
      )}
      {machine && <M2Mark />}
    </div>
  )
}

/** `trGrade`: the language row's grade and takhrij beside the Arabic (the adhkar, add-on 0072-add160). */
export function HadithBlock({ h, children, trGrade = false }: { h: ToolHadith; children?: ReactNode; trGrade?: boolean }) {
  const { lang, s, num, t } = useTools()
  const { content } = useI18n()
  const m2 = useMethod2(trGrade && lang !== 'ar' ? content : 'ar')
  const tr = lang !== 'ar' ? h.translation : undefined
  return (
    <>
      <div className="tool-text">
        <p lang="ar" dir="rtl">
          <Highlighted text={h.text} phrases={h.highlights ?? []} />
        </p>
      </div>
      {tr && (
        <p className="tool-tr" lang={tr.lang} dir={contentDir(tr.lang)}>
          <span className="lbl">{s.translationLabel}</span>
          {tr.text}
        </p>
      )}
      <div className="tool-meta">
        {/* The grade and the attribution as written in the source (rule 10). */}
        {h.grade && (
          <span className={`tool-badge${h.tier === '3' ? ' hasan' : ''}`} lang="ar" dir="rtl">
            {h.grade}
          </span>
        )}
        {h.attribution && (
          <span className="tool-muted" lang="ar" dir="rtl">
            {h.attribution}
          </span>
        )}
      </div>
      {trGrade && <TrSourceLine tr={withMethod2(h, trSource(h, tr), m2, content)} tier={h.tier} />}
      {children}
      {/* the page of the row shown: the Encyclopedia has no page of a hadith in a language it has no row of it in (404) */}
      <SourceLine name={s.hadithSource} detail={fill(s.hadithNo, { n: num(Number(h.id)) })} href={hadeethEncUrl(h.id, tr ? tr.lang : 'ar')}>
        <p className="small">{h.version ? `${s.hadithSource} · ${fill(t.versionLine, { v: versionText(h.version, lang) })}` : s.hadithSource}</p>
      </SourceLine>
    </>
  )
}

export function Loading() {
  const { s } = useTools()
  return (
    <p className="tool-note" role="status">
      {s.loading}
    </p>
  )
}

/** `className`: another place than a card of its own, for one text of several on a card (CLAUDE.md §8: one frame a section). */
export function Failed({ onRetry, className = 'tool-card pad' }: { onRetry: () => void; className?: string }) {
  const { s } = useTools()
  return (
    <div className={className} role="alert">
      <p className="tool-note">{s.failed}</p>
      <button type="button" className="tool-btn" onClick={onRetry}>
        {s.retry}
      </button>
    </div>
  )
}
