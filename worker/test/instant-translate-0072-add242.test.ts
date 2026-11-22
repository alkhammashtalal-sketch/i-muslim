// Add-ons 0072-add242 §2 and add243 §1, §2, §4, §5: «ترجمة فورية», the iPhone's own on-device translation (Apple's
// Translation framework, iOS 18+) of an Arabic explanation standing in for the reader's language. The plugin is mocked
// here through Capacitor's bridge (as app-icon-0072.test.ts does): the framework does not run in the simulator, and the
// real-device step is Talal's (0072-talal-at-mac.md).
//   - the button only where the Arabic stands in (the row of add241), only on the iPhone app with the plugin on iOS 18+
//     and only where the pair ar → the interface language is supported; hidden on the web, Android, iOS < 18, an
//     unsupported pair, the Arabic interface;
//   - the result under the Arabic, never in its place, with the fixed label, and «إخفاء»;
//   - never on an ayah or a hadith's own words;
//   - the cache on the device by text id and language, cleared by «احذف نشاطي»;
//   - 44 px targets, AA contrast, screen-reader names; no network call of ours; the Swift plugin's shape.
import fs from 'node:fs'
import path from 'node:path'
import { createElement as h, type ReactNode } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The page as Capacitor's bridge sees it, set before @capacitor/core loads (app-icon-0072.test.ts).
const bridge = vi.hoisted(() => {
  const state = {
    platform: { name: 'web', plugins: {} },
    answers: {} as Record<string, (o: unknown) => unknown>,
    calls: [] as { plugin: string; method: string; options: unknown }[],
    header: { name: 'OnDeviceTranslation', methods: [{ name: 'availability', rtype: 'promise' }, { name: 'translate', rtype: 'promise' }, { name: 'supportedLanguages', rtype: 'promise' }] },
    headers: [] as unknown[],
  }
  state.headers.push(state.header)
  const g = globalThis as unknown as Record<string, unknown>
  g.CapacitorCustomPlatform = state.platform
  g.Capacitor = {
    PluginHeaders: state.headers,
    nativePromise: async (plugin: string, method: string, options: unknown) => {
      state.calls.push({ plugin, method, options })
      const f = state.answers[method]
      if (!f) throw new Error('UNIMPLEMENTED')
      return f(options)
    },
    nativeCallback: () => 'cb',
  }
  // the web view's own storage (cacheStorage)
  const m = new Map<string, string>()
  g.localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() }
  return state
})

import { I18nContext, STRINGS } from '../../web/src/i18n'
import { appleLang, instantPossible, knownPair, pairStatus, resetInstantForTests, translateLines } from '../../web/src/native/ondevice-translate'
import { bootInstantTranslation, resetInstantBoot } from '../../web/src/v2/pending/instant-boot'
import { instantSlot } from '../../web/src/v2/pending/instant-slot'
import { INSTANT_CACHE_KEY, instantKey, MAX_ENTRIES, readInstant, textHash, writeInstant } from '../../web/src/v2/pending/instant-cache'
import { instantState, resetInstantStates, setInstantState } from '../../web/src/v2/pending/instant-state'
import { InstantButton, pressInstant } from '../../web/src/v2/pending/InstantTranslate'
import { InstantResult, resultId } from '../../web/src/v2/pending/InstantResult'
import { PendingTranslation } from '../../web/src/v2/pending/PendingTranslation'
import { MIN_TARGET_PX, PENDING_TYPES, type PendingType } from '../../web/src/v2/pending/pending-model'
import { PENDING_TR } from '../../web/src/v2/pending/strings'
import { eraseActivity, type EraseDeps } from '../../web/src/storage/erase'
import { WEATHER_KEY } from '../../web/src/v2/home/sky/weather'
import type { KeyValue } from '../../web/src/storage/device'
import type { Lang } from '../../shared/api'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

class Mem implements KeyValue {
  m: Map<string, string>
  constructor(o: Record<string, string> = {}) {
    this.m = new Map(Object.entries(o))
  }
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
}

type Status = 'installed' | 'supported' | 'unsupported'
/** The app on `name`; the plugin there or not; iOS 18 or not; the pair's status per target; the translation. */
function asApp(name: 'ios' | 'android' | 'web', o: { plugin?: boolean; ios18?: boolean; pairs?: Record<string, Status>; translate?: (lines: string[]) => string[] | Promise<string[]> } = {}) {
  bridge.platform.name = name
  bridge.headers.length = 0
  if (o.plugin !== false) bridge.headers.push(bridge.header)
  bridge.calls = []
  bridge.answers =
    o.plugin === false
      ? {}
      : {
          availability: (x) => {
            const { target } = x as { target: string }
            return { ios18: o.ios18 !== false, status: o.ios18 === false ? 'unsupported' : (o.pairs?.[target] ?? 'unsupported') }
          },
          translate: (x) => Promise.resolve(o.translate ? o.translate((x as { lines: string[] }).lines) : (x as { lines: string[] }).lines.map((l) => `T(${l})`)).then((lines) => ({ lines })),
          supportedLanguages: () => ({ languages: ['ar', 'en', 'fr'] }),
        }
  return bridge.calls
}

const wrap = (lang: Lang, node: ReactNode, world: string | null = null) => h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world } }, node)
const row = (lang: Lang, type: PendingType = 'hadith-sharh') => renderToStaticMarkup(wrap(lang, h(PendingTranslation, { type, id: '3013', text: 'سطر أول\nسطر ثان' })))

beforeEach(() => {
  resetInstantForTests()
  resetInstantBoot()
  resetInstantStates()
  globalThis.localStorage.clear()
})
afterEach(() => {
  asApp('web', { plugin: false })
})

describe('where the button may be at all: the iPhone app with the plugin, iOS 18 or later', () => {
  it('the web: no plugin call, nothing registered, the row keeps «ما فهمت؟» and «راسلنا» only', async () => {
    const calls = asApp('web')
    expect(instantPossible()).toBe(false)
    expect(await bootInstantTranslation()).toBe(false)
    expect(instantSlot()).toBeNull()
    expect(calls).toEqual([])
    const html = row('fr')
    expect(html).not.toContain('pt-instant')
    expect(html).toContain('data-testid="pending-unclear"')
    expect(html).toContain('data-testid="pending-mail"')
  })
  it('Android: hidden for now (ML Kit at its release), no plugin call', async () => {
    const calls = asApp('android', { pairs: { fr: 'installed' } })
    expect(instantPossible()).toBe(false)
    expect(await bootInstantTranslation()).toBe(false)
    expect(instantSlot()).toBeNull()
    expect(await pairStatus('fr')).toBe('unsupported')
    expect(calls).toEqual([])
  })
  it('an iPhone build without the plugin: nothing, no error', async () => {
    asApp('ios', { plugin: false })
    expect(instantPossible()).toBe(false)
    expect(await bootInstantTranslation()).toBe(false)
    expect(instantSlot()).toBeNull()
  })
  it('iOS below 18: the plugin answers ios18: false, nothing registered, no error', async () => {
    const calls = asApp('ios', { ios18: false, pairs: { fr: 'installed' } })
    expect(await bootInstantTranslation()).toBe(false)
    expect(instantSlot()).toBeNull()
    expect(calls.map((c) => c.method)).toEqual(['availability'])
    expect(await pairStatus('fr')).toBe('unsupported')
  })
  it('iOS 18+: the button is registered in add241’s slot', async () => {
    asApp('ios', { pairs: { fr: 'installed' } })
    expect(await bootInstantTranslation()).toBe(true)
    expect(instantSlot()).toBe(InstantButton)
  })
})

describe('the pair ar → the interface language (LanguageAvailability, at every open, never asking to download)', () => {
  it('installed or supported shows the button; unsupported hides it; Arabic never asks', async () => {
    const calls = asApp('ios', { pairs: { fr: 'installed', ur: 'supported', so: 'unsupported' } })
    expect(await pairStatus('fr')).toBe('installed')
    expect(await pairStatus('ur')).toBe('supported')
    expect(await pairStatus('so')).toBe('unsupported')
    expect(await pairStatus('ar')).toBe('unsupported')
    expect(calls.map((c) => c.options)).toEqual([
      { source: 'ar', target: 'fr' },
      { source: 'ar', target: 'ur' },
      { source: 'ar', target: 'so' },
    ])
    // asked once per open of the app; the availability call is the only one (no translate, no download)
    await pairStatus('fr')
    expect(calls.length).toBe(3)
    expect(calls.every((c) => c.method === 'availability')).toBe(true)
    expect(knownPair('fr')).toBe('installed')
  })
  it('Chinese is asked as the simplified script the app shows', async () => {
    const calls = asApp('ios', { pairs: { 'zh-Hans': 'installed' } })
    expect(appleLang('zh')).toBe('zh-Hans')
    expect(await pairStatus('zh')).toBe('installed')
    expect(calls[0].options).toEqual({ source: 'ar', target: 'zh-Hans' })
  })
  it('a plugin error is «unsupported»: no button, no error shown', async () => {
    asApp('ios', { pairs: {} })
    bridge.answers.availability = () => {
      throw new Error('boom')
    }
    expect(await pairStatus('fr')).toBe('unsupported')
  })
  it('the returns to the front ask again (instant-boot.ts forgets the answers on visibilitychange)', () => {
    const boot = read('web/src/v2/pending/instant-boot.ts')
    expect(boot).toMatch(/visibilitychange[\s\S]*visibilityState === 'visible'\) forgetPairs\(\)/)
  })
})

describe('the button in the row (only where the Arabic stands in)', () => {
  it('drawn first in the row where the pair is supported, gold-edged, in the interface language', async () => {
    asApp('ios', { pairs: { fr: 'supported', en: 'installed' } })
    await bootInstantTranslation()
    await pairStatus('fr')
    await pairStatus('en')
    const html = row('fr')
    expect(html).toContain('class="pt-instant"')
    expect(html.indexOf('pt-instant')).toBeLessThan(html.indexOf('pt-unclear'))
    expect(html.indexOf('pt-unclear')).toBeLessThan(html.indexOf('pt-mail'))
    expect(html).toContain(`>${PENDING_TR.fr.instant}</button>`)
    expect(html).toContain(`aria-label="${PENDING_TR.fr.instantLabel}"`)
    expect(html).toContain(`aria-controls="${resultId(instantKey('hadith-sharh', '3013', 'fr'))}"`)
    expect(row('en')).toContain('>Instant translation</button>')
  })
  it('hidden where the pair is unsupported, and in the Arabic interface', async () => {
    asApp('ios', { pairs: { so: 'unsupported', ar: 'installed' } })
    await bootInstantTranslation()
    await pairStatus('so')
    expect(row('so' as Lang)).not.toContain('pt-instant')
    expect(row('ar')).not.toContain('pt-instant')
  })
  it('nothing before the pair is known (no flicker), and no button without the Arabic text', async () => {
    asApp('ios', { pairs: { fr: 'installed' } })
    await bootInstantTranslation()
    expect(row('fr')).not.toContain('pt-instant')
    await pairStatus('fr')
    const none = renderToStaticMarkup(wrap('fr', h(PendingTranslation, { type: 'tafsir', id: '2:255' })))
    expect(none).not.toContain('pt-instant')
  })
  it('a world language’s own interface is the target (Korean), its strings through English’s table', async () => {
    asApp('ios', { pairs: { ko: 'installed' } })
    await bootInstantTranslation()
    await pairStatus('ko')
    const html = renderToStaticMarkup(wrap('en', h(InstantButton, { type: 'tafsir', id: '1:1', text: 'نص', lang: 'en', content: 'en' }), 'ko'))
    expect(html).toContain('pt-instant')
    expect(html).toContain(resultId(instantKey('tafsir', '1:1', 'ko')))
  })
})

describe('a press: the device translates, the result under the Arabic with its label, kept on the device', () => {
  it('translates the lines in order (one call), keeps them by text id and language, shows them labelled with «إخفاء»', async () => {
    const calls = asApp('ios', { pairs: { fr: 'installed' } })
    const kv = new Mem()
    const key = instantKey('hadith-sharh', '3013', 'fr')
    await pressInstant(key, 'سطر أول\n\nسطر ثان', 'fr', kv)
    expect(calls.filter((c) => c.method === 'translate').map((c) => c.options)).toEqual([{ source: 'ar', target: 'fr', lines: ['سطر أول', '', 'سطر ثان'] }])
    expect(instantState(key)).toEqual({ status: 'done', lines: ['T(سطر أول)', 'T()', 'T(سطر ثان)'], open: true })
    expect(readInstant(kv, key, 'سطر أول\n\nسطر ثان')).toEqual(['T(سطر أول)', 'T()', 'T(سطر ثان)'])
    expect(Object.keys(JSON.parse(kv.getItem(INSTANT_CACHE_KEY)!))).toEqual(['hadith-sharh|3013|fr'])

    const html = renderToStaticMarkup(wrap('fr', h(InstantResult, { type: 'hadith-sharh', id: '3013' })))
    expect(html).toContain('data-testid="pending-instant-result"')
    expect(html).toContain(`<p class="pt-instant-note">${PENDING_TR.fr.instantNote}</p>`)
    expect(html).toContain('lang="fr" dir="ltr"')
    expect(html).toContain('<p>T(سطر أول)</p>')
    expect(html).toContain(`aria-label="${PENDING_TR.fr.instantHideLabel}"`)
    expect(html).toContain(`>${PENDING_TR.fr.instantHide}</button>`)
    // another language or another text: nothing of it
    expect(renderToStaticMarkup(wrap('de' as Lang, h(InstantResult, { type: 'hadith-sharh', id: '3013' })))).toBe('')
    expect(renderToStaticMarkup(wrap('fr', h(InstantResult, { type: 'hadith-benefits', id: '3013' })))).toBe('')
  })
  it('«إخفاء» hides it; a press shows it again from memory, then from the device’s cache after a restart, without translating again', async () => {
    const calls = asApp('ios', { pairs: { ur: 'installed' } })
    const kv = new Mem()
    const key = instantKey('tafsir', '2:255', 'ur')
    await pressInstant(key, 'نص', 'ur', kv)
    setInstantState(key, { ...instantState(key)!, open: false })
    expect(renderToStaticMarkup(wrap('ur', h(InstantResult, { type: 'tafsir', id: '2:255' })))).toBe('')
    await pressInstant(key, 'نص', 'ur', kv)
    expect(instantState(key)?.open).toBe(true)
    resetInstantStates()
    await pressInstant(key, 'نص', 'ur', kv)
    expect(instantState(key)).toEqual({ status: 'done', lines: ['T(نص)'], open: true })
    expect(calls.filter((c) => c.method === 'translate').length).toBe(1)
    // Urdu reads right to left
    expect(renderToStaticMarkup(wrap('ur', h(InstantResult, { type: 'tafsir', id: '2:255' })))).toContain('lang="ur" dir="rtl"')
  })
  it('the download sheet closed: back to the button quietly; a failure: one quiet line, the Arabic as it is', async () => {
    asApp('ios', { pairs: { fr: 'supported' } })
    const kv = new Mem()
    const key = instantKey('names-sharh', '12.deep', 'fr')
    bridge.answers.translate = () => {
      throw Object.assign(new Error('cancelled'), { code: 'cancelled' })
    }
    await pressInstant(key, 'نص', 'fr', kv)
    expect(instantState(key)).toBeUndefined()
    expect(kv.getItem(INSTANT_CACHE_KEY)).toBeNull()
    bridge.answers.translate = () => {
      throw Object.assign(new Error('x'), { code: 'failed' })
    }
    await pressInstant(key, 'نص', 'fr', kv)
    expect(instantState(key)?.status).toBe('failed')
    const html = renderToStaticMarkup(wrap('fr', h(InstantResult, { type: 'names-sharh', id: '12.deep' })))
    expect(html).toContain('role="status"')
    expect(html).toContain(PENDING_TR.fr.instantFailed)
  })
  it('one translation at a time (the plugin hosts one session)', async () => {
    asApp('ios', { pairs: { fr: 'installed' } })
    const order: string[] = []
    bridge.answers.translate = async (x) => {
      const l = (x as { lines: string[] }).lines
      order.push(`start ${l[0]}`)
      await new Promise((r) => setTimeout(r, 5))
      order.push(`end ${l[0]}`)
      return { lines: l }
    }
    await Promise.all([translateLines(['a'], 'fr'), translateLines(['b'], 'fr')])
    expect(order).toEqual(['start a', 'end a', 'start b', 'end b'])
  })
})

describe('the cache on the device, and «احذف نشاطي»', () => {
  it('by text id and language; a changed Arabic is not served; the oldest dropped past the limit', () => {
    const kv = new Mem()
    writeInstant(kv, 'tafsir|1:1|fr', 'أ', ['a'], 1)
    expect(readInstant(kv, 'tafsir|1:1|fr', 'أ')).toEqual(['a'])
    expect(readInstant(kv, 'tafsir|1:1|fr', 'ب')).toBeNull()
    expect(readInstant(kv, 'tafsir|1:1|de', 'أ')).toBeNull()
    expect(textHash('أ')).not.toBe(textHash('ب'))
    for (let i = 0; i < MAX_ENTRIES + 5; i++) writeInstant(kv, `tafsir|2:${i}|fr`, 'أ', ['x'], 10 + i)
    const keys = Object.keys(JSON.parse(kv.getItem(INSTANT_CACHE_KEY)!))
    expect(keys.length).toBe(MAX_ENTRIES)
    expect(keys).not.toContain('tafsir|1:1|fr')
    expect(keys).toContain(`tafsir|2:${MAX_ENTRIES + 4}|fr`)
    kv.setItem(INSTANT_CACHE_KEY, 'not json')
    expect(readInstant(kv, 'tafsir|1:1|fr', 'أ')).toBeNull()
  })
  it('a cache, not the person’s data: never a muslim.* key (Preferences, iCloud, the backup file)', () => {
    expect(INSTANT_CACHE_KEY).not.toMatch(/^i?muslim\./)
    expect(read('web/src/v2/pending/InstantTranslate.tsx')).toMatch(/kv: KeyValue = cacheStorage/)
  })
  for (const withLangPlace of [false, true])
    it(`«احذف نشاطي» removes every kept translation (language and city ${withLangPlace ? 'chosen' : 'not chosen'})`, async () => {
      const cache = new Mem({ [INSTANT_CACHE_KEY]: JSON.stringify({ 'tafsir|1:1|fr': { h: 'x', t: ['a'], at: 1 } }), [WEATHER_KEY]: '{"lat":24.7}' })
      const storage = new Mem({ 'muslim.goals.v1': '[]' })
      const deps: EraseDeps = { storage, entries: () => new Map(storage.m), flush: async () => undefined, cache, cloud: async () => null }
      await eraseActivity({ withLangPlace }, deps)
      expect(cache.getItem(INSTANT_CACHE_KEY)).toBeNull()
      expect(cache.getItem(WEATHER_KEY) === null).toBe(withLangPlace)
    })
})

describe('never on an ayah or a hadith’s own words (add242 §2.5, add243 §5.4)', () => {
  it('the slot is handed only the four explanation types', () => {
    expect([...PENDING_TYPES]).toEqual(['tafsir', 'hadith-sharh', 'hadith-benefits', 'names-sharh'])
    expect(read('web/src/v2/pending/instant-slot.ts')).toMatch(/type: PendingType/)
  })
  it('the result is placed in the same five places as the row, each right after the Arabic it translates', () => {
    const walk = (d: string): string[] =>
      fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx$/.test(e.name) ? [`${d}/${e.name}`] : []))
    const users = walk('web/src').filter((f) => !f.startsWith('web/src/v2/pending/') && /<InstantResult\b/.test(read(f)))
    expect(users.sort()).toEqual(['web/src/components/Cards.tsx', 'web/src/quran/AyahSheet.tsx', 'web/src/v2/daily/names/NameCard.tsx', 'web/src/v2/hadith/HadithPage.tsx'])
    // the button itself only through the slot
    expect(walk('web/src').filter((f) => f !== 'web/src/v2/pending/InstantTranslate.tsx' && /<InstantButton\b|InstantButton\(/.test(read(f)))).toEqual([])

    const hp = read('web/src/v2/hadith/HadithPage.tsx')
    const textPart = hp.indexOf('<Part id="hd-text"')
    const sharhPart = hp.indexOf('<Part id="hd-sharh"')
    const uses = [...hp.matchAll(/<InstantResult\b/g)].map((m) => m.index!)
    expect(uses.length).toBe(2)
    for (const at of uses) expect(at > sharhPart && sharhPart > textPart, 'inside hd-sharh, never hd-text').toBe(true)
    expect(hp).toMatch(/\{pendingSharh && <InstantResult type="hadith-sharh" id=\{ar\.id\} \/>\}/)
    expect(hp.indexOf('<InstantResult type="hadith-sharh"')).toBeGreaterThan(hp.indexOf('id="hd-ex"'))
    expect(hp).toMatch(/<\/ol>\s*\{pendingBenefits && <InstantResult type="hadith-benefits" id=\{ar\.id\} \/>\}/)

    const ay = read('web/src/quran/AyahSheet.tsx')
    expect(ay).toMatch(/<TafsirBody key=\{`\$\{id\}-m`\} tafsir=\{muyassar\} id="muyassar-text" \/>\s*\{\/\*[^*]*\*\/\}\s*\{lang !== 'ar' && <InstantResult type="tafsir" id=\{ayahRef\(id\)\} \/>\}/)
    expect(ay.match(/<InstantResult\b/g)?.length).toBe(1)

    const cards = read('web/src/components/Cards.tsx')
    expect(cards).toMatch(/<TafsirBox q=\{q\}[^\n]*\/>\}\s*\{\/\*[^*]*\*\/\}\s*\{q\.kind === 'ayah' && lang !== 'ar' && <InstantResult type="tafsir" id=\{ayahRef\(q\.id\)\} \/>\}/)
    expect(cards.match(/<InstantResult\b/g)?.length).toBe(1)

    const nc = read('web/src/v2/daily/names/NameCard.tsx')
    const at = nc.indexOf('<InstantResult')
    expect(nc.lastIndexOf('function QuotedPart(', at)).toBeGreaterThan(nc.lastIndexOf('\nfunction ', at) - 1)
    expect(nc).toMatch(/\{pending && <InstantResult type="names-sharh" id=\{`\$\{n\}\.\$\{part\}`\} \/>\}/)
  })
})

describe('the strings (Arabic and English here, the others pending with add241’s keys)', () => {
  const KEYS = ['instant', 'instantLabel', 'instantBusy', 'instantNote', 'instantHide', 'instantHideLabel', 'instantFailed'] as const
  it('the fixed label and the words as written', () => {
    expect(PENDING_TR.ar.instant).toBe('ترجمة فورية')
    expect(PENDING_TR.ar.instantNote).toBe('ترجمة آلية فورية، غير مراجعة')
    expect(PENDING_TR.ar.instantHide).toBe('إخفاء')
    expect(PENDING_TR.en.instantNote).toBe('Instant machine translation, not reviewed')
    for (const k of KEYS) {
      expect(PENDING_TR.ar[k], k).not.toMatch(/[A-Za-z!]/)
      expect(PENDING_TR.en[k], k).not.toMatch(/[ء-ي!]/)
    }
  })
  it('the screen-reader names start with the visible words (WCAG 2.5.3); a pending language reads English', () => {
    for (const l of ['ar', 'en', 'fr', 'ur'] as const) {
      expect(PENDING_TR[l].instantLabel.startsWith(PENDING_TR[l].instant), l).toBe(true)
      expect(PENDING_TR[l].instantHideLabel.startsWith(PENDING_TR[l].instantHide), l).toBe(true)
    }
    expect(PENDING_TR.fr.instant).toBe(PENDING_TR.en.instant)
  })
})

describe('touch target, contrast, keyboard', () => {
  const css = read('web/src/v2/pending/pending.css')
  const block = (sel: string) => new RegExp(`(^|\\n)${sel.replace(/\./g, '\\.')} \\{([^}]*)\\}`).exec(css)?.[2] ?? ''
  it('the button and «إخفاء» are 44 px or more both ways', () => {
    for (const sel of ['.pt-instant', '.pt-instant-hide']) {
      const b = block(sel)
      expect(Number(/min-height: (\d+)px/.exec(b)?.[1]), sel).toBeGreaterThanOrEqual(MIN_TARGET_PX)
      expect(Number(/min-width: (\d+)px/.exec(b)?.[1]), sel).toBeGreaterThanOrEqual(MIN_TARGET_PX)
    }
    expect(css).toMatch(/\.pt-instant-hide:focus-visible \{[^}]*outline: 2px solid/)
  })
  it('AA contrast: the label in --muted, the text in --text, «إخفاء» in --gold-dark, on the result’s --soft-box and the card', () => {
    const tokens = read('web/src/styles/tokens.css')
    const tok = (n: string) => new RegExp(`--${n}: (#[0-9a-f]{6});`).exec(tokens)![1]
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
      return (x + 0.05) / (y + 0.05)
    }
    expect(block('.pt-instant-result')).toMatch(/background: var\(--soft-box\)/)
    expect(block('.pt-instant-note')).toMatch(/color: var\(--muted\)/)
    expect(block('.pt-instant-text')).toMatch(/color: var\(--text\)/)
    expect(block('.pt-instant-hide')).toMatch(/color: var\(--gold-dark\)/)
    expect(block('.pt-instant-failed')).toMatch(/color: var\(--muted\)/)
    expect(block('.pt-instant')).toMatch(/color: var\(--text\)/)
    for (const bg of ['soft-box', 'card', 'bg'])
      for (const fg of ['muted', 'text', 'gold-dark']) expect(ratio(tok(fg), tok(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    expect(css).not.toMatch(/(padding|margin|border)-(left|right)/)
  })
})

describe('nothing sent anywhere by us; the plugin is Apple’s framework on the device', () => {
  it('no fetch or API call in the JS', () => {
    for (const f of ['web/src/native/ondevice-translate.ts', 'web/src/v2/pending/InstantTranslate.tsx', 'web/src/v2/pending/InstantResult.tsx', 'web/src/v2/pending/instant-cache.ts', 'web/src/v2/pending/instant-boot.ts', 'web/src/v2/pending/instant-state.ts'])
      expect(read(f), f).not.toMatch(/\bfetch\(|api\/base|sendBeacon|XMLHttpRequest|WebSocket/)
  })
  it('the Swift plugin: iOS 18 guarded, LanguageAvailability, .translationTask in a UIHostingController over the web view, no network', () => {
    const s = read('web/ios/App/App/OnDeviceTranslationPlugin.swift')
    expect(s).toMatch(/#if canImport\(Translation\)\nimport Translation\n#endif/)
    expect(s).toContain('public let jsName = "OnDeviceTranslation"')
    expect(s).toMatch(/if #available\(iOS 18\.0, \*\)/)
    expect(s).toContain('call.resolve(["ios18": false, "status": "unsupported"])')
    expect(s).toContain('await LanguageAvailability().status(from: Locale.Language(identifier: source), to: Locale.Language(identifier: target))')
    expect(s).toContain('.translationTask(configuration) { session in')
    expect(s).toContain('try await session.prepareTranslation()')
    expect(s).toContain('UIHostingController(rootView: view)')
    expect(s).toContain('parent.addChild(hc)')
    expect(s).toContain('self?.removeHost()')
    expect(s).not.toMatch(/URLSession|URLRequest|NWConnection|http:|https:/)
    expect(read('web/ios/App/App/AppViewController.swift')).toContain('bridge?.registerPluginInstance(OnDeviceTranslationPlugin())')
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    expect(pbx).toContain('0072F242000000000000A001 /* OnDeviceTranslationPlugin.swift in Sources */ = {isa = PBXBuildFile; fileRef = 0072F242000000000000F001')
    expect(pbx.match(/OnDeviceTranslationPlugin\.swift/g)?.length).toBe(6)
  })
  it('a local plugin of the app target: Package.swift and the iPhone’s plugin list unchanged (android-0067)', () => {
    expect(read('web/ios/App/CapApp-SPM/Package.swift')).not.toMatch(/Translation/)
    expect(read('web/capacitor.config.ts')).not.toMatch(/Translation/)
  })
  it('registered after launch by the native shell (nothing at start waits for it)', () => {
    expect(read('web/src/native/NativeDevice.tsx')).toContain('useEffect(() => void bootInstantTranslation(), [])')
  })
})
