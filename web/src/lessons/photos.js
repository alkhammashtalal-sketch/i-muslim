// Real photos under the lessons' steps (add-on 0072-add156 §3): a photo of a man doing the step, from Wikimedia Commons
// under a free licence, cut to the step and kept in web/public/lessons/photos (./photos.json). Under it our sentence of
// what it shows, and the credit as its licence asks: the author, the licence with its link, the file's page, and that
// it was cut. The image waits for the reader to come near it (loading=lazy) and keeps its place meanwhile (width and
// height). A step with no photo that met the conditions has none: the companion alone.
import PHOTOS from './photos.json'

const WORDS = {
  ar: { head: 'صورة حقيقية', by: 'تصوير', commons: 'ويكيميديا كومنز', cut: 'مقصوصة من الأصل' },
  en: { head: 'A real photo', by: 'Photo', commons: 'Wikimedia Commons', cut: 'cut from the original' },
}

/** The photo of a lesson's step, or null. */
export function photoFor(lesson, key) {
  return PHOTOS.photos.find((p) => p.lesson === lesson && p.steps.includes(key)) ?? null
}

/** The photo's figure, built with the lesson page's own DOM helper h(tag, attrs, ...kids); lang 'ar' or 'en'; tr the
 *  lesson's words in the interface's language (../tr.ts), or null. */
export function photoBlock(h, lesson, key, lang, tr = null) {
  const p = photoFor(lesson, key)
  if (!p) return null
  // in the other interface languages, the English words in the reader's language (../tr.ts)
  const t = (s) => (tr && lang !== 'ar' ? tr.t(s) : s)
  const w = Object.fromEntries(Object.entries(WORDS[lang === 'ar' ? 'ar' : 'en']).map(([k, v]) => [k, t(v)]))
  const caption = t(p.caption[lang === 'ar' ? 'ar' : 'en'])
  const sep = () => h('span', { 'aria-hidden': 'true', text: ' · ' })
  return h('figure', { class: 'lsn-photo', 'data-photo': p.id },
    h('figcaption', { class: 'feet-h', text: w.head }),
    h('img', { src: p.src, width: p.width, height: p.height, alt: caption, loading: 'lazy', decoding: 'async' }),
    h('p', { class: 'photo-line', text: caption }),
    h('p', { class: 'src photo-credit' },
      h('span', { text: `${w.by}: ` }), h('bdi', { dir: 'ltr', text: p.author }), sep(),
      h('a', { href: p.licence.url, target: '_blank', rel: 'noopener', dir: 'ltr', text: p.licence.name }), sep(),
      h('a', { href: p.page, target: '_blank', rel: 'noopener', text: w.commons }), sep(),
      h('span', { text: w.cut })))
}
