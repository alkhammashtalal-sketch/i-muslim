// «نمط التصميم» and «المظهر» (QUEUE 15 Dec 03:45 §2; relay/w1/topics/settings-premium.md, addendum 15 Dec 07:05;
// boards settings/ink/ink-2-style-appearance-day.png and ink-3-…-night.png), one self-contained block of the settings,
// so B21's sheet takes it with one import. Two cards with a real preview of the prayer-times screen in each style, the
// chosen one framed in ink with ✓; under them, while «حبر» is the style, «المظهر»: one row with the choice now, as the approved
// board has it (all-pages-1224/screens/settings.png), and under it, once it is opened, its four choices and the line on when
// it changes. A change writes muslim.style.v1 alone (ink-prefs.ts) and nothing else of the reader's. Loaded lazily by
// components/Sheets.tsx only in a build with VITE_THEME_INK=on.
import { useId, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { useI18n } from '../i18n'
import { TODAY } from '../v2/daily/strings-today'
import { APPEARANCES, type Appearance, type InkStyle } from './ink-engine'
import { saveStylePrefs, useStylePrefs } from './ink-prefs'
import { INK_TEXT } from './strings-ink'
import './style-settings.css'
// The preview of «حبر» is set in its own font, whatever the style shown now.
import './fonts/markazi.css'

function Check() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5.5 12.5l4 4 9-9" />
    </svg>
  )
}

/** A small, still picture of the prayer-times screen in each style: its own words (TODAY), nothing read aloud. */
function Preview({ style, lang }: { style: InkStyle; lang: Lang }) {
  const t = TODAY[lang] ?? TODAY.ar
  if (style === 'ink')
    return (
      <span className="sts-prev sts-prev-ink" aria-hidden="true">
        <span className="sts-pi-title">{t.timesTitle}</span>
        <span className="sts-pi-kicker">{t.nextPrayer}</span>
        <span className="sts-pi-name">{t.prayers.asr}</span>
        <svg className="sts-pi-arc" viewBox="0 0 120 40" preserveAspectRatio="none" focusable="false">
          <path d="M6 36 Q 60 -4 114 36" fill="none" stroke="#A3824B" strokeWidth="1.2" />
          <circle cx="44" cy="12" r="3.2" fill="#A3824B" />
          <circle cx="6" cy="36" r="1.8" fill="#A3824B" />
          <circle cx="114" cy="36" r="1.8" fill="#A3824B" />
        </svg>
        <span className="sts-pi-row">{t.prayers.fajr}</span>
      </span>
    )
  return (
    <span className="sts-prev sts-prev-ornate" aria-hidden="true">
      <span className="sts-po-sky">
        <span className="sts-po-title">{t.timesTitle}</span>
      </span>
      <span className="sts-po-card">
        <span className="sts-po-kicker">{t.nextPrayer}</span>
        <span className="sts-po-name">{t.prayers.asr}</span>
      </span>
      <span className="sts-po-row">{t.prayers.fajr}</span>
    </span>
  )
}

export default function StyleSettings() {
  const { lang } = useI18n()
  const s = INK_TEXT[lang] ?? INK_TEXT.ar
  const prefs = useStylePrefs()
  const titleId = useId()
  const lookId = useId()
  const [open, setOpen] = useState(false)
  const choose = (style: InkStyle) => style !== prefs.style && saveStylePrefs({ style })
  const pick = (appearance: Appearance) => appearance !== prefs.appearance && saveStylePrefs({ appearance })
  const label: Record<Appearance, string> = { auto: s.auto, system: s.system, day: s.day, night: s.night }
  return (
    <section className="v2-set-section sts" aria-labelledby={titleId} data-testid="style-settings">
      <h3 id={titleId} className="sts-title">
        <span>{s.styleTitle}</span>
        <span className="sts-new">{s.newBadge}</span>
      </h3>
      <div className="sts-cards" role="radiogroup" aria-labelledby={titleId}>
        {(['ink', 'ornate'] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={prefs.style === k} className="sts-card" data-style-choice={k} onClick={() => choose(k)}>
            <span className="sts-frame">
              <Preview style={k} lang={lang} />
              {prefs.style === k && (
                <span className="sts-check">
                  <Check />
                </span>
              )}
            </span>
            <span className="sts-name">{k === 'ink' ? s.ink : s.ornate}</span>
            <span className="sts-sub">{k === 'ink' ? s.inkSub : s.ornateSub}</span>
          </button>
        ))}
      </div>
      {prefs.style === 'ink' && (
        <div className="sts-look">
          <h3 className="sts-look-h">
            <button type="button" className="sts-look-row" aria-expanded={open} aria-controls={`${lookId}-four`} onClick={() => setOpen(!open)} data-testid="style-appearance">
              <span className="sts-look-name" id={lookId}>
                {s.appearanceTitle}
              </span>
              <span className="sts-look-v">{label[prefs.appearance]}</span>
              {/* (in a box of its own that draws nothing: the row is centred by its words, ink-nudge.ts, and the arrow stays in its middle) */}
              <span className="sts-look-end">
                <svg className="sts-look-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                  <path d="M14.5 6.5 9 12l5.5 5.5" />
                </svg>
              </span>
            </button>
          </h3>
          <div id={`${lookId}-four`} hidden={!open}>
            <div className="sts-radios" role="radiogroup" aria-labelledby={lookId}>
              {APPEARANCES.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={prefs.appearance === a} className="sts-radio" data-appearance={a} onClick={() => pick(a)}>
                  <span className="sts-radio-text">
                    <span className="sts-radio-label">{label[a]}</span>
                    {a === 'auto' && <span className="sts-radio-sub">{s.autoSub}</span>}
                  </span>
                  <span className="sts-dot" aria-hidden="true" />
                </button>
              ))}
            </div>
            <p className="sts-note">{s.note}</p>
          </div>
        </div>
      )}
    </section>
  )
}
