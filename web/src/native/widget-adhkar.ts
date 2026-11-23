// The adhkar widget's pages (add-on 0072-add247 §1.4; web/ios/App/MuslimWidgets/PagedViews.swift AdhkarPagesView): the
// categories of «أذكار المواقف» (data/mawaqif.json, the reviewed table), each dhikr in the hadith's own words (Arabic in
// every language, never translated), with the count the hadith states and our line before it in the app's language,
// and the categories' order. The widget turns through the categories the reader chose in its settings, in the order set
// there (iOS 17's AppIntentConfiguration); that order comes back to the app through the App Group
// (WidgetBridgePlugin `adhkarOrder`) and is kept here, so the app and its next widgets have the same order.
import type { Lang } from '../../../shared/api'
import { boxText, situations, type Situation } from '../v2/daily/mawaqif/mawaqif-model'
import { deviceStorage } from '../storage/device'
import { MAWAQIF_WIDGET } from './widget-data'

export type WidgetAdhkarItem = { text: string; count: number | null; intro: string | null; attribution: string | null }
export type WidgetAdhkarCat = { id: string; name: string; url: string; items: WidgetAdhkarItem[] }
export type WidgetAdhkar = { order: string[]; cats: WidgetAdhkarCat[]; countLabel: string }

/** The order the reader set in the widget (ids joined by commas in the App Group), kept on the device. */
export const ADHKAR_ORDER_KEY = 'muslim.adhkarWidget.order.v1'

/** «عدد المرات: {n}» for the screen reader (the widget shows «×٣»): Arabic in Arabic, English elsewhere until translated
 *  (relay/w1/0072-review-queue/add247-widget-strings.json; never Arabic outside it). */
export const ADHKAR_WIDGET_STRINGS: Partial<Record<Lang, { countLabel: string }>> & { ar: { countLabel: string }; en: { countLabel: string } } = {
  ar: { countLabel: 'عدد المرات: {n}' },
  en: { countLabel: '{n} times' },
}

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

/** Every category in order: the reader's chosen ones first as set, then the grid's seven, then the rest as the table has them. */
export function adhkarOrder(all: string[], chosen: string[]): string[] {
  const known = new Set(all)
  const out: string[] = []
  for (const id of [...chosen, ...MAWAQIF_WIDGET, ...all]) if (known.has(id) && !out.includes(id)) out.push(id)
  return out
}

/** One category's adhkar: the items with words to say (an action alone, with nothing to say, is not a page). */
export function adhkarCat(s: Situation, lang: Lang): WidgetAdhkarCat {
  const items: WidgetAdhkarItem[] = []
  for (const st of s.stages)
    for (const it of st.items) {
      const text = boxText(it.segments ?? [])
      if (!text.trim()) continue
      items.push({
        text,
        count: it.count && it.count > 1 ? it.count : null,
        intro: it.intro?.[lang] ?? it.intro?.en ?? null,
        // The takhrij as the table writes it is Arabic: shown in Arabic only (the app shows HadeethEnc's own elsewhere).
        attribution: lang === 'ar' ? it.attribution : null,
      })
    }
  return { id: s.id, name: s.name[lang] ?? s.name.en, url: `imuslim://mawaqif/${s.id}`, items }
}

/** The widget's block, or null before the table is reviewed. */
export function adhkarBlock(lang: Lang, chosen: string[] = loadAdhkarOrder()): WidgetAdhkar | null {
  const all = situations()
  if (!all.length) return null
  const cats = all.map((s) => adhkarCat(s, lang)).filter((c) => c.items.length > 0)
  return {
    order: adhkarOrder(cats.map((c) => c.id), chosen),
    cats,
    countLabel: (ADHKAR_WIDGET_STRINGS[lang] ?? ADHKAR_WIDGET_STRINGS.en).countLabel,
  }
}
