// The two lines under the band of the home's «الصلاة القادمة» while an occasion is shown (home-occasion.ts gives the words):
// the count or the Eid's greeting, large, and the next prayer's line, always. Read lazily in a build with
// VITE_OCC_LANTERNS=on only (MihrabHome.tsx), so its words and its styles are in no other build.
import { useRef } from 'react'
import type { Lang } from '../../../../shared/api'
import { fill } from '../daily/format'
import { useFit } from '../home/mihrab/fit'
import type { HomeOccasion } from './home-occasion'
import { OCC_ART } from './strings'
import './occasion-head.css'

/** `next`: the next prayer's name and when (the times are known); none before a city is chosen. */
export default function OccasionHead({ o, lang, next, onOpen }: { o: HomeOccasion; lang: Lang; next?: { prayer: string; when: string }; onOpen: () => void }) {
  // whole in its room in every language (fit.ts)
  const ref = useRef<HTMLSpanElement>(null)
  useFit(ref, undefined, [o.big])
  return (
    <>
      <p className={`oh-big${o.greeting ? ' is-greeting' : ''}`} data-testid="occ-big" data-kind={o.greeting ? 'greeting' : 'count'} {...(o.greeting ? { lang: 'ar', dir: 'rtl' } : {})}>
        <span ref={ref} className="mh-fit">
          {o.big}
        </span>
      </p>
      {next && (
        <a className="oh-next" href="/today/times" onClick={(e) => (e.preventDefault(), onOpen())} data-testid="occ-next">
          {fill(OCC_ART[lang].nextLine, { p: next.prayer, when: next.when })}
        </a>
      )}
    </>
  )
}
