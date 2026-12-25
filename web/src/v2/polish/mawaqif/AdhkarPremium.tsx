// «الأذكار» in the premium design (relay/w1/topics/mawaqif-premium.md B10; the approved board (ب) and its final,
// relay/w1/0072-review-queue/design-audit/mawaqif/models_final.html), read only in a build with VITE_POLISH_EMPTY=on:
//   1. the three time cards with their paintings (art/t_*.webp: the board's t_dawn, t_dusk, t_night), the one the time
//      asks for in the lapis with «الآن», by the adhkar page's own function (adhkar-model.ts partNow), nothing new;
//   2. a switch of two in place of the rows of chips: «أذكار», the situations (its name Talal's: DECISIONS.md, reply 0059), and
//      «أدعية» (two in three of its sections' hadiths ask);
//   3. «أذكار»: the 28 situations in five groups, in the topic's order (mawaqif-premium.ts MQ_GROUPS), each
//      card its icon (mawaqif/icons.tsx as it is) in a gold-ringed circle and its name from data/mawaqif.json;
//   4. «أدعية»: HadeethEnc's sections 465, 313, 302, 307, 308 by their current names;
//   6. no button for the adhkar page's sections drawn from the situations (travel, sleep, toilet, food, fasting): they
//      are cards here; their code stays (Adhkar.tsx SectionCards) and an old link to one still opens it;
//   7. the header shrinks with the scroll and the switch stays in view under it; the page ends above the floating bar.
// The painted header, the paper and the night's lapis with «ضوء الوقت» are B9's (polish/empty/PremiumPage.tsx).
// Motion (motion-premium.md): the «الآن» card's gold glow once, the switch's pill sliding with the content fading, a
// press sinking with the light tap, and a situation's circle growing into its page's header (motion-mawaqif.ts).
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { watchInk, type InkAxes } from '../../ink-centre'
import { useI18n } from '../../../i18n'
import { isAndroid, isNative } from '../../../native/platform'
import { ANDROID } from '../../../native/android/strings'
import { partNow, type AdhkarPart } from '../../daily/adhkar/adhkar-model'
import { TOOLS } from '../../daily/strings-tools'
import { openToday } from '../../daily/Screen'
import { IcCarAuto, SituationIcon } from '../../daily/mawaqif/icons'
import { situations } from '../../daily/mawaqif/mawaqif-model'
import { MAWAQIF } from '../../daily/mawaqif/strings-mawaqif'
import { WidgetOrder } from '../../daily/mawaqif/WidgetOrder'
import { Medal, PremiumPage } from '../empty/PremiumPage'
import { DUAS_CATS, DUAS_HOME, groupsOf, MQ_HOME, TIME_PARTS, type DuasCat, type HomeChoice } from './mawaqif-premium'
import { MQ_PREMIUM_TEXT } from './strings-mawaqif-premium'
import { markGlowed, openSituation, shouldGlow } from './motion-mawaqif'
import { MQ_FRAMES, MQ_WHOLE } from './frames'
import { feel } from '../../daily/adhkar/focus/haptics'
import dawn from './art/t_dawn.webp'
import dusk from './art/t_dusk.webp'
import night from './art/t_night.webp'
import '../../daily/mawaqif/mawaqif.css'
import './mawaqif-premium.css'

const ART: Record<AdhkarPart, string> = { morning: dawn, evening: dusk, night }

const Chevron = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d="M15 5l-7 7 7 7" />
  </svg>
)

/** The screen's home: the time cards, the switch, and the situations or the sections under it. */
export function AdhkarHome({ choice, onChoice, onOpen }: { choice: HomeChoice; onChoice: (c: HomeChoice) => void; onOpen: (c: AdhkarPart | DuasCat) => void }) {
  const { lang } = useI18n()
  const s = TOOLS[lang]
  const P = MQ_PREMIUM_TEXT[lang]
  const M = MAWAQIF[lang]
  // item 1: the list the time asks for, as the adhkar page opened on it until now (adhkar-model.ts partNow)
  const [now] = useState(() => partNow())
  const [glow] = useState(shouldGlow)
  useEffect(() => markGlowed(), [])
  // the switch's band is drawn only while it is held under the header (by night a solid band over the lapis would show
  // as a seam where nothing passes under it)
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = wrap.current
    const sc = el?.closest('.pe')
    if (!el || !sc) return
    let raf = 0
    const look = () => {
      raf = 0
      const stuck = el.getBoundingClientRect().top - sc.getBoundingClientRect().top <= parseFloat(getComputedStyle(el).top) + 1
      if (stuck !== el.hasAttribute('data-stuck')) el.toggleAttribute('data-stuck', stuck)
    }
    const on = () => void (raf ||= requestAnimationFrame(look))
    look()
    sc.addEventListener('scroll', on, { passive: true })
    return () => {
      sc.removeEventListener('scroll', on)
      cancelAnimationFrame(raf)
    }
  }, [])
  const groups = groupsOf(situations())
  return (
    <PremiumPage title={s.adhkarTitle} testId="adhkar-premium" className="mq-p" whole={MQ_WHOLE} frames={MQ_FRAMES}>
      <div role="group" aria-label={P.times} className="mq-times" data-testid="mq-times">
        {TIME_PARTS.map((p) => (
          <button
            key={p}
            type="button"
            className={`mq-tc${p === now ? ` is-now${glow ? ' mq-glow' : ''}` : ''}`}
            onClick={() => (feel('tap'), onOpen(p))}
            data-testid={`mq-time-${p}`}
            {...(p === now ? { 'aria-current': 'time' as const, 'data-now': '' } : {})}
          >
            {p === now && (
              <span className="mq-nowb" data-testid="mq-now">
                {P.now}
              </span>
            )}
            <span className="mq-art" style={{ backgroundImage: `url(${ART[p]})` }} aria-hidden="true" />
            <span className="mq-tct">{s.cat[p]}</span>
          </button>
        ))}
      </div>
      <div className="mq-segwrap" ref={wrap}>
        <div role="group" aria-label={s.categories} className={`mq-seg${choice === DUAS_HOME ? ' is-second' : ''}`} data-testid="mq-switch">
          <span className="mq-seg-pill" aria-hidden="true" />
          <button type="button" aria-pressed={choice === MQ_HOME} onClick={() => (feel('tap'), onChoice(MQ_HOME))} data-testid="mq-tab-mawaqif">
            {P.tabMawaqif}
          </button>
          <button type="button" aria-pressed={choice === DUAS_HOME} onClick={() => (feel('tap'), onChoice(DUAS_HOME))} data-testid="mq-tab-duas">
            {P.tabDuas}
          </button>
        </div>
      </div>
      <div key={choice} className="mq-pane" data-testid={`mq-pane-${choice}`}>
        {choice === MQ_HOME ? (
          <>
            {groups.length === 0 && <p className="tool-note">{M.empty}</p>}
            {groups.map((g) => (
              <section key={g.key} aria-labelledby={`mq-${g.key}`} data-testid={`mq-group-${g.key}`}>
                <h2 className="mq-h" id={`mq-${g.key}`}>
                  <Medal />
                  <span>{P[g.key]}</span>
                </h2>
                <ul className={`mq-pgrid${g.wide ? ' is-wide' : ''}`}>
                  {g.items.map((x) => (
                    <li key={x.id}>
                      <a
                        className="mq-ptile"
                        href={`/mawaqif/${x.id}`}
                        onClick={(e) => {
                          e.preventDefault()
                          openSituation(x.id, e.currentTarget.querySelector('.mq-rd'))
                        }}
                        data-testid={`mq-${x.id}`}
                      >
                        <span className="mq-rd">
                          <SituationIcon name={x.icon} />
                        </span>
                        <span className="mq-tn">{x.name[lang]}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {/* «افتحها تلقائيًا» and the widget's order: the app only, as in the tab until now (MawaqifTiles.tsx) */}
            {isNative() && groups.length > 0 && (
              <a className="mq-auto" href="/mawaqif/auto" onClick={(e) => (e.preventDefault(), openToday('/mawaqif/auto'))} data-testid="mawaqif-auto">
                <span className="mq-auto-ic">
                  <IcCarAuto />
                </span>
                <span>
                  <b>{M.autoTitle}</b>
                  <span>{isAndroid() ? ANDROID[lang].autoSub : M.autoSub}</span>
                </span>
              </a>
            )}
            {groups.length > 0 && <WidgetOrder />}
          </>
        ) : (
          <section aria-labelledby="mq-enc" data-testid="mq-enc">
            <h2 className="mq-h" id="mq-enc">
              <Medal />
              <span>{P.fromEnc}</span>
            </h2>
            <ul className="pe-table mq-enc">
              {DUAS_CATS.map((c) => (
                <li key={c}>
                  <button type="button" className="pe-row mq-enc-row" onClick={() => onOpen(c)} data-testid={`mq-cat-${c}`}>
                    <span className="pe-medal" aria-hidden="true" />
                    <span className="mq-enc-t">{s.cat[c]}</span>
                    <Chevron />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PremiumPage>
  )
}

/** A list opened from the home (a time card, a section, or an old link to one), in the same frame: its header names it,
 *  and its body is the adhkar page's own list as it was (Adhkar.tsx), without the rows of chips. */
export function ListFrame({ title, ink, children }: { title: string; ink: Record<string, InkAxes>; children: ReactNode }) {
  // the list's framed texts centred by their ink, as on the adhkar page (Adhkar.tsx INK)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => (box.current ? watchInk(box.current, ink) : undefined), [ink])
  return (
    <PremiumPage title={title} testId="adhkar-premium-list" className="mq-p mq-plist" whole={MQ_WHOLE} frames={MQ_FRAMES}>
      <div className="tool mq-list" ref={box}>
        {children}
      </div>
    </PremiumPage>
  )
}
