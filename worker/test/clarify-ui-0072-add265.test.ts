// The unclear question's card (add-ons 0072-add262, 0072-add265; Talal approved the three shapes):
//   - the engine's reply (worker/src/clarify.ts, branch clarify262-live) read into the card's parts, in add265's order:
//     the aspects with the box, «هل تقصد؟», the near texts under «قريبة من سؤالك وليست جوابًا مباشرًا»;
//   - an empty, invalid or missing `clarify` is today's abstain, element for element (an older worker, the fix off);
//   - a chip or a clarification goes through /api/ask with the first question kept, `prev.clarify: true`;
//   - every religious text on the card is the reply's own, letter for letter; no generated text;
//   - the 32 languages have their lines (the ten here, the 22 packs), with no exclamation mark (CLAUDE.md §11).
import fs from 'node:fs'
import path from 'node:path'
import { createElement as h, type ReactNode } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { AbstainResponse, Lang, Quote } from '../../shared/api'
import { PACK_LANGS } from '../../shared/langs'
import { I18nContext, STRINGS } from '../../web/src/i18n'
import { registerPack } from '../../web/src/i18n/pack-core'
import { AbstainCard } from '../../web/src/components/Cards'
import { choiceSources, clarifyRequest, clarifyView, MAX_ASPECTS, MAX_CHOICES, MAX_NEAR } from '../../web/src/v2/answer/clarify-model'
import { CLARIFY } from '../../web/src/v2/answer/strings-clarify'

// The build's defines, as Vite sets them (the production web build: no demo answers).
vi.hoisted(() => {
  const g = globalThis as unknown as Record<string, unknown>
  g.__ASK_MOCK__ = false
})

const ROOT = path.resolve(import.meta.dirname, '../..')
const ALIFTA = 'https://www.alifta.gov.sa'

const AYAH: Quote = {
  id: 'quran:2:43',
  kind: 'ayah',
  text: 'وَأَقِيمُوا الصَّلَاةَ وَآتُوا الزَّكَاةَ وَارْكَعُوا مَعَ الرَّاكِعِينَ',
  text_en: 'And establish prayer and give zakah and bow with those who bow.',
  ref: 'البقرة 43',
  url: 'https://quran.ksu.edu.sa/index.php?l=ar#aya=2_43',
  verified: true,
}
const HADITH: Quote = {
  id: 'hadith:3011',
  kind: 'hadith',
  text: 'بني الإسلام على خمس',
  ref: 'متفق عليه',
  url: 'https://hadeethenc.com/ar/browse/hadith/3011',
  verified: true,
  grade: 'صحيح',
  hadith: { id: '3011', class: 'sahih', tier: '1', attribution: 'متفق عليه', title: 'بني الإسلام على خمس' },
}
const PREV = { q: 'الصلاة', ids: [], clarify: true as const }
const FULL: AbstainResponse = {
  type: 'abstain',
  message: 'لم أجد نصًا في المصادر المعتمدة يطابق سؤالك، ولا أُنشئ نصوصًا من عندي.',
  link: ALIFTA,
  clarify: {
    choices: [
      { id: 'fatwa:binbaz:2001', text: 'حكم تارك الصلاة', src: 'fatwa', lang: 'ar' },
      { id: 'hadith:3011', text: 'بني الإسلام على خمس', src: 'hadith', lang: 'ar' },
      { id: 'suggestion:ar:0', text: 'ما أركان الإسلام؟', src: 'suggestion', lang: 'ar' },
    ],
    aspects: [
      { id: 'fatwa:binbaz:2001#0', text: 'حكم الصلاة وأهميتها', src: 'fatwa-category', lang: 'ar' },
      { id: 'fatwa:binbaz:2001#1', text: 'وقت الصلاة', src: 'fatwa-category', lang: 'ar' },
    ],
    near: [HADITH, AYAH],
    prev: PREV,
  },
}

const wrap = (lang: Lang, node: ReactNode) => h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } }, node)
const card = (lang: Lang, res?: AbstainResponse, onAsk?: (q: string, p: typeof PREV) => void) =>
  renderToStaticMarkup(wrap(lang, h(AbstainCard, { link: res?.link ?? ALIFTA, res, onAsk })))

/** Today's abstain card (build 34 before this change), written out from its strings: the screen with no clarify. */
const today = (lang: Lang) => {
  const t = STRINGS[lang]
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  return (
    `<article class="card" aria-label="${esc(t.abstainTitle)}"><div class="badges"><span class="badge">${esc(t.abstainTitle)}</span></div>` +
    `<p class="card-body-strong">${esc(t.abstainBody)}</p><p class="card-body">${esc(t.abstainHint)}</p>` +
    `<a class="text-link" href="${ALIFTA}" target="_blank" rel="noopener noreferrer">${esc(t.abstainButton)}</a></article>`
  )
}

describe('the reply read into the card (clarify-model.ts)', () => {
  it('the three parts, the engine\'s caps, the near texts ayat first', () => {
    const v = clarifyView(FULL)!
    expect(v.aspects.map((x) => x.text)).toEqual(['حكم الصلاة وأهميتها', 'وقت الصلاة'])
    expect(v.choices.map((x) => x.id)).toEqual(['fatwa:binbaz:2001', 'hadith:3011', 'suggestion:ar:0'])
    expect(v.near.map((x) => x.id)).toEqual(['quran:2:43', 'hadith:3011'])
    expect(v.prev).toEqual(PREV)
    // every text as the reply carries it, nothing rewritten
    expect(v.near[0]).toBe(AYAH)
    expect(v.choices[0]).toBe(FULL.clarify!.choices[0])
    expect(choiceSources(v.choices)).toEqual(['fatwa', 'hadith', 'suggestion'])
    const many = clarifyView({
      ...FULL,
      clarify: {
        ...FULL.clarify!,
        choices: Array.from({ length: 6 }, (_, i) => ({ id: `suggestion:ar:${i}`, text: `س${i}`, src: 'suggestion' as const, lang: 'ar' })),
        aspects: Array.from({ length: 7 }, (_, i) => ({ id: `fatwa:x#${i}`, text: `ج${i}`, src: 'fatwa-category' as const, lang: 'ar' as const })),
        near: Array.from({ length: 6 }, (_, i) => ({ ...AYAH, id: `quran:2:${i + 1}` })),
      },
    })!
    expect([many.choices.length, many.aspects.length, many.near.length]).toEqual([MAX_CHOICES, MAX_ASPECTS, MAX_NEAR])
  })

  it('an empty, invalid or missing clarify: none, so the screen is today\'s abstain', () => {
    const bad: unknown[] = [
      undefined,
      null,
      { type: 'abstain', message: 'x', link: ALIFTA },
      { ...FULL, type: 'referral' },
      { ...FULL, clarify: null },
      { ...FULL, clarify: 'x' },
      { ...FULL, clarify: { choices: [], near: [], aspects: [], prev: PREV } },
      { ...FULL, clarify: { ...FULL.clarify, prev: undefined } },
      { ...FULL, clarify: { ...FULL.clarify, prev: { q: 'الصلاة', ids: [] } } },
      { ...FULL, clarify: { ...FULL.clarify, prev: { q: ' ', ids: [], clarify: true } } },
      { ...FULL, clarify: { ...FULL.clarify, prev: { q: 'x'.repeat(501), ids: [], clarify: true } } },
      // nothing usable: unknown sources, no text, unverified or non-scripture texts
      {
        ...FULL,
        clarify: {
          prev: PREV,
          choices: [{ id: 'a', text: 'س', src: 'model', lang: 'ar' }, { id: 'b', text: '', src: 'fatwa', lang: 'ar' }],
          aspects: [{ id: 'c', text: 'ج', src: 'model', lang: 'ar' }],
          near: [{ ...AYAH, verified: false }, { ...AYAH, kind: 'aqeedah' }, { ...AYAH, text: '' }],
        },
      },
    ]
    for (const b of bad) expect(clarifyView(b)).toBeNull()
  })

  it('the follow-up: the chip\'s or the written text, with the first question kept and marked clarify', () => {
    const v = clarifyView(FULL)!
    expect(clarifyRequest(v, 'وقت الصلاة')).toEqual({ q: 'وقت الصلاة', prev: { q: 'الصلاة', ids: [], clarify: true } })
    expect(clarifyRequest(v, '  صلاة   الفجر \n')).toEqual({ q: 'صلاة الفجر', prev: { q: 'الصلاة', ids: [], clarify: true } })
    expect(clarifyRequest(v, '   ')).toBeNull()
    expect(clarifyRequest(v, 'x'.repeat(900))!.q.length).toBe(500)
  })
})

describe('the abstain card (Cards.tsx AbstainCard)', () => {
  it('no clarify, or no way to ask: today\'s abstain, element for element, in ar and en', () => {
    for (const lang of ['ar', 'en'] as const) {
      expect(card(lang)).toBe(today(lang))
      expect(card(lang, { type: 'abstain', message: 'x', link: ALIFTA })).toBe(today(lang))
      expect(card(lang, { ...FULL, clarify: { choices: [], prev: PREV } })).toBe(today(lang))
      // a reply with clarify, but a screen that cannot ask (no onAsk): as before
      expect(card(lang, FULL)).toBe(today(lang))
    }
  })

  it('with clarify: the fixed abstain first and unchanged, then the aspects and box, «هل تقصد؟», the near texts', () => {
    const html = card('ar', FULL, () => undefined)
    const t = STRINGS.ar
    const s = CLARIFY.ar
    // the abstain as it is, at the top
    expect(html.startsWith(today('ar').replace('</article>', ''))).toBe(true)
    const at = (x: string) => {
      const i = html.indexOf(x)
      expect(i, x).toBeGreaterThan(-1)
      return i
    }
    const order = [t.abstainBody, s.understand, s.aspects, 'حكم الصلاة وأهميتها', s.writeOr, s.didYouMean, 'حكم تارك الصلاة', s.nearBadge, AYAH.text, 'href="/hadith/3011"'].map(at)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    // the first question kept, said so
    expect(html).toContain(s.keep.replace('{q}', 'الصلاة'))
    // the near texts letter for letter, their reference, «مطابق للمصدر», and the way each opens
    expect(html).toContain(`>${AYAH.text}<`)
    expect(html).toContain(`>${HADITH.text}<`)
    expect(html).toContain(t.badgeVerified)
    expect(html).toContain('href="/quran/2/43"')
    expect(html).toContain('href="/hadith/3011"')
    expect(html).toContain(`href="${AYAH.url}"`)
    // the sources of the questions, and no generated-explanation label on the near texts
    expect(html).toContain([s.fromFatwas, s.fromHadiths, s.fromApp].join(' · '))
    expect(html).not.toContain(t.generatedTag)
    expect(html).not.toContain('explain-btn')
    // chips and the box: buttons with a name, the box with its label
    expect(html).toContain(`aria-label="${s.askThis.replace('{q}', 'وقت الصلاة')}"`)
    expect(html).toMatch(/<label[^>]*for="([^"]+)"[^>]*>أو اكتب توضيحك<\/label>/)
  })

  it('English: the same parts in English, each chip in its own language', () => {
    const en: AbstainResponse = {
      ...FULL,
      clarify: { choices: [{ id: 'hadith:3011', text: 'Islam is built on five', src: 'hadith', lang: 'en' }], near: [AYAH], prev: { q: 'prayer', ids: [], clarify: true } },
    }
    const html = card('en', en, () => undefined)
    expect(html).toContain(CLARIFY.en.write)
    expect(html).not.toContain(CLARIFY.en.aspects)
    expect(html).toContain(CLARIFY.en.didYouMean)
    expect(html).toMatch(/lang="en" dir="ltr"[^>]*>Islam is built on five</)
    expect(html).toContain(AYAH.text_en)
    expect(html).toContain(CLARIFY.en.keep.replace('{q}', 'prayer'))
  })
})

describe('the lines in the 32 languages', () => {
  const KEYS = Object.keys(CLARIFY.ar) as (keyof (typeof CLARIFY)['ar'])[]
  it('the ten inline, and every pack holding the table whole', () => {
    for (const lang of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) for (const k of KEYS) expect(CLARIFY[lang][k], `${lang}.${k}`).toBeTruthy()
    const packs = fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json'))
    expect(packs.length).toBe(22)
    for (const f of packs) {
      const code = f.replace('.json', '')
      expect(PACK_LANGS as readonly string[]).toContain(code)
      const pack = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/i18n/packs', f), 'utf8'))
      const tab = pack['web/src/v2/answer/strings-clarify.ts#CLARIFY'] as Record<string, string>
      expect(Object.keys(tab).sort(), code).toEqual([...KEYS].sort())
      registerPack(code, pack)
      expect(CLARIFY[code as Lang].nearBadge).toBe(tab.nearBadge)
    }
  })
  it('placeholders kept, and no exclamation mark (CLAUDE.md §11)', () => {
    const all = fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).map((f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/i18n/packs', f), 'utf8'))['web/src/v2/answer/strings-clarify.ts#CLARIFY'] as Record<string, string>)
    for (const tab of [...(['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const).map((l) => CLARIFY[l] as Record<string, string>), ...all]) {
      expect(tab.keep).toContain('{q}')
      expect(tab.askThis).toContain('{q}')
      for (const v of Object.values(tab)) expect(v).not.toMatch(/[!！¡]/)
    }
  })
})
