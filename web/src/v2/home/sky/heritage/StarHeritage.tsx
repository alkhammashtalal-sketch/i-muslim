// Add-on 0072-add247 §3: a star's Arab and Muslim heritage under its card's fields (heritage.ts says what and from where).
// Folded by default (the card stays short over the sky); opened, each line with its book, page and a link to the scanned
// page. Where a line names the Moon's stations or a season, HadeethEnc 65010 follows as a short note.
import type { MouseEvent } from 'react'
import type { Lang } from '../../../../../../shared/api'
import { isNative } from '../../../../native/platform'
import { digitsIn } from '../../../../i18n/digits'
import { hadithPath, navigate } from '../../../../quran/route'
import { sepOf } from '../../../daily/arabic-marks'
import { SUPPORT_EMAIL } from '../../../pending/pending-model'
import { PENDING_TR } from '../../../pending/strings'
import { fill } from '../strings'
import { HERITAGE, hadithField, heritageMailSubject, heritageOf, heritageText, heritageView, needsAnwaNote, pagesText, scanPage, type HeritageItem } from './heritage'
import './heritage.css'

function Texts({ x, view }: { x: { ar: string; en: string }; view: ReturnType<typeof heritageView> }) {
  return (
    <>
      {view.en && (
        <p className="sh-text" lang="en" dir="ltr">
          {x.en}
        </p>
      )}
      {view.ar && (
        <p className="sh-text sh-ar" lang="ar" dir="rtl">
          {x.ar}
        </p>
      )}
    </>
  )
}

function Line({ x, lang, view }: { x: HeritageItem; lang: Lang; view: ReturnType<typeof heritageView> }) {
  const s = heritageText(lang)
  const src = HERITAGE.sources[x.source]
  const ar = lang === 'ar'
  return (
    <li className="sh-item" data-kind={x.kind}>
      <Texts x={x} view={view} />
      <p className="sh-src">
        {s.source}: <bdi>{ar ? src.ar : src.en}</bdi>
        {ar ? '، ' : ', '}
        <bdi>{pagesText(x.pages, lang)}</bdi>
        {x.leaves.map((leaf, k) => (
          <span key={leaf}>
            {/* a page's number before each link, and in Arabic digits the comma after it (arabic-marks.ts sepOf) */}
            {sepOf(pagesText(x.pages, lang))}
            <a className="sh-link" href={scanPage(src, leaf)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
              {s.page}
              {x.leaves.length > 1 ? ` ${pagesText([x.pages[k]], lang).replace(/^\D+/, '')}` : ''}
            </a>
          </span>
        ))}
      </p>
    </li>
  )
}

export function StarHeritage({ hip, lang }: { hip: number; lang: Lang }) {
  const items = heritageOf(hip)
  if (!items.length) return null
  const s = heritageText(lang)
  const view = heritageView(lang)
  const ar = lang === 'ar'
  const kinds = [...new Set(items.map((x) => x.kind))]
  const h = HERITAGE.hadith
  const anwaRef = fill(s.hadithRef, { attribution: hadithField(h.attribution, lang, view), grade: hadithField(h.grade, lang, view), id: ar ? digitsIn(String(h.id), 'ar') : h.id })
  const pt = view.pending ? (PENDING_TR[lang] ?? PENDING_TR.en) : null
  const mail = pt ? `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(heritageMailSubject(lang, hip))}&body=${encodeURIComponent(`${pt.mailBody}\n\n`)}` : ''
  const onMail = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!isNative()) return
    e.preventDefault()
    void import('@capacitor/app-launcher').then(({ AppLauncher }) => AppLauncher.openUrl({ url: mail })).catch(() => undefined)
  }
  return (
    <details className="sh" data-testid="star-heritage" lang={ar ? 'ar' : undefined}>
      <summary className="sh-summary">{s.title}</summary>
      {pt && (
        <p className="sh-pending" role="note" data-testid="star-heritage-pending">
          {pt.note}
        </p>
      )}
      {kinds.map((k) => (
        <section key={k} className="sh-kind">
          <h4 className="sh-kind-title">{s.kinds[k]}</h4>
          <ul className="sh-list">
            {items
              .filter((x) => x.kind === k)
              .map((x, i) => (
                <Line key={i} x={x} lang={lang} view={view} />
              ))}
          </ul>
        </section>
      ))}
      {needsAnwaNote(items) && (
        <section className="sh-anwa" data-testid="star-heritage-anwa">
          <h4 className="sh-kind-title">{s.anwaTitle}</h4>
          <Texts x={h} view={view} />
          <p className="sh-src">
            <bdi>{anwaRef}</bdi>
            {sepOf(anwaRef)}
            <a className="sh-link" href={hadithPath(h.id)} onClick={(e) => (e.preventDefault(), navigate(hadithPath(h.id)))} data-testid="star-heritage-hadith">
              {s.openHadith}
            </a>
          </p>
        </section>
      )}
      <section className="sh-about">
        <h4 className="sh-kind-title">{s.aboutSource}</h4>
        <ul className="sh-list">
          {HERITAGE.about.map((x, i) => (
            <Line key={i} x={x} lang={lang} view={view} />
          ))}
        </ul>
      </section>
      {pt && (
        <a className="sh-link sh-mail" href={mail} onClick={onMail} aria-label={pt.mailLabel} data-testid="star-heritage-mail">
          {pt.mail}
        </a>
      )}
    </details>
  )
}
