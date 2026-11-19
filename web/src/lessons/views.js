// «الأقوال ومن قالها» in a lesson's «فيها أكثر من قول» box (add-on 0072-add157 §2; Talal: «ينكتب إيش هو الصواب: مستحب
// أو كذا، وجنبه العالم أو المرجع مع روابطها الصحيحة الشغالة 100%»). Each view as its scholar said it: his own words for
// the ruling (a slice of his quoted text), who said it (and who reports it, when a scholar reports another's view), the
// fatwa or lesson and its link. Fixed order (Ibn Baz, Ibn Uthaymeen, then the views they report), no preference of
// ours; the box's own fixed sentence and its referral stay as they are. The data: data/disputed-views.json, keyed by
// the box's Arabic topic, each quote checked against its page by scripts/links/check-links.mjs.
import data from '../../../data/disputed-views.json'
import { viewId } from '../anylang/rich-ids'

const BY_KEY = new Map(data.places.map((p) => [p.key, p]))
const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])

/** The views of the box whose Arabic topic is `topicAr`, or null. */
export function viewsFor(topicAr) {
  return BY_KEY.get(topicAr) ?? null
}

const WORDS = {
  ar: {
    head: 'الأقوال ومن قالها',
    sep: ' — ',
    via: (v) => `، ${v.via}`,
    src: (v) => (v.site === 'binbaz.org.sa' ? `فتاوى ابن باز · الفتوى ${ar(v.number)} · ${ar(v.title)}` : `موقع ابن عثيمين · ${ar(v.series)} · ${ar(v.title)}`),
    open: 'افتح الصفحة',
  },
  en: {
    head: 'The views and who held them',
    sep: ' — ',
    via: (v) => `, ${v.via_en}`,
    src: (v) => (v.site === 'binbaz.org.sa' ? `Ibn Baz’s fatwas · fatwa ${v.number} · ${v.title}` : `Ibn Uthaymeen’s site · ${v.series} · ${v.title}`),
    open: 'Open the page',
  },
}

/** The block, drawn with the lesson's own `h`. `shown`: the texts the box already shows (Ibn Baz's slices), so a view
 *  whose quote is one of them gives its line and link without repeating the words. */
export function viewsBlock(h, lang, place, shown = [], tr = null, rich = null) {
  if (!place?.views?.length) return null
  const base = WORDS[lang === 'ar' ? 'ar' : 'en']
  // in the other interface languages, the box's own words in the reader's language (./tr.ts, add-on 0072-add157 §7)
  const own = tr && lang !== 'ar'
  const w = own
    ? {
        ...base,
        head: tr.t(base.head),
        open: tr.t(base.open),
        via: (v) => `, ${tr.t(v.via_en)}`,
        src: (v) => (v.site === 'binbaz.org.sa' ? tr.fill('Ibn Baz’s fatwas · fatwa {number} · {title}', { number: v.number, title: v.title }) : tr.fill('Ibn Uthaymeen’s site · {series} · {title}', { series: v.series, title: v.title })),
      }
    : base
  const byOf = (v) => (lang === 'ar' ? v.by : own ? tr.t(v.by_en) : v.by_en)
  const seen = new Set(shown.map((t) => String(t).trim()))
  return h('div', { class: 'views', 'data-views': place.key },
    h('p', { class: 'views-head', text: w.head }),
    ...place.views.map((v, i) =>
      h('div', { class: 'view', 'data-site': v.site, 'data-view': v.number ?? v.id },
        h('p', { class: 'view-line' },
          h('strong', { lang: 'ar', dir: 'rtl', text: v.ruling }),
          w.sep,
          h('span', { text: byOf(v) + (v.via ? w.via(v) : '') })),
        seen.has(v.quote.trim()) ? null : h('p', { class: 'ar view-quote', lang: 'ar', dir: 'rtl', text: `«${v.quote}»` }),
        // in a world language, the scholar's words in it on request (decision 143 of 1.3; ../lesson-host.tsx draws it): his
        // quote where it is drawn here, else his ruling (the quote is then the excerpt the box shows, with its own)
        rich ? rich(viewId(place.key, i, seen.has(v.quote.trim()) ? 'ruling' : 'quote')) : null,
        h('p', { class: 'src' }, h('span', { text: w.src(v) }), h('a', { href: v.url, target: '_blank', rel: 'noopener', text: w.open })))))
}
