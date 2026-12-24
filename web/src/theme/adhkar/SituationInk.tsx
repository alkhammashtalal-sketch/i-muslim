// A situation's page in «حبر» (the approved board all-pages-1224/screens/dhikr.png for its text; mawaqif/ink/addendum.md),
// read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر»: its star over the page itself as
// it is (Mawaqif.tsx SituationPage: its stages, our line, the words to say, their source and grade, their virtue, the hadith
// whole, the steps), drawn between hairlines by adhkar-ink.css, the words to say in the manuscript's frame; then, at the
// home's and the mosque's, HadeethEnc's section that lives there (MORE_OF), every hadith of it in the adhkar page's own card,
// in the answer's order, as the ornate page has it (SituationPremium.tsx MoreInTopic).
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '../../i18n'
import { CatCard, INK } from '../../v2/daily/adhkar/Adhkar'
import { useNotes } from '../../v2/daily/adhkar/Virtue'
import { getAdhkar, type ToolHadith } from '../../v2/daily/api'
import { SituationIcon } from '../../v2/daily/mawaqif/icons'
import type { Situation } from '../../v2/daily/mawaqif/mawaqif-model'
import { useSayFiles } from '../../v2/daily/mawaqif/say-load'
import { TOOLS } from '../../v2/daily/strings-tools'
import { Failed, Loading } from '../../v2/daily/ToolParts'
import { watchInk } from '../../v2/ink-centre'
import { TextFrame } from '../../v2/ornament'
import { MORE_OF } from '../../v2/polish/mawaqif/mawaqif-premium'
import { MQ_PREMIUM_TEXT } from '../../v2/polish/mawaqif/strings-mawaqif-premium'
import { InkPage, InkSection, InkStar } from '../kit'
import { ADHKAR_FRAMES } from './frames'
import '../../v2/daily/tools.css'
import './adhkar-ink.css'

/** The manuscript's frame laid round the page's box of the words to say (Words.tsx .mq-box), whichever step shows: the box
 *  is the page's, and its room is kept by the style sheet, so the words stand where they are with or without the picture. */
function BoxFrame({ root }: { root: RefObject<HTMLDivElement | null> }) {
  const [box, setBox] = useState<Element | null>(null)
  useEffect(() => {
    const el = root.current
    if (!el) return
    // (in a build with VITE_ART_KIT=on the page has a frame of its own round the box, ornament/ArtKit.tsx: one is enough)
    const look = () => {
      const b = el.querySelector('.mq-box')
      setBox(b && !b.closest('[data-testid="ilm-frame"]') ? b : null)
    }
    look()
    const mo = new MutationObserver(look)
    mo.observe(el, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [root])
  return box ? createPortal(<TextFrame />, box) : null
}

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

export default function SituationInk({ sit, children }: { sit: Situation; children: ReactNode }) {
  const { lang } = useI18n()
  const page = useRef<HTMLDivElement>(null)
  const more = MORE_OF[sit.id]
  return (
    <InkPage title={sit.name[lang]} testId="mq-sit-ink" className="ai al as" frames={ADHKAR_FRAMES} pageRef={page}>
      <div className="as-star">
        <InkStar size={60}>
          <SituationIcon name={sit.icon} size={24} />
        </InkStar>
      </div>
      {children}
      {more && <MoreInTopic cat={more} />}
      <BoxFrame root={page} />
    </InkPage>
  )
}
