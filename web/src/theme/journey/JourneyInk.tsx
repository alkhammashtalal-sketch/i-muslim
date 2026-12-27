// The first opening in «حبر» (the boards final-review-1224/ramadan-ink/first-open-day.png and first-open-night.png, with the rose
// headpiece and the button held at the screen's foot of all-pages-1224.md §6, which came after them), read only in a build with
// VITE_THEME_INK=on, and only when the reader's style is «حبر». It draws the page's own state, words and moves
// (v2/journey/Journey.tsx JourneyDraw); nothing is decided here.
//   - its title and its lead in the headpiece; what is on, each with a tick (after an update, each with its switch); the Fajr
//     alarm with its switch; what the phone will ask for, and why; that all of it changes later;
//   - at the foot «موافق، ابدأ», the one filled button, and «لاحقًا»; «٢ من ٣» over them while the system asks.
// It stands over the home, which keeps its own look: while it is open the root is a page's of the style (ink-runtime.ts
// coverHome), as with the settings.
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { JOURNEY_TEXT } from '../../native/journey-strings'
import { Alarm } from '../../v2/journey/icons'
import type { JourneyDraw } from '../../v2/journey/Journey'
import { adab } from '../../v2/hadith/adab'
import { coverHome } from '../ink-runtime'
import { InkButton, InkHeadpiece, InkList, InkRow, InkSection, InkSub, InkTick, KIT_FRAMES, useInkVariant } from '../kit'
import './journey-ink.css'

export default function JourneyInk({ v }: { v: JourneyDraw }) {
  const t = JOURNEY_TEXT[v.lang] ?? JOURNEY_TEXT.ar
  const variant = useInkVariant()
  const ids = useId()
  const page = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    coverHome(true)
    return () => coverHome(false)
  }, [])
  // a screen reader starts at the title, as in the ornate page; and the framed words are centred by their ink
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    let alive = true
    let stop: (() => void) | undefined
    void import('../../v2/ink-nudge').then((m) => {
      if (alive && page.current) stop = m.watchNudge(page.current, KIT_FRAMES)
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [])
  const icon = (el: ReactNode) => (
    <span className="ji-ic" aria-hidden="true">
      {el}
    </span>
  )
  return (
    <div ref={page} className="ik-page ji" role="dialog" aria-modal="true" aria-labelledby={`${ids}-t`} dir={v.rtl ? 'rtl' : 'ltr'} lang={v.lang} data-light={variant} data-testid="journey" data-kind={v.upgrade ? 'upgrade' : 'fresh'}>
      {/* its words melt under the phone's clock once it has moved, as on every page of the kit (kit.css, theme/kit/Page.tsx) */}
      <div className="ik-scroll ji-scroll" data-foot="" onScroll={(e) => e.currentTarget.toggleAttribute('data-scrolled', e.currentTarget.scrollTop > 1)}>
        <div className="ik-main">
          <InkHeadpiece>
            <div className="ji-head">
              <h1 id={`${ids}-t`} ref={title} tabIndex={-1}>
                <span>{adab(v.upgrade ? t.upgradeTitle : t.title)}</span>
              </h1>
              {v.rows.length > 0 && <p>{v.upgrade ? t.upgradeLead : t.lead}</p>}
            </div>
          </InkHeadpiece>
          {v.rows.length > 0 && (
            <>
              <InkSection>{t.onTitle}</InkSection>
              {v.upgrade ? (
                <InkList testId="journey-on">
                  {v.rows.map((r) => (
                    <InkRow
                      key={r.id}
                      title={adab(r.text)}
                      titleId={`${ids}-${r.id}`}
                      end={<button type="button" role="switch" className="switch" aria-checked={r.on} aria-labelledby={`${ids}-${r.id}`} disabled={v.busy} data-testid={`journey-row-${r.id}`} onClick={r.toggle} />}
                    />
                  ))}
                </InkList>
              ) : (
                <ul className="ji-on" data-testid="journey-on">
                  {v.rows.map((r) => (
                    <li key={r.id}>
                      <InkTick size={18} w={1.8} />
                      <span>{adab(r.text)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {v.fajr && (
            <InkList testId="journey-fajr">
              <InkRow
                lead={icon(<Alarm />)}
                // the line says the switch's state, in step with it
                title={<span data-testid="journey-fajr-state">{v.fajr.on ? t.fajrOn : t.fajrOff}</span>}
                titleId={`${ids}-fajr`}
                sub={
                  <InkSub>
                    <span id={`${ids}-why`}>{t.fajrWhy}</span>
                  </InkSub>
                }
                end={<button type="button" role="switch" className="switch" aria-checked={v.fajr.on} aria-label={t.fajr} aria-describedby={`${ids}-fajr ${ids}-why`} disabled={v.busy} data-testid="journey-fajr-switch" onClick={v.fajr.toggle} />}
              />
            </InkList>
          )}
          {v.perms.length > 0 && (
            <>
              <InkSection>{t.permTitle}</InkSection>
              <InkList testId="journey-perms">
                {v.perms.map((p) => (
                  <InkRow key={p.id} lead={icon(p.icon)} title={p.name} sub={<InkSub>{p.why}</InkSub>} testId={`journey-perm-${p.id}`} />
                ))}
              </InkList>
            </>
          )}
          <p className="ji-note">{t.changeLater}</p>
        </div>
      </div>
      <footer className="ik-foot ji-foot">
        <p className="ji-step" aria-live="polite" data-testid={v.step ? 'journey-step' : undefined}>
          {v.step}
        </p>
        <InkButton disabled={v.busy} aria-busy={v.busy} onClick={v.start} testId="journey-start">
          {t.start}
        </InkButton>
        <button type="button" className="ji-later ik-tap" disabled={v.busy} onClick={v.later} data-testid="journey-later">
          {t.later}
        </button>
      </footer>
    </div>
  )
}
