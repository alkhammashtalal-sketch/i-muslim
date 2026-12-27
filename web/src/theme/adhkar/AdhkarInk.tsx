// «الأذكار» in «حبر» (the approved board all-pages-1224/screens/adhkar.png; mawaqif/ink/addendum.md), read only in a build
// with VITE_THEME_INK=on, and only when the reader's style is «حبر». It draws what the ornate home draws (AdhkarPremium.tsx),
// from the same places: the three lists with the one the time asks for (adhkar-model.ts nowPart), the switch, the 28
// situations in their five groups by their names (mawaqif-premium.ts groupsOf, data/mawaqif.json), and HadeethEnc's
// sections by theirs. The situations' icons are the app's own (mawaqif/icons.tsx), in the eight-pointed star; nothing here
// writes a dhikr, a count or a name.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { ANDROID } from '../../native/android/strings'
import { isAndroid, isNative } from '../../native/platform'
import { nowPart, type AdhkarPart } from '../../v2/daily/adhkar/adhkar-model'
import { num } from '../../v2/daily/format'
import { IcCarAuto, SituationIcon } from '../../v2/daily/mawaqif/icons'
import { situations } from '../../v2/daily/mawaqif/mawaqif-model'
import { MAWAQIF } from '../../v2/daily/mawaqif/strings-mawaqif'
import { WidgetOrder } from '../../v2/daily/mawaqif/WidgetOrder'
import { openToday } from '../../v2/daily/Screen'
import { TOOLS } from '../../v2/daily/strings-tools'
import { watchInk, type InkAxes } from '../../v2/ink-centre'
import { DUAS_CATS, DUAS_HOME, groupsOf, MQ_HOME, TIME_PARTS, type DuasCat, type HomeChoice } from '../../v2/polish/mawaqif/mawaqif-premium'
import { MQ_PREMIUM_TEXT } from '../../v2/polish/mawaqif/strings-mawaqif-premium'
import { InkDivider, InkList, InkPage, InkRow, InkSection, InkSegments, InkStar, InkSub } from '../kit'
import { ADHKAR_FRAMES } from './frames'
import { TileName, tileName } from './tile-words'
import '../../v2/daily/mawaqif/mawaqif.css'
import './adhkar-ink.css'

const SunIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
  </svg>
)
const TIME_ICON: Record<AdhkarPart, ReactNode> = { morning: <SituationIcon name="sunrise" size={20} />, evening: <SunIcon />, night: <SituationIcon name="moon" size={20} /> }
/** The star of the board: its drawing 51 across. */
const STAR = 54

export function AdhkarHomeInk({ choice, onChoice, onOpen }: { choice: HomeChoice; onChoice: (c: HomeChoice) => void; onOpen: (c: AdhkarPart | DuasCat) => void }) {
  const { lang } = useI18n()
  const s = TOOLS[lang]
  const P = MQ_PREMIUM_TEXT[lang]
  const M = MAWAQIF[lang]
  const [now] = useState(() => nowPart())
  const groups = groupsOf(situations())
  return (
    <InkPage title={s.adhkarTitle} testId="adhkar-ink" className="ai" frames={ADHKAR_FRAMES}>
      <InkDivider />
      <div role="group" aria-label={P.times} className="ai-times" data-testid="ai-times">
        {TIME_PARTS.map((p) => (
          <button key={p} type="button" className={`ai-time ik-tap${p === now ? ' is-now' : ''}`} onClick={() => onOpen(p)} data-testid={`mq-time-${p}`} aria-current={p === now ? 'time' : undefined}>
            <InkStar size={STAR} now={p === now}>
              {TIME_ICON[p]}
            </InkStar>
            <span className="ai-time-t">{s.cat[p]}</span>
            {p === now && (
              <span className="ik-now" data-testid="ai-now">
                {P.now}
              </span>
            )}
          </button>
        ))}
      </div>
      <InkSegments
        label={s.categories}
        value={choice}
        onChange={onChoice}
        testId="mq-switch"
        choices={[
          { id: MQ_HOME, text: P.tabMawaqif, testId: 'mq-tab-mawaqif' },
          { id: DUAS_HOME, text: P.tabDuas, testId: 'mq-tab-duas' },
        ]}
      />
      {choice === MQ_HOME ? (
        <>
          {groups.length === 0 && <p className="tool-note">{M.empty}</p>}
          {groups.map((g) => (
            <section key={g.key} aria-labelledby={`ai-${g.key}`} data-testid={`mq-group-${g.key}`}>
              <InkSection id={`ai-${g.key}`} count={num(g.items.length, lang)}>
                {P[g.key]}
              </InkSection>
              <ul className={`ai-grid${g.wide ? ' is-wide' : ''}`}>
                {g.items.map((x) => (
                  <li key={x.id}>
                    <a
                      className="ai-tile ik-tap"
                      href={`/mawaqif/${x.id}`}
                      aria-label={tileName(x.name[lang], lang) === x.name[lang] ? undefined : x.name[lang]}
                      onClick={(e) => {
                        e.preventDefault()
                        openToday(`/mawaqif/${x.id}`)
                      }}
                      data-testid={`mq-${x.id}`}
                    >
                      <InkStar size={STAR}>
                        <SituationIcon name={x.icon} size={20} />
                      </InkStar>
                      <span className="ai-tile-t"><TileName name={x.name[lang]} lang={lang} /></span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {/* «افتحها تلقائيًا» and the widget's order: the app only, as on the ornate home */}
          {isNative() && groups.length > 0 && (
            <InkList style={{ marginTop: 28 }}>
              <InkRow
                lead={
                  <span className="ai-auto">
                    <IcCarAuto />
                  </span>
                }
                title={M.autoTitle}
                sub={<InkSub>{isAndroid() ? ANDROID[lang].autoSub : M.autoSub}</InkSub>}
                onClick={() => openToday('/mawaqif/auto')}
                testId="mawaqif-auto"
              />
            </InkList>
          )}
          {groups.length > 0 && <WidgetOrder />}
        </>
      ) : (
        <section aria-labelledby="ai-enc" data-testid="mq-enc">
          <InkSection id="ai-enc">{P.fromEnc}</InkSection>
          <InkList>
            {DUAS_CATS.map((c) => (
              <InkRow key={c} title={s.cat[c]} onClick={() => onOpen(c)} testId={`mq-cat-${c}`} />
            ))}
          </InkList>
        </section>
      )}
    </InkPage>
  )
}

/** A list opened from the home (a section, a time's whole list, an old link's), in the same frame: its body is the adhkar
 *  page's own (Adhkar.tsx), every card of it with its words, drawn between hairlines (adhkar-ink.css .al). */
export function ListInk({ title, ink, children }: { title: string; ink: Record<string, InkAxes>; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => (box.current ? watchInk(box.current, ink) : undefined), [ink])
  return (
    <InkPage title={title} testId="adhkar-ink-list" className="ai al" frames={ADHKAR_FRAMES}>
      <InkDivider />
      <div className="tool al-list" ref={box}>
        {children}
      </div>
    </InkPage>
  )
}
