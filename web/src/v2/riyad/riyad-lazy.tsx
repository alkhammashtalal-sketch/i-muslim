// «رياض الصالحين» (decision 420) as a chunk of its own: the screen, its words and its files are read only when the book
// opens; the main bundle keeps the path alone (./riyad-model.ts RIYAD_PATH).
import { lazy, Suspense } from 'react'

const Page = lazy(() => import('./RiyadBook').then((m) => ({ default: m.RiyadBook })))

export function RiyadScreen() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  )
}
