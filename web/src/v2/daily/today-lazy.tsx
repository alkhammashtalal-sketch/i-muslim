// The five heavy daily screens, each a chunk of its own (docs/PERFORMANCE.md). Read statically by TodayView.tsx, they came with
// the first opening of any tool: the times, the qibla and Ramadan read the adhkar, and through their ayat the whole Mushaf
// reader and the cards' drawing code (38 files, 1,456 KB beyond the first screen; council of 24 December, 8-solid.md). The
// light screens stay in TodayView's own file.
import { lazy, Suspense, type ComponentType } from 'react'
import { whenOnline } from '../../lazy-screens'

/** The empty scroller keeps the page's place while the file is read, as in-style.tsx does. */
function own(load: () => Promise<{ default: ComponentType }>) {
  const Page = lazy(whenOnline(load))
  return function Screen() {
    return (
      <Suspense fallback={<div className="dt-screen" />}>
        <Page />
      </Suspense>
    )
  }
}

export const MawaqifScreen = own(() => import('./mawaqif/Mawaqif').then((m) => ({ default: m.Mawaqif })))
export const NameScreen = own(() => import('./names/NamePage').then((m) => ({ default: m.NamePage })))
export const RamadanScreen = own(() => import('./ramadan/RamadanPage').then((m) => ({ default: m.RamadanPage })))
export const SalafScreen = own(() => import('./salaf/SalafPage').then((m) => ({ default: m.SalafPage })))
export const SourcesScreen = own(() => import('../sources/Sources').then((m) => ({ default: m.Sources })))
