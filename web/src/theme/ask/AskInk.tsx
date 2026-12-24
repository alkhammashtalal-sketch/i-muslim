// A conversation of «اسأل» in «حبر» (the approved board all-pages-1224/screens/answer.png over design-system/final-ask-day and -night),
// read only in a build with VITE_THEME_INK=on and VITE_POLISH_ASK=on, and only when the reader's style is «حبر». What is asked,
// what comes back and what may be done with it are the app's own: the replies are its own cards (components/Cards.tsx, as
// AskPremium.tsx gives them), every text, grade, source, button, sheet and rule in them as it is; this draws the page round them
// and dresses them (ask-ink.css): no card, no badge, the hairline and the text gold in their place, the ayah and the hadith in the
// manuscript's frame with what they mean outside it.
//   1 the head: the language, «اسأل», a new conversation and the settings;
//   2 «سؤالك» and the question; the level and «مطابق»; the texts' names, the shown one over a gold line; its text in the frame;
//     where it is from; «استمع»; the tafsir and what follows it; the cards, «احفظ», «كيف وجدنا الإجابة؟», copy and the two thumbs;
//   3 while it is looked for, its two honest steps; the referral, the apology, a matter with more than one view, no connection
//     and the errors: their words and their buttons, one of them filled;
//   4 the question's box, held at the foot.
import { useEffect, useRef } from 'react'
import { IconPen, IconSliders } from '../../components/Icons'
import { useI18n } from '../../i18n'
import { IcGlobeSmall } from '../../v2/lang/icons'
import { reduced } from '../../v2/motion/tokens'
import type { AskPage, AskTurn } from '../../v2/polish/ask/AskPremium'
import { InkFramed, InkIconButton, InkPage, InkSection } from '../kit'
import { ASK_FRAMES } from './frames'
import './ask-ink.css'

/** Where the box's arrow stands quiet while it can send nothing: a question on its way, or a reply whose own button is the
 *  page's filled one. */
const leads = (x: AskTurn) => x.status !== 'done' || (!!x.res && x.res.type !== 'answer')

export default function AskInk({ p }: { p: AskPage }) {
  const { t } = useI18n()
  const stage = useRef<HTMLElement>(null)
  const { turns, online } = p
  const last = turns[turns.length - 1]
  // a new question: its turn at the top, under the head (no glide with «تقليل الحركة»); a conversation of one opens at its top
  useEffect(() => {
    const el = stage.current
    if (turns.length > 1) el?.querySelector('.aq-turn:last-child')?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' })
    else if (el) el.scrollTop = 0
  }, [turns.length, last.id])
  return (
    <InkPage
      title={t.navAsk}
      testId="ask-ink"
      className={`aq${leads(last) ? ' is-led' : ''}`}
      frames={ASK_FRAMES}
      stageRef={stage}
      lead={
        <button type="button" className="aq-lang ik-tap" onClick={p.onLang} aria-label={p.langAria} data-testid="aq-lang">
          <IcGlobeSmall />
          {p.langLabel}
        </button>
      }
      end={
        <>
          <InkIconButton label={t.newChat} onClick={p.newChat} testId="aq-new">
            <IconPen />
          </InkIconButton>
          <InkIconButton label={t.settings} aria-haspopup="dialog" onClick={p.onSettings} testId="aq-settings">
            <IconSliders />
          </InkIconButton>
        </>
      }
      foot={p.composer}
    >
      {!online && (
        <p className="aq-off" role="status" data-testid="aq-off">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.3 9.2 4.4 4.4 0 0 0 7 18z" />
            <path d="M4 4l16 16" />
          </svg>
          <span>{t.offline}</span>
        </p>
      )}
      <div className="turns aq-turns" role="log" aria-live="polite" aria-relevant="additions">
        {turns.map((turn) => (
          <div key={turn.id} className="turn aq-turn" data-testid="aq-turn">
            <InkSection>{t.inputLabel}</InkSection>
            <p className="aq-q" dir="auto">
              <span className="sr-only">{t.you}: </span>
              {turn.q}
            </p>
            <InkFramed of=".frame" className="aq-reply">
              {p.reply(turn)}
            </InkFramed>
          </div>
        ))}
      </div>
    </InkPage>
  )
}
