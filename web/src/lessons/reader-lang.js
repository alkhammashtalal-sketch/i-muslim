// The lessons' ayat and hadiths in the reader's language (add-on 0072-add160 §أ6; CLAUDE.md §1, the first rule: a ready
// human translation first). Outside Arabic and English the lesson keeps its English page (../tr.ts gives its own words in
// the reader's language), and now, where our data has it:
//   - an ayah's meaning in the reader's language as the Mushaf reader shows it (source ط, QuranEnc, by the key of
//     shared/langs.ts; or source أ for Bengali and Malay), with its translator, version and link, in place of Sahih
//     International;
//   - a hadith's HadeethEnc translation in the reader's language, whole (never cut: final-1.2 decision 13), labelled
//     with its source, version and link, once in each step that cites the hadith, in place of the English cut of its
//     text. The Arabic excerpt, its grade and takhrij stay exactly as they were.
// The language's file (./langs/<code>.json, scripts/lessons/langs.mjs) holds no text: for each ayah and hadith, which
// meaning is shown and the hash of the row's text. Each text is asked of our server by id (GET /api/hadith/:id?lang=,
// GET /api/passage/:id?ml=, the routes the hadith page and the Mushaf reader use) and shown only when it hashes to the
// file's hash. Otherwise — no human translation in the language, a server that does not answer, or a row that changed
// since the file was built — the page shows the English of today (Sahih International, HadeethEnc's English), which
// the language-barrier audit counts from the same file.
// Shared by the lessons' renderers (<id>/lesson.js); held by worker/test/lessons-langs-0072-add160.test.ts.
import { sha16 } from './texts.js'

const WAIT = { s: 'wait' }
const NONE = { s: 'none' }
/** What a view returns where the page keeps the English of today. */
export const FALLBACK = Symbol('fallback')

/**
 * langData: ./langs/<code>.json (or null); fetchHadith(id, lang) → the server's { ar, tr? } or null;
 * fetchMeaning(id, lang) → the server's passage with its `meaning` in the language, or null.
 */
export function createReaderLang({ langData, fetchHadith, fetchMeaning }) {
  const L = langData?.lang ?? null
  const isHuman = (e) => !!L && !!e && e.shown === L && !!e.sha?.text
  const hasHadith = (id) => isHuman(langData?.hadith?.[id])
  const hasAyah = (id) => isHuman(langData?.ayat?.[id])
  const state = new Map() // 'h:<id>' | 'q:<id>' → 'wait' | 'ok' | 'none'
  const got = new Map()

  async function loadHadith(id) {
    const res = await fetchHadith(id, L).catch(() => null)
    const tr = res?.tr
    if (!tr || tr.lang !== L || typeof tr.text !== 'string') return false
    if ((await sha16(tr.text)) !== langData.hadith[id].sha.text) return false
    got.set(`h:${id}`, { text: tr.text, version: typeof tr.version === 'string' ? tr.version : langData.hadith[id].version, url: typeof tr.url === 'string' ? tr.url : `https://hadeethenc.com/${L}/browse/hadith/${id}` })
    return true
  }
  async function loadAyah(id) {
    const m = (await fetchMeaning(id, L).catch(() => null))?.meaning
    const E = langData.ayat[id]
    if (!m || m.lang !== L || typeof m.text !== 'string') return false
    if ((await sha16(m.text)) !== E.sha.text) return false
    const footnotes = E.sha.footnotes && typeof m.footnotes === 'string' && (await sha16(m.footnotes)) === E.sha.footnotes ? m.footnotes : null
    got.set(`q:${id}`, { text: m.text, translator: typeof m.translator === 'string' ? m.translator : null, version: m.version ?? null, key: m.source_key ?? null, footnotes })
    return true
  }
  const load = (key, fn) => {
    state.set(key, 'wait')
    return fn().then(
      (ok) => state.set(key, ok ? 'ok' : 'none'),
      () => state.set(key, 'none'),
    )
  }
  const at = (key) => {
    const s = state.get(key)
    return s === 'ok' ? { s: 'ok', ...got.get(key) } : s === 'none' ? NONE : WAIT
  }

  return {
    lang: L,
    hasHadith,
    hasAyah,
    /** Ask for the reader-language texts a part of the lesson needs; a promise when anything new was asked, else null. */
    need(o) {
      if (!L) return null
      const hs = new Set(), qs = new Set()
      const seek = (x) => {
        if (Array.isArray(x)) return x.forEach(seek)
        if (typeof x === 'string') {
          if (hasAyah(x)) qs.add(x)
          return
        }
        if (!x || typeof x !== 'object') return
        if (typeof x.id === 'string' && hasHadith(x.id)) hs.add(x.id)
        Object.values(x).forEach(seek)
      }
      seek(o)
      const jobs = [...[...hs].filter((id) => !state.has(`h:${id}`)).map((id) => load(`h:${id}`, () => loadHadith(id))),
        ...[...qs].filter((id) => !state.has(`q:${id}`)).map((id) => load(`q:${id}`, () => loadAyah(id)))]
      return jobs.length ? Promise.all(jobs) : null
    },
    /** A hadith's translation in the language: { s: 'ok', text, version, url } | { s: 'wait' } | { s: 'none' }. */
    hadith: (id) => (hasHadith(id) ? at(`h:${id}`) : NONE),
    /** An ayah's meaning in the language: { s: 'ok', text, translator, version, key, footnotes } | wait | none. */
    ayah: (id) => (hasAyah(id) ? at(`q:${id}`) : NONE),
  }
}

/** Both asks at once (the lesson's texts.js and this one): a promise when either asked anything, else null. */
export const needBoth = (a, b) => (a || b ? Promise.all([a, b]) : null)

/**
 * The elements of the reader-language texts, built with the lesson's own DOM helper `h`.
 * tag/dir: the language's tag and direction (shared/langs.ts); labels: the app's own words of the Mushaf reader in the
 * language (meaningMine, quranEncEdition, meaningFootnotes, meaningArchive); creditUrl(key): QuranEnc's page of the
 * translation; listen(spec): the app's listen slot, or null.
 */
export function readerLangViews({ RL, h, tag, dir, labels, creditUrl, listen }) {
  const shown = new Set() // the hadiths whose translation this step already shows
  const fill = (s, v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m))
  const textAttrs = (ref, field, cls) => ({ class: cls, lang: tag, dir, 'data-ref': ref, 'data-lang': RL.lang, 'data-field': field, 'data-kind': 'full' })
  const pending = (tagName, cls) => h(tagName, { class: `${cls} lsn-pending`, 'aria-busy': 'true' })
  const translator = (g) => g.translator || labels.meaningArchive || ''
  const credit = (g) => (g.key ? h('a', { href: creditUrl(g.key), target: '_blank', rel: 'noopener', text: fill(labels.quranEncEdition, { v: g.version ?? '' }) }) : null)

  return {
    /** A new step: each hadith's translation is shown once in it. */
    resetStep: () => shown.clear(),
    /**
     * A hadith's translation in the reader's language, whole, with its source line: FALLBACK where the page keeps
     * today's English (no translation, or none that matches), null where this step already shows it.
     * t: the lesson's words (full, hadithSrc, openHadith); H: the hadith's entry in the lesson's data; arText: its
     * Arabic text, which the device voice must not repeat; fold: inside a closed «the full text» (practice mode).
     */
    hadith(id, t, H, { arText = '', fold = false } = {}) {
      const g = RL.hadith(id)
      if (g.s === 'none') return FALLBACK
      if (shown.has(id)) return null
      shown.add(id)
      if (g.s === 'wait') return pending('div', 'rl-tr')
      const kids = [
        h('p', { ...textAttrs(`hadith:${id}`, 'hadeeth', 'rl-text'), text: g.text }),
        listen ? listen({ kind: 'speak', text: g.text, lang: RL.lang, role: 'hadith-translation', guard: { quotes: [arText] } }) : null,
        h('p', { class: 'src' }, h('span', { text: t.hadithSrc({ ...H, en: { version: g.version } }) }), h('a', { href: g.url, target: '_blank', rel: 'noopener', text: t.openHadith })),
      ]
      return fold
        ? h('details', { class: 'full rl-tr', 'data-rl': 'hadith' }, h('summary', { text: t.full }), ...kids)
        : h('div', { class: 'rl-tr', 'data-rl': 'hadith' }, h('p', { class: 'part-label', text: t.full }), ...kids)
    },
    /** An ayah's meaning as the Mushaf reader's panel shows it: label with the translator, the meaning, its edition's
     *  link and its footnotes folded. FALLBACK where the page keeps Sahih International. */
    ayahBlock(A) {
      const g = RL.ayah(A.id)
      if (g.s === 'none') return FALLBACK
      if (g.s === 'wait') return pending('div', 'rl-meaning')
      return h('div', { class: 'rl-meaning', 'data-rl': 'ayah' },
        h('p', { class: 'part-label', text: `${labels.meaningMine} · ${translator(g)}` }),
        h('p', { ...textAttrs(A.id, 'meaning', 'rl-text'), text: g.text }),
        g.key ? h('p', { class: 'src' }, credit(g)) : null,
        g.footnotes ? h('details', { class: 'full' }, h('summary', { text: labels.meaningFootnotes }), h('p', { class: 'rl-notes', lang: tag, dir, text: g.footnotes })) : null)
    },
    /** An ayah's meaning alone (under the ayah in a list, or in practice mode). FALLBACK where the page keeps Sahih
     *  International. */
    ayahLine(A, tagName, cls) {
      const g = RL.ayah(A.id)
      if (g.s === 'none') return FALLBACK
      if (g.s === 'wait') return pending(tagName, cls)
      const el = h(tagName, { ...textAttrs(A.id, 'meaning', `${cls} rl-text`), text: g.text })
      if (tagName === 'span') el.style.display = 'block'
      return el
    },
    /** The meaning's credit under a list of ayat (as the Mushaf reader's sura view names it once). */
    ayahCredit(ayat) {
      const g = ayat.map((A) => RL.ayah(A.id)).find((x) => x.s === 'ok')
      return g ? h('p', { class: 'src rl-credit' }, h('span', { text: `${labels.meaningMine} · ${translator(g)}` }), g.key ? h('span', { text: ' · ' }) : null, credit(g)) : null
    },
    /** The meaning's text for the listen button under an ayah, or null. */
    ayahText(A) {
      const g = RL.ayah(A.id)
      return g.s === 'ok' ? g.text : null
    },
  }
}
