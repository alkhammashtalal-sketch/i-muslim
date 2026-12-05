// The order of the adhkar widget's sections (add-on 0072-add247 §1.4; add-on 0072-add264: set in the app,
// mawaqif/WidgetOrder.tsx, and written to the widget with its data by widget-adhkar.ts). A module of its own, so the
// adhkar page carries these few lines and not the widgets' writer (widget-data.ts).
import { deviceStorage } from '../storage/device'

/** The widget's first buttons in their order (reply 0051 §3), the start of the order before the reader sets one. */
export const MAWAQIF_WIDGET = ['travel', 'sleep', 'waking', 'home', 'mosque', 'food', 'distress'] as const

/** The order the reader set (in the app since add264; in the widget in build 33), kept on the device. */
export const ADHKAR_ORDER_KEY = 'muslim.adhkarWidget.order.v1'

export function loadAdhkarOrder(): string[] {
  try {
    const raw = deviceStorage.getItem(ADHKAR_ORDER_KEY)
    const v = raw ? (JSON.parse(raw) as unknown) : null
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** The widget's order as the App Group holds it («travel,sleep»); an empty or unknown value keeps what is stored. */
export function saveAdhkarOrder(raw: string | null | undefined): boolean {
  const ids = (raw ?? '').split(',').map((x) => x.trim()).filter((x) => /^[a-z_]+$/.test(x))
  if (!ids.length) return false
  const prev = loadAdhkarOrder()
  if (prev.join(',') === ids.join(',')) return false
  deviceStorage.setItem(ADHKAR_ORDER_KEY, JSON.stringify(ids))
  return true
}

/** The order the reader set in the app (add264): every category, kept as given. */
export function writeAdhkarOrder(ids: string[]): void {
  deviceStorage.setItem(ADHKAR_ORDER_KEY, JSON.stringify(ids.filter((x) => /^[a-z_]+$/.test(x))))
}

/** The order with one category moved one place earlier (step -1) or later (step 1); the same order at either end. */
export function moveAdhkar(order: string[], id: string, step: -1 | 1): string[] {
  const i = order.indexOf(id)
  const j = i + step
  if (i < 0 || j < 0 || j >= order.length) return order
  const out = [...order]
  ;[out[i], out[j]] = [out[j], out[i]]
  return out
}

/** Add-on 0072-add279 §2: the three lists of the adhkar page (adhkar-model.ts PARTS), the widget's first sections. */
export const LIST_SECTIONS = ['morning', 'evening', 'night'] as const

/** Every category in order: the reader's chosen ones first as set, then the grid's seven, then the rest as the table
 *  has them. The three lists (add279) come first while the order set before them does not name them. */
export function adhkarOrder(all: string[], chosen: string[]): string[] {
  const known = new Set(all)
  const out: string[] = []
  const lists = LIST_SECTIONS.some((x) => chosen.includes(x)) ? [] : LIST_SECTIONS
  for (const id of [...lists, ...chosen, ...MAWAQIF_WIDGET, ...all]) if (known.has(id) && !out.includes(id)) out.push(id)
  return out
}
