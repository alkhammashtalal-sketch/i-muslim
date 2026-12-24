// The adhkar widget's pages (add-on 0072-add247 §1.4; web/ios/App/MuslimWidgets/PagedViews.swift AdhkarPagesView): the
// categories of «أذكار المواقف» (data/mawaqif.json, the reviewed table), each dhikr in the hadith's own words (Arabic in
// every language, never translated), with the count the hadith states and our line before it in the app's language,
// and the categories' order. The widget lists the categories the reader chose in its settings (iOS 17's
// AppIntentConfiguration; none is all of them), opens one with a tap and turns its pages (add-on 0072-add264). Their
// order is the one the reader sets in the app (mawaqif/WidgetOrder.tsx), kept here and written to the widget: Apple
// documents no reordering of a list in «Edit Widget», so the order is set where it can be.
import type { Lang } from '../../../shared/api'
import { boxText, situations, type Situation } from '../v2/daily/mawaqif/mawaqif-model'
import { withPacks } from '../i18n/pack-core'
import { adhkarOrder, loadAdhkarOrder } from './adhkar-order'
import { dhikrGloss, glossSources, type SayFiles, type SayWhy } from '../v2/daily/mawaqif/say-model'
import { hisnCredit } from '../v2/daily/adhkar/hisn-model'
import { TOOLS } from '../v2/daily/strings-tools'
import { ADHKAR_SPLIT, boxText as listBox, PARTS, partItems, widgetItems, widgetLineOf, type AdhkarPart } from '../v2/daily/adhkar/adhkar-model'
import { introOf } from '../v2/daily/adhkar/intro'
import { num } from '../v2/daily/format'
import type { ToolHadith } from '../v2/daily/api'

export type WidgetAdhkarItem = {
  text: string
  count: number | null
  intro: string | null
  attribution: string | null
  /** Add-ons 0072-add264 and 0072-add266, outside Arabic only (say-model.ts): how to say it in the reader's letters
   *  (printed, else by rule, unmarked) and what it means, from Hisn al-Muslim on IslamHouse or HadeethEnc; null with its
   *  reason in `why` where no approved source has it. `meaningNote`: the line «no approved translation in your language
   *  yet», with the English edition's meaning after it where there is one. `credit`: the editions, as they ask. */
  say?: string | null
  sayDir?: 'ltr' | 'rtl'
  meaningNote?: string
  meaning?: string | null
  meaningLang?: string
  meaningDir?: 'ltr' | 'rtl'
  credit?: string | null
  why?: { say?: SayWhy | 'not-said'; meaning?: 'no-source' | 'not-said' }
}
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
    page: { turn: { title: 'اقلب الصفحة' }, kind: 'الويدجت', item: 'المحتوى', step: 'الاتجاه' },
    adhkar: { category: 'الأذكار', config: { title: 'أذكار', desc: 'اختر الأذكار التي تظهر، أو لا تختر شيئًا لتظهر كلها. وترتيبها هو الذي تضعه في التطبيق.', cats: 'الأذكار بترتيبها' } },
  },
  adhkarWidget: { countLabel: 'عدد المرات: {n}' },
}

const en: AdhkarWidgetStrings = {
  widget: {
    page: { turn: { title: 'Turn the page' }, kind: 'Widget', item: 'Item', step: 'Step' },
    adhkar: { category: 'Adhkar', config: { title: 'Adhkar', desc: 'Choose the adhkar to show, or none for all of them. Their order is the one you set in the app.', cats: 'Adhkar, in order' } },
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
        desc: 'دکھانے کے لیے اذکار چنیں، یا سب دکھانے کے لیے کوئی نہ چنیں۔ ان کی ترتیب وہی ہے جو آپ ایپ میں رکھیں۔',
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
        desc: 'Pilih zikir yang ingin ditampilkan, atau jangan pilih apa pun untuk menampilkan semuanya. Urutannya mengikuti yang Anda atur di aplikasi.',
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
        desc: 'Pilih zikir untuk dipaparkan, atau jangan pilih apa-apa untuk memaparkan semuanya. Susunannya ialah yang anda tetapkan dalam aplikasi.',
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
        desc: 'Gösterilecek zikirleri seçin ya da hepsi için hiçbirini seçmeyin. Sıraları, uygulamada belirlediğiniz sıradır.',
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
        desc: 'Choisissez les adhkar à afficher, ou aucun pour les afficher tous. Leur ordre est celui que vous fixez dans l’application.',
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
        desc: 'Elija los adhkar que quiere mostrar, o ninguno para mostrarlos todos. Su orden es el que usted fija en la aplicación.',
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
        desc: 'কোন যিকির দেখাবে তা বেছে নিন, অথবা সবগুলো দেখাতে কোনোটিই বাছবেন না। এদের ক্রম আপনি অ্যাপে যেভাবে সাজান সেভাবেই।',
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
        desc: 'दिखाने वाले अज़कार चुनें, या सब दिखाने के लिए कोई न चुनें। उनका क्रम वही है जो आप ऐप में रखते हैं।',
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

export { ADHKAR_ORDER_KEY, adhkarOrder, loadAdhkarOrder, moveAdhkar, saveAdhkarOrder, writeAdhkarOrder } from './adhkar-order'

/** One category's adhkar: the items with words to say (an action alone, with nothing to say, is not a page). `say`: the
 *  files of the two lines under each dhikr outside Arabic (say-load.ts, the content language's; add-on 0072-add264). */
export function adhkarCat(s: Situation, lang: Lang, say: SayFiles | null = null): WidgetAdhkarCat {
  const items: WidgetAdhkarItem[] = []
  let index = -1
  for (const st of s.stages)
    for (const it of st.items) {
      // the dhikr's key in the files is its place among all the situation's items (Mawaqif.tsx `mq:<id>-<index>`)
      index++
      const text = boxText(it.segments ?? [])
      if (!text.trim()) continue
      items.push({
        text,
        count: it.count && it.count > 1 ? it.count : null,
        intro: it.intro?.[lang] ?? it.intro?.en ?? null,
        // The takhrij as the table writes it is Arabic: shown in Arabic only (the app shows HadeethEnc's own elsewhere).
        attribution: lang === 'ar' ? it.attribution : null,
        ...(say && say.lang !== 'ar' && lang !== 'ar' ? glossFields(`mq:${s.id}-${index}`, it.kind, say, lang) : {}),
      })
    }
  return { id: s.id, name: s.name[lang] ?? s.name.en, url: `imuslim://mawaqif/${s.id}`, items }
}

/** The editions' credit in one short line: the books (each in its edition's language) of one publisher together,
 *  «La Citadelle du musulman / Hisn al-Muslim · Message of The Two Holy Mosques · IslamHouse». */
function widgetCredit(src: ReturnType<typeof glossSources>, s: (typeof TOOLS)[Lang]): string {
  const by = new Map<string, string[]>()
  let hde = false
  const other: string[] = []
  for (const x of src) {
    if (x.source.kind === 'book') {
      // add-on 0072-add269: another IslamHouse book, by its own title
      const c = hisnCredit(x.source.title, x.source.by)
      if (!other.includes(c)) other.push(c)
      continue
    }
    if (x.source.kind !== 'hisn') {
      hde = true
      continue
    }
    const book = (TOOLS[x.edition as Lang] ?? s).hisnBook
    const k = x.source.by ?? ''
    const books = by.get(k) ?? []
    if (!books.includes(book)) books.push(book)
    by.set(k, books)
  }
  return [...[...by].map(([who, books]) => hisnCredit(books.join(' / '), who || null)), ...other, ...(hde ? ['HadeethEnc'] : [])].join(' · ')
}

/** A dhikr's two lines for the widget, or the reason each is missing. */
function glossFields(key: string, kind: string, say: SayFiles, lang: Lang): Partial<WidgetAdhkarItem> {
  const g = kind === 'say' ? dhikrGloss(key, say) : null
  // a hadith's wording of what to do, or a recitation: no words to say, so neither line
  if (!g) return { say: null, meaning: null, credit: null, why: { say: 'not-said', meaning: 'not-said' } }
  const s = TOOLS[lang] ?? TOOLS.en
  const src = glossSources(g)
  const why: WidgetAdhkarItem['why'] = {}
  if (g.sayWhy) why.say = g.sayWhy
  if (g.meaningWhy) why.meaning = g.meaningWhy
  return {
    say: g.say?.text ?? null,
    ...(g.say ? { sayDir: g.say.dir } : {}),
    ...(g.meaningNone ? { meaningNote: s.noApprovedTr } : {}),
    meaning: g.meaning?.text ?? null,
    ...(g.meaning ? { meaningLang: g.meaning.lang, meaningDir: g.meaning.dir } : {}),
    credit: src.length ? widgetCredit(src, s) : null,
    ...(Object.keys(why).length ? { why } : {}),
  }
}

/** Add-on 0072-add279 §2 (Talal: «لاحظت عدم ظهور أذكار المساء وأذكار الليل في الويدجت»): «أذكار الصباح», «أذكار المساء»
 *  and «أذكار الليل» as the widget's first sections, each the very list the adhkar page shows (partItems, from the
 *  same server rows, data/adhkar-split.json), each dhikr in the same words, with the same line over it (intro.ts) and
 *  count; a recitation by the hadith's own words naming it. A tap opens the list at that dhikr, with its virtue. */
export function timeCats(rows: ToolHadith[], lang: Lang, say: SayFiles | null = null): WidgetAdhkarCat[] {
  if (!ADHKAR_SPLIT || !rows.length) return []
  const s = TOOLS[lang] ?? TOOLS.en
  const n = (x: number) => num(x, lang)
  return PARTS.map((part: AdhkarPart) => ({
    id: part,
    name: s.cat[part],
    url: `imuslim://today/adhkar?part=${part}`,
    items: widgetItems(partItems(rows, part)).map((h) => ({
      text: h.quran ? widgetLineOf(h.id)! : listBox(h.box),
      count: h.count && h.count.n > 1 ? h.count.n : null,
      intro: introOf(h, part, s, n),
      attribution: lang === 'ar' ? h.attribution : null,
      ...(say && say.lang !== 'ar' && lang !== 'ar' ? glossFields(`${part}:${h.id}`, h.quran ? 'quran' : 'say', say, lang) : {}),
    })),
  })).filter((c) => c.items.length > 0)
}

/** The widget's block, or null before the table is reviewed. `first`: the lists' sections (timeCats), before the
 *  situations'. */
export function adhkarBlock(lang: Lang, chosen: string[] = loadAdhkarOrder(), say: SayFiles | null = null, first: WidgetAdhkarCat[] = []): WidgetAdhkar | null {
  const all = situations()
  if (!all.length && !first.length) return null
  const cats = [...first, ...all.map((s) => adhkarCat(s, lang, say)).filter((c) => c.items.length > 0)]
  return {
    order: adhkarOrder(cats.map((c) => c.id), chosen),
    cats,
    countLabel: adhkarWidgetStrings(lang).adhkarWidget.countLabel,
  }
}
