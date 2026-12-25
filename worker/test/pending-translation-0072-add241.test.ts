// Add-on 0072-add241 §1 (Talal 22 November 22:33, and his clarification at 22:41), laid out by add-on 0072-add243 §1: where
// the reader's language has no translation and the Arabic stands in, «الترجمة قيد التنفيذ» above it, then one quiet row:
// the «ترجمة فورية» slot (instant-slot.ts, another agent's), «غير واضح؟» (drafts the question in «اسأل»), and «راسلنا», a
// small mailto: link to the support address. Every string in the reader's interface language, never Arabic unless the
// interface is Arabic; never on an ayah or a hadith's own words (add242 §2.5, add243 §5.4).
//   - the note shows only where the Arabic stands in, never where a translation exists (web/src/v2/pending/pending-model.ts);
//   - the mail link per type (subject with the language, the type and the id, encoded);
//   - the button's text in each served interface language comes from that language's strings: the languages still
//     reading English are exactly ADD241_PENDING (web/src/v2/pending/strings.ts), which only shrinks; with
//     ADD241_STRICT=1 the test fails on every language still pending (the translators' check);
//   - 44 px, AA contrast, a screen-reader name, a link (keyboard reachable), no server call;
//   - no Arabic button text in a non-Arabic interface.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'
import { hasStaticUi, STATIC_UI_COMPLETE } from '../../shared/static-ui'
import { isEnglishUi } from '../../shared/world-langs'
import { registerPack, setOverlay, type Pack } from '../../web/src/i18n/pack-core'
import { activateWorld } from '../../web/src/anylang/overlay'
import { ASK_DRAFT_EVENT, askDraft, ayahRef, hadithStandsIn, mailSubject, mailtoHref, MIN_TARGET_PX, namesPartStandsIn, PENDING_TYPES, SUPPORT_EMAIL, tafsirStandsIn, type PendingType } from '../../web/src/v2/pending/pending-model'
import { ADD241_PENDING, PENDING_TR, type PendingStrings } from '../../web/src/v2/pending/strings'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const KEYS: (keyof PendingStrings)[] = ['note', 'unclear', 'unclearLabel', 'mail', 'mailLabel', 'mailBody', 'copied', 'draftTafsir', 'draftHadithSharh', 'draftHadithBenefits', 'draftNamesSharh', 'instant', 'instantLabel', 'instantBusy', 'instantNote', 'instantHide', 'instantHideLabel', 'instantFailed']
const DRAFTS: (keyof PendingStrings)[] = ['draftTafsir', 'draftHadithSharh', 'draftHadithBenefits', 'draftNamesSharh']
const ARABIC_LETTERS = /[ء-يٱ-ۓ]/
// interfaces written in the Arabic script (their own words may hold its letters, never Arabic's own text)
const ARABIC_SCRIPT = new Set(['ur', 'fa', 'ps', 'ku'])
// the nine world languages whose interface is still English (add-on 0072-add241 §1.3)
const ENGLISH_NINE = ['aa', 'dag', 'kbd', 'nqo', 'yao', 'mos', 'luy', 'ilp', 'mdh']
// the world languages that carry their own interface in the app (ready-ui and the complete static packs)
const READY_DIR = 'web/src/anylang/ready-ui'
const READY = fs.readdirSync(path.join(ROOT, READY_DIR)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
const WORLD_WITH_UI = [...new Set([...READY, ...STATIC_UI_COMPLETE])]
const worldPack = (code: string): Pack =>
  JSON.parse(read(READY.includes(code) ? `${READY_DIR}/${code}.json` : `scripts/anylang/ui-human-1.3.1/${code}.json`)) as Pack

/** Every served interface language with the strings it reads now (its module, its pack, or its world pack). */
function served(): Map<string, PendingStrings> {
  const out = new Map<string, PendingStrings>()
  for (const l of BASE_LANGS) out.set(l, PENDING_TR[l])
  for (const l of PACK_LANGS) {
    const f = path.join(ROOT, 'web/src/i18n/packs', `${l}.json`)
    if (fs.existsSync(f)) registerPack(l, JSON.parse(fs.readFileSync(f, 'utf8')) as Pack)
    out.set(l, PENDING_TR[l])
  }
  for (const l of WORLD_WITH_UI) {
    registerPack(l, worldPack(l))
    setOverlay(l)
    out.set(l, { ...PENDING_TR.en })
    setOverlay(null)
  }
  return out
}
afterAll(() => setOverlay(null))

describe('the note shows only where the Arabic stands in', () => {
  it('a hadith’s explanation and benefits: outside Arabic, Arabic shown, the «معناه» file answered, no row for the part', () => {
    expect(hadithStandsIn({ content: 'ur', arabicShown: true, resolved: true, translated: false })).toBe(true)
    // the translation exists (HadeethEnc's row in the language: the Arabic is not shown; or our reviewed «معناه»)
    expect(hadithStandsIn({ content: 'ur', arabicShown: false, resolved: true, translated: false })).toBe(false)
    expect(hadithStandsIn({ content: 'ur', arabicShown: true, resolved: true, translated: true })).toBe(false)
    // before the file answered: nothing (no flicker)
    expect(hadithStandsIn({ content: 'ur', arabicShown: true, resolved: false, translated: false })).toBe(false)
    // Arabic: never
    expect(hadithStandsIn({ content: 'ar', arabicShown: true, resolved: true, translated: false })).toBe(false)
  })
  it('the tafsir: outside Arabic, every source answered, nothing in the tafsir’s place, no world language that asks', () => {
    expect(tafsirStandsIn({ lang: 'fr', resolved: true, shown: 0, paidWorld: false })).toBe(true)
    expect(tafsirStandsIn({ lang: 'fr', resolved: true, shown: 1, paidWorld: false })).toBe(false)
    expect(tafsirStandsIn({ lang: 'fr', resolved: false, shown: 0, paidWorld: false })).toBe(false)
    expect(tafsirStandsIn({ lang: 'en', resolved: true, shown: 0, paidWorld: true })).toBe(false)
    expect(tafsirStandsIn({ lang: 'ar', resolved: true, shown: 0, paidWorld: false })).toBe(false)
  })
  it('the Names’ explanation: a scholar’s words or a plain sentence of the part without its translation, once the file is known', () => {
    const kinds = ['quote', 'simple', 'ayah']
    expect(namesPartStandsIn({ lang: 'de', ready: true, paidWorld: false, kinds, translated: (i) => i !== 1 })).toBe(true)
    // all translated (the reference items need none)
    expect(namesPartStandsIn({ lang: 'de', ready: true, paidWorld: false, kinds, translated: (i) => i < 2 })).toBe(false)
    expect(namesPartStandsIn({ lang: 'de', ready: false, paidWorld: false, kinds, translated: () => false })).toBe(false)
    expect(namesPartStandsIn({ lang: 'de', ready: true, paidWorld: true, kinds, translated: () => false })).toBe(false)
    expect(namesPartStandsIn({ lang: 'ar', ready: true, paidWorld: false, kinds, translated: () => false })).toBe(false)
  })
  it('each place shows it behind its own condition, above the Arabic', () => {
    const hp = read('web/src/v2/hadith/HadithPage.tsx')
    expect(hp).toMatch(/\{pendingSharh && <PendingTranslation type="hadith-sharh" id=\{ar\.id\} text=\{ex\.explanation \?\? undefined\} \/>\}\s*\{ex\.explanation && \(/)
    expect(hp).toMatch(/\{pendingBenefits && <PendingTranslation type="hadith-benefits" id=\{ar\.id\} text=\{ex\.hints\.join\('\\n'\)\} \/>\}\s*<ol className="hd-hints"/)
    expect(hp).toMatch(/translated: !!m2Sharh/)
    expect(hp).toMatch(/translated: !!m2Benefits/)
    const ay = read('web/src/quran/AyahSheet.tsx')
    expect(ay).toMatch(/\{lang !== 'ar' && <TafsirPending id=\{id\} meaning=\{p\?\.meaning\} text=\{muyassar\.text\} \/>\}\s*<TafsirBody key=\{`\$\{id\}-m`\}/)
    expect(read('web/src/components/Cards.tsx')).toMatch(/\{q\.kind === 'ayah' && lang !== 'ar' && <TafsirPending id=\{q\.id\} text=\{q\.tafsirExcerpt\} \/>\}\s*\{q\.kind === 'ayah' && <TafsirBox/)
    // the tafsir's answer is ReviewedBox's own: the same hook decides both
    expect(read('web/src/v2/pending/TafsirPending.tsx')).toMatch(/useTafsirPlace\(id, meaning\)/)
    expect(read('web/src/trust/ReviewedBox.tsx')).toMatch(/useTafsirPlace\(id, meaning\)/)
    expect(read('web/src/v2/daily/names/NameCard.tsx')).toMatch(/\{pending && <PendingTranslation type="names-sharh" id=\{`\$\{n\}\.\$\{part\}`\} askRef=\{name\} text=\{untranslatedText\(items, \(i\) => !!tr\(i\)\)\} \/>\}\s*\{items\.map/)
  })
})

describe('never on an ayah or a hadith’s own words (add242 §2.5, add243 §5.4)', () => {
  it('the row knows four types only, every one an explanation', () => {
    expect([...PENDING_TYPES]).toEqual(['tafsir', 'hadith-sharh', 'hadith-benefits', 'names-sharh'])
    const model = read('web/src/v2/pending/pending-model.ts')
    expect(/export type PendingType = ([^\n]+)/.exec(model)?.[1]).toBe("'tafsir' | 'hadith-sharh' | 'hadith-benefits' | 'names-sharh'")
  })
  it('it is drawn in five places only, each inside an explanation’s own part', () => {
    const walk = (d: string): string[] =>
      fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx$/.test(e.name) ? [`${d}/${e.name}`] : []))
    const users = walk('web/src').filter((f) => !f.startsWith('web/src/v2/pending/') && /<(PendingTranslation|TafsirPending)\b/.test(read(f)))
    expect(users.sort()).toEqual(['web/src/components/Cards.tsx', 'web/src/quran/AyahSheet.tsx', 'web/src/v2/daily/names/NameCard.tsx', 'web/src/v2/hadith/HadithPage.tsx'])
    // the hadith page: only inside «الشرح» (hd-sharh), never in the hadith's own part (hd-text)
    const hp = read('web/src/v2/hadith/HadithPage.tsx')
    const textPart = hp.indexOf('<Part id="hd-text"')
    const sharhPart = hp.indexOf('<Part id="hd-sharh"')
    const uses = [...hp.matchAll(/<PendingTranslation\b/g)].map((m) => m.index!)
    expect(uses.length).toBe(2)
    for (const at of uses) expect(at > sharhPart && sharhPart > textPart, 'inside hd-sharh').toBe(true)
    // the ayah panel: inside al-Muyassar's box of the tafsir section, after the ayah's frame
    const ay = read('web/src/quran/AyahSheet.tsx')
    const tp = ay.indexOf('<TafsirPending')
    expect(tp).toBeGreaterThan(ay.indexOf('<section className="rd-section tafsir"'))
    expect(ay.lastIndexOf('<div id="muyassar-h">', tp)).toBeGreaterThan(ay.indexOf('<section className="rd-section tafsir"'))
    // the answers: before the tafsir box of an ayah, not in the quote's text
    const cards = read('web/src/components/Cards.tsx')
    expect(cards.match(/<TafsirPending\b/g)?.length).toBe(1)
    // the Names: inside a part of the quoted readings
    const nc = read('web/src/v2/daily/names/NameCard.tsx')
    const np = nc.indexOf('<PendingTranslation')
    expect(nc.lastIndexOf('function QuotedPart(', np)).toBeGreaterThan(nc.lastIndexOf('\nfunction ', np) - 1)
    expect(nc.match(/<PendingTranslation\b/g)?.length).toBe(1)
  })
  it('the instant-translation slot is handed the explanation’s text and its type, nothing else', () => {
    const c = read('web/src/v2/pending/PendingTranslation.tsx')
    expect(c).toMatch(/\{Instant && text \? <Instant type=\{type\} id=\{id\} text=\{text\} lang=\{lang\} content=\{content\} \/> : null\}/)
    expect(read('web/src/v2/pending/instant-slot.ts')).toMatch(/export function registerInstantSlot\(c: ComponentType<InstantSlotProps> \| null\)/)
  })
})

describe('«غير واضح؟» drafts the question in «اسأل»', () => {
  it('the question names what is not understood, by type and reference, in the interface language', () => {
    expect(askDraft(PENDING_TR.en, 'tafsir', '2:255')).toBe('What does the tafsir of ayah 2:255 mean?')
    expect(askDraft(PENDING_TR.en, 'hadith-sharh', '3013')).toBe('What does the explanation of hadith number 3013 mean?')
    expect(askDraft(PENDING_TR.en, 'hadith-benefits', '3013')).toBe('What are the benefits of hadith number 3013?')
    expect(askDraft(PENDING_TR.en, 'names-sharh', 'الرحمن')).toBe('What does the name of Allah الرحمن mean?')
    expect(askDraft(PENDING_TR.ar, 'tafsir', '2:255')).toBe('ما معنى تفسير الآية 2:255؟')
    for (const k of DRAFTS) for (const l of ['ar', 'en'] as const) expect(PENDING_TR[l][k].match(/\{\w+\}/g), `${l} ${k}`).toEqual(['{ref}'])
  })
  it('through the app’s own draft event: the text goes into the box, the reader sends it (no question asked by itself)', () => {
    expect(read('web/src/App.tsx')).toContain(`window.addEventListener('${ASK_DRAFT_EVENT}', ask)`)
    expect(read('web/src/v2/pending/PendingTranslation.tsx')).toMatch(/new CustomEvent\(ASK_DRAFT_EVENT, \{ detail: \{ text: askDraft\(s, type, askRef \?\? id\) \} \}\)/)
  })
})

describe('the mail link', () => {
  const cases: [PendingType, string, string][] = [
    ['tafsir', ayahRef('quran:2:255'), '2:255'],
    ['hadith-sharh', '3013', '3013'],
    ['hadith-benefits', '65060', '65060'],
    ['names-sharh', '12.deep', '12.deep'],
  ]
  for (const [type, id, shown] of cases)
    it(`${type}: the support address, the subject with the language, the type and the id, the body’s line, encoded`, () => {
      const body = PENDING_TR.fr.mailBody
      const href = mailtoHref('fr', type, id, body)
      expect(href.startsWith(`mailto:${SUPPORT_EMAIL}?subject=`)).toBe(true)
      expect(href).not.toMatch(/[\s+]/)
      const u = new URL(href)
      expect(u.protocol).toBe('mailto:')
      expect(u.pathname).toBe(SUPPORT_EMAIL)
      const q = Object.fromEntries(u.search.slice(1).split('&').map((kv) => kv.split('=').map(decodeURIComponent)))
      expect(Object.keys(q)).toEqual(['subject', 'body'])
      expect(q.subject).toBe(mailSubject('fr', type, id))
      expect(q.subject).toBe(`Muslim · fr · ${type} · ${shown}`)
      expect(q.body).toBe(`${body}\n\n`)
    })
  it('the body’s line is the interface language’s, Arabic only in the Arabic interface', () => {
    const ar = decodeURIComponent(mailtoHref('ar', 'tafsir', '1:1', PENDING_TR.ar.mailBody).split('body=')[1])
    expect(ar).toMatch(ARABIC_LETTERS)
    const en = decodeURIComponent(mailtoHref('ur', 'tafsir', '1:1', PENDING_TR.en.mailBody).split('body=')[1])
    expect(en).not.toMatch(ARABIC_LETTERS)
  })
  it('nothing is sent by the app: no fetch, no API call, only the link and the clipboard', () => {
    for (const f of ['web/src/v2/pending/PendingTranslation.tsx', 'web/src/v2/pending/pending-model.ts', 'web/src/v2/pending/TafsirPending.tsx']) {
      const src = read(f)
      expect(src, f).not.toMatch(/\bfetch\(|api\/base|sendBeacon|XMLHttpRequest/)
    }
    const c = read('web/src/v2/pending/PendingTranslation.tsx')
    expect(c).toMatch(/AppLauncher\.openUrl\(\{ url: href \}\)/)
    expect(c).toMatch(/navigator\.clipboard\.writeText\(SUPPORT_EMAIL\)/)
  })
})

describe('the strings in each served interface language', () => {
  const strings = served()

  it('Arabic and English are written; the subject never carries Arabic letters', () => {
    expect(PENDING_TR.ar.unclear).toBe('غير واضح؟')
    expect(PENDING_TR.ar.mail).toBe('راسلنا')
    expect(PENDING_TR.ar.note).toBe('ترجمة هذا النص إلى لغتك قيد التنفيذ')
    expect(PENDING_TR.ar.copied).toBe('نُسخ البريد')
    for (const k of KEYS) expect(PENDING_TR.en[k], k).not.toMatch(ARABIC_LETTERS)
    expect(mailSubject('ar', 'tafsir', '1:1')).not.toMatch(ARABIC_LETTERS)
  })

  it('no Arabic text in a non-Arabic interface (the button, the note, the mail’s line, the copied line)', () => {
    for (const [l, s] of strings) {
      if (l === 'ar') continue
      for (const k of KEYS) {
        expect(s[k], `${l} ${k}`).not.toBe(PENDING_TR.ar[k])
        if (!ARABIC_SCRIPT.has(l)) expect(s[k], `${l} ${k}`).not.toMatch(ARABIC_LETTERS)
        expect(s[k].trim(), `${l} ${k}`).not.toBe('')
      }
    }
  })

  it('the nine whose interface is still English read English, like the rest of it', () => {
    for (const l of ENGLISH_NINE) {
      expect(isEnglishUi(l), l).toBe(true)
      // 1.4.0: the eight with a partial draft pack (draft-mt) leave English's frame, the pack having no such line; nqo stays English
      if (hasStaticUi(l)) expect(activateWorld(l), l).not.toBeNull()
      else expect(activateWorld(l), l).toBeNull()
      expect(PENDING_TR.en.unclear, l).toBe('Not clear?')
      expect(PENDING_TR.en.mail, l).toBe('Write to us')
    }
    activateWorld(null)
  })

  // The languages whose button still reads English's text (pending translation, add241 §1.3).
  const missing = () => [...strings].filter(([l, s]) => l !== 'en' && (s.unclear === PENDING_TR.en.unclear || s.mail === PENDING_TR.en.mail)).map(([l]) => l).sort()
  it('the languages still to translate are exactly ADD241_PENDING (remove a language once its strings are in)', () => {
    const m = missing()
    if (m.length) console.info(`add241: the button still in English in ${m.length} interface languages: ${m.join(' ')}`)
    expect(m).toEqual([...ADD241_PENDING].sort())
  })
  // Strict: every served language has its own button text (ff too, by add-on 0072-add245 §1.2); the nine English-interface
  // languages are not served with their own interface, so they are not in the list.
  it.runIf(process.env.ADD241_STRICT === '1')('strict (ADD241_STRICT=1): every served language has its own button text', () => {
    expect(missing(), `still pending; their files: relay/w1/0072-review-queue/add241-strings.json`).toEqual([])
  })
  it('a language whose button is translated has every key translated (and the same placeholders: {ref} in the drafts only)', () => {
    for (const [l, s] of strings) {
      if (l === 'en' || l === 'ar' || ADD241_PENDING.includes(l)) continue
      for (const k of KEYS) expect(s[k], `${l} ${k}`).not.toBe(PENDING_TR.en[k])
      for (const k of KEYS) expect(s[k].match(/\{\w+\}/g) ?? [], `${l} ${k}`).toEqual(DRAFTS.includes(k) ? ['{ref}'] : [])
    }
  })
})

describe('touch target, contrast, screen reader, keyboard, right to left', () => {
  const css = read('web/src/v2/pending/pending.css')
  const block = (sel: string) => new RegExp(`(^|\\n)${sel.replace('.', '\\.')} \\{([^}]*)\\}`).exec(css)?.[2] ?? ''
  it('every target of the row is 44 px or more both ways (the text link too, by its padding)', () => {
    expect(MIN_TARGET_PX).toBeGreaterThanOrEqual(44)
    for (const sel of ['.pt-instant', '.pt-unclear', '.pt-mail']) {
      const b = block(sel)
      expect(Number(/min-height: (\d+)px/.exec(b)?.[1]), sel).toBeGreaterThanOrEqual(MIN_TARGET_PX)
      expect(Number(/min-width: (\d+)px/.exec(b)?.[1]), sel).toBeGreaterThanOrEqual(MIN_TARGET_PX)
    }
  })
  it('AA contrast for the note and the button (tokens.css), and no alarm colour', () => {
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
    expect(block('.pt-note')).toMatch(/color: var\(--muted\)/)
    expect(block('.pt-unclear')).toMatch(/color: var\(--text\)/)
    expect(block('.pt-mail')).toMatch(/color: var\(--gold-dark\)/)
    for (const bg of ['bg', 'card', 'soft-box']) {
      expect(ratio(tok('gold-dark'), tok(bg)), `gold-dark on ${bg}`).toBeGreaterThanOrEqual(4.5)
      expect(ratio(tok('muted'), tok(bg)), `muted on ${bg}`).toBeGreaterThanOrEqual(4.5)
      expect(ratio(tok('text'), tok(bg)), `text on ${bg}`).toBeGreaterThanOrEqual(4.5)
    }
    expect(css).not.toMatch(/--red|#c0392b|#d32f2f|var\(--danger|var\(--warn/)
    // logical properties only: right to left lays the button out by itself
    expect(css).not.toMatch(/(padding|margin)-(left|right)|text-align: (left|right)/)
  })
  it('a link (keyboard reachable) named for a screen reader by its visible words first; the note is a note; the copied line a status', () => {
    const c = read('web/src/v2/pending/PendingTranslation.tsx')
    expect(c).toMatch(/<button type="button" className="pt-unclear" onClick=\{onUnclear\} aria-label=\{s\.unclearLabel\}/)
    expect(c).toMatch(/<a className="pt-mail" href=\{href\} onClick=\{onMail\} aria-label=\{s\.mailLabel\}/)
    expect(c).toMatch(/<p className="pt-note" role="note">/)
    expect(c).toMatch(/<p className="pt-toast" role="status">/)
    expect(css).toMatch(/\.pt-instant:focus-visible,\n\.pt-unclear:focus-visible,\n\.pt-mail:focus-visible \{[^}]*outline: 2px solid/)
    // WCAG 2.5.3: the name starts with the words shown
    for (const [l, s] of served()) {
      expect(s.unclearLabel.startsWith(s.unclear), l).toBe(true)
      expect(s.mailLabel.startsWith(s.mail), l).toBe(true)
    }
    // the strings by the interface language (lang), the subject by the language of the missing text (content)
    expect(c).toMatch(/PENDING_TR\[lang\]/)
    expect(c).toMatch(/mailtoHref\(content, type, id, s\.mailBody\)/)
    // the address in its own left-to-right element: no Latin inside the interface's own words
    expect(c).toMatch(/<bdi dir="ltr" lang="en">\s*\{SUPPORT_EMAIL\}/)
  })
})
