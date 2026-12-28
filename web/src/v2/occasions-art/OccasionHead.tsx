// The lines under the band of the home's «الصلاة القادمة» while an occasion is shown (home-occasion.ts gives the words):
// the count, or the Eid's greeting with its meaning under it in the reader's language outside Arabic, and the next
// prayer's line, always. The air among them by their ink (occ-air.ts). Read lazily in a build with VITE_OCC_LANTERNS=on
// only (MihrabHome.tsx), so its words and its styles are in no other build.
import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import type { Lang } from '../../../../shared/api'
import { machineUi, useI18n } from '../../i18n'
import { fill } from '../daily/format'
import { RAMADAN_PATH } from '../daily/ramadan/days-text'
import { useFit } from '../home/mihrab/fit'
import { clearAir, watchAir } from './occ-air'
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

/** The way to a page of the app. */
const to = (path: string, open: (p: string) => void) => ({ href: path, onClick: (e: MouseEvent) => (e.preventDefault(), open(path)) })

/** `next`: the next prayer's name and when: its wait, or its hour where the count above runs to it (MihrabHome.tsx). */
export default function OccasionHead({ o, lang, next, onOpen, onFoot }: { o: HomeOccasion; lang: Lang; next: { prayer: string; when: string }; onOpen: (path: string) => void; onFoot?: (cut: number) => void }) {
  const { t } = useI18n()
  const big = useRef<HTMLParagraphElement>(null)
  // a layout effect after the lines' own (a child's come first): their sizes are set
  useLayoutEffect(() => {
    const page = big.current?.closest<HTMLElement>('.mh-page')
    return page ? watchAir(page, onFoot) : undefined
  }, [lang, o.title, o.greeting, onFoot])
  // the page as it was once these lines are gone, and not between one count and the next
  useLayoutEffect(() => {
    const page = big.current?.closest<HTMLElement>('.mh-page')
    return () => void (page && clearAir(page))
  }, [])
  const meaning = o.greeting && lang !== 'ar' ? OCC_ART[lang].greetMeaning : null
  return (
    <>
      <p ref={big} className={`oh-big${o.greeting ? ' is-greeting' : ''}${meaning ? ' has-meaning' : ''}`} data-testid="occ-big" data-kind={o.greeting ? 'greeting' : 'count'} {...(o.greeting ? { lang: 'ar', dir: 'rtl' } : {})}>
        {o.greeting ? (
          <Line>{o.big}</Line>
        ) : (
          // the count opens the Ramadan page
          <a className="oh-count" {...to(RAMADAN_PATH, onOpen)}>
            <Line>{o.big}</Line>
          </a>
        )}
      </p>
      {meaning && (
        <p className="oh-meaning" data-testid="occ-meaning">
          <Line>{meaning}</Line>
          {/* the meaning is our words: «ترجمة آلية» beside it in every language but the reviewed ones (CLAUDE.md §4), whole on
              the line or under it */}
          {machineUi(lang) && (
            <>
              {' '}
              <span className="oh-mt" data-testid="occ-mt">
                {t.badgeMT}
              </span>
            </>
          )}
        </p>
      )}
      <a className="oh-next" {...to('/today/times', onOpen)} data-testid="occ-next">
        <Line>{fill(OCC_ART[lang].nextLine, { p: next.prayer, when: next.when })}</Line>
      </a>
      {/* his guidance ﷺ on the day, from the two Sahihs alone (the council's seventh decision, 24 December) */}
      {o.eid && (
        <a className="oh-guide" {...to(`/today/reminder/${o.eid}`, onOpen)} data-testid="occ-guidance">
          <Line>{OCC_ART[lang].eidGuidance}</Line>
        </a>
      )}
    </>
  )
}
