// The order of «أذكار» in the iPhone's widget (add-on 0072-add264, Talal 29 Nov 20:44: «تقدر تحط اولويات تغيرها تعدل
// عليها»): under the situations' grid, folded, every situation with «قدّم» and «أخّر». The widget lists its sections in
// this order (web/ios/App/MuslimWidgets/AdhkarNav.swift ordered): Apple documents no reordering of a list in «Edit
// Widget», so the order is set here and written to the App Group with the widget's data (widget-adhkar.ts). iOS only:
// Android's widgets keep their own way (CLAUDE.md §14). The words: MAWAQIF.widgetOrder, and the cards' «قدّم {name}» and
// «أخّر {name}» (CARDS.moveUp, moveDown), in every language.
import { useState } from 'react'
import { useI18n } from '../../../i18n'
import { platform } from '../../../native/platform'
import { adhkarOrder, loadAdhkarOrder, moveAdhkar, writeAdhkarOrder } from '../../../native/adhkar-order'
import { CARDS } from '../../cards/strings'
import { fill } from '../format'
import { situations } from './mawaqif-model'
import { ADHKAR_SPLIT, PARTS } from '../adhkar/adhkar-model'
import { TOOLS } from '../strings-tools'
import { MAWAQIF } from './strings-mawaqif'

const Arrow = ({ up }: { up?: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={up ? 'm6 14.5 6-6 6 6' : 'm6 9.5 6 6 6-6'} />
  </svg>
)

/** Shown in the iPhone app (the widget is the iPhone's); `force` for the tests. */
export function WidgetOrder({ force = false }: { force?: boolean }) {
  const { lang } = useI18n()
  const s = MAWAQIF[lang]
  const c = CARDS[lang]
  // add-on 0072-add279 §2: the three lists first, as the widget has them (widget-adhkar.ts timeCats)
  const list = [...(ADHKAR_SPLIT ? PARTS.map((p) => ({ id: p as string, name: { [lang]: TOOLS[lang].cat[p] } as Record<string, string> })) : []), ...situations()]
  const [order, setOrder] = useState(() => adhkarOrder(list.map((x) => x.id), loadAdhkarOrder()))
  if (!force && platform() !== 'ios') return null
  if (!list.length) return null
  const move = (id: string, step: -1 | 1) => {
    const next = moveAdhkar(order, id, step)
    if (next === order) return
    setOrder(next)
    writeAdhkarOrder(next)
    // the widgets' file again (NativeDevice.tsx listens), so the widget shows the new order
    window.dispatchEvent(new Event('muslim:widgets'))
  }
  return (
    <details className="mq-order" data-testid="mq-widget-order">
      <summary>{s.widgetOrder}</summary>
      <ol>
        {order.map((id, i) => {
          const sit = list.find((x) => x.id === id)
          if (!sit) return null
          const name = sit.name[lang] ?? sit.name.en
          return (
            <li key={id} className="mq-order-row" data-id={id}>
              <span>{name}</span>
              <button type="button" className="mq-move" aria-label={fill(c.moveUp, { name })} disabled={i === 0} onClick={() => move(id, -1)}>
                <Arrow up />
              </button>
              <button type="button" className="mq-move" aria-label={fill(c.moveDown, { name })} disabled={i === order.length - 1} onClick={() => move(id, 1)}>
                <Arrow />
              </button>
            </li>
          )
        })}
      </ol>
    </details>
  )
}
