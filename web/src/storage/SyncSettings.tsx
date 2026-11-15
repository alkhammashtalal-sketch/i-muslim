// «مزامنة آي كلاود» under «بياناتك» (add-on 0072-add174 §5, idea #7): on the iPhone, the switch for the copy in the
// person's own iCloud (./cloud.ts), on by default when the device is signed in to iCloud, with a line under it that says
// what goes there, or that it is off, or that iCloud is not on here. On Android no switch: there is no iCloud, and the
// line says what Android's Auto Backup does and does not (android/app/src/main/res/xml/*_rules.xml). Nothing on the
// web (BackupSettings is shown in the app only). The switch is this device's own: it is kept with the settings and never
// copied. Turned on again, what was written meanwhile is merged at once, item by item. No network call to us.
import { useEffect, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { platform } from '../native/platform'
import { ICLOUD_SYNC, resumeCloud, SYNC_KEY, syncOn } from './cloud'
import { deviceStorage } from './device'
import { cloudOn } from './erase-cloud'
import { SYNC_TEXT } from './sync-strings'

export function SyncSettings({ lang }: { lang: Lang }) {
  const t = SYNC_TEXT[lang] ?? SYNC_TEXT.ar
  const p = platform()
  const [on, setOn] = useState(() => syncOn())
  const [account, setAccount] = useState<boolean | null>(null)

  useEffect(() => {
    if (p !== 'ios' || !ICLOUD_SYNC) return
    let alive = true
    void cloudOn().then((a) => alive && setAccount(a))
    return () => {
      alive = false
    }
  }, [p])

  if (p === 'android')
    return (
      <p className="v2-set-hint" data-testid="sync-android">
        {t.android}
      </p>
    )
  if (p !== 'ios' || !ICLOUD_SYNC) return null

  const toggle = () => {
    const next = !on
    deviceStorage.setItem(SYNC_KEY, JSON.stringify({ on: next }))
    setOn(next)
    if (next) void resumeCloud()
  }
  const line = account === false ? t.noAccount : on ? t.on : t.off
  return (
    <div className="v2-set-group" data-testid="sync-settings">
      <div className="row">
        <span className="row-label" id="sync-icloud">
          {t.label}
        </span>
        <span className="switch-wrap">
          <button type="button" role="switch" className="switch" aria-checked={on} aria-labelledby="sync-icloud" aria-describedby="sync-icloud-hint" data-testid="sync-switch" onClick={toggle} />
        </span>
      </div>
      <p className="v2-set-hint" id="sync-icloud-hint" data-testid="sync-line">
        {line}
      </p>
    </div>
  )
}
