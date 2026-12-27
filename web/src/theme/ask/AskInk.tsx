// «اسأل» in «حبر» (the approved board all-pages-1224/screens/answer.png over design-system/final-ask-day and -night; its start screen has
// no board of its own in this style: the approved one's parts in their order, ask/final-start-D, in the kit's pieces),
// read only in a build with VITE_THEME_INK=on and VITE_POLISH_ASK=on, and only when the reader's style is «حبر». What is asked,
// what comes back and what may be done with it are the app's own: the replies are its own cards (components/Cards.tsx, as
// AskPremium.tsx gives them), every text, grade, source, button, sheet and rule in them as it is; this draws the page round them
// and dresses them (ask-ink.css): no card, no badge, the hairline and the text gold in their place, the ayah and the hadith in the
// manuscript's frame with what they mean outside it.
//   0 with no question yet: the divider, «اسأل عن الإسلام» and its line, «أسئلة مقترحة», «أسئلتك الأخيرة» with «امسحها» and the line
//     that says where they are kept, the app's own line;
//   1 the head: the way back to that start once something is asked, the language, «اسأل», a new conversation and the settings;
//   2 «سؤالك» and the question; the level and «مطابق»; the texts' names, the shown one over a gold line; its text in the frame;
//     where it is from; «استمع»; the tafsir and what follows it; the cards, «احفظ», «كيف وجدنا الإجابة؟», copy and the two thumbs;
//   3 while it is looked for, its two honest steps; the referral, the apology, a matter with more than one view, no connection
//     and the errors: their words and their buttons, one of them filled;
//   4 the question's box, held at the foot.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { IconChevronBack, IconPen, IconSliders } from '../../components/Icons'
import { SUGGESTIONS } from '../../config/suggestions'
import { useI18n } from '../../i18n'
import { TODAY } from '../../v2/daily/strings-today'
import { IcGlobeSmall } from '../../v2/lang/icons'
import { reduced } from '../../v2/motion/tokens'
import { useKept, type AskPage, type AskTurn } from '../../v2/polish/ask/AskPremium'
import * as S from '../../v2/polish/ask/ask-store'
import { ASK_PREMIUM_TEXT } from '../../v2/polish/ask/strings-ask-premium'
import { whenOf } from '../../v2/polish/ask/when'
import { InkDivider, InkFramed, InkIconButton, InkLink, InkList, InkPage, InkPrivacy, InkRow, InkSection, InkSub } from '../kit'
import { askedOnHome } from '../ink-runtime'
import { ASK_FRAMES } from './frames'
import './ask-ink.css'

/** Where the box's arrow stands quiet while it can send nothing: a question on its way, or a reply whose own button is the
 *  page's filled one (the authority of a referral, «إعادة المحاولة» where the server failed: ErrorCard.tsx). */
const leads = (x: AskTurn) => x.status !== 'done' || (x.res?.type === 'error' && x.res.code === 'server') || (x.res?.type === 'referral' && !x.res.disputed)

export default function AskInk({ p }: { p: AskPage }) {
  const { t, lang } = useI18n()
  const stage = useRef<HTMLElement>(null)
  const { turns, online } = p
  const last: AskTurn | undefined = turns[turns.length - 1]
  // asked from the home it stands at the home's address: a page of the style all the same (ink-runtime.ts)
  useLayoutEffect(() => {
    askedOnHome(true)
    return () => askedOnHome(false)
  }, [])
  // a new question: its turn at the top, under the head (no glide with «تقليل الحركة»); a conversation of one opens at its top
  useEffect(() => {
    const el = stage.current
    if (turns.length > 1) el?.querySelector('.aq-turn:last-child')?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' })
    else if (el) el.scrollTop = 0
  }, [turns.length, last?.id])
  // the wait is shorter than the screen: once the reply stands in its place, its question goes to the top if the reader has
  // not moved away from it meanwhile
  useEffect(() => {
    const el = stage.current
    const at = turns.length > 1 && last?.status !== 'loading' && el?.querySelector('.aq-turn:last-child')
    if (!el || !at) return
    const from = at.getBoundingClientRect().top - el.getBoundingClientRect().top
    if (from > 0 && from < el.clientHeight) at.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the reply's coming alone
  }, [last?.status])
  return (
    <InkPage
      title={t.navAsk}
      testId="ask-ink"
      className={`aq${last && leads(last) ? ' is-led' : ''}`}
      frames={ASK_FRAMES}
      stageRef={stage}
      lead={
        <div className="aq-lead">
          {last && (
            <InkIconButton className="ik-back" label={TODAY[lang].back} onClick={p.newChat} testId="aq-back">
              <IconChevronBack size={22} />
            </InkIconButton>
          )}
          <button type="button" className="aq-lang ik-tap" onClick={p.onLang} aria-label={p.langAria} data-testid="aq-lang">
            <IcGlobeSmall />
            {p.langLabel}
          </button>
        </div>
      }
      end={
        <>
          {last && (
            <InkIconButton label={t.newChat} onClick={p.newChat} testId="aq-new">
              <IconPen />
            </InkIconButton>
          )}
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
      {!last && <Start p={p} />}
      {last && (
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
      )}
    </InkPage>
  )
}

/** With no question yet: what to ask, and what was asked before on this device. */
function Start({ p }: { p: AskPage }) {
  const { t, lang } = useI18n()
  const s = ASK_PREMIUM_TEXT[lang]
  const prefs = useKept(() => S.loadAskPrefs(), 'prefs')
  const recent = useKept(() => S.loadRecent(), 'recent')
  const [cleared, setCleared] = useState(false)
  const now = Date.now()
  const ask = (q: string) => {
    if (!p.busy) p.onAsk(q)
  }
  return (
    <section className="aq-start" data-testid="aq-start">
      <InkDivider />
      <h2 className="aq-hero">{t.welcomeTitle}</h2>
      <p className="aq-hero-s">{t.welcomeSub}</p>
      <InkSection>{t.suggestionsTitle}</InkSection>
      <InkList>
        {SUGGESTIONS[lang].map((q) => (
          <InkRow key={q} title={q} onClick={() => ask(q)} />
        ))}
      </InkList>
      {prefs.keepRecent && recent.length > 0 && (
        <>
          <div className="aq-recent">
            <InkSection>{s.recentTitle}</InkSection>
            <InkLink
              onClick={() => {
                S.clearRecent()
                setCleared(true)
              }}
              testId="aq-clear"
            >
              {s.clearRecent}
            </InkLink>
          </div>
          <InkList testId="aq-recent" label={s.recentTitle}>
            {recent.map((r) => (
              <InkRow
                key={r.id}
                title={<span dir="auto">{r.q}</span>}
                sub={
                  <InkSub>
                    {whenOf(r.at, now, lang, s)} · {r.raw ? s.answerKept : s.askAgain}
                  </InkSub>
                }
                onClick={() => (r.raw ? p.open(r.q, r.raw) : ask(r.q))}
              />
            ))}
          </InkList>
        </>
      )}
      {cleared && (
        <p className="sr-only" role="status">
          {s.clearedRecent}
        </p>
      )}
      {prefs.keepRecent && <InkPrivacy>{s.recentNote}</InkPrivacy>}
      <p className="aq-foot">{t.footer}</p>
    </section>
  )
}
