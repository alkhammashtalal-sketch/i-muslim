// An occasion's page, and an Eid's (/today/reminder/<id>, v2/daily/reminders/OccasionPage.tsx), in «حبر» (all-pages-1224.md §6: the
// manuscript's frame round every hadith of it), read only in a build with VITE_THEME_INK=on and VITE_POLISH_TIMES=on, and only when
// the reader's style is «حبر». It draws the page's own name, lines and hadiths, each whole with its translation, grade, takhrij,
// source and «شارك كبطاقة» (OneHadith), as the ornate page does (polish/times/OccasionPremium.tsx).
//   - An Eid's name stands large at the page's head, and in the bar once it has gone up under it; at its sides the two stars the
//     ornate page has (occasions-art/Hangings.tsx: islamic-art-1224.md, «في رمضان والعيدين يبقى التصميم نفسه، وتُضاف إليه طبقة
//     واحدة»), in a build with VITE_OCC_LANTERNS=on, while the occasions engine shows this Eid and «مظهر المناسبات» is on.
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n'
import { orNothing } from '../../lazy-screens'
import type { EidPage, OccasionId } from '../../native/occasions'
import { OneHadith, useOccasionPage } from '../../v2/daily/reminders/OccasionPage'
import { openToday } from '../../v2/daily/Screen'
import { FAST } from '../../v2/daily/strings-fasting'
import { useOccasionArt } from '../../v2/occasions-art/look'
import { ART, GAP, SETS, type Pairs } from '../../v2/occasions-art/model'
import { InkButton, InkFramed, InkPage, useInkVariant } from '../kit'
import { OCCASION_FRAMES } from './frames'
import './occasions-ink.css'

const Hangings = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(orNothing(() => import('../../v2/occasions-art/Hangings'))) : null
/** A star comes down from under the bar, its ring (a tenth of its picture) out of sight there; its picture this high at the most, and
 *  none is hung lower than 7 tenths of it. */
const MOST = 122
const LEAST = 0.7
const RING = 0.09
const top = () => 0

function EidName({ eid, title }: { eid: EidPage; title: string }) {
  const art = useOccasionArt()
  const night = useInkVariant() === 'night'
  const scene = useRef<HTMLDivElement>(null)
  const name = useRef<HTMLElement>(null)
  const [pairs, setPairs] = useState<Pairs | null>(null)
  const hung = import.meta.env.VITE_OCC_LANTERNS === 'on' && art?.set === eid
  useLayoutEffect(() => {
    const [el, b] = [scene.current, name.current]
    if (!hung || !el || !b) return setPairs(null)
    const { w, h } = ART[SETS[eid].inner]
    const lay = () => {
      const o = el.getBoundingClientRect()
      const t = b.getBoundingClientRect()
      const room = Math.min(t.left - o.left, o.right - t.right)
      const high = Math.min(MOST, ((room - 2 * GAP) * h) / w)
      // in the middle of the room at each side
      const up = -RING * high
      const next: Pairs | null = high < MOST * LEAST ? null : { inner: { art: SETS[eid].inner, x: [room / 2, o.width - room / 2], top: [up, up], bottom: up + high }, outer: null }
      setPairs((p) => (JSON.stringify(p) === JSON.stringify(next) ? p : next))
    }
    lay()
    if (typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(lay)
    ro.observe(el)
    ro.observe(b)
    return () => ro.disconnect()
  }, [eid, hung])
  // (the head is higher only for the stars that hang in it: a long name leaves them no room, and stands as on any other day)
  return (
    <div ref={scene} className={`oi-eid${hung && pairs ? ' is-hung' : ''}`}>
      <h2>
        <b ref={name}>{title}</b>
      </h2>
      {import.meta.env.VITE_OCC_LANTERNS === 'on' && Hangings && art && hung && pairs && (
        <Suspense fallback={null}>
          <Hangings art={art} scene={scene} edge={top} pairs={pairs} day="" night={night} gold={false} />
        </Suspense>
      )}
    </div>
  )
}

export default function OccasionInk({ id }: { id: OccasionId | EidPage }) {
  const { lang } = useI18n()
  const { eid, o, title, rt } = useOccasionPage(id)
  const page = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLElement>(null)
  // the Eid's name in the bar, once the large one has gone up under it
  useEffect(() => {
    const el = stage.current
    if (!eid || !el) return
    const look = () => page.current?.toggleAttribute('data-past', el.scrollTop > (el.querySelector('.oi-eid')?.clientHeight ?? 0) - 16)
    look()
    el.addEventListener('scroll', look, { passive: true })
    return () => el.removeEventListener('scroll', look)
  }, [eid])
  return (
    <InkPage title={title} testId="occasion-ink" className={`oi${eid ? ' is-eid' : ''}`} frames={OCCASION_FRAMES} pageRef={page} stageRef={stage}>
      <div role="region" aria-label={title} data-testid="occasion-page">
        {eid ? <EidName eid={eid} title={title} /> : <p className="oi-by">{FAST[lang].sighting}</p>}
        <InkFramed of=".tool-text" className="ik-hadith">
          {o.hadiths.map((x) => (
            <OneHadith key={x.id} o={o} id={x.id} title={title} />
          ))}
        </InkFramed>
        <p className="reminder-go">
          <InkButton onClick={() => openToday('/today/calendar')}>{rt.openCalendar}</InkButton>
        </p>
      </div>
    </InkPage>
  )
}
