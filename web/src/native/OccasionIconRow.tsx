// «أيقونة المناسبات» in the settings, under «مظهر المناسبات» (v2/occasions-art/LookRow.tsx): the settings' own row and switch, where the phone can
// change the icon and this build does (occasion-icon.ts). On only after the person's own yes: here, or to the one question.
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Lang } from '../../../shared/api'
import { useOccasionArt } from '../v2/occasions-art/look'
import { currentAppIcon } from './app-icon'
import { iconInBuild, keptIcon, onKeptIcon, wishIcon } from './occasion-icon'
import { OCC_ICON_TEXT } from './occasion-icon-strings'
import { isAndroid } from './platform'

const isOn = () => keptIcon().wish === 'on'

export function OccasionIconRow({ lang }: { lang: Lang }) {
  const t = OCC_ICON_TEXT[lang]
  const art = useOccasionArt()
  const on = useSyncExternalStore(onKeptIcon, isOn, () => false)
  const [can, setCan] = useState(false)
  useEffect(() => {
    let alive = true
    if (iconInBuild()) void currentAppIcon().then((c) => alive && setCan(c !== null))
    return () => {
      alive = false
    }
  }, [])
  if (!can) return null
  return (
    <>
      <div className="row">
        <span className="row-label" id="occ-icon-l">
          {t.row}
        </span>
        <span className="switch-wrap">
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={on}
            aria-labelledby="occ-icon-l"
            aria-describedby="occ-icon-h"
            onClick={() => void wishIcon(!on, !art ? null : art.set === 'ramadan' ? 'ramadan' : 'eid')}
            data-testid="occ-icon"
          />
        </span>
      </div>
      <p className="small" id="occ-icon-h">
        {isAndroid() ? t.hintAndroid : t.hint}
      </p>
    </>
  )
}
