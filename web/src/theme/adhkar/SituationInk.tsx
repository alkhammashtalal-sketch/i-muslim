// A situation's page in «حبر» (the approved board all-pages-1224/screens/dhikr.png for its text; mawaqif/ink/addendum.md),
// read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر»: its star over the page itself as
// it is (Mawaqif.tsx SituationPage: its stages, our line, the words to say, their source and grade, their virtue, the hadith
// whole, «شارك كبطاقة»), drawn between hairlines by adhkar-ink.css, the words to say in the manuscript's frame; at the screen's
// foot the reading mode's own (DhikrFoot.tsx): «١ من ١٢», and «تمّ» between the two arrows, which goes on to the next dhikr and,
// after the last, back to where the reader came from; then, at the
// home's and the mosque's, HadeethEnc's section that lives there (MORE_OF), every hadith of it in the adhkar page's own card,
// in the answer's order, as the ornate page has it (SituationPremium.tsx MoreInTopic).
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { langDir } from '../../../../shared/langs'
import { useI18n } from '../../i18n'
import { CatCard, INK } from '../../v2/daily/adhkar/Adhkar'
import { FOCUS_TEXT } from '../../v2/daily/adhkar/focus/strings-focus'
import { useNotes } from '../../v2/daily/adhkar/Virtue'
import { getAdhkar, type ToolHadith } from '../../v2/daily/api'
import { fill, num } from '../../v2/daily/format'
import { SituationIcon } from '../../v2/daily/mawaqif/icons'
import type { SitMoves } from '../../v2/daily/mawaqif/Mawaqif'
import type { Situation } from '../../v2/daily/mawaqif/mawaqif-model'
import { useSayFiles } from '../../v2/daily/mawaqif/say-load'
import { goBack } from '../../v2/daily/Screen'
import { TOOLS } from '../../v2/daily/strings-tools'
import { Failed, Loading } from '../../v2/daily/ToolParts'
import { watchInk } from '../../v2/ink-centre'
import { MORE_OF } from '../../v2/polish/mawaqif/mawaqif-premium'
import { MQ_PREMIUM_TEXT } from '../../v2/polish/mawaqif/strings-mawaqif-premium'
import { InkButton, InkPage, InkSection, InkStar } from '../kit'
import { BoxFrames } from './BoxFrames'
import { DhikrFoot } from './DhikrFoot'
import { ADHKAR_FRAMES } from './frames'
import '../../v2/daily/tools.css'
import './adhkar-ink.css'

function MoreInTopic({ cat }: { cat: '303' | '306' }) {
  const { lang, content } = useI18n()
  const s = TOOLS[lang]
  const say = useSayFiles()
  const notes = useNotes()
  const [state, setState] = useState<{ items?: ToolHadith[]; error?: boolean }>({})
  const load = useCallback(() => {
    let current = true
    setState({})
    getAdhkar(cat, content).then(
      (r) => current && setState({ items: r.items }),
      () => current && setState({ error: true }),
    )
    return () => {
      current = false
    }
  }, [cat, content])
  useEffect(load, [load])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => (box.current ? watchInk(box.current, INK) : undefined), [state.items])
  return (
    <section aria-labelledby="mq-more-h" data-testid="mq-more" data-cat={cat} data-count={state.items?.length ?? ''}>
      <InkSection id="mq-more-h">{MQ_PREMIUM_TEXT[lang].moreInTopic}</InkSection>
      <div className="tool al-list" ref={box}>
        {state.error ? (
          <Failed onRetry={load} />
        ) : !state.items ? (
          <Loading />
        ) : state.items.length === 0 ? (
          <p className="tool-note">{s.empty}</p>
        ) : (
          state.items.map((h) => <CatCard key={h.id} h={h} say={say} notes={notes} />)
        )}
        <p className="tool-note">{s.adhkarNote}</p>
      </div>
    </section>
  )
}

export default function SituationInk({ sit, moves, children }: { sit: Situation; moves: SitMoves; children: ReactNode }) {
  const { lang } = useI18n()
  const page = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLElement>(null)
  const more = MORE_OF[sit.id]
  const { at, n, go } = moves
  // the next dhikr is read from its first word, wherever the one before it was left (in braces: a newer engine's scrollTo answers
  // with a promise, which is no way to clean an effect)
  useEffect(() => {
    stage.current?.scrollTo(0, 0)
  }, [at])
  const foot = (
    <DhikrFoot
      rtl={langDir(lang) === 'rtl'}
      of={fill(FOCUS_TEXT[lang].ofN, { n: num(at + 1, lang), of: num(n, lang) })}
      ofId="mq-of"
      prev={{ label: moves.prev, off: at === 0, onClick: () => go(at - 1), testId: 'mq-prev' }}
      next={{ label: moves.next, off: at === n - 1, onClick: () => go(at + 1), testId: 'mq-next' }}
    >
      <InkButton className="af-done" onClick={() => (at < n - 1 ? go(at + 1) : goBack())} testId="mq-done">
        {TOOLS[lang].done}
      </InkButton>
    </DhikrFoot>
  )
  return (
    <InkPage title={sit.name[lang]} testId="mq-sit-ink" className="ai al as" frames={ADHKAR_FRAMES} pageRef={page} stageRef={stage} foot={foot}>
      <div className="as-star">
        <InkStar size={60}>
          <SituationIcon name={sit.icon} size={24} />
        </InkStar>
      </div>
      {children}
      {more && <MoreInTopic cat={more} />}
      <BoxFrames root={page} of=".mq-card :is(.mq-box, .dhikr-quran, .dhikr-suras)" />
    </InkPage>
  )
}
