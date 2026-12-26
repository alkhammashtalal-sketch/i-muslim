// Add-on 0072-add179 §2 (Talal, 17 November 10:42): the «شاركهم الأجر» card of «يومك» (web/src/v2/home/yourday/
// ShareAjrCard.tsx): three overlapping discs (the mushaf, the mosque, the misbaha) in lapis and gold; «شاركهم الأجر»
// with «شارك الخير مع من تحب» under it; «شارك تطبيق مسلم» and «شارك العلم»; a light slide that stops with reduced
// motion; in every language; folded like the other cards. Its place in the layout, its words in the 32 languages, the
// text it shares, and what its code and styles promise. The screens themselves: e2e/share-ajr-0072-add179.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ALL_LANGS, langEntry, PACK_LANGS } from '../../shared/langs'
import { APP_STORE_URL, appInviteText, PLAY_STORE_URL, shareLinkOf } from '../../web/src/native/share-text'
import { CARD_IDS, defaultLayout, normalizeLayout, TOOL_CARDS } from '../../web/src/v2/home/yourday/model'
import { HOME_CARDS } from '../../web/src/v2/home/yourday/strings'
import { CARDS } from '../../web/src/v2/cards/strings'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const KEYS = ['shareTitle', 'shareSub', 'shareApp', 'shareInvite', 'copied'] as const
const TABLE = 'web/src/v2/home/yourday/strings.ts#HOME_CARDS'
const packOf = (l: string) => JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Record<string, Record<string, string>>
/** A card's words in any of the 32: the ten from the module, the 22 from their packs. */
const words = (l: string): Record<string, string> => ((PACK_LANGS as readonly string[]).includes(l) ? packOf(l)[TABLE] : (HOME_CARDS as Record<string, Record<string, string>>)[l])

describe('its place in «يومك»', () => {
  it('a card of the layout, after the day’s texts, shown and folded by default; opened in place, not a tool card', () => {
    // by default after «من أقوال السلف» and the cards add-on 0072-add220 §2 keeps with it («أذكار» right after it, then
    // «رمضان» in its season): the first card after them
    const ids = CARD_IDS as readonly string[]
    for (const id of ['name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif', 'ramadan']) expect(ids.indexOf('shareAjr'), id).toBeGreaterThan(ids.indexOf(id))
    expect(ids.indexOf('shareAjr')).toBe(ids.indexOf('ramadan') + 1)
    expect(defaultLayout().cards.find((c) => c.id === 'shareAjr')).toEqual({ id: 'shareAjr', on: true, size: 'compact' })
    expect(TOOL_CARDS).not.toContain('shareAjr')
    // a reader's layout from before it comes back with it, in its place, shown
    const older = normalizeLayout({ cards: ['salaf', 'ayah'].map((id) => ({ id, on: true, size: 'compact' })), v: 2 })
    const at = older.cards.findIndex((c) => c.id === 'shareAjr')
    expect(older.cards[at - 1].id).toBe('salaf')
    expect(older.cards[at].on).toBe(true)
    // drawn by YourDay, named by its title in the lists
    expect(read('web/src/v2/home/yourday/YourDay.tsx')).toMatch(/case 'shareAjr':\s+return <ShareAjrCard \/>/)
    expect(read('web/src/v2/home/yourday/names.ts')).toMatch(/case 'shareAjr':\s+return H\.shareTitle/)
  })

  it('below the date card: nothing of the locked first screen is touched (DayCard.tsx, Home.tsx and the lock’s references)', () => {
    const home = read('web/src/v2/home/Home.tsx')
    expect(home.indexOf('<DayCards />')).toBeLessThan(home.indexOf('<YourDay />'))
    expect(read('web/src/v2/home/DayCard.tsx')).not.toMatch(/ShareAjr|shareAjr|shareApp/)
    expect(read('web/src/v2/home/Home.tsx')).not.toMatch(/ShareAjr|shareAjr/)
  })
})

describe('its words, in the 32 languages', () => {
  it('Arabic and English as written for it', () => {
    expect(HOME_CARDS.ar.shareTitle).toBe('شاركهم الأجر')
    expect(HOME_CARDS.ar.shareSub).toBe('شارك الخير مع من تحب')
    expect(HOME_CARDS.ar.shareApp).toBe('شارك تطبيق مسلم')
    // one name for the button everywhere (all-pages-1224 §3, 24 Dec); the sheet keeps «شارك العلم»
    expect(CARDS.ar.make).toBe('شارك كبطاقة')
    expect(CARDS.ar.sheetTitle).toBe('شارك العلم')
    expect(HOME_CARDS.en.shareTitle).toBe('Share the reward')
    expect(HOME_CARDS.en.shareSub).toBe('Share what is good with those you love')
    expect(HOME_CARDS.en.shareApp).toBe('Share the Muslim app')
    expect(CARDS.en.make).toBe('Share as a card')
  })

  it('every language has each word, its own, with no exclamation mark, no letter i, and no Latin in a script that is not Latin', () => {
    for (const l of ALL_LANGS) {
      const w = words(l)
      expect(w, l).toBeTruthy()
      const latin = /[A-Za-z]/.test(langEntry(l)!.native)
      for (const k of KEYS) {
        const s = w[k]
        expect(s?.trim(), `${l}.${k}`).toBeTruthy()
        expect(s, `${l}.${k}`).not.toMatch(/[!！¡]/)
        // the app's name never with the letter i (CLAUDE.md §8: «مسلم» alone, "Muslim" in the other languages)
        expect(s, `${l}.${k}`).not.toMatch(/(^|[^\p{L}])i[\s«“"„]*(مسلم|Muslim)/u)
        if (!latin) expect(s, `${l}.${k}`).not.toMatch(/[A-Za-z]/)
        if (l !== 'en') expect(s, `${l}.${k}`).not.toBe(HOME_CARDS.en[k])
      }
    }
    // Arabic: Arabic letters alone, the app named «مسلم»
    for (const k of KEYS) expect(HOME_CARDS.ar[k], k).not.toMatch(/[A-Za-z]/)
    expect(HOME_CARDS.ar.shareInvite).toContain('«مسلم»')
  })
})

describe('what it shares', () => {
  it('«شارك تطبيق مسلم»: the invitation, then the App Store link (the Play Store’s on Android once it exists); never our server', () => {
    for (const l of ALL_LANGS) {
      for (const [android, link] of [[false, APP_STORE_URL], [true, PLAY_STORE_URL]] as const) {
        const t = appInviteText(words(l).shareInvite, shareLinkOf(android))
        expect(t.split('\n'), l).toEqual([words(l).shareInvite, link])
        expect(t, l).not.toMatch(/workers\.dev|i-muslim/)
      }
    }
    const share = read('web/src/native/share.ts')
    const fn = share.slice(share.indexOf('export async function shareApp'))
    expect(fn).toContain('const text = appInviteText(invite, shareLinkOf(isNative() && isAndroid(), servedShare()))')
    expect(fn).toContain('await Share.share({ title, text, dialogTitle: title })')
    expect(fn).toContain('await navigator.share({ title, text })')
    expect(fn).not.toMatch(/\burl\b/)
  })

  it('«شارك العلم»: the builder of share cards with the day’s ayah, its code read only when asked', () => {
    const src = read('web/src/v2/home/yourday/ShareAjrCard.tsx')
    expect(src).toContain("import { CardsSheet } from '../../cards/LazyCardsSheet'")
    expect(src).toContain("import('../../cards/decks')")
    expect(src).not.toMatch(/from '..\/..\/cards\/decks'/)
    expect(src).toContain('getAyah(day.sura, day.aya, content)')
    expect(src).toContain('<CardsSheet open={cards} onClose={() => setCards(false)} deck={deck} />')
    expect(src).toContain('{cardsStrings(lang).make}')
    // where a browser has no share sheet, the same text is copied and said
    expect(src).toContain('await navigator.clipboard.writeText(text)')
    expect(src).toContain('setSaid(H.copied)')
  })
})

describe('its drawing and its motion', () => {
  const css = read('web/src/v2/home/yourday/share-ajr.css')
  const src = read('web/src/v2/home/yourday/ShareAjrCard.tsx')
  it('three discs, the daily boards’ own mushaf, mosque and misbaha, decorative, in the seal’s lapis and gold', () => {
    expect(src).toMatch(/<IcMushafStand \/>[\s\S]*<IcMosque \/>[\s\S]*<IcTasbih \/>/)
    expect(src.match(/className="sa-disc"/g)).toHaveLength(3)
    expect(src).toContain('<span className="sa-discs" aria-hidden="true">')
    expect(src).toContain('sealClass="sa-discs"')
    const disc = css.match(/\n\.sa-disc \{([^}]*)\}/)![1]
    expect(disc).toContain('background: var(--primary);')
    expect(disc).toContain('color: var(--yd-seal-ink);')
    expect(disc).toMatch(/0 0 0 3\.5px var\(--gold\)/)
    expect(css).toMatch(/\.sa-disc \+ \.sa-disc \{\s*margin-inline-start: -8px;/)
  })

  it('a light slide of 200 ms at most, mirrored right to left, and none with reduced motion', () => {
    const durations = [...css.matchAll(/(?:animation|transition)[^;:]*:[^;]*?([\d.]+)(m?s)\b/g)].map((m) => parseFloat(m[1]) * (m[2] === 's' ? 1000 : 1))
    expect(durations.length).toBeGreaterThan(0)
    for (const d of durations) expect(d).toBeLessThanOrEqual(200)
    expect(css).toContain('animation: sa-in 0.18s ease-out both;')
    expect(css).toMatch(/\[dir='rtl'\] \.sa-card \{\s*--sa-dir: -1;/)
    const still = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)![1]
    expect(still).toMatch(/\.sa-card \.sa-disc \{\s*animation: none;/)
  })

  it('folded like every card: the header of Card.tsx, its discs in the seal’s place, the title and its line one under the other', () => {
    expect(src).toContain('if (isCompact(view)) return <CompactCard seal={<Discs />} sealClass="sa-discs" title={H.shareTitle} line={H.shareSub} testId="yd-shareAjr" />')
    expect(read('web/src/v2/home/yourday/Card.tsx')).toContain("<span className={sealClass ? `yd-seal ${sealClass}` : 'yd-seal'} aria-hidden=\"true\">")
    expect(css).toMatch(/\.yd-kc\.is-line \.yd-seal\.sa-discs \+ \.yd-tx \{\s*flex-direction: column;/)
    // opened under its header the title and the line are not drawn twice, kept for screen readers
    expect(css).toMatch(/\.yd-body \.sa-head \{\s*position: absolute;/)
    // every button 44 px at least (the cards' own .yd-btn)
    expect(src.match(/className="yd-btn/g)).toHaveLength(2)
    expect(read('web/src/v2/home/yourday/yourday.css')).toMatch(/\.yd-btn \{[^}]*min-height: 44px;/)
  })
})
