// «ضوء الوقت»'s layers (TimeLayers.tsx, with time-light.css) read when first drawn, not with the first screen (the size
// budget, worker/test/budget-0072-add160.test.ts; lazy-screens.tsx reads them ahead once the first screen is up). In its
// own Suspense with nothing in its place: until it comes, the page is as it was, and nothing waits for it.
import { lazy, Suspense, type ComponentProps } from 'react'
import type Layer from './TimeLayers'

const Lazy = lazy(() => import('./TimeLayers'))
export const TimeLayer = (p: ComponentProps<typeof Layer>) => (
  <Suspense fallback={null}>
    <Lazy {...p} />
  </Suspense>
)
