// «وِردي» in «حبر» (the approved board all-pages-1224/screens/wird.png; rest-ink.md «وِردي»), read only in a build with
// VITE_THEME_INK=on, and only when the reader's style is «حبر». It draws the page's own state (v2/reading/Ward.tsx WardView):
// every word, number and move is that page's.
//   1 in the rose headpiece: «ورد اليوم», the portion's name, «من … إلى …», its first words as the reader's text has them
//     (cut from the ayah itself, meta.ts firstWords); «ابدأ ورد اليوم», the one filled button, «أتممت ورد اليوم», the line for
//     a day missed, and under it about how many pages after each prayer;
//      the whole khatma read: its line and «ابدأ ختمة جديدة»;
//   2 the khatma's name and how much is read, a mark for each portion (the read in gold, today's in a gold line), one bar
//     past sixty;
//   3 the reminder, its switch and what it could not do;
//   4 the khatma's length: the app's own choices, the shortest first, then «مدة أختارها» with its stepper and its field;
//   5 the khatma's hadiths (the texts of wird/KhatmaHadiths.tsx, by its own data): each in the manuscript's frame, its grade,
//     its narrator, its book and its page outside it; Ibn Rajab's words between hairlines.
import { useId } from 'react'
import { useI18n } from '../../i18n'
import { arabicDigits, fmt, numFmt } from '../../quran/format'
import { waqfTied } from '../../quran/waqf'
import { num } from '../../v2/daily/format'
import { adab } from '../../v2/hadith/adab'
import type { WardView } from '../../v2/reading/Ward'
import { useReadingStrings } from '../../v2/reading/ui'
import { KHATMA_DEFAULT_DAYS, KHATMA_MIN_DAYS, KHATMA_SUGGESTED_DAYS } from '../../v2/wird/model'
import { PENDING } from '../../v2/wird/pending'
import { pagesPerPrayer } from '../../v2/wird/per-prayer'
import { WIRD } from '../../v2/wird/strings'
import { WIRD_PLAN } from '../../v2/wird/strings-plan'
import { InkBar, InkBell, InkButton, InkChip, InkChips, InkFrame, InkHeadpiece, InkPage, InkSection, InkSwitch, InkTick, useWholeShell } from '../kit'
import { WARD_FRAMES } from './frames'
import './ward-ink.css'
import { countSepOf } from '../../i18n/digits'

export default function WardInk({ v }: { v: WardView }) {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const W = WIRD[lang]
  const num = lang === 'ar' ? arabicDigits : numFmt(lang)
  const inputId = useId()
  const { today } = v
  useWholeShell()
  return (
    <InkPage title={r.wardTitle} testId="ward-ink" className="wi" inMain onBack={v.back} frames={WARD_FRAMES}>
      <InkHeadpiece>
        {today ? (
          <section aria-labelledby="ward-today" className="wi-today">
            <h2 className="wi-k" id="ward-today">
              {r.wardToday}
            </h2>
            <p className="wi-name">{today.name}</p>
            <p className="wi-range">{today.range}</p>
            {today.first && (
              <p className="wi-first" lang="ar" dir="rtl" data-testid="ward-first">
                {waqfTied(today.first.cut)}
                {today.first.more ? ' …' : ''}
              </p>
            )}
          </section>
        ) : (
          <p className="wi-whole">{r.khatmaComplete}</p>
        )}
      </InkHeadpiece>
      {today ? (
        <div className="wi-acts">
          <InkButton onClick={v.start} testId="ward-start">
            {r.wardStart}
          </InkButton>
          <InkButton kind="line" onClick={v.finish} testId="ward-done">
            <span>
              <InkTick />
              {r.wardDone}
            </span>
          </InkButton>
          <p className="wi-note">{r.wardMissed}</p>
          {today.perPrayer >= 1 && (
            <p className="wi-note" data-testid="per-prayer">
              {pagesPerPrayer(today.perPrayer, lang)}
            </p>
          )}
        </div>
      ) : (
        <div className="wi-acts">
          <InkButton onClick={v.again} testId="ward-again">
            {r.khatmaAgain}
          </InkButton>
        </div>
      )}

      <section className="wi-khatma">
        <div className="wi-khatma-h">
          <span className="wi-khatma-t">{v.title}</span>
          <span className="wi-khatma-n">{fmt(r.wardProgress, { n: num(v.done), total: num(v.total) })}</span>
        </div>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={v.total} aria-valuenow={v.done} aria-label={v.title}>
          {v.parts ? (
            <div className="wi-parts" aria-hidden="true">
              {Array.from({ length: v.total }, (_, i) => (
                <i key={i} className={i < v.done ? 'is-read' : i === v.done ? 'is-today' : undefined} />
              ))}
            </div>
          ) : (
            <div className="wi-one">
              <InkBar value={v.done / v.total} />
            </div>
          )}
        </div>
      </section>

      <div className="ik-row wi-remind">
        <span className="wi-bell">
          <InkBell />
        </span>
        <span className="ik-row-text">
          <span className="ik-row-t" id="ward-rem">
            {r.wardReminder}
          </span>
          <span className="ik-row-s">{v.reminder.push ? r.wardReminderPush : r.wardReminderSub}</span>
          {v.reminder.msg && (
            <span className="ik-row-s" role="status">
              {v.reminder.msg}
            </span>
          )}
        </span>
        <InkSwitch on={v.reminder.on} onChange={v.reminder.toggle} labelledBy="ward-rem" testId="ward-remind" />
      </div>

      <InkSection>{r.wardDuration}</InkSection>
      <InkChips label={r.wardDuration} wrap>
        {[...v.presets].sort((a, b) => a - b).map((d) => (
          <InkChip key={d} on={!v.own && v.days === d} onClick={() => v.pick(d)} testId={`khatma-${d}`}>
            {d === KHATMA_DEFAULT_DAYS ? (
              W.khatmaMonth
            ) : d === KHATMA_SUGGESTED_DAYS ? (
              <>
                {W.khatmaSeven} <span className="wi-sug">{W.suggested}</span>
              </>
            ) : (
              fmt(r.daysN, { n: num(d) })
            )}
          </InkChip>
        ))}
        <InkChip on={v.own} onClick={() => v.pick('custom')} testId="khatma-own">
          {W.khatmaOwn}
        </InkChip>
      </InkChips>
      {v.own && (
        <div className="wi-own">
          <div className="wi-step" data-testid="khatma-stepper">
            <span className="ik-row-text">
              <span className="ik-row-t">{W.khatmaOwn}</span>
              <span className="ik-row-s">{W.khatmaOwnSub}</span>
            </span>
            <span className="wi-step-c">
              <button type="button" className="wi-round ik-tap" aria-label={W.fewer} disabled={v.days <= KHATMA_MIN_DAYS} onClick={() => v.step(v.days - 1)} data-testid="khatma-fewer">
                −
              </button>
              <span className="wi-step-n" aria-live="polite" data-testid="khatma-days">
                {fmt(W.daysValue, { n: num(v.days) })}
              </span>
              <button type="button" className="wi-round ik-tap" aria-label={W.more} disabled={v.days >= 604} onClick={() => v.step(v.days + 1)} data-testid="khatma-more">
                +
              </button>
            </span>
          </div>
          <form className="wi-form" onSubmit={v.field.submit}>
            <label htmlFor={inputId}>{W.khatmaDaysLabel}</label>
            <input id={inputId} className="wi-field" inputMode="numeric" value={v.field.value} onChange={(e) => v.field.set(e.target.value)} />
            <InkButton kind="line" type="submit">
              {r.customDaysApply}
            </InkButton>
          </form>
        </div>
      )}
      <Hadiths />
    </InkPage>
  )
}

/** The khatma's hadiths and Ibn Rajab's words (wird/KhatmaHadiths.tsx, wird/pending.ts): a hadith alone inside the frame. */
function Hadiths() {
  const { lang } = useI18n()
  const r = PENDING.ibnRajab
  if (!PENDING.khatma.length) return null
  return (
    <div className="wi-hadiths" data-testid="khatma-hadiths">
      {PENDING.khatma.map((x) => (
        <figure key={x.source} className="wi-hadith" data-source={x.source}>
          <InkFrame small={x.text.length < 60}>
            <blockquote className="wi-hadith-t" lang="ar" dir="rtl">
              {adab(x.text)}
            </blockquote>
          </InkFrame>
          <figcaption className="wi-of">
            <b lang="ar" dir="rtl">
              {x.grade}
            </b>
            <span lang="ar" dir="rtl">
              {x.rawi}
              {countSepOf('ar')}
              {x.book} {num(x.number, 'ar')}
            </span>
          </figcaption>
          <a className="wi-src" href={x.source} target="_blank" rel="noopener noreferrer">
            <span>sunnah.com</span>
          </a>
        </figure>
      ))}
      {r && (
        <figure className="wi-words" data-testid="khatma-ibn-rajab">
          <figcaption>{WIRD_PLAN[lang].ibnRajabTimes}</figcaption>
          <blockquote lang="ar" dir="rtl">
            {adab(r.text)}
          </blockquote>
          <a className="wi-src" href={r.url} target="_blank" rel="noopener noreferrer">
            <span lang="ar" dir="rtl">
              {[r.author, r.book, num(r.page, 'ar')].join(countSepOf('ar'))}
            </span>
          </a>
        </figure>
      )}
    </div>
  )
}
