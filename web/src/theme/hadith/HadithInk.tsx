// «الحديث» in «حبر» (the approved board all-pages-1224/screens/hadith.png), read only in a build with VITE_THEME_INK=on, and
// only when the reader's style is «حبر»: the page's own parts as they stand (v2/hadith/HadithPage.tsx: its every state, word,
// source and button), with nothing round them, dressed by hadith-ink.css.
//   1 the chain in the muted ink, and the hadith's words in the manuscript's frame; a weak one says so first and stands in its
//     own warning line, never in the frame (CLAUDE.md §3 rule 10); its translation, its grade and its references out of it;
//   2 the source's line, then «شارك كبطاقة»; «شارك مع المصدر» at the head's end;
//   3 the parts after it between hairlines, each under its small star: the hadiths on the same matter under a weak one, the
//     explanation, its questions (each choice a row), the benefits.
import { useEffect, useRef, type ReactNode } from 'react'
import { IcShare } from '../../v2/reading/icons'
import { InkFramed, InkIconButton, InkMarks, InkPage, useWholeShell } from '../kit'
import { HADITH_FRAMES } from './frames'
import './hadith-ink.css'

type Props = {
  /** The hadith's number: the next one opened from this page is read from its first word. */
  id: string
  title: string
  onBack: () => void
  /** «شارك مع المصدر», where the page gives it. */
  share: { label: string; go: () => void } | null
  /** The page's own parts, its head first. */
  children: ReactNode
}

export default function HadithInk({ id, title, onBack, share, children }: Props) {
  const stage = useRef<HTMLElement>(null)
  useWholeShell()
  useEffect(() => {
    stage.current?.scrollTo(0, 0)
  }, [id])
  return (
    <InkPage
      title={title}
      testId="hadith-ink"
      className="hdi"
      inMain
      onBack={onBack}
      frames={HADITH_FRAMES}
      stageRef={stage}
      end={
        share && (
          <InkIconButton label={share.label} onClick={share.go} testId="hadith-share">
            <IcShare size={20} />
          </InkIconButton>
        )
      }
    >
      <InkMarks of=".hd-part-h">
        <InkFramed of=".hd-frame:not(.is-weak) > .hd-text" full>
          {(children as ReactNode[]).slice(1)}
        </InkFramed>
      </InkMarks>
    </InkPage>
  )
}
