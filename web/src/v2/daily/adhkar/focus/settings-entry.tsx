// The settings' «الاهتزاز» row (HapticsSetting.tsx), read only in a build with VITE_ADHKAR_FOCUS=1: in any other build
// `Lazy` is null and the row is nothing, so the settings are as they were (components/Sheets.tsx renders this alone).
// The build's value is read here itself (focus/flag.ts's rule), so a build without it has no chunk of the row.
import { lazy, Suspense } from 'react'
import type { Lang } from '../../../../../../shared/api'

const Lazy = import.meta.env.VITE_ADHKAR_FOCUS === '1' ? lazy(() => import('./HapticsSetting')) : null

export function AdhkarHapticsRow({ lang }: { lang: Lang }) {
  return Lazy ? (
    <Suspense fallback={null}>
      <Lazy lang={lang} />
    </Suspense>
  ) : null
}
