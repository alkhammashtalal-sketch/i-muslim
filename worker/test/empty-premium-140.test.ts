// The four empty screens in the premium design (relay/w1/topics/empty-screens-premium.md B9; web/src/v2/polish/empty),
// behind VITE_POLISH_EMPTY: what is pure in them.
//   1 «من أقوال السلف»: a path whose number is not in the list (or none) shows the day's saying and the list;
//   2 «رياض الصالحين»: the hadith cut into its chain, the Prophet's words, the takhrij and the notes, and never changed
//     (every hadith of the built book, where it is on this machine, and the samples in git); «متفق عليه» from `sahihayn`;
//     the root cause of the empty /today/riyad/1/1 (RiyadBook.tsx focusOn);
//   3 «اختبر حفظك»: a surah's pages;
//   4 «كلمات القرآن»: one phrase of the ayah, cut at its pause marks, letter for letter; no meaning anywhere;
//   the words in every language, and everything behind the switch.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SALAF_CARDS, salafOfDay } from '../../web/src/v2/daily/salaf/salaf-model'
import { salafPageOf, salafTopics, salafUnder } from '../../web/src/v2/polish/empty/salaf-premium'
import { riyadJoin, riyadParts, riyadPremiumView } from '../../web/src/v2/riyad/riyad-parts'
import type { RiyadArabic } from '../../web/src/v2/riyad/riyad-model'
import { suraPages } from '../../web/src/v2/polish/empty/self-test-pages'
import { bare, phraseFrom, WORDS_SAMPLE } from '../../web/src/v2/polish/empty/words-sample'
import { EMPTY_TEXT } from '../../web/src/v2/polish/empty/strings-empty'
import { PAGES } from '../../web/src/v2/reading/meta'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const has = (f: string) => fs.existsSync(P(f))
const read = (f: string) => fs.readFileSync(P(f), 'utf8')

describe('1 «من أقوال السلف»: the day’s saying and the list for any path', () => {
  const now = Date.parse('2026-12-13T09:00:00Z')
  const day = salafOfDay(now)!
  it('a number in the list: that saying, no fallback', () => {
    const s = salafPageOf('/today/salaf/32', now)
    expect(s.card?.n).toBe(32)
    expect(s.fallback).toBe(false)
    expect(s.share).toBe(false)
    expect(salafPageOf('/today/salaf/32/share', now).share).toBe(true)
  })
  it('a number not in the list, or none: the day’s saying (the fix: never a lone link)', () => {
    for (const p of ['/today/salaf/999', '/today/salaf/0', '/today/salaf', '/today/salaf/', '/today/salaf/999/share']) {
      const s = salafPageOf(p, now)
      expect(s.card, p).not.toBeNull()
      expect(s.card!.n, p).toBe(day.n)
      expect(s.fallback, p).toBe(true)
      expect(s.share, p).toBe(false)
    }
  })
  it('the topics by frequency, and the list under each, from the data as it is', () => {
    const t = salafTopics()
    expect(t.length).toBe(8)
    expect(t[0]).toBe('الإخلاص')
    expect(salafUnder(null).length).toBe(SALAF_CARDS.length)
    for (const x of t) expect(salafUnder(x).every((c) => c.topic === x)).toBe(true)
    expect(salafUnder('الإخلاص').length).toBe(SALAF_CARDS.filter((c) => c.topic === 'الإخلاص').length)
  })
})

describe('2 «رياض الصالحين»: the hadith in its parts, never changed', () => {
  const books: [string, RiyadArabic][] = [['samples', JSON.parse(read('data/samples/riyad-book/ar.json'))]]
  if (has('data/processed/riyad-book/riyad-book-ar.json')) books.push(['built', JSON.parse(read('data/processed/riyad-book/riyad-book-ar.json'))])
  for (const [what, b] of books)
    it(`${what}: every hadith joined back is its text letter for letter, the words between «((» and «))»`, () => {
      let cut = 0
      for (const h of Object.values(b.hadiths)) {
        const p = riyadParts(h.text)
        expect(riyadJoin(p), `hadith ${h.n}`).toBe(h.text)
        if (p.isnad || p.after) {
          cut++
          expect(p.matn.startsWith('((') && p.matn.endsWith('))'), `hadith ${h.n}`).toBe(true)
          expect(p.isnad.includes('((')).toBe(false)
          expect(p.after.includes('))')).toBe(false)
        }
      }
      expect(cut).toBeGreaterThan(0)
    })
  it('hadith 1: the chain, the words and an-Nawawi’s takhrij', () => {
    const h = books[0][1].hadiths['1']
    const p = riyadParts(h.text)
    // compared by their letters (the marks' order in the edition's text is its own)
    expect(bare(p.isnad).startsWith('وعن امير المؤمنين')).toBe(true)
    expect(bare(p.matn).startsWith('(( انما الاعمال بالنيات')).toBe(true)
    expect(bare(p.after).includes('متفق على صحته')).toBe(true)
    expect(h.sahihayn).toBe('both')
  })
  it('a text without the marks is its words alone', () => {
    expect(riyadParts('نص بلا علامات')).toEqual({ isnad: '', matn: 'نص بلا علامات', after: '', notes: [] })
    expect(riyadParts('أ\nب\nج').notes).toEqual(['ب', 'ج'])
  })
  it('«متفق عليه» comes from the sahihayn field alone, and the chain and takhrij are 1.9 at 16 px (≥ 14)', () => {
    const src = read('web/src/v2/polish/empty/RiyadHadithPremium.tsx')
    expect(src).toMatch(/h\.sahihayn === 'both' &&/)
    expect(src).not.toMatch(/includes\('متفق|test\(.*متفق/)
    const css = read('web/src/v2/polish/empty/premium-empty.css')
    const isnad = css.match(/\.pe-isnad \{([^}]*)\}/)![1]
    expect(isnad).toMatch(/line-height: 1\.9;/)
    const rem = Number(isnad.match(/font-size: ([\d.]+)rem/)![1])
    expect(rem * 16).toBeGreaterThanOrEqual(14)
  })
})

describe('2 the root cause of the empty /today/riyad/1/1: the page waits for the book with its banner, never empty', () => {
  it('a hadith path draws the waiting page while the book loads, the hadith once it is there', () => {
    expect(riyadPremiumView(1, 1, false, false)).toBe('wait')
    expect(riyadPremiumView(1, 1, true, true)).toBe('hadith')
  })
  it('anything else is the screen as it was: the chapter, the index, a number not in the book, a missing book', () => {
    expect(riyadPremiumView(1, null, false, false)).toBeNull()
    expect(riyadPremiumView(null, null, true, false)).toBeNull()
    expect(riyadPremiumView(1, 9999, true, false)).toBeNull()
  })
  it('RiyadBook draws it behind the switch, before the book is there (no wait on `ar`)', () => {
    const src = read('web/src/v2/riyad/RiyadBook.tsx')
    expect(src).toMatch(/riyadPremiumView\(bab, n, ready, !!one\)/)
    expect(read('web/src/v2/polish/empty/RiyadHadithPremium.tsx')).toMatch(/data-testid="riyad-wait"/)
  })
})

describe('3 «اختبر حفظك»: a surah’s pages', () => {
  it('from its first ayah’s page to its last’s', () => {
    expect(suraPages(1)).toEqual([1])
    expect(suraPages(2)[0]).toBe(2)
    expect(suraPages(2).at(-1)).toBe(49)
    expect(suraPages(114)).toEqual([604])
    expect(suraPages(0)).toEqual([])
    expect(suraPages(115)).toEqual([])
    expect(PAGES.length).toBe(604)
  })
})

describe('4 «كلمات القرآن»: one phrase of our ayah, no meaning of ours', () => {
  const rows = has('data/processed/quran.jsonl') ? read('data/processed/quran.jsonl') : read('data/samples/quran.sample.jsonl')
  const line = rows.split('\n').find((l) => l.includes(`"quran:${WORDS_SAMPLE.sura}:${WORDS_SAMPLE.aya}"`))
  it.skipIf(!line)('Ar-Ra’d 17: «فَأَمَّا الزَّبَدُ فَيَذْهَبُ جُفَاءً», as the text writes it, ending at the pause mark', () => {
    const text = (JSON.parse(line!) as { text: string }).text
    const w = phraseFrom(text, WORDS_SAMPLE.from)
    expect(w.map(bare)).toEqual(['فاما', 'الزبد', 'فيذهب', 'جفاء'])
    expect(text.includes(w.join(' '))).toBe(true)
  })
  it('the bare letters and the cut', () => {
    expect(bare('فَأَمَّا')).toBe('فاما')
    expect(phraseFrom('أَ بَ ۖ جَ', 'ب')).toEqual(['بَ'])
    expect(phraseFrom('نص', 'غير')).toEqual([])
  })
  it('no meaning written: the waiting page has no meaning text and the source switch stays off', () => {
    const src = read('web/src/v2/polish/empty/WordsEmpty.tsx')
    expect(src).not.toMatch(/meaning\s*:/)
    expect(read('web/src/v2/daily/flags.ts')).toMatch(/WORD_MEANINGS_SOURCE: 'off' \| 'on' = 'off'/)
  })
})

describe('motion (motion-premium.md): on the shared tokens, within §11 until Talal rules, a fade with less motion', () => {
  const css = read('web/src/v2/polish/empty/premium-empty.css')
  const motion = css.slice(css.indexOf('/* ── Motion'))
  it('every duration is a token, none written in ms', () => {
    expect(motion).not.toMatch(/\d+m?s[ ;]/)
    for (const m of motion.matchAll(/(?:animation|transition):[^;]*;/g)) if (!/: none;/.test(m[0])) expect(m[0], m[0]).toMatch(/var\(--motion-(fast|base|slow)\)/)
    const tokens = read('web/src/v2/motion/tokens.ts')
    const slow = Number(tokens.match(/slow: (\d+)/)![1])
    expect(slow).toBeLessThanOrEqual(Number(tokens.match(/MOTION_CAP = (\d+)/)![1]))
  })
  it('entrances fill backwards only: no transform left on the page once they end', () => {
    for (const m of motion.matchAll(/animation: pe-[a-z-]+ [^;]*;/g)) expect(m[0], m[0]).toMatch(/backwards|both;/)
    for (const m of motion.matchAll(/animation: pe-(in|rise|spring|fade) [^;]*;/g)) expect(m[0], m[0]).toMatch(/backwards;/)
  })
  it('with less motion every entrance is a fade, a press dims, the view transition is off', () => {
    const r = motion.slice(motion.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(r).toMatch(/animation: pe-fade/)
    expect(r).toMatch(/opacity: 0\.72/)
    expect(r).toMatch(/view-transition-name: none/)
  })
  it('the page comes forward from the left in a right-to-left language, back reversed; the banner shrinks over 58 px', async () => {
    const { slideFrom } = await import('../../web/src/v2/polish/empty/motion-empty')
    expect(slideFrom('fwd', true)).toBe(-24)
    expect(slideFrom('back', true)).toBe(24)
    expect(slideFrom('fwd', false)).toBe(24)
    expect(slideFrom('back', false)).toBe(-24)
    const head = read('web/src/v2/polish/header/painted-header.css')
    expect(head).toMatch(/height: calc\(var\(--ph-hb[^;]*- var\(--ph-hd, 0px\) \* var\(--ph-k, 0\)\)/)
    // from 1.875rem to 1.5rem with the header, each size times its own share for a word too long at the largest text
    // (--ph-f0, --ph-f1: 1 at the usual one; PaintedHeader.tsx fitTitle)
    const size = head.match(/font-size: calc\(1\.875rem \* var\(--ph-f0, 1\) \* \(1 - var\(--ph-k, 0\)\) \+ 1\.5rem \* var\(--ph-f1, 1\) \* var\(--ph-k, 0\)\)/)
    expect(size).toBeTruthy()
  })
})

describe('the words in every language, and the switch', () => {
  const keys = Object.keys(EMPTY_TEXT.ar)
  it('the ten have every key, no empty one, and «{a}», «{b}» where the Arabic has them', () => {
    for (const [l, t] of Object.entries(EMPTY_TEXT)) {
      expect(Object.keys(t), l).toEqual(keys)
      for (const k of keys) expect((t as Record<string, string>)[k].trim(), `${l}.${k}`).not.toBe('')
      expect(t.ofN, l).toMatch(/\{a\}/)
      expect(t.ofN, l).toMatch(/\{b\}/)
    }
  })
  it('the 22 packs carry the table whole', () => {
    for (const f of fs.readdirSync(P('web/src/i18n/packs'))) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${f}`)) as Record<string, Record<string, string>>
      const t = pack['web/src/v2/polish/empty/strings-empty.ts#EMPTY_TEXT']
      expect(t, f).toBeTruthy()
      expect(Object.keys(t), f).toEqual(keys)
    }
  })
  it('every entry into the premium screens is behind VITE_POLISH_EMPTY === "on", read where it is written', () => {
    const entries: [string, RegExp][] = [
      ['web/src/v2/daily/salaf/SalafPage.tsx', /polish\/empty\/SalafPremium/],
      ['web/src/v2/riyad/RiyadBook.tsx', /polish\/empty\/RiyadHadithPremium/],
      ['web/src/v2/wird/SelfTest.tsx', /polish\/empty\/SelfTestEmpty/],
      ['web/src/v2/daily/words/WordByWord.tsx', /polish\/empty\/WordsEmpty/],
    ]
    for (const [f, re] of entries) {
      const src = read(f)
      const line = src.split('\n').find((l) => re.test(l) && l.includes('lazy('))!
      expect(line, f).toMatch(/import\.meta\.env\.VITE_POLISH_EMPTY === 'on' \? lazy\(\(\) => import\(/)
      expect(src, f).not.toMatch(/^import .*polish\/empty/m)
    }
  })
})
