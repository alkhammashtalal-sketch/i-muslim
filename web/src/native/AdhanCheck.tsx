// «فحص الأذان» in the adhan settings (add-on 0072-add284 §1): one row per condition the adhan needs to be heard at its
// time with the app closed, each with ✓ or ✗ (and its words, for the screen reader), and a button that fixes it or opens
// the right page of the system's settings, from the person's tap only. Loaded lazily by AdhanSettings.tsx, so nothing
// of it is read before the first screen. The rows: adhan-always.ts adhanChecks; what they read: adhan-check-device.ts.
import { useCallback, useEffect, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { num } from '../v2/daily/format'
import type { CheckRow, Fix } from './adhan-always'
import { PENDING_MAX } from './adhan-always'
import { checkText } from './adhan-check-strings'
import { backgroundText } from './background-strings'
import { platform } from './platform'
import { navigate } from '../quran/route'
import './adhan-always.css'

const goTo = (path: string) => navigate(path)

export function AdhanCheck({ lang, nonce = 0 }: { lang: Lang; nonce?: number }) {
  const c = checkText(lang)
  const [rows, setRows] = useState<CheckRow[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [copy, setCopy] = useState<'copied' | 'shared' | 'failed' | null>(null)
  // Release safety (ج)4 (Talal 7 Dec 11:29, relay/w1/topics/release-safety.md): a warning when the log holds an alert
  // delivered more than two minutes after its time (iPhone only, read from the log on the phone).
  const [late, setLate] = useState(0)
  // «الأذان القادم» (Talal 20 Dec 16:00, relay/w1/talal-1220-adhan.md): one read-only line, iPhone only (adhan-next.ts).
  const [next, setNext] = useState<string | null>(null)
  const os = platform()

  const read = useCallback(async () => {
    setBusy(true)
    const d = await import('./adhan-check-device')
    const r = await d.readCheck(lang).catch(() => null)
    setRows(r?.rows ?? null)
    if (platform() === 'ios') {
      const l = await import('./alert-plan-ios').then((m) => m.lateAlerts()).catch(() => null)
      setLate(l?.count ?? 0)
      setNext(await d.readNext(lang).catch(() => null))
    }
    setBusy(false)
  }, [lang])

  useEffect(() => {
    void read()
    // Back from the system's settings: read again.
    const back = () => document.visibilityState === 'visible' && void read()
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [read, nonce])

  const fix = async (f: Fix) => {
    setBusy(true)
    const d = await import('./adhan-check-device')
    await d.runFix(f, lang, goTo).catch(() => undefined)
    await read()
  }

  if (os === 'web') return null
  const label = (r: CheckRow): string => {
    if (r.id === 'count') return c.count.replace('{n}', num(r.n ?? 0, lang)).replace('{max}', num(PENDING_MAX, lang))
    if (r.id === 'focus' && os === 'android') return c.dnd
    if (r.id === 'background') return backgroundText(lang).row
    return c[r.id]
  }
  // The alert log (Talal 7 Dec, relay/w1/topics/adhan.md (د)): on the iPhone only, copied from the person's tap, never
  // sent by the app (alert-plan-ios.ts).
  const copyLog = async () => {
    setBusy(true)
    const r = await import('./alert-plan-ios').then((m) => m.copyAlertLog()).catch(() => 'failed' as const)
    setCopy(r)
    setBusy(false)
  }
  const button = (f: Fix) => (f === 'ask' || f === 'alarm' ? c.allowBtn : f === 'reschedule' ? c.fixBtn : f === 'times' ? c.timesBtn : c.openBtn)
  return (
    <div className="adhan-check" role="group" aria-labelledby="adhan-check-title" data-testid="adhan-check">
      <div className="row">
        <span className="row-label" id="adhan-check-title">
          {c.check}
        </span>
        <button type="button" className="text-link" disabled={busy} data-testid="adhan-check-again" onClick={() => void read()}>
          {c.recheck}
        </button>
      </div>
      {rows && (
        <ul className="adhan-check-rows">
          {rows.map((r) => (
            <li key={r.id} className={`adhan-check-row${r.id === 'background' && !r.ok ? ' is-long' : ''}`} data-testid={`adhan-check-${r.id}`} data-ok={r.ok === null ? 'unknown' : String(r.ok)}>
              <span className={`adhan-check-mark ${r.ok === false ? 'is-bad' : r.ok ? 'is-ok' : 'is-unknown'}`} aria-hidden="true">
                {r.ok === false ? '✗' : r.ok ? '✓' : '–'}
              </span>
              <span className="adhan-check-text">
                <span>{label(r)}</span>
                <span className="sr-only">{r.ok === false ? c.bad : r.ok ? c.ok : ''}</span>
                {r.id === 'silent' && r.ok === null && <span className="adhan-check-sub">{c.silentUnknown}</span>}
                {r.id === 'focus' && os === 'android' && r.ok === false && <span className="adhan-check-sub">{c.dndWhy}</span>}
                {r.id === 'background' && !r.ok && <span className="adhan-check-sub">{backgroundText(lang).why}</span>}
              </span>
              {r.fix && (
                <button type="button" className="text-link adhan-check-fix" disabled={busy} data-testid={`adhan-check-${r.id}-fix`} onClick={() => void fix(r.fix!)}>
                  {button(r.fix)}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {os === 'ios' && late > 0 && (
        <p className="adhan-check-row adhan-check-late" role="status" data-testid="adhan-check-late">
          <span className="adhan-check-mark is-bad" aria-hidden="true">
            ✗
          </span>
          <span className="adhan-check-text">
            <span>{c.late.replace('{n}', num(late, lang))}</span>
            <span className="adhan-check-sub">{c.lateHint}</span>
          </span>
        </p>
      )}
      {os === 'ios' && next && (
        <div className="row" data-testid="adhan-check-next">
          <span className="adhan-check-text">
            <span>{c.nextRow}</span>
            <span className="adhan-check-sub" data-testid="adhan-check-next-line">
              {next}
            </span>
          </span>
        </div>
      )}
      {os === 'ios' && (
        <div className="row adhan-check-log" data-testid="adhan-check-log">
          <span className="row-label">{c.logRow}</span>
          <button type="button" className="text-link" disabled={busy} data-testid="adhan-check-log-copy" onClick={() => void copyLog()}>
            {c.copyLog}
          </button>
          {copy && copy !== 'shared' && (
            <span className="adhan-check-sub" role="status">
              {copy === 'copied' ? c.copied : c.copyFailed}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
