// «مظهر المناسبات» in the settings: the settings' own row and switch, read lazily in a build with VITE_OCC_LANTERNS=on only
// (look-entry.tsx). On until the reader turns it off (look.ts). Under it, in the apps, «أيقونة المناسبات» (native/OccasionIconRow.tsx).
import type { Lang } from '../../../../shared/api'
import { OccasionIconRow } from '../../native/OccasionIconRow'
import { setOccasionLook, useOccasionLook } from './look'
import { OCC_ART } from './strings'

export default function LookRow({ lang }: { lang: Lang }) {
  const s = OCC_ART[lang]
  const on = useOccasionLook()
  return (
    <div className="section" data-testid="set-occasion-look">
      <div className="row">
        <span className="row-label" id="occ-look-l">
          {s.look}
        </span>
        <span className="switch-wrap">
          <button type="button" role="switch" className="switch" aria-checked={on} aria-labelledby="occ-look-l" aria-describedby="occ-look-h" onClick={() => setOccasionLook(!on)} data-testid="occ-look" />
        </span>
      </div>
      <p className="small" id="occ-look-h">
        {s.lookHint}
      </p>
      <OccasionIconRow lang={lang} />
    </div>
  )
}
