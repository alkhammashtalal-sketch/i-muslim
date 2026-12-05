// «يومك» as cards the reader arranges (add-on 0072-add161 §2; the coordinator's choices, by Talal's mandate, in
// 0072-add163 §1). Pure functions (no React), tested in worker/test/home-cards-0072.test.ts.
//
// - Every section of «يومك» under the locked first screen is a card, in one order kept on this device and in iCloud
//   (storage/cloud.ts): shown or hidden, compact or expanded.
// - The default: the cards that were there, shown (the day's texts in the order below); the six new cards hidden; «وِردي اليوم» first after
//   the date card (add-on 0072-add154 §5), shown only with a plan; «شاركهم الأجر» (add-on 0072-add179 §2) shown after
//   «من أقوال السلف». Every card compact (Talal's decision of 15 November
//   20:44, add-on 0072-add177 §0: «كل كروت يومك مختصرة», for new readers and existing ones alike): a layout stored by an
//   earlier build (no `v`, or `v` below 2) comes back with every card compact, once; after that the
//   reader's own «وسّع الكل» or «اجعله موسّعًا» is kept. A reader who never arranges has nothing stored: the key is
//   removed whenever the layout equals the default.
// - The quick-access grid is one card; the tiles inside keep their own order (shortcuts/model.ts) and hide here.
// - A stored layout from a later build may name cards this build does not know: they are kept as they are (in their
//   place, written back on save) and never drawn. A card this build adds that the stored layout lacks goes in at its
//   default place, with its defaults.
// - The day's texts in Talal's order (add-on 0072-add220 §2, decision 250): «اسم الله لليوم» → «الحديث القدسي لليوم» →
//   «آية اليوم» → «حديث اليوم» → «من أقوال السلف» → «أذكار» (the situations' adhkar, `mawaqif`). A layout stored before it
//   (`v` below 3) keeps its order, with «الحديث القدسي لليوم» put right after «اسم الله لليوم» once (it entered the
//   1.3 test builds right after «حديث اليوم», add-on 0072-add219, where no reader chose it).
import { deviceStorage } from '../../../storage/device'

export const CARD_IDS = [
  'wird',
  'shortcuts',
  'name',
  'qudsi',
  'ayah',
  'hadith',
  'salaf',
  'mawaqif',
  'ramadan',
  'shareAjr',
  // «أهدافي» (add-on 0072-add286 §5): the way to its reminders from home, in the app only (names.ts cardAvailable);
  // shown, after «شاركهم الأجر», under the locked first screen.
  'goals',
  'nextPrayer',
  'prayerLesson',
  'wuduLesson',
  'fasting',
  'qibla',
  'weather',
] as const
export type CardId = (typeof CARD_IDS)[number]
export type Size = 'compact' | 'expanded'
export const isCardId = (x: unknown): x is CardId => (CARD_IDS as readonly unknown[]).includes(x)

/** The cards that were on the page before (shown by default) and the new ones (hidden). Every card is compact by
 *  default (add-on 0072-add177 §0). */
export const NEW_CARDS: readonly CardId[] = ['nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather']
/** Cards that open their own page on a tap (a tap on the others opens them in place). */
export const TOOL_CARDS: readonly CardId[] = ['mawaqif', 'ramadan', 'nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'goals']

const DEFAULTS: Record<CardId, { on: boolean; size: Size }> = {
  // «وِردي اليوم» shows only with a plan (the card itself says whether there is one): «on» here is the reader's switch.
  wird: { on: true, size: 'compact' },
  shortcuts: { on: true, size: 'compact' },
  name: { on: true, size: 'compact' },
  // «الحديث القدسي لليوم» (add-ons 0072-add217–add219): shown, right after «اسم الله لليوم» (add-on 0072-add220 §2);
  // an older layout gets it at this place.
  qudsi: { on: true, size: 'compact' },
  ayah: { on: true, size: 'compact' },
  hadith: { on: true, size: 'compact' },
  salaf: { on: true, size: 'compact' },
  mawaqif: { on: true, size: 'compact' },
  ramadan: { on: true, size: 'compact' },
  // «شاركهم الأجر» (add-on 0072-add179 §2): shown, after the day's texts; an older layout gets it at this place.
  shareAjr: { on: true, size: 'compact' },
  nextPrayer: { on: false, size: 'compact' },
  prayerLesson: { on: false, size: 'compact' },
  wuduLesson: { on: false, size: 'compact' },
  fasting: { on: false, size: 'compact' },
  qibla: { on: false, size: 'compact' },
  weather: { on: false, size: 'compact' },
  goals: { on: true, size: 'compact' },
}

/** One card's place: `id` is a string, so that a later build's card survives here. */
export type Entry = { id: string; on: boolean; size: Size }
/** `v`: the layout's version. 2 since add-on 0072-add177 §0 (every card compact by default): a stored layout without
 *  it is an earlier build's, whose sizes give way to compact once. 3 since add-on 0072-add220 §2: a layout below it gets
 *  «الحديث القدسي لليوم» right after «اسم الله لليوم» once, its order otherwise as stored. */
export type Layout = { cards: Entry[]; tilesOff: string[]; v: number }

export const LAYOUT_KEY = 'muslim.home.cards.v1'
export const LAYOUT_VERSION = 3
/** Below it, the sizes give way to compact (add-on 0072-add177 §0). */
const FOLD_VERSION = 2
/** Below it, «الحديث القدسي لليوم» goes right after «اسم الله لليوم» (add-on 0072-add220 §2). */
const QUDSI_VERSION = 3

export const defaultLayout = (): Layout => ({ cards: CARD_IDS.map((id) => ({ id, ...DEFAULTS[id] })), tilesOff: [], v: LAYOUT_VERSION })

/** A card a stored layout lacks goes in after this card where the layout has it, rather than after its nearest default
 *  neighbour: «شاركهم الأجر» after «من أقوال السلف», where the builds before add-on 0072-add220 §2 put it (its default
 *  neighbour is now «رمضان», which an older layout keeps above the day's texts). */
const ANCHOR: Partial<Record<CardId, CardId>> = { shareAjr: 'salaf' }

const isSize = (x: unknown): x is Size => x === 'compact' || x === 'expanded'
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/

/** A stored layout made whole: bad entries and repeats dropped, unknown ids kept, missing known ids put back at their
 *  default place (after their ANCHOR, or else the nearest default neighbour before them, that is present; else
 *  first). */
export function normalizeLayout(raw: unknown): Layout {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  // an earlier build's layout (add-on 0072-add177 §0): its order, switches and tiles kept, every card compact
  const stored = typeof o.v === 'number' && Number.isFinite(o.v) ? o.v : 0
  const earlier = stored < FOLD_VERSION
  const seen = new Set<string>()
  const cards: Entry[] = []
  if (Array.isArray(o.cards))
    for (const v of o.cards) {
      const e = v && typeof v === 'object' ? (v as Record<string, unknown>) : null
      const id = e?.id
      if (typeof id !== 'string' || !ID.test(id) || seen.has(id)) continue
      seen.add(id)
      const d = isCardId(id) ? DEFAULTS[id] : { on: false, size: 'compact' as Size }
      cards.push({ id, on: typeof e!.on === 'boolean' ? e!.on : d.on, size: !earlier && isSize(e!.size) ? e!.size : d.size })
    }
  // the anchors hold for the cards the stored layout itself has (a missing one goes to its default place)
  const own = new Set(seen)
  CARD_IDS.forEach((id, k) => {
    if (seen.has(id)) return
    const anchor = ANCHOR[id]
    const before =
      anchor && own.has(anchor)
        ? anchor
        : CARD_IDS.slice(0, k)
            .reverse()
            .find((p) => seen.has(p))
    const at = before ? cards.findIndex((c) => c.id === before) + 1 : 0
    cards.splice(at, 0, { id, ...DEFAULTS[id] })
    seen.add(id)
  })
  // add-on 0072-add220 §2: the qudsi card right after the name card, its switch and size kept; nothing else moves
  if (stored < QUDSI_VERSION) {
    const q = cards.findIndex((c) => c.id === 'qudsi')
    const [me] = cards.splice(q, 1)
    cards.splice(cards.findIndex((c) => c.id === 'name') + 1, 0, me)
  }
  const tilesOff = Array.isArray(o.tilesOff) ? [...new Set(o.tilesOff.filter((t): t is string => typeof t === 'string' && ID.test(t)))] : []
  // A later build's version is kept as it is. A device still on 1.2 (its layout synced by iCloud, `newest` wins) writes
  // the layout back without `v`: the next load here folds every card once more, the reader's «وسّع الكل» included;
  // that is the price of folding for everyone (add-on 0072-add177 §0), and it ends when that device updates.
  return { cards, tilesOff, v: Math.max(stored, LAYOUT_VERSION) }
}

export const sameLayout = (a: Layout, b: Layout) => JSON.stringify(a) === JSON.stringify(b)
export const isDefault = (l: Layout) => sameLayout(normalizeLayout(l), defaultLayout())

export const entryOf = (l: Layout, id: CardId): Entry => l.cards.find((c) => c.id === id) ?? { id, ...DEFAULTS[id] }

/** The known cards in their order (a later build's are left out). */
export const knownCards = (l: Layout): (Entry & { id: CardId })[] => l.cards.filter((c): c is Entry & { id: CardId } => isCardId(c.id))

const update = (l: Layout, id: string, f: (e: Entry) => Entry): Layout => ({ ...l, cards: l.cards.map((c) => (c.id === id ? f(c) : c)) })

export const setOn = (l: Layout, id: CardId, on: boolean): Layout => update(l, id, (c) => ({ ...c, on }))
export const setSize = (l: Layout, id: CardId, size: Size): Layout => update(l, id, (c) => ({ ...c, size }))
/** Every card of `ids` (the shown ones the reader sees) to one size. */
export const setAllSizes = (l: Layout, size: Size, ids: readonly string[] = CARD_IDS): Layout => ({
  ...l,
  cards: l.cards.map((c) => (ids.includes(c.id) ? { ...c, size } : c)),
})

/** `id` moved `by` places among `view` (the cards of one list the reader sees, in their order): it takes the place of
 *  the card it passes, in the whole order; the cards not in the view keep theirs. */
export function moveBy(l: Layout, id: string, by: number, view: readonly string[]): Layout {
  const from = view.indexOf(id)
  if (from < 0 || !by) return l
  const to = Math.max(0, Math.min(view.length - 1, from + by))
  if (to === from) return l
  return moveTo(l, id, view[to], to > from ? 'after' : 'before')
}

/** `id` put just before or after `target` in the whole order. */
export function moveTo(l: Layout, id: string, target: string, side: 'before' | 'after'): Layout {
  if (id === target) return l
  const me = l.cards.find((c) => c.id === id)
  if (!me || !l.cards.some((c) => c.id === target)) return l
  const rest = l.cards.filter((c) => c.id !== id)
  const at = rest.findIndex((c) => c.id === target) + (side === 'after' ? 1 : 0)
  rest.splice(at, 0, me)
  return { ...l, cards: rest }
}

/** A tile of the quick-access grid shown or hidden (the grid's order stays shortcuts/model.ts's). */
export const setTile = (l: Layout, tile: string, on: boolean): Layout => ({
  ...l,
  tilesOff: on ? l.tilesOff.filter((t) => t !== tile) : l.tilesOff.includes(tile) ? l.tilesOff : [...l.tilesOff, tile],
})

/** «إعادة الترتيب الافتراضي»: the default order, shown cards and sizes; the tiles' own order is reset on their list. A
 *  later build's cards are kept (at the end), so that this build does not erase what that one stored. */
export function resetLayout(l: Layout): Layout {
  const d = defaultLayout()
  return { cards: [...d.cards, ...l.cards.filter((c) => !isCardId(c.id))], tilesOff: [], v: Math.max(l.v ?? 0, LAYOUT_VERSION) }
}

/** The layout kept on this device; the default when there is none, or storage is missing or refuses. */
export function loadLayout(storage: Pick<Storage, 'getItem'> = deviceStorage): Layout {
  try {
    const raw = storage.getItem(LAYOUT_KEY)
    return normalizeLayout(raw ? JSON.parse(raw) : null)
  } catch {
    return defaultLayout()
  }
}

/** Kept only when it differs from the default (a reader who never arranges stores nothing). */
export function saveLayout(l: Layout, storage: Pick<Storage, 'setItem' | 'removeItem'> = deviceStorage) {
  try {
    if (isDefault(l)) storage.removeItem(LAYOUT_KEY)
    else storage.setItem(LAYOUT_KEY, JSON.stringify(normalizeLayout(l)))
  } catch {
    // storage refused: the layout holds for this visit only
  }
}
