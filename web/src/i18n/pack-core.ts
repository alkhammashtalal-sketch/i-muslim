// The strings of the later languages (shared/langs.ts, `strings: 'pack'`): one file per language,
// web/src/i18n/packs/<code>.json, that holds every interface string of the app in that language by the table it belongs
// to and its key, loaded when the language is chosen (pack-load.ts). The ten keep their strings in each module beside
// Arabic; each module's table goes through `withPacks`, which adds the later languages to it: a pack language reads
// its own string where its pack has one, and English where it has none (the same as the eight did for a missing key;
// scripts/i18n/pack-check.mjs keeps a built language complete, worker/test/langs-packs.test.ts).
//
// A pack: { "_meta": {…}, "<table id>": { "<dotted key>": "text", … }, … }
//   table id   '<file>#<EXPORT>' for a module's table ('web/src/v2/home/strings.ts#HOME'), the data file for the
//              texts inside a data file ('data/sources.json').
//   dotted key the key inside the table's language object ('occ.names.ramadan', 'presets.0'); plural forms by their
//              CLDR category ('days.one', 'days.few', 'days.other'), each language with the forms its rules have; in a
//              data file, the path to the text (array items by their `id` where they have one: 'sources.quranenc.take').
//
// No bundler API here (the Worker and the tests import the modules that use it).
import { BASE_LANGS, PACK_LANGS, type BaseLang, type Lang } from '../../../shared/langs'

export type PackTable = Record<string, string>
export type Pack = { _meta?: Record<string, unknown> } & Record<string, PackTable | Record<string, unknown> | undefined>

const PACKS = new Map<string, Pack>()
let generation = 0
// A world language of the any-language layer (shared/world-langs.ts; web/src/anylang/overlay.ts): its interface rides
// on English's (the app's `lang` stays 'en' for every typed table), and English's tables read its pack's strings, its
// English where the pack has none yet. Null: English is English, as before.
let overlay: string | null = null
/** The world language whose pack English's tables read now, or null. */
export const overlayLang = () => overlay
/** Makes English's tables read a world language's pack (null: English again). */
export function setOverlay(code: string | null) {
  if (code === overlay) return
  overlay = code
  generation++
}

/** Makes a language's pack the one its tables read (a later call replaces it). */
export function registerPack(code: string, pack: Pack) {
  PACKS.set(code, pack)
  generation++
}
export const hasPack = (code: string) => PACKS.has(code)
export const packGeneration = () => generation
const tableOf = (code: string, id: string) => PACKS.get(code)?.[id] as PackTable | undefined
/** A language's pack table by its id (the any-language layer's own strings, web/src/anylang/overlay.ts). */
export const packTable = tableOf

/** Every table that took packs, by its id: its Arabic and English (the shape a pack fills) and the eight beside them,
 *  for the completeness check and the review pages. */
export type TableInfo = { id: string; kind: 'table' | 'data'; base: Partial<Record<BaseLang, unknown>> }
export const TABLES = new Map<string, TableInfo>()

const FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'] as const
const FORM_SET = new Set<string>(FORMS)
/** A plural object of Intl.PluralRules forms ({ one, other } …), as the tables write them. */
export const isPlural = (o: unknown): o is Record<string, string> =>
  !!o && typeof o === 'object' && !Array.isArray(o) && typeof (o as Record<string, unknown>).other === 'string' && Object.keys(o).every((k) => FORM_SET.has(k))

const join = (prefix: string, k: string | number) => (prefix ? `${prefix}.${k}` : String(k))

/** English's shape with the pack's strings in place: strings by their dotted key, plural objects by the pack's own
 *  forms (all of them, never English's beside them), arrays item by item; anything that is not text stays English's. */
function translate(en: unknown, flat: PackTable | undefined, prefix: string): unknown {
  if (typeof en === 'string') return flat?.[prefix] ?? en
  if (Array.isArray(en)) return en.map((v, i) => translate(v, flat, join(prefix, i)))
  if (en && typeof en === 'object') {
    if (isPlural(en) && flat) {
      const own = FORMS.filter((f) => typeof flat[join(prefix, f)] === 'string')
      if (own.length) {
        const out: Record<string, string> = {}
        for (const f of own) out[f] = flat[join(prefix, f)]
        out.other ??= en.other
        return out
      }
      // a pack made while the string was one line (a world language's pack the Worker made before it became a plural,
      // add-on 0072-add273 §4 «count»): that line for every number, not English's forms
      if (typeof flat[prefix] === 'string') return { other: flat[prefix] }
    }
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(en)) out[k] = translate(v, flat, join(prefix, k))
    return out
  }
  return en
}

/** A module's table of the ten, with the later languages added: `table.fa` is English's shape with the Persian pack's
 *  strings in it. The later languages are not enumerable, so whatever walks the table's own keys sees the ten as before.
 *  The object a language reads stays the same until a pack is loaded (React's memos keep their inputs). */
export function withPacks<T>(id: string, base: Record<BaseLang, T>): Record<Lang, T> {
  TABLES.set(id, { id, kind: 'table', base })
  const out = { ...base } as Record<Lang, T>
  const cache = new Map<string, { gen: number; value: T }>()
  // English: itself, or the world language's strings in its shape while one is chosen (setOverlay)
  Object.defineProperty(out, 'en', {
    enumerable: true,
    configurable: false,
    get() {
      if (!overlay) return base.en
      const hit = cache.get('~overlay')
      if (hit && hit.gen === generation) return hit.value
      const value = translate(base.en, tableOf(overlay, id), '') as T
      cache.set('~overlay', { gen: generation, value })
      return value
    },
  })
  for (const code of PACK_LANGS)
    Object.defineProperty(out, code, {
      enumerable: false,
      configurable: false,
      get() {
        const hit = cache.get(code)
        if (hit && hit.gen === generation) return hit.value
        const value = translate(base.en, tableOf(code, id), '') as T
        cache.set(code, { gen: generation, value })
        return value
      },
    })
  return out
}

/** The ids of a data file's localized texts and their English, by dotted path (the keys of its pack table). */
export function dataTexts(data: unknown, skip: ReadonlySet<string> = new Set()): Map<string, { ar?: string; en: string; node: Record<string, unknown> }> {
  const out = new Map<string, { ar?: string; en: string; node: Record<string, unknown> }>()
  const walk = (v: unknown, path: string) => {
    if (Array.isArray(v)) {
      v.forEach((x, i) => {
        const key = x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string' ? (x as { id: string }).id : i
        walk(x, join(path, key))
      })
      return
    }
    if (!v || typeof v !== 'object') return
    const o = v as Record<string, unknown>
    if (typeof o.ar === 'string' && typeof o.en === 'string') {
      out.set(path, { ar: o.ar, en: o.en, node: o })
      return
    }
    for (const [k, x] of Object.entries(o)) if (!k.startsWith('_') && !skip.has(k)) walk(x, join(path, k))
  }
  walk(data, '')
  return out
}

const LOCALIZED = new WeakSet<object>()
/** The texts inside a data file ({ ar, en, ur, … } objects): each gets the later languages, from the pack's table for
 *  the file by the text's path, else English. `skip` names the keys that hold per-language data that is not text
 *  (a version per language). Idempotent: the data module is one object, whichever module calls it first. */
export function localizeData<D>(id: string, data: D, skip: readonly string[] = []): D {
  if (!data || typeof data !== 'object' || LOCALIZED.has(data as object)) return data
  LOCALIZED.add(data as object)
  const texts = dataTexts(data, new Set(skip))
  const base: Partial<Record<BaseLang, unknown>> = {}
  for (const l of BASE_LANGS) base[l] = Object.fromEntries([...texts].map(([p, t]) => [p, t.node[l]]))
  TABLES.set(id, { id, kind: 'data', base })
  for (const [path, { node }] of texts) {
    // English: itself, or the world language's text while one is chosen (setOverlay)
    let en = node.en
    Object.defineProperty(node, 'en', {
      enumerable: true,
      configurable: false,
      get: () => (overlay ? (tableOf(overlay, id)?.[path] ?? en) : en),
      // a write (none in the app today) keeps English's text, as a plain property would
      set: (v: unknown) => {
        if (typeof v === 'string') en = v
      },
    })
    for (const code of PACK_LANGS)
      if (!(code in node))
        Object.defineProperty(node, code, { enumerable: false, configurable: false, get: () => tableOf(code, id)?.[path] ?? en })
  }
  return data
}
