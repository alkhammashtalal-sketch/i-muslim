// «المسلم الجديد» as a chunk of its own (add-on 0072-add160 §ج2): its words, data and texts are read only when the page
// opens; the main bundle keeps the way in (./entry.ts) and this wrapper.
import { lazy, Suspense } from 'react'

const Page = lazy(() => import('./NewMuslim').then((m) => ({ default: m.NewMuslim })))

export function NewMuslimScreen() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  )
}
