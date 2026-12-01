// «بأي صوت ينبّهك وقت الصلاة؟» (add-on 0072-add172 §٣; the rules in adhan-sheet.ts): the app's own bottom sheet
// (components/Sheet.tsx) with the choices as radio buttons, «استمع» beside each of them (never playing by itself; add-on
// 0072-add267 §3 added it beside the phone's sound, the calm tone and the full adhan),
// «يُنزَّل الآن» while its file is on its way, and «تم». Closing it (×, Escape, the backdrop) changes nothing. Mounted by
// NativeDevice.tsx inside the app only, loaded when it first opens; its device code is imported when used.
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { Sheet } from '../components/Sheet'
import { useAdhan } from '../v2/daily/adhan-player'
import { loadAdhanPrefs } from './adhan-prefs'
import { markedChoice, needsOpening, SHEET_MODE, sheetChoices, type SheetChoice } from './adhan-sheet'
import { ADHAN_SHEET_TEXT } from './adhan-sheet-strings'
import { ADHAN_TEXT } from './adhan-strings'
import { loadSoundPrefs } from './alert-sounds'
import '../v2/daily/today.css'
import './adhan-settings.css'

const PREVIEW_KEY = 'sheet-opening'

export function AdhanSoundSheet({ lang, open, onClose }: { lang: Lang; open: boolean; onClose: () => void }) {
  const t = ADHAN_SHEET_TEXT[lang] ?? ADHAN_SHEET_TEXT.ar
  const a = ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar
  const [full, setFull] = useState(false)
  const [opening, setOpening] = useState<boolean | null>(null)
  const [choice, setChoice] = useState<SheetChoice>(() => markedChoice(loadSoundPrefs().prayer, loadAdhanPrefs(), false))
  const touched = useRef(false)
  const [local, setLocal] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const playing = useAdhan()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // On opening: what the phone holds, and the opening fetched (in the background; nothing waits for it).
  useEffect(() => {
    if (!open) return
    let alive = true
    void import('./adhan-sheet-device').then(async (d) => {
      const s = await d.sheetState()
      if (!alive) return
      setFull(s.full)
      setOpening(s.opening)
      if (!touched.current) setChoice(markedChoice(loadSoundPrefs().prayer, loadAdhanPrefs(), s.full))
      if (!s.opening) {
        const ok = await d.fetchOpening(lang)
        if (alive && ok) setOpening(true)
      }
    })
    return () => {
      alive = false
    }
  }, [open, lang])

  const stop = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setLocal(false)
    void import('./adhan-sheet-device').then((d) => d.stopPreview())
  }
  useEffect(() => () => stop(), [])

  const hearing = local || (playing?.prayer === PREVIEW_KEY && playing.status !== 'error')
  const listen = async () => {
    if (hearing) return stop()
    setMsg(null)
    const d = await import('./adhan-sheet-device')
    const r = await d.previewOpening(PREVIEW_KEY, loadAdhanPrefs().volume)
    if (r.how === 'failed') return setMsg(a.previewFailed)
    if (r.how === 'local') {
      setLocal(true)
      timer.current = setTimeout(() => setLocal(false), r.seconds * 1000)
    }
  }

  // «استمع» beside the other choices (add-on 0072-add267 §3), through the app's one player (sound-listen.ts).
  const otherKey = (c: SheetChoice) => `sheet-${c}`
  const otherOn = (c: SheetChoice) => playing?.prayer === otherKey(c) && playing.status !== 'error'
  const listenOther = async (c: SheetChoice) => {
    setMsg(null)
    if (otherOn(c)) return stop()
    if (local) stop()
    const sl = await import('./sound-listen')
    const what = c === 'full' ? ({ kind: 'full', prayer: 'dhuhr', muezzin: 'doha' } as const) : c === 'calm' ? ({ kind: 'calm' } as const) : ({ kind: 'system' } as const)
    if (!(await sl.listen(otherKey(c), what, loadAdhanPrefs().volume))) setMsg(a.previewFailed)
  }

  const close = () => {
    stop()
    onClose()
  }
  const done = () => {
    stop()
    const c = choice
    // The choice is kept now; with the opening still on its way it takes effect once it arrives (adhan-sheet.ts).
    void import('./adhan-sheet-device').then((d) => d.chooseSound(c, lang)).catch(() => undefined)
    onClose()
  }

  const pick = (c: SheetChoice) => {
    touched.current = true
    setChoice(c)
  }

  return (
    <Sheet open={open} onClose={close} title={t.title}>
      <div className="adhan-sheet" data-testid="adhan-sheet">
        <fieldset className="dt-choices adhan-sheet-choices">
          <legend className="sr-only">{t.title}</legend>
          {sheetChoices(full).map((c) => {
            const waiting = needsOpening(c) && opening === false
            const id = `adhan-sheet-${c}`
            return (
              <div key={c} className="adhan-sheet-row">
                <label className="dt-choice" htmlFor={id}>
                  <input id={id} type="radio" name="adhan-sheet" value={c} checked={choice === c} onChange={() => pick(c)} data-testid={id} aria-describedby={waiting ? `${id}-wait` : undefined} />
                  <span>
                    {a.modes[SHEET_MODE[c]]}
                    {waiting && (
                      <span className="dt-row-sub" id={`${id}-wait`} data-testid={`${id}-wait`}>
                        {t.downloading}
                      </span>
                    )}
                  </span>
                </label>
                {c === 'adhan' ? (
                  <button type="button" className="text-link adhan-sheet-listen" aria-pressed={hearing} aria-label={`${hearing ? a.stopPreview : a.preview}: ${a.modes.short}`} data-testid="adhan-sheet-listen" onClick={() => void listen()}>
                    {hearing ? a.stopPreview : a.preview}
                  </button>
                ) : (
                  <button type="button" className="text-link adhan-sheet-listen" aria-pressed={otherOn(c)} aria-label={`${otherOn(c) ? a.stopPreview : a.preview}: ${a.modes[SHEET_MODE[c]]}`} data-testid={`adhan-sheet-listen-${c}`} onClick={() => void listenOther(c)}>
                    {otherOn(c) ? a.stopPreview : a.preview}
                  </button>
                )}
              </div>
            )
          })}
        </fieldset>
        {msg && (
          <p className="dt-row-sub" role="status">
            {msg}
          </p>
        )}
        <p className="dt-row-sub adhan-sheet-later">{t.later}</p>
        <button type="button" className="dt-btn dt-btn-primary dt-btn-wide" data-testid="adhan-sheet-done" onClick={done}>
          {t.done}
        </button>
      </div>
    </Sheet>
  )
}
