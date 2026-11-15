// «احذف نشاطي» in the settings of the iOS/Android app (add-on 0072-add174 §1, idea #12), under «بياناتك»: a press
// opens a confirmation that names what is erased, says it cannot be recovered (but from a backup file saved before),
// says iCloud's copy goes too when it is on, and offers the language and city as a separate choice, off. Only «امسح»
// there erases (./erase.ts), then the app opens again so every screen reads the erased storage. On the iPhone the Fajr
// alarm, which the system keeps by itself, is turned off with the other alerts. No network call. Shown in the app only
// (SettingsSheet, behind isNative()), like the backup: in a browser, the bells live on our server (Web Push).
import { useEffect, useMemo, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { platform } from '../native/platform'
import { cloudOn } from './erase-cloud'
import { storageStatus } from './device'
import { createEraseFlow, ERASE_IDLE, eraseActivity, type EraseState } from './erase'
import { ERASE_TEXT } from './erase-strings'
import './erase.css'

async function afterErase() {
  if (platform() !== 'ios') return
  try {
    const { FajrAlarm } = await import('../native/fajr-alarm')
    await FajrAlarm.disable()
  } catch {
    // not iOS 26, or no alarm: nothing to turn off
  }
}

export function EraseSettings({ lang }: { lang: Lang }) {
  const t = ERASE_TEXT[lang] ?? ERASE_TEXT.ar
  const [state, setState] = useState<EraseState>(ERASE_IDLE)
  const [icloud, setIcloud] = useState(false)
  const flow = useMemo(
    () =>
      createEraseFlow(async (o) => {
        await eraseActivity(o)
        await afterErase()
        location.reload()
      }, setState),
    [],
  )
  // Only when this launch loaded the app's storage (Preferences): an erase while the app runs on localStorage would
  // come back at the next launch from Preferences.
  const ready = storageStatus().mode === 'prefs'
  const open = state.step === 'confirm' || state.step === 'busy'

  useEffect(() => {
    if (!open) return
    let alive = true
    void cloudOn().then((on) => alive && setIcloud(on))
    return () => {
      alive = false
    }
  }, [open])

  return (
    <section className="v2-set-section" aria-labelledby="set-erase" data-testid="erase-settings">
      <h3 id="set-erase">{t.title}</h3>
      <p className="v2-set-hint">{t.hint}</p>
      <div className="v2-set-group">
        <button type="button" className="v2-set-row" disabled={!ready || open} aria-expanded={open} aria-controls="erase-confirm" onClick={flow.press} data-testid="erase-open">
          <span className="v2-set-label">{t.button}</span>
        </button>
      </div>
      {!ready && <p className="v2-set-hint">{t.later}</p>}
      {open && (
        <div className="section erase-confirm" id="erase-confirm" role="group" aria-labelledby="erase-confirm-title" data-testid="erase-confirm">
          <p className="small" id="erase-confirm-title">
            {t.confirmTitle}
          </p>
          <ul className="erase-list">
            {t.items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          {icloud && (
            <p className="small" data-testid="erase-icloud">
              {t.icloud}
            </p>
          )}
          <label className="erase-choice">
            <input type="checkbox" checked={state.withLangPlace} disabled={state.step === 'busy'} onChange={(e) => flow.choose(e.target.checked)} data-testid="erase-lang-place" />
            <span>{t.withLangPlace}</span>
          </label>
          <p className="small">
            {state.withLangPlace ? t.keptDownloads : `${t.keptLangPlace} ${t.keptDownloads}`}
          </p>
          <p className="small erase-undo">{t.noUndo}</p>
          <div className="actions">
            <button type="button" className="btn" disabled={state.step === 'busy'} onClick={() => void flow.confirm()} data-testid="erase-confirm-yes">
              {t.confirmYes}
            </button>
            <button type="button" className="btn" disabled={state.step === 'busy'} onClick={flow.cancel}>
              {t.cancel}
            </button>
          </div>
        </div>
      )}
      {state.step === 'failed' && (
        <p className="v2-set-hint" role="status">
          {t.failed}
        </p>
      )}
    </section>
  )
}
