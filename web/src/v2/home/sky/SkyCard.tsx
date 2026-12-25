// The card a tap opens in the sky (improvements 4 and 9): the Moon's night and phase, or a star's names, magnitude,
// constellation and distance, each with its source. Ivory on the sky, the app's register; closes with «إغلاق» or Esc.
import { lazy, Suspense, useEffect, useRef } from 'react'
import type { Card } from './info'

/** A star's heritage (add-on 0072-add247 §3): its data, strings and style in their own chunk, read when a card shows it. */
const StarHeritage = lazy(() => import('./heritage/StarHeritage').then((m) => ({ default: m.StarHeritage })))

/** `board`: the Night board's card on «السماء» (decision 265 (أ) §3): paper with its inset gold frame, a thin gold close,
 *  the fields in two columns, and their sources in one line at its foot with «المصادر والشكر». */
export function SkyCard({ card, close, source, allSources, onSources, onClose, board = false, lang }: { card: Card; close: string; source: string; allSources: string; onSources: () => void; onClose: () => void; board?: boolean; lang?: string }) {
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    btn.current?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [card, onClose])
  if (board) {
    const ar = !lang || lang === 'ar' || lang === 'ur' || lang === 'fa'
    // each source once, the one most fields rest on first (the catalogue before the names, as the board writes them)
    const all = [...card.rows.map((r) => r.source), ...(card.foot ? [card.foot] : [])].filter(Boolean)
    const srcs = [...new Set(all)].sort((a, b) => all.filter((x) => x === b).length - all.filter((x) => x === a).length)
    return (
      <div className="sky-card is-board" role="dialog" data-back aria-modal="false" aria-labelledby="sky-card-title" data-testid={`sky-card-${card.kind}`}>
        <div className="sky-card-head">
          <h3 id="sky-card-title">
            <bdi>{card.title}</bdi>
          </h3>
          <button ref={btn} type="button" className="sky-card-close" onClick={onClose} aria-label={close}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {card.lines.map((l, k) => (
          <p key={k} className={k === 0 ? 'sky-card-lead' : 'sky-card-line'}>
            {l}
          </p>
        ))}
        {card.rows.length > 0 && (
          <dl className="sky-card-grid">
            {card.rows.map((r, k) => (
              <div key={k} className="sky-card-cell">
                <dt>{r.label}</dt>
                <dd>
                  {r.ltr ? (
                    <bdi dir="ltr" className="sky-card-num">
                      {r.value}
                    </bdi>
                  ) : (
                    <bdi>{r.value}</bdi>
                  )}
                  {r.sub && (
                    <span className="sky-card-sub">
                      <bdi>{r.sub}</bdi>
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {card.heritage && (
          <Suspense fallback={null}>
            <StarHeritage hip={card.heritage.hip} lang={card.heritage.lang} />
          </Suspense>
        )}
        {card.link && (
          <a className="sky-card-link" href={card.link.href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" data-testid="sky-card-link">
            {card.link.text}
          </a>
        )}
        <p className="sky-card-foot">
          {srcs.length > 0 && (
            <>
              {source}: <bdi>{srcs.join(ar ? '؛ ' : '; ')}</bdi>
              {ar ? '. ' : '. '}
            </>
          )}
          <button type="button" className="sky-card-more" onClick={onSources} data-testid="sky-card-sources">
            {allSources}
          </button>
        </p>
      </div>
    )
  }
  return (
    <div className="sky-card" role="dialog" data-back aria-modal="false" aria-labelledby="sky-card-title" data-testid={`sky-card-${card.kind}`}>
      <div className="sky-card-head">
        <h3 id="sky-card-title">
          <bdi>{card.title}</bdi>
        </h3>
        <button ref={btn} type="button" className="sky-card-close" onClick={onClose} aria-label={close}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      {card.lines.map((l, k) => (
        <p key={k} className={k === 0 ? 'sky-card-lead' : 'sky-card-line'}>
          {l}
        </p>
      ))}
      {card.foot && (
        <p className="sky-card-src">
          {source}: <bdi>{card.foot}</bdi>
        </p>
      )}
      {card.rows.length > 0 && (
        <dl className="sky-card-rows">
          {card.rows.map((r, k) => (
            <div key={k} className="sky-card-row">
              <dt>{r.label}</dt>
              <dd>
                {r.ltr ? (
                  <bdi dir="ltr" className="sky-card-num">
                    {r.value}
                  </bdi>
                ) : (
                  <bdi>{r.value}</bdi>
                )}
                {r.sub && (
                  <span className="sky-card-sub">
                    <bdi>{r.sub}</bdi>
                  </span>
                )}
                <span className="sky-card-src">
                  {source}: <bdi>{r.source}</bdi>
                </span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {card.heritage && (
        <Suspense fallback={null}>
          <StarHeritage hip={card.heritage.hip} lang={card.heritage.lang} />
        </Suspense>
      )}
      {card.link && (
        <a className="sky-card-link" href={card.link.href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" data-testid="sky-card-link">
          {card.link.text}
        </a>
      )}
      <button type="button" className="sky-card-more" onClick={onSources} data-testid="sky-card-sources">
        {allSources}
      </button>
    </div>
  )
}
