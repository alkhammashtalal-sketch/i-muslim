// «منبّه السحور» in the settings and on the Ramadan page (Ramadan 1.4.0; r140/spec.md §2, the board suhoor.png approved
// 24 December 11:36): its switch, the minutes before the Fajr adhan, when it rings next, the other fasting days and the
// sound. One set of controls (SuhoorControls) for both places and for both styles of the interface; the settings' own
// controls (.row, .switch, .dt-chip, SoundRows), so their ink sits as theirs does (CLAUDE.md §8).
// Off until the person's own tap, which is the only moment a permission is asked (device.ts applySuhoor). In the app
// only: the web has no alarm, so nothing of it shows there. What it says of its sound is what this phone does now
// (suhoor-way.ts, read at every opening and every return to the app): an alarm through the silent switch on iOS 26, a
// notification before it or with alarms refused, the alarm's volume on Android; what is not allowed has its line and its
// button for as long as it is not, and no ring is promised where none would come.
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { fill, gregorianText, num, timeOf } from '../v2/daily/format'
import { RAMADAN_PARTS } from '../v2/daily/ramadan/parts/strings'
import { sentenceStart, withBi } from '../v2/daily/ramadan/parts/text'
import { HOME } from '../v2/home/strings'
import { ADHAN_TEXT } from './adhan-strings'
import { loadAdhanPrefs } from './adhan-prefs'
import { ALARM_TEXT } from './alarm-strings'
import { platform } from './platform'
import { REMINDER_TEXT } from './reminder-strings'
import { SoundRows } from './SoundRows'
import { minutesText, SUHOOR_MINUTES, suhoorText, type SuhoorPrefs, type SuhoorSound } from './suhoor'
import { suhoorChanged, suhoorNextNow, useSuhoorPrefs } from './suhoor-state'
import { allowSuhoor, suhoorNeedText, useSuhoorWay } from './suhoor-way'
import { stopAdhan, useAdhan } from '../v2/daily/adhan-player'
import { watchInk } from '../v2/ink-centre'
import { useInk } from '../v2/in-style'
import '../v2/daily/today.css'
import './suhoor-settings.css'

/** «يرنّ غدًا ٤:٢٤ ص، وأذان الفجر ٥:٠٩ ص.», the day by its name when it is further than tomorrow. */
export function nextLine(n: NonNullable<ReturnType<typeof suhoorNextNow>>, lang: Lang): string {
  const occ = HOME[lang].occ
  const day =
    n.inDays === 0 ? occ.today : n.inDays === 1 ? occ.tomorrow : gregorianText(new Date(Date.UTC(n.day.y, n.day.m - 1, n.day.d, 12)), lang, { weekday: 'long', day: 'numeric', month: 'long' }, 'UTC')
  return sentenceStart(fill(RAMADAN_PARTS[lang].next, { day, time: timeOf(n.at, lang, n.timeZone), fajr: timeOf(n.fajr, lang, n.timeZone) }), lang)
}

/** The same line in «حبر»: its hour, and what comes before it and after it, each on a line of its own. Null where the
 *  language's words hold to the hour («04:24’te çalar»): the line stays whole. */
export function nextParts(n: NonNullable<ReturnType<typeof suhoorNextNow>>, lang: Lang): [string, string, string] | null {
  const line = nextLine(n, lang)
  const time = timeOf(n.at, lang, n.timeZone)
  const i = line.indexOf(time)
  const after = line.slice(i + time.length)
  return i < 0 || !/^[\s\p{P}]/u.test(after) || /^[’']/.test(after) ? null : [line.slice(0, i).trim(), time, after.replace(/^[\s\p{P}]+/u, '')]
}

/** «قبل الفجر بـ٤٥ دقيقة», or «مطفأ»: the state under its name on the Ramadan page. */
export const suhoorStateText = (p: SuhoorPrefs, lang: Lang) => (p.on ? sentenceStart(withBi(fill(RAMADAN_PARTS[lang].suhoorOn, { d: minutesText(p.minutes, lang) })), lang) : RAMADAN_PARTS[lang].off)

export function SuhoorControls({ lang, now }: { lang: Lang; now?: Date }) {
  const P = RAMADAN_PARTS[lang]
  const t = ALARM_TEXT[lang] ?? ALARM_TEXT.ar
  const a = ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar
  const st = suhoorText(lang)
  const rem = REMINDER_TEXT[lang] ?? REMINDER_TEXT.ar
  const os = platform()
  const saved = useSuhoorPrefs()
  // The choice as the person last tapped it, shown at once while the phone is still being set by it; null: as saved.
  const [tapped, setTapped] = useState<SuhoorPrefs | null>(null)
  const want = useRef<SuhoorPrefs | null>(null)
  const prefs = tapped ?? saved
  const busy = tapped !== null
  const [msg, setMsg] = useState<string | null>(null)
  // How it comes on this phone as it stands, asked of the system without a prompt; null until it has answered.
  const way = useSuhoorWay(true)
  // on an iPhone never asked, off, it is described as the alarm it becomes at the tap
  const alarm = os === 'android' || !way || way.as === 'alarm' || (!!way.unasked && !prefs.on)
  const nothing = prefs.on && way?.as === 'none'

  /** A tap while an earlier one is still being set is kept over it and set after it: no tap is lost. */
  const apply = async (change: (p: SuhoorPrefs) => Partial<SuhoorPrefs>) => {
    const running = want.current !== null
    const was = want.current ?? saved
    want.current = { ...was, ...change(was) }
    setTapped(want.current)
    if (running) return
    setMsg(null)
    for (let at: SuhoorPrefs | null = null; want.current && want.current !== at; ) {
      at = want.current
      try {
        const r = await (await import('./device')).applySuhoor(at, lang)
        // nothing could be set: what was tapped over it goes with it
        if (r === 'no_place' || r === 'error') want.current = at
        // what was refused is said by its own line, from what the phone answers (way)
        if (r === 'no_place') setMsg(t.noPlace)
        else if (r === 'error') setMsg(t.error)
      } catch {
        want.current = at
        setMsg(t.error)
      }
    }
    want.current = null
    suhoorChanged()
    setTapped(null)
  }

  // «استمع» beside the calm tone (as the other sounds): the phone's own alarm sound has no file the app can play.
  const playing = useAdhan()
  const KEY = 'suhoor-sound-gentle'
  const hearing = playing?.prayer === KEY && playing.status !== 'error'
  const hear = async () => {
    setMsg(null)
    if (hearing) return stopAdhan()
    const sl = await import('./sound-listen')
    if (!(await sl.listen(KEY, { kind: 'calm' }, loadAdhanPrefs().volume))) setMsg(a.previewFailed)
  }

  const next = prefs.on && way && !nothing ? suhoorNextNow(prefs, now) : null
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const parts = import.meta.env.VITE_THEME_INK === 'on' ? useInk() && next && nextParts(next, lang) : null
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => (box.current ? watchInk(box.current, { '.suhoor-min .dt-chip': 'both' }) : undefined), [])
  const row = (key: 'monThu' | 'white', label: string, hint?: string) => (
    <>
      <div className="row">
        <span className="row-label" id={`suhoor-${key}`}>
          {label}
        </span>
        <span className="switch-wrap">
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={prefs[key]}
            aria-labelledby={`suhoor-${key}`}
            aria-describedby={hint ? `suhoor-${key}-hint` : undefined}
            aria-busy={busy}
            data-testid={`suhoor-${key}`}
            onClick={() => void apply((p) => ({ [key]: !p[key] }))}
          />
        </span>
      </div>
      {hint && (
        <p className="v2-set-hint" id={`suhoor-${key}-hint`}>
          {hint}
        </p>
      )}
    </>
  )
  return (
    <div ref={box} className="suhoor-controls" data-testid="suhoor-controls">
      <div className="v2-set-group">
        <div className="row">
          <span className="row-label" id="suhoor-on">
            {st.name}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={prefs.on} aria-labelledby="suhoor-on" aria-describedby="suhoor-hint" aria-busy={busy} data-testid="suhoor-switch" onClick={() => void apply((p) => ({ on: !p.on }))} />
          </span>
        </div>
        <div id="suhoor-hint" className="suhoor-hint" data-testid="suhoor-hint" data-as={nothing ? 'none' : alarm ? 'alarm' : 'notification'}>
          {nothing ? null : os === 'ios' && alarm ? (
            <p className="v2-set-hint">{P.suhoorHint}</p>
          ) : (
            <p className="v2-set-hint">
              {P.suhoorDays} {os === 'android' ? P.suhoorAndroid : way?.old ? P.suhoorOld : P.suhoorNote}
            </p>
          )}
          {prefs.on && way?.needs && (
            <p className="v2-set-hint" role="status" data-testid="suhoor-need" data-needs={way.needs}>
              {suhoorNeedText(way.needs, lang)}
            </p>
          )}
        </div>
        {prefs.on && way?.needs && (
          <button type="button" className="dt-textbtn suhoor-allow" onClick={() => way.needs && void allowSuhoor(way.needs, lang)} data-testid="suhoor-allow">
            {a.exactOpen}
          </button>
        )}
        {msg && (
          <p className="v2-set-hint" role="status">
            {msg}
          </p>
        )}
      </div>
      {prefs.on && (
        <>
          <div className="v2-set-group">
            <div className="row">
              <span className="row-label" id="suhoor-before">
                {P.before}
              </span>
            </div>
            <div className="suhoor-min" role="group" aria-labelledby="suhoor-before">
              {SUHOOR_MINUTES.map((m) => (
                <button key={m} type="button" className="dt-chip" aria-pressed={prefs.minutes === m} data-testid={`suhoor-min-${m}`} onClick={() => void apply(() => ({ minutes: m }))}>
                  {minutesText(m, lang)}
                </button>
              ))}
            </div>
            {import.meta.env.VITE_THEME_INK === 'on' && next && parts ? (
              <p className="v2-set-hint suhoor-next" data-testid="suhoor-next" data-in={num(next.inDays, 'en')}>
                <span>{parts[0]}</span> <b>{parts[1]}</b> <span>{parts[2]}</span>
              </p>
            ) : (
              next && (
                <p className="v2-set-hint" data-testid="suhoor-next" data-in={num(next.inDays, 'en')}>
                  {nextLine(next, lang)}
                </p>
              )
            )}
          </div>
          <div className="v2-set-group">
            <div className="row">
              <span className="row-label" id="suhoor-other">
                {P.other}
              </span>
            </div>
            {row('monThu', P.monThu)}
            {row('white', HOME[lang].occ.names.white_days, rem.bidDays)}
            <p className="v2-set-hint">{P.otherNote}</p>
          </div>
          <div className="v2-set-group">
            <div className="row">
              <span className="row-label" id="suhoor-sound">
                {t.sound}
              </span>
            </div>
            <SoundRows
              labelledBy="suhoor-sound"
              value={prefs.sound}
              onPick={(s) => void apply(() => ({ sound: s as SuhoorSound }))}
              preview={a.preview}
              stopPreview={a.stopPreview}
              rows={[
                { value: 'default', label: t.soundDefault, testid: 'suhoor-sound-default' },
                { value: 'gentle', label: P.gentle, testid: 'suhoor-sound-gentle', hearing, listen: () => void hear() },
              ]}
            />
            {alarm && !nothing && <p className="v2-set-hint">{P.snoozeNote}</p>}
          </div>
        </>
      )}
    </div>
  )
}

/** Its section in the settings, under «المنبّه». */
export default function SuhoorSettings({ lang }: { lang: Lang }) {
  if (platform() === 'web') return null
  return (
    <section className="v2-set-section" aria-labelledby="set-suhoor" data-testid="suhoor-settings">
      <h3 id="set-suhoor">{suhoorText(lang).name}</h3>
      <SuhoorControls lang={lang} />
    </section>
  )
}
