// «اصنع كروت»'s builder sheet (./CardsSheet.tsx), loaded when first opened (add-on 0072-add160 §ب12,
// docs/PERFORMANCE.md): its twenty designs, their kits and the drawing code (./draw.ts) leave the first screen. Mounted
// once `open` is first true, then kept mounted, so it opens, closes and keeps its choices as it did (lazy-screens.tsx).
import { lazy, type ComponentProps } from 'react'
import { OnceOpened, whenOnline } from '../../lazy-screens'

const Sheet = lazy(whenOnline(() => import('./CardsSheet').then((m) => ({ default: m.CardsSheet }))))

export function CardsSheet(props: ComponentProps<typeof Sheet>) {
  return (
    <OnceOpened open={props.open}>
      <Sheet {...props} />
    </OnceOpened>
  )
}
