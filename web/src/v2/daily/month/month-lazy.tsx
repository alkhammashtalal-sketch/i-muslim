// «جدول مواقيت الشهر» as a chunk of its own: the page, its words and its image are read only when it opens.
import { lazy, Suspense } from 'react'

const Page = lazy(() => import('./MonthPage').then((m) => ({ default: m.MonthPage })))
const Entry = lazy(() => import('./MonthEntry'))

export function MonthScreen() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  )
}

/** The times screen's row to the page, with its words, once its small chunk is read (MonthEntry.tsx). */
export function MonthEntryRow() {
  return (
    <Suspense fallback={null}>
      <Entry />
    </Suspense>
  )
}
