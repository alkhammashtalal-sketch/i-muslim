// The adhkar widget's pages (add-on 0072-add247 §1.4; web/ios/App/MuslimWidgets/PagedViews.swift AdhkarPagesView): the
// categories of «أذكار المواقف» (data/mawaqif.json, the reviewed table), each dhikr in the hadith's own words (Arabic in
// every language, never translated), with the count the hadith states and our line before it in the app's language,
// and the categories' order. The widget turns through the categories the reader chose in its settings, in the order set
// there (iOS 17's AppIntentConfiguration); that order comes back to the app through the App Group
// (WidgetBridgePlugin `adhkarOrder`) and is kept here, so the app and its next widgets have the same order.
import type { Lang } from '../../../shared/api'
import { boxText, situations, type Situation } from '../v2/daily/mawaqif/mawaqif-model'
import { deviceStorage } from '../storage/device'
import { withPacks } from '../i18n/pack-core'
import { MAWAQIF_WIDGET } from './widget-data'

export type WidgetAdhkarItem = { text: string; count: number | null; intro: string | null; attribution: string | null }
export type WidgetAdhkarCat = { id: string; name: string; url: string; items: WidgetAdhkarItem[] }
/** countLabel: the screen reader's «عدد المرات: {n}» for «×٣» (relay/w1/0072-review-queue/add247-widget-strings.json
 *  adhkarWidget.countLabel), in the reader's language (ADHKAR_WIDGET_STRINGS); the widget fills {n} in the app's digits. */
export type WidgetAdhkar = { order: string[]; cats: WidgetAdhkarCat[]; countLabel: string }

/** The adhkar widget's new words (add-on 0072-add247 §1; relay/w1/0072-review-queue/add247-widget-strings.json): the App
 *  Intent titles of the page turn and of the settings sheet (the extension's LocalizedStringResource keys, whose English
 *  defaults are in web/ios/App/MuslimWidgets/PageIntents.swift) and the screen reader's count line, the one the widget
 *  reads through the App Group payload (adhkarBlock). */
export type AdhkarWidgetStrings = {
  widget: {
    page: { turn: { title: string }; kind: string; item: string; step: string }
    adhkar: { category: string; config: { title: string; desc: string; cats: string } }
  }
  adhkarWidget: { countLabel: string }
}

const ar: AdhkarWidgetStrings = {
  widget: {
    page: { turn: { title: 'اقلب الصفحة' }, kind: 'الأداة', item: 'المحتوى', step: 'الاتجاه' },
    adhkar: { category: 'الأذكار', config: { title: 'أذكار', desc: 'اختر الأذكار التي تظهر، ورتّبها كما تحب.', cats: 'الأذكار بترتيبها' } },
  },
  adhkarWidget: { countLabel: 'عدد المرات: {n}' },
}

const en: AdhkarWidgetStrings = {
  widget: {
    page: { turn: { title: 'Turn the page' }, kind: 'Widget', item: 'Item', step: 'Step' },
    adhkar: { category: 'Adhkar', config: { title: 'Adhkar', desc: 'Choose the adhkar to show and put them in the order you like.', cats: 'Adhkar, in order' } },
  },
  adhkarWidget: { countLabel: '{n} times' },
}

const ur: AdhkarWidgetStrings = {
  widget: {
    page: {
      turn: {
        title: 'صفحہ پلٹیں',
      },
      kind: 'ویجیٹ',
      item: 'مواد',
      step: 'قدم',
    },
    adhkar: {
      category: 'اذکار',
      config: {
        title: 'اذکار',
        desc: 'دکھانے کے لیے اذکار چنیں، اور انہیں اپنی پسند کی ترتیب میں رکھیں۔',
        cats: 'ترتیب کے ساتھ اذکار',
      },
    },
  },
  adhkarWidget: {
    countLabel: '{n} مرتبہ',
  },
}

const id: AdhkarWidgetStrings = {
  widget: {
    page: {
      turn: {
        title: 'Balik halaman',
      },
      kind: 'Widget',
      item: 'Konten',
      step: 'Langkah',
    },
    adhkar: {
      category: 'Zikir',
      config: {
        title: 'Zikir',
        desc: 'Pilih zikir yang ingin ditampilkan, lalu urutkan sesuai keinginan Anda.',
        cats: 'Zikir, sesuai urutan',
      },
    },
  },
  adhkarWidget: {
    countLabel: '{n} kali',
  },
}

const ms: AdhkarWidgetStrings = {
  widget: {
    page: {
      turn: {
        title: 'Selak halaman',
      },
      kind: 'Widget',
      item: 'Kandungan',
      step: 'Langkah',
    },
    adhkar: {
      category: 'Zikir',
      config: {
        title: 'Zikir',
        desc: 'Pilih zikir untuk dipaparkan dan susunkannya mengikut turutan yang anda mahu.',
        cats: 'Zikir, mengikut susunan',
      },
    },
  },
  adhkarWidget: {
    countLabel: '{n} kali',
  },
}

const tr: AdhkarWidgetStrings = {
  widget: {
    page: {
      turn: {
        title: 'Sayfayı çevir',
      },
      kind: 'Widget',
      item: 'İçerik',
      step: 'Adım',
    },
    adhkar: {
      category: 'Zikirler',
      config: {
        title: 'Zikirler',
        desc: 'Gösterilecek zikirleri seçin ve istediğiniz sıraya koyun.',
        cats: 'Zikirler, sıraya göre',
      },
    },
  },
  adhkarWidget: {
    countLabel: '{n} kez',
  },
}

const fr: AdhkarWidgetStrings = {
  widget: {
    page: {
      turn: {
        title: 'Tourner la page',
      },
      kind: 'Widget',
      item: 'Élément',
      step: 'Sens',
    },
    adhkar: {
      category: 'Adhkar',
      config: {
        title: 'Adhkar',
        desc: 'Choisissez les adhkar à afficher et classez-les comme vous le souhaitez.',
        cats: 'Adhkar, dans l’ordre',
      },
    },
  },
  adhkarWidget: {
    countLabel: '{n} fois',
  },
}

const es: AdhkarWidgetStrings = {
  widget: {
    page: {
      turn: {
        title: 'Pasar la página',
      },
      kind: 'Widget',
      item: 'Elemento',
      step: 'Paso',
    },
    adhkar: {
      category: 'Adhkar',
      config: {
        title: 'Adhkar',
        desc: 'Elija los adhkar que quiere mostrar y ordénelos como prefiera.',
        cats: 'Adhkar, en orden',
      },
    },
  },
  adhkarWidget: {
    countLabel: '{n} veces',
  },
}

const bn: AdhkarWidgetStrings = {
  widget: {
    page: {
      turn: {
        title: 'পাতা উল্টান',
      },
      kind: 'উইজেট',
      item: 'বিষয়',
      step: 'ধাপ',
    },
    adhkar: {
      category: 'যিকির',
      config: {
        title: 'যিকির',
        desc: 'কোন যিকির দেখাবে তা বেছে নিন এবং আপনার পছন্দমতো সাজান।',
        cats: 'যিকির, ক্রম অনুযায়ী',
      },
    },
  },
  adhkarWidget: {
    countLabel: '{n} বার',
  },
}

const hi: AdhkarWidgetStrings = {
  widget: {
    page: {
      turn: {
        title: 'पेज पलटें',
      },
      kind: 'विजेट',
      item: 'सामग्री',
      step: 'चरण',
    },
    adhkar: {
      category: 'अज़कार',
      config: {
        title: 'अज़कार',
        desc: 'दिखाने वाले अज़कार चुनें और उन्हें अपनी पसंद के क्रम में रखें।',
        cats: 'अज़कार, क्रम से',
      },
    },
  },
  adhkarWidget: {
    countLabel: '{n} बार',
  },
}

export const ADHKAR_WIDGET_TABLE_ID = 'web/src/native/widget-adhkar.ts#ADHKAR_WIDGET_STRINGS'
/** Through `withPacks` (add-on 0072-add247 §1): the eight here, the later languages in their packs. */
export const ADHKAR_WIDGET_STRINGS: Record<Lang, AdhkarWidgetStrings> = withPacks<AdhkarWidgetStrings>(ADHKAR_WIDGET_TABLE_ID, { ar, en, ur, id, ms, tr, fr, es, bn, hi })
export const adhkarWidgetStrings = (lang: Lang): AdhkarWidgetStrings => ADHKAR_WIDGET_STRINGS[lang] ?? en

/** The order the reader set in the widget (ids joined by commas in the App Group), kept on the device. */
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
    countLabel: adhkarWidgetStrings(lang).adhkarWidget.countLabel,
  }
}
