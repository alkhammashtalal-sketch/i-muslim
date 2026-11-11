// «يومك وحفظك»'s pages as a chunk of their own (add-on 0072-add163 §٢): the plan, the five-minute session, the
// self-test and the hadiths to memorise, with their words, their data and the scheduler, read only when one opens; the
// main bundle keeps the home card, «حالي اليوم» and the fasts to make up.
import { lazy, Suspense, type ComponentType } from 'react'

const wrap = (load: () => Promise<{ default: ComponentType }>) => {
  const Page = lazy(load)
  return function WirdScreen() {
    return (
      <Suspense fallback={null}>
        <Page />
      </Suspense>
    )
  }
}

export const WirdPlanScreen = wrap(() => import('./WirdPlan').then((m) => ({ default: m.WirdPlan })))
export const FiveMinutesScreen = wrap(() => import('./FiveMinutes').then((m) => ({ default: m.FiveMinutes })))
export const SelfTestScreen = wrap(() => import('./SelfTest').then((m) => ({ default: m.SelfTest })))
export const FortyScreen = wrap(() => import('./Forty').then((m) => ({ default: m.Forty })))
