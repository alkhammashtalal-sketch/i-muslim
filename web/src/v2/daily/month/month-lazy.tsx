// «جدول مواقيت الشهر» as a chunk of its own: the page, its words and its image are read only when it opens.
import { lazy, Suspense } from 'react'

const Page = lazy(() => import('./MonthPage').then((m) => ({ default: m.MonthPage })))

export function MonthScreen() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  )
}
