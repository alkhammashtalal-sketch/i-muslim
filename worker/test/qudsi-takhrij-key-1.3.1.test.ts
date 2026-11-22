// add236 §5 (1.3.1): al-Adawi's takhrij symbols in words only from a key the source itself gives. Shamela book 9230's
// introduction (the book's pages 3-5 = saved p1-p3) was read again on 22 Nov 2026: it names no key, so the key in
// worker/src/qudsi-takhrij.ts stays Talal's two examples, and no symbol is expanded from memory.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { TAKHRIJ_KEY as key } from '../src/qudsi-takhrij'
import { takhrijSaid } from '../src/qudsi-text'

const RAW = path.resolve(import.meta.dirname, '../../data/raw/shamela-qudsi')
const have = fs.existsSync(path.join(RAW, 'p3.html'))
const intro = (n: number) => {
  const t = fs.readFileSync(path.join(RAW, `p${n}.html`), 'utf8')
  const i = t.indexOf('nass margin-top-10')
  return t.slice(i, t.indexOf('<script', i)).replace(/<[^>]+>/g, ' ')
}

describe('takhrij key (add236 §5): none in the source, none invented', () => {
  it.skipIf(!have)('the introduction states no key of the symbols (saved raw pages, read 22 Nov)', () => {
    const text = [1, 2, 3].map(intro).join(' ')
    expect(text).toContain('الحمد لله')
    expect(text).not.toMatch(/رمز|الرموز|اختصار|المختصرات|اصطلاح/)
  })
  it('the key holds Talal\'s two examples alone and says why', () => {
    expect(key.said.map((s) => s.symbols.join('+'))).toEqual(['خ+م', 'خ'])
    expect(key.book_key).toMatch(/^none:/)
  })
  it('every other symbol stays as written, in any order, with no guessed word', () => {
    for (const s of ['م', 'ن', 'حم', 'د', 'جه', 'ت', 'ك', 'عبد', 'حب', 'طب', 'يع', 'هق', 'بخ', 'أوسط']) {
      expect(takhrijSaid(`(${s})`)).toBe(`(${s})`)
      if (s !== 'م') expect(takhrijSaid(`(خ, ${s})`)).toBe(`(خ, ${s})`)
    }
  })
})
