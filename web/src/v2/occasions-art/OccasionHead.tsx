// The lines under the band of the home's «الصلاة القادمة» while an occasion is shown (home-occasion.ts gives the words):
// the count, or the Eid's greeting with its meaning under it in the reader's language outside Arabic, and the next
// prayer's line, always. The air among them by their ink (occ-air.ts). Read lazily in a build with VITE_OCC_LANTERNS=on
// only (MihrabHome.tsx), so its words and its styles are in no other build.
import { useLayoutEffect, useRef } from 'react'
import type { Lang } from '../../../../shared/api'
import { fill } from '../daily/format'
import { useFit } from '../home/mihrab/fit'
import { watchAir } from './occ-air'
import type { HomeOccasion } from './home-occasion'
import { OCC_ART } from './strings'
import './occasion-head.css'

/** A text whole on its line in every language: smaller to 85 % at most, then on two (fit.ts). */
function Line({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useFit(ref, undefined, [children])
  return (
    <span ref={ref} className="mh-fit">
      {children}
    </span>
  )
}

/** `next`: the next prayer's name and when. */
export default function OccasionHead({ o, lang, next, onOpen }: { o: HomeOccasion; lang: Lang; next: { prayer: string; when: string }; onOpen: () => void }) {
  const big = useRef<HTMLParagraphElement>(null)
  // a layout effect after the lines' own (a child's come first): their sizes are set
  useLayoutEffect(() => {
    const page = big.current?.closest<HTMLElement>('.mh-page')
    return page ? watchAir(page) : undefined
  }, [lang, o.title, o.greeting])
  const meaning = o.greeting && lang !== 'ar' ? OCC_ART[lang].greetMeaning : null
  return (
    <>
      <p ref={big} className={`oh-big${o.greeting ? ' is-greeting' : ''}${meaning ? ' has-meaning' : ''}`} data-testid="occ-big" data-kind={o.greeting ? 'greeting' : 'count'} {...(o.greeting ? { lang: 'ar', dir: 'rtl' } : {})}>
        <Line>{o.big}</Line>
      </p>
      {meaning && (
        <p className="oh-meaning" data-testid="occ-meaning">
          <Line>{meaning}</Line>
        </p>
      )}
      <a className="oh-next" href="/today/times" onClick={(e) => (e.preventDefault(), onOpen())} data-testid="occ-next">
        <Line>{fill(OCC_ART[lang].nextLine, { p: next.prayer, when: next.when })}</Line>
      </a>
    </>
  )
}
