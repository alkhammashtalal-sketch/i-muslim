// A situation's page in the premium design (relay/w1/topics/mawaqif-premium.md B10), read only in a build with
// VITE_POLISH_EMPTY=on: B9's frame (polish/empty/PremiumPage.tsx) with the situation's icon in the header, where its
// card's circle grows into it (motion-mawaqif.ts), and the page itself as it was (Mawaqif.tsx SituationPage).
// Item 5: HadeethEnc's sections «المنزل» (303) and «المسجد» (306) are no longer buttons of the adhkar page; they are here,
// under «أذكار أخرى في الموضوع», at the end of the pages of the home and of the mosque. A move only: the same answer of
// /api/adhkar/<section>, every hadith of it, in the same order, in the same card the adhkar page drew (Adhkar.tsx
// CatCard), and the same line under them; worker/test/mawaqif-premium-140.test.ts counts them and compares their bytes.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../../../i18n'
import { getAdhkar, type ToolHadith } from '../../daily/api'
import { CatCard, INK } from '../../daily/adhkar/Adhkar'
import { watchInk } from '../../ink-centre'
import { useNotes, type NotesFile } from '../../daily/adhkar/Virtue'
import { Failed, Loading } from '../../daily/ToolParts'
import { TOOLS } from '../../daily/strings-tools'
import { SituationIcon } from '../../daily/mawaqif/icons'
import type { Situation } from '../../daily/mawaqif/mawaqif-model'
import { useSayFiles } from '../../daily/mawaqif/say-load'
import type { SayFiles } from '../../daily/mawaqif/say-model'
import { Medal, PremiumPage } from '../empty/PremiumPage'
import { MORE_OF } from './mawaqif-premium'
import { MQ_PREMIUM_TEXT } from './strings-mawaqif-premium'
import { takeArrival } from './motion-mawaqif'
import { MQ_FRAMES, MQ_WHOLE } from './frames'
import '../../daily/tools.css'
import './mawaqif-premium.css'

/** The section's hadiths as the adhkar page listed them: each in its card, in the answer's order. */
export function MoreList({ items, say, notes }: { items: ToolHadith[]; say: SayFiles | null; notes: NotesFile | null }) {
  return (
    <>
      {items.map((h) => (
        <CatCard key={h.id} h={h} say={say} notes={notes} />
      ))}
    </>
  )
}

/** «أذكار أخرى في الموضوع»: the section moved here, loaded as the adhkar page loaded it. */
export function MoreInTopic({ cat }: { cat: '303' | '306' }) {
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
  // the cards' framed texts («فضله» and its source links) centred by their ink, as on the adhkar page (Adhkar.tsx INK)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => (box.current ? watchInk(box.current, INK) : undefined), [state.items])
  return (
    <section className="mq-more" aria-labelledby="mq-more-h" data-testid="mq-more" data-cat={cat} data-count={state.items?.length ?? ''}>
      <h2 className="mq-h" id="mq-more-h">
        <Medal />
        <span>{MQ_PREMIUM_TEXT[lang].moreInTopic}</span>
      </h2>
      <div className="tool mq-list" ref={box}>
        {state.error ? (
          <Failed onRetry={load} />
        ) : !state.items ? (
          <Loading />
        ) : state.items.length === 0 ? (
          <p className="tool-note">{s.empty}</p>
        ) : (
          <MoreList items={state.items} say={say} notes={notes} />
        )}
        <p className="tool-note">{s.adhkarNote}</p>
      </div>
    </section>
  )
}

/** The situation's page in the premium frame: the header with its icon, the page as it was, then item 5's section. */
export function SituationFrame({ sit, children }: { sit: Situation; children: ReactNode }) {
  const { lang } = useI18n()
  const [arrival] = useState(takeArrival)
  const more = MORE_OF[sit.id]
  return (
    <PremiumPage
      title={sit.name[lang]}
      testId="mq-sit-premium"
      className="mq-p mq-psit"
      whole={MQ_WHOLE}
      frames={MQ_FRAMES}
      icon={
        <span className={`mq-hd-ic${arrival === 'css' ? ' mq-grow' : ''}`} data-mq-head-icon="" data-arrival={arrival ?? 'none'} data-testid="mq-head-icon">
          <SituationIcon name={sit.icon} />
        </span>
      }
    >
      {children}
      {more && <MoreInTopic cat={more} />}
    </PremiumPage>
  )
}
