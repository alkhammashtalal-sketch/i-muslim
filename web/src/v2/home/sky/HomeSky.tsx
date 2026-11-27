// The top of the home for every look but «الأصلي» (App.tsx loads this file lazily): «السماء» and «السماء المرسومة»
// (full/SkyFull.tsx, add-on 0072-add220 §4 and add226 §1), or one of the three instruments (SkyTop.tsx), each in its
// own chunk, so the default look never loads the instruments' engine and an instrument never loads the full sky.
// While a chunk loads, a skeleton of the date block (add223 «States»: loading), still under reduced motion.
import { lazy, Suspense } from 'react'
import { whenOnline } from '../../../lazy-screens'
import { isInstrument, type HomeLook, type NewLook, type QiblaStyle } from './look'

const Instruments = lazy(whenOnline(() => import('./SkyTop')))
const Full = lazy(whenOnline(() => import('./full/SkyFull')))

const bar = (w: string, h: number, mt: number) => <span style={{ display: 'block', width: w, height: h, margin: `${mt}px auto 0`, borderRadius: h / 2, background: 'rgba(255,255,255,0.28)' }} />
/** The date block's skeleton on the sky's own blue: city, day, month, date. No motion (the shimmer is the cards'). */
export function SkyFallback() {
  return (
    <div aria-hidden="true" data-testid="sky-skeleton" style={{ flex: 'none', height: 352, margin: '-8px -10px 0', padding: '26px 0 0', background: 'linear-gradient(180deg, #3f6db3 0%, #86a9d6 70%, rgba(241,230,204,0) 100%)' }}>
      {bar('28%', 16, 0)}
      {bar('22%', 92, 18)}
      {bar('52%', 24, 14)}
      {bar('44%', 14, 12)}
    </div>
  )
}

export default function HomeSky({ instrument, qibla }: { instrument: Exclude<HomeLook, 'original' | NewLook>; qibla: QiblaStyle }) {
  return (
    <Suspense fallback={<SkyFallback />}>
      {isInstrument(instrument) ? <Instruments instrument={instrument} qibla={qibla} /> : <Full look={instrument === 'viewer' ? 'sky' : instrument} viewer={instrument === 'viewer'} qibla={qibla} />}
    </Suspense>
  )
}
