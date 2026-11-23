// «قصة وفائدة» in «التنبيهات» (add-on 0072-add246 §4.1, story-notif.ts): one switch, off by default; once on, the time,
// how often (every day, every two days, once a week: once a day at most) and the types, each its own switch. The quiet
// rules are said under them in one calm line. Opt-in, one tap switches it all off, and nothing here advertises (§4.6).
// The permission is asked only from the tap that turns it on (notify.ts applyLocal), as the bells do; its device code
// is imported when used, so the web bundle never runs it.
import { useEffect, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { langMeta } from '../i18n'
import { timeOf } from '../v2/daily/format'
import { loadStoryPrefs } from './alert-prefs'
import { ALERT_TEXT } from './alert-strings'
import { QUIET_FROM, QUIET_TO, STORY_EVERY, storyTime, storyTypesFor, type StoryContent, type StoryEvery, type StoryPrefs, type StoryType } from './story-notif'
import { storyText, storyTextOwn } from './story-notif-strings'
import './story-settings.css'

/** The device's civil date (the frequency counts from the day it is switched on). */
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function StorySettings({ lang }: { lang: Lang }) {
  const t = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  const s = storyText(lang)
  // the English stands in for a language not yet translated: it is marked as English for the screen reader
  const own = storyTextOwn(lang)
  const textLang = own ? lang : 'en'
  const textDir = own ? langMeta(lang).dir : 'ltr'
  const [p, setP] = useState<StoryPrefs>(loadStoryPrefs)
  const [msg, setMsg] = useState<string | null>(null)
  // Outside Arabic the qudsi is offered only where the language has HadeethEnc's translation of any (its card's rule).
  const [content, setContent] = useState<Pick<StoryContent, 'qudsi'> | null>(null)
  useEffect(() => {
    if (lang === 'ar') return
    let alive = true
    void import('./story-content')
      .then((m) => m.loadStoryContent(lang))
      .then((c) => alive && setContent(c), () => undefined)
    return () => {
      alive = false
    }
  }, [lang])
  const offered = storyTypesFor(lang, content)
  const hour = (h: number) => timeOf(new Date(Date.UTC(2026, 0, 1, h)), lang, 'UTC')
  const quiet = s.quiet.replace('{from}', hour(QUIET_FROM)).replace('{to}', hour(QUIET_TO))

  const apply = async (next: StoryPrefs) => {
    if (next.on && !next.types.some((x) => offered.includes(x))) {
      setMsg(s.noneType)
      return
    }
    const d = await import('./device')
    const r = await d.applyStoryPrefs(next, lang).catch(() => 'error' as const)
    if (r === 'ok') {
      setP(next)
      setMsg(null)
    } else setMsg(r === 'denied' ? t.denied : r === 'no_place' ? t.noPlace : t.error)
  }
  const toggle = () => apply(p.on ? { ...p, on: false } : { ...p, on: true, from: today(), types: p.types.some((x) => offered.includes(x)) ? p.types : [...offered] })
  const pickTime = (v: string) => {
    if (!storyTime(v)) {
      setMsg(s.timeQuiet.replace('{from}', hour(QUIET_FROM)).replace('{to}', hour(QUIET_TO)))
      return
    }
    void apply({ ...p, time: v })
  }
  const every: Record<StoryEvery, string> = { 1: s.daily, 2: s.every2, 7: s.weekly }
  const label = (x: StoryType) => (x === 'asbab' ? s.asbab : x === 'qudsi' ? s.qudsi : x === 'name' ? s.name : x === 'salaf' ? s.salaf : '')
  const toggleType = (x: StoryType) => apply({ ...p, types: p.types.includes(x) ? p.types.filter((y) => y !== x) : [...p.types, x] })

  return (
    <div className="v2-set-group story-set" data-testid="alert-story-group" lang={textLang} dir={textDir}>
      <div className="row">
        <span className="row-label" id="alert-story">
          {s.section}
        </span>
        <span className="switch-wrap">
          <button type="button" role="switch" className="switch" aria-checked={p.on} aria-labelledby="alert-story" aria-describedby="alert-story-hint" data-testid="alert-story" onClick={toggle} />
        </span>
      </div>
      <p className="v2-set-hint" id="alert-story-hint">
        {s.hint}
      </p>
      {p.on && (
        <>
          <div className="row">
            <label className="row-label" htmlFor="alert-story-time">
              {s.time}
            </label>
            <input id="alert-story-time" className="story-time" type="time" min="06:00" max="22:59" value={p.time} onChange={(e) => pickTime(e.target.value)} data-testid="alert-story-time" dir="ltr" />
          </div>
          <div className="row">
            <span className="row-label" id="alert-story-every">
              {s.every}
            </span>
          </div>
          <div className="row row-seg-only">
            <div className="segmented" role="radiogroup" aria-labelledby="alert-story-every">
              {STORY_EVERY.map((e) => (
                <button key={e} type="button" role="radio" aria-checked={p.every === e} data-testid={`alert-story-every-${e}`} onClick={() => apply({ ...p, every: e, from: today() })}>
                  {every[e]}
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <span className="row-label">{s.types}</span>
          </div>
          {offered.map((x) => {
            const id = `alert-story-${x}`
            return (
              <div className="row" key={x}>
                <span className="row-label" id={id}>
                  {label(x)}
                </span>
                <span className="switch-wrap">
                  <button type="button" role="switch" className="switch" aria-checked={p.types.includes(x)} aria-labelledby={id} data-testid={id} onClick={() => toggleType(x)} />
                </span>
              </div>
            )
          })}
          <p className="v2-set-hint" data-testid="alert-story-quiet">
            {quiet}
          </p>
        </>
      )}
      {msg && (
        <p className="v2-set-hint" role="status">
          {msg}
        </p>
      )}
    </div>
  )
}
