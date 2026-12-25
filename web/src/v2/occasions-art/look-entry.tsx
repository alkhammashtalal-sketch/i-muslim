// The settings' «مظهر المناسبات» row (LookRow.tsx), read only in a build with VITE_OCC_LANTERNS=on: in any other build
// `Lazy` is null and the row is nothing. The build's value is read here itself (v2/polish/flag.ts's rule).
import { lazy, Suspense } from 'react'
import type { Lang } from '../../../../shared/api'

const Lazy = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(() => import('./LookRow')) : null

export function OccasionLookRow({ lang }: { lang: Lang }) {
  return Lazy ? (
    <Suspense fallback={null}>
      <Lazy lang={lang} />
    </Suspense>
  ) : null
}
