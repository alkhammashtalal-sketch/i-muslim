// The card a tap opens in the sky (improvements 4 and 9): the Moon's night and phase, or a star's names, magnitude,
// constellation and distance, each with its source. Ivory on the sky, the app's register; closes with «إغلاق» or Esc.
import { useEffect, useRef } from 'react'
import type { Card } from './info'

export function SkyCard({ card, close, source, allSources, onSources, onClose }: { card: Card; close: string; source: string; allSources: string; onSources: () => void; onClose: () => void }) {
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    btn.current?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [card, onClose])
  return (
    <div className="sky-card" role="dialog" aria-modal="false" aria-labelledby="sky-card-title" data-testid={`sky-card-${card.kind}`}>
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
