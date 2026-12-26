// «من أقوال السلف» (reply 0072 item 11; add-on 0072-add4): data/salaf-daily.json and the home card's model
// (web/src/v2/daily/salaf). The rotation: one card a day for everyone by the Riyadh date, (days since 2026-01-01) mod
// the count (26, then 38 with the 12 of batch 1 of B7 that stand after decision 41, then 49: the 13 of batch 2 that passed the Opus review of decisions 50 and 51, less cards 34 and 45 withdrawn by decision 51), in the pre-set order; no two consecutive days share a sayer or a topic, the wrap included (§5 ب). The fields the
// card needs, each text as reviewed (relay/w1/0072-salaf/samples.json, read when present), and the card in the Arabic
// interface only (§5 أ).
import fs from 'node:fs'
import path from 'node:path'
import { CARD_IDS } from '../../web/src/v2/home/yourday/model'
import { describe, expect, it } from 'vitest'
import data from '../../data/salaf-daily.json'
import { SALAF_CARDS, salafAttribution, salafIndex, salafOfDay, salafParts, salafSaidBy, salafShown, salafSource, salafVolPage } from '../../web/src/v2/daily/salaf/salaf-model'

const ROOT = path.resolve(import.meta.dirname, '../..')
const SAMPLES = '/Users/talal/i-muslim/relay/w1/0072-salaf/samples.json'
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']
/** Noon in Riyadh on the epoch day plus `d` days. */
const noon = (d: number) => Date.parse('2026-01-01T09:00:00Z') + d * 86_400_000

describe('«من أقوال السلف»: the data (add-on 0072-add4)', () => {
  it('49 cards (25 of the first 26 + 11 of batch 1 + 13 of batch 2 of B7, decisions 33, 41, 50 and 51), the epoch 2026-01-01, Arabic only, and an _about with the source and the decision', () => {
    expect(data.count).toBe(49)
    expect(SALAF_CARDS).toHaveLength(49)
    expect(data.epoch).toBe('2026-01-01')
    expect(data.show_when_interface_lang).toBe('ar')
    expect(data._about).toContain('0072-add4')
    expect(data._about).toContain('shamela.ws')
  })

  it('every card has the fields the card needs, a Shamela page link, and a short text', () => {
    const ns = new Set<number>()
    SALAF_CARDS.forEach((c, i) => {
      expect(c.day, `card ${c.n}`).toBe(i)
      expect(ns.has(c.n)).toBe(false)
      ns.add(c.n)
      expect(['qala', 'yurwa']).toContain(c.attribution)
      for (const k of ['topic', 'text', 'sayer', 'book', 'book_title', 'author', 'author_by', 'vol_page', 'url'] as const) expect(c[k].trim(), `${c.n}.${k}`).not.toBe('')
      expect(c.url, `${c.n}`).toMatch(/^https:\/\/shamela\.ws\/book\/\d+\/\d+#p\d+$/)
      expect(c.vol_page, `${c.n}`).toMatch(/^(ج\d+ - )?ص\d+$/)
      // The topic short (§2: two words, and the review's own «التحذير من العُجب»), the text short (one to three
      // lines; §5 د).
      expect(c.topic.split(/\s+/).length, `${c.n}`).toBeLessThanOrEqual(c.topic === 'التحذير من العُجب' ? 3 : 2)
      expect(c.text.length, `${c.n}`).toBeLessThanOrEqual(160)
      // Without the edition's diacritics (§5 ج): only the app's own logged marks («المَلِك» 13, «يُعجَب» 36) carry a vowel.
      const own = ((c as { app_diacritics?: { as: string }[] }).app_diacritics ?? []).map((d) => d.as)
      const marks = own.reduce((t, w) => t.split(w).join(''), c.text).match(/[ً-ْ]/g)
      expect(marks, `${c.n}`).toBeNull()
    })
    // The topics and attributions the review set (§1, §2).
    const by = (n: number) => SALAF_CARDS.find((c) => c.n === n)!
    // The six whose chains were not established («يُروى… ولا يثبت», 0072-add155 §4.2) were replaced by sayings with
    // established chains on the same topic and day (0072-add157 §5.1): none is shown, each kept in `replaced`.
    expect(SALAF_CARDS.filter((c) => c.attribution === 'yurwa')).toHaveLength(0)
    const replaced = (data as unknown as { replaced: { n: number; day: number; topic: string; replaced_by: number }[] }).replaced
    expect(replaced.map((r) => r.n).sort((a, b) => a - b)).toEqual([1, 2, 3, 5, 19, 22])
    // card 34 (the replacement of 3) was withdrawn by decision 51, and the days after it moved up one, the order kept
    const gone = (r: object) => 'replacement_withdrawn' in r
    const shift = (day: number) => replaced.filter((r) => gone(r) && r.day < day).length
    for (const r of replaced) {
      if (gone(r)) {
        expect(SALAF_CARDS.some((c) => c.n === r.replaced_by), `${r.n}`).toBe(false)
        continue
      }
      const c = by(r.replaced_by)
      expect([c.day, c.topic], `${r.n}`).toEqual([r.day - shift(r.day), r.topic])
    }
    expect(by(10).topic).toBe('حفظ اللسان')
    expect(by(17).topic).toBe('معرفة الله')
    expect(by(18).topic).toBe('العمل بالعلم')
    expect(by(36).topic).toBe('التحذير من العُجب')
    expect(by(30).topic).toBe('العمل بالعلم')
    expect(by(25).sayer).toBe('مطرف بن عبد الله')
    expect(by(13).text).toBe('ما دمت في صلاة فأنت تقرع باب المَلِك ومن يقرع باب المَلِك يفتح له')
    expect(by(12).text).toContain('والأناة')
    // Removed by the review (§4): 4, 7, 9, 16, 27; 31 replaces 9.
    for (const n of [4, 7, 9, 16, 27]) expect(SALAF_CARDS.some((c) => c.n === n), `${n}`).toBe(false)
    // Withdrawn by decision 41 (the Opus review of batch 1): their wording is reported as a hadith of the Prophet ﷺ, or
    // spoken inside a marfu report (relay/w1/0072-review-queue/salaf365-1.3/review1-opus.json).
    for (const n of [40, 42, 49, 51]) expect(SALAF_CARDS.some((c) => c.n === n), `${n}`).toBe(false)
    // Withdrawn by decision 51: a narrator in the third tier of Ibn Hajar's «تعريف أهل التقديس» narrates with «عن» or
    // «أنّ» and no hearing is stated (34: Abu Ishaq al-Sabi'i; 45: Qatada)
    for (const n of [34, 45]) expect(SALAF_CARDS.some((c) => c.n === n), `${n}`).toBe(false)
    expect(by(31).text).toBe('يسير الدنيا يشغل عن كثير الآخرة')
  })

  it('one author per book, in the names Talal gave (add-on 0072-add7 §3.4)', () => {
    const AUTHORS: Record<number, [string, string]> = {
      8494: ['الإمام أحمد بن حنبل', 'للإمام أحمد بن حنبل'],
      10495: ['أبو نعيم الأصبهاني', 'لأبي نعيم الأصبهاني'],
      12031: ['ابن الجوزي', 'لابن الجوزي'],
      10906: ['الذهبي', 'للذهبي'],
      11363: ['ابن رجب الحنبلي', 'لابن رجب الحنبلي'],
      // batch 2 (add-on 0072-add166 §3): Ibn al-Mubarak's al-Zuhd, and Ibn Abi Shayba's al-Musannaf in its two editions
      13028: ['عبد الله بن المبارك', 'لعبد الله بن المبارك'],
      333: ['ابن أبي شيبة', 'لابن أبي شيبة'],
      9944: ['ابن أبي شيبة', 'لابن أبي شيبة'],
    }
    for (const c of data.cards) expect([c.author, c.author_by], `${c.n}`).toEqual(AUTHORS[c.book_id])
    expect(new Set(data.cards.map((c) => c.book_id)).size).toBe(8) // the five, Ibn al-Mubarak, and al-Musannaf in its two editions
  })

  it('the gloss of card 23 apart, and the parts joined are the text exactly', () => {
    for (const c of SALAF_CARDS) expect(salafParts(c).map((p) => p.text).join(''), `${c.n}`).toBe(c.text)
    const c23 = SALAF_CARDS.find((c) => c.n === 23)!
    expect(salafParts(c23).filter((p) => p.gloss).map((p) => p.text)).toEqual(['-يعني: كتبه-'])
    expect(SALAF_CARDS.filter((c) => c.gloss).map((c) => c.n)).toEqual([23])
  })

  it('no raw page and no edition text in the repository: only the shown text, no `text` with diacritics', () => {
    const raw = fs.readFileSync(path.join(ROOT, 'data/salaf-daily.json'), 'utf8')
    expect(raw).not.toMatch(/<html|<div|page_file|live_file|chapter_on_page/)
    // the new cards' chain proofs (narrators' grades quoted from «تقريب التهذيب») make it longer, still no page
    expect(raw.length).toBeLessThan(120_000)
  })

  it('every shown text is samples.json\'s display_text, letter for letter (when the relay file is present)', (ctx) => {
    if (!fs.existsSync(SAMPLES)) ctx.skip()
    const s = JSON.parse(fs.readFileSync(SAMPLES, 'utf8')) as {
      rotation: { epoch: string; count: number }
      samples: { n: number; display_text: string; gloss_display?: string; attribution: string; topic: string; sayer_display: string; url: string; vol_page: string; rotation_day: number; book: string }[]
    }
    expect(s.rotation.epoch).toBe(data.epoch)
    expect(s.samples.length).toBeLessThanOrEqual(SALAF_CARDS.length) // the 26 of the first collection; batch 1 (B7) is checked by salaf-batch.mjs
    const replaced = new Set((data as unknown as { replaced: { n: number }[] }).replaced.map((r) => r.n))
    const withdrawnDays = (data as unknown as { replaced: { day: number; replacement_withdrawn?: unknown }[] }).replaced.filter((r) => r.replacement_withdrawn).map((r) => r.day)
    for (const x of s.samples) {
      // the six replaced by 0072-add157 §5.1 are in `replaced`, no longer in the cards
      if (replaced.has(x.n)) continue
      const c = SALAF_CARDS.find((y) => y.n === x.n)!
      expect(c, `${x.n}`).toBeTruthy()
      expect(c.text, `${x.n}`).toBe(x.display_text)
      expect(c.gloss, `${x.n}`).toBe(x.gloss_display)
      // the order of the first collection is kept; a card withdrawn before (34, decision 51) moves the later days up one
      expect(c.day, `${x.n}`).toBe(x.rotation_day - withdrawnDays.filter((d) => d < x.rotation_day).length)
      expect([c.attribution, c.topic, c.sayer, c.url, c.vol_page, c.book], `${x.n}`).toEqual([x.attribution, x.topic, x.sayer_display, x.url, x.vol_page, x.book])
    }
  })
})

describe('«من أقوال السلف»: the rotation (§5 ب)', () => {
  it('day 0 is 2026-01-01 in Riyadh, then one card a day, and the 50th day wraps to the first', () => {
    expect(salafIndex(noon(0))).toBe(0)
    expect(salafOfDay(noon(0))!.n).toBe(32)
    for (let d = 0; d < 49; d++) expect(salafIndex(noon(d))).toBe(d)
    expect(salafIndex(noon(49))).toBe(0)
    expect(salafIndex(noon(50))).toBe(1)
    // Before the epoch: never negative.
    expect(salafIndex(noon(-1))).toBe(48)
    // The Riyadh date: 23:30 on 31 December in Riyadh is still the day before; 00:30 on 1 January is day 0.
    expect(salafIndex(Date.parse('2025-12-31T20:30:00Z'))).toBe(48)
    expect(salafIndex(Date.parse('2025-12-31T21:30:00Z'))).toBe(0)
    // 24 October 2026 is day 296, 296 mod 49 = 2, card 35 (Ibn 'Umar, «اغتنام العمر»).
    expect(salafOfDay(Date.parse('2026-10-24T09:00:00Z'))!.n).toBe(35)
  })

  it('no two consecutive days share a sayer or a topic, across a whole year and the wrap', () => {
    const n = SALAF_CARDS.length
    for (let i = 0; i < n; i++) {
      const a = SALAF_CARDS[i]
      const b = SALAF_CARDS[(i + 1) % n]
      expect(a.sayer, `day ${i}`).not.toBe(b.sayer)
      expect(a.topic, `day ${i}`).not.toBe(b.topic)
    }
    for (let d = 0; d < 366; d++) {
      const a = salafOfDay(noon(d))!
      const b = salafOfDay(noon(d + 1))!
      expect([a.sayer, a.topic], `day ${d}`).not.toEqual([b.sayer, b.topic])
      expect(a.sayer).not.toBe(b.sayer)
      expect(a.topic).not.toBe(b.topic)
    }
  })
})

describe('«من أقوال السلف»: the card', () => {
  it('shown in the Arabic interface, and in each language whose method 2 rows are reviewed (add-on 0072-add163 §ب)', () => {
    expect(salafShown('ar')).toBe(true)
    for (const l of LANGS.filter((x) => x !== 'ar')) expect(salafShown(l), l).toBe(false)
    const src = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/salaf/SalafCard.tsx'), 'utf8')
    // the Arabic card as it was; another language's only with its reviewed rows (data/method2/web/index.json)
    // and in a world language (add-on 0072-add179 §1): its support language's card, or English's, so it never vanishes
    expect(src).toContain("const trLang = lang !== 'ar' && SALAF_LANGS.has(content) ? content : world && SALAF_LANGS.has('en') ? 'en' : null")
    expect(src).toContain('if (!card || !(salafShown(lang) || inLang)) return null')
    // On the home page under «يومك»: a card of «يومك» since add-on 0072-add161 §2. Its default place since add-on
    // 0072-add220 §2: the last of the day's texts, after «اسم الله لليوم» → «الحديث القدسي لليوم» → «آية اليوم» →
    // «حديث اليوم», and right before «أذكار».
    const slots = fs.readFileSync(path.join(ROOT, 'web/src/v2/home/yourday/YourDay.tsx'), 'utf8')
    expect(slots.indexOf('<SalafCard />')).toBeGreaterThan(slots.indexOf('<NameOfDay />'))
    const ids = CARD_IDS as readonly string[]
    const day = ['name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif'].map((id) => ids.indexOf(id))
    expect(day.every((at, k) => at >= 0 && (k === 0 || at === day[k - 1] + 1)), String(ids)).toBe(true)
  })

  it('«قال فلان» or «يُروى عن فلان», «الكتاب» with its volume and page, and the link opening outside', () => {
    const by = (n: number) => SALAF_CARDS.find((c) => c.n === n)!
    expect(salafAttribution({ ...by(32), attribution: 'yurwa', sayer: 'عمر بن الخطاب' })).toBe('يُروى عن عمر بن الخطاب، ولا يثبت')
    expect(salafAttribution(by(32))).toBe('قال عوف بن مالك')
    expect(salafAttribution(by(8))).toBe('قال طلق بن حبيب')
    // on the page of the sayings and in its list a Companion's name has what is said after it (the council's sharia critic, 25 December
    // 2026): these four alone among the list's sayers; the cards, the share image and the widget say salafAttribution's
    const said = [...new Set(SALAF_CARDS.map(salafSaidBy))].filter((x) => x.includes('رضي الله'))
    expect(said.sort()).toEqual(['قال أبو بكر الصديق رضي الله عنه', 'قال عبد الله بن عمر رضي الله عنهما', 'قال عبد الله بن مسعود رضي الله عنه', 'قال عوف بن مالك رضي الله عنه'].sort())
    for (const c of SALAF_CARDS) if (!salafSaidBy(c).includes('رضي الله')) expect(salafSaidBy(c)).toBe(salafAttribution(c))
    expect(salafSaidBy({ ...by(32), attribution: 'yurwa' })).toBe('يُروى عن عوف بن مالك رضي الله عنه، ولا يثبت')
    for (const f of ['web/src/theme/salaf/SalafInk.tsx', 'web/src/v2/polish/empty/SalafPremium.tsx']) expect(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).not.toContain('salafAttribution')
    for (const f of ['web/src/v2/daily/salaf/SalafCard.tsx', 'web/src/v2/daily/salaf/SalafShare.tsx', 'web/src/v2/cards/decks.ts']) expect(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).not.toContain('salafSaidBy')
    expect(salafVolPage(by(8))).toBe('ج3، ص65')
    expect(salafVolPage(by(32))).toBe('ص165')
    // The book with its author (add-on 0072-add7 §3.4), then the volume and page.
    expect(salafSource(by(32))).toBe('«الزهد» للإمام أحمد بن حنبل، ص165')
    expect(salafSource(by(35))).toBe('«حلية الأولياء» لأبي نعيم الأصبهاني، ج3، ص301')
    expect(salafSource(by(8))).toBe('«حلية الأولياء» لأبي نعيم الأصبهاني، ج3، ص65')
    expect(salafSource(by(13))).toBe('«صفة الصفوة» لابن الجوزي، ج1، ص156')
    expect(salafSource(by(23))).toBe('«سير أعلام النبلاء» للذهبي، ج10، ص29')
    expect(salafSource(by(25))).toBe('«لطائف المعارف» لابن رجب الحنبلي، ص206')
    const src = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/salaf/SalafCard.tsx'), 'utf8')
    expect(src).toContain('target="_blank" rel="noopener noreferrer"')
    // No model, no translation, no server: the card's words are the data's.
    expect(src).not.toMatch(/fetch\(|\bapi\b|translate|STRINGS\[/)
  })
})
