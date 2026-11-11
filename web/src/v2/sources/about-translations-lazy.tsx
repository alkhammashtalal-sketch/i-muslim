// «عن الترجمات» (add-on 0072-add160 §ج5) as a chunk of its own: its page, its words and its data are read only when it
// opens, so the main bundle keeps only this and the entry row on «المصادر والشكر».
import { lazy, Suspense } from 'react'

const Page = lazy(() => import('./AboutTranslations').then((m) => ({ default: m.AboutTranslations })))

export function AboutTranslationsScreen() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  )
}
