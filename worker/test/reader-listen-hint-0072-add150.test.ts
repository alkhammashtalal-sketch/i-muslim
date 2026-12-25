// The screen reader in the reader (add-on 0072-add150 §3): the guidance toward «استمع» in the ten languages, its wiring
// in the three places a reader opens, and every view's ayah end saying its number and sura while the Quran's words stay
// hidden from the machine voice (CLAUDE.md §11). The pages themselves: web/e2e/reader-listen-hint-0072-add150.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { WORD } = await import('../../web/src/quran/word-strings')
const { RECITATION } = await import('../../web/src/quran/recitation-strings')
const { MUSHAF } = await import('../../web/src/quran/mushaf/strings')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`)

describe('the strings', () => {
  it('Arabic and English as written for the app (the Arabic is Talal\'s proposal)', () => {
    expect(fill(WORD.ar.listenHint, { listen: RECITATION.ar.listen })).toBe('لسماع التلاوة بصوت قارئ، استعمل زر «استمع».')
    expect(fill(WORD.en.listenHint, { listen: RECITATION.en.listen })).toBe('To hear the recitation in a reciter’s voice, use the «Listen» button.')
    expect(fill(WORD.ar.ayahName, { n: '٣', name: 'الفاتحة' })).toBe('آية ٣ من سورة الفاتحة')
  })
  it('ten languages: each names the button by its own label, with the number and sura in the ayah\'s name; calm, no «!»', () => {
    for (const l of LANGS) {
      expect(WORD[l].listenHint.match(/\{\w+\}/g), l).toEqual(['{listen}'])
      expect(WORD[l].ayahName.match(/\{\w+\}/g)?.sort(), l).toEqual(['{name}', '{n}'])
      expect(WORD[l].listenHint, l).not.toMatch(/!/)
      // the label it names is the one on the button in both places a reader listens
      expect(RECITATION[l].listen, l).toBeTruthy()
      expect(MUSHAF[l].listen, l).toBe(RECITATION[l].listen)
    }
  })
  // Every view gives the name as the language's own «Surah 2» (SuraView, MushafReader, QuranBox), and in Arabic the sura's
  // name alone. In eight languages the sentence said the word again, «Vers 5 der Sure Sure 2», at every ayah's end.
  it('the 32 languages: the word for a sura once in an ayah\'s name', async () => {
    const { STRINGS } = await import('../../web/src/i18n')
    const { registerPack } = await import('../../web/src/i18n/pack-core')
    const { BASE_LANGS, PACK_LANGS } = await import('../../shared/langs')
    for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)))
    const all = [...BASE_LANGS, ...PACK_LANGS]
    expect(all).toHaveLength(32)
    for (const l of all) {
      const sura = STRINGS[l].suraNum
      const name = l === 'ar' ? 'البقرة' : fill(sura, { n: '2' })
      // the language's own word for a sura, by its first three letters: «Sure», «Сура», «அத்தியாயம்»
      const word = sura.replace('{n}', ' ').match(/[\p{L}\p{M}]+/gu)!.reduce((a, b) => (b.length >= a.length ? b : a))
      const stem = [...word.toLowerCase()].slice(0, 3).join('')
      for (const k of ['ayahName', 'ayahLabel'] as const) {
        const said = fill(WORD[l][k], { n: '5', name })
        expect(said.toLowerCase().split(stem).length - 1, `${l}: ${said}`).toBe(1)
      }
    }
  })
  it('no Latin letter inside the Arabic or the Urdu (CLAUDE.md §8)', () => {
    for (const l of ['ar', 'ur'] as const) for (const k of ['listenHint', 'ayahName'] as const) expect(/[A-Za-z]/.test(WORD[l][k].replace(/\{\w+\}/g, '')), `${l}.${k}`).toBe(false)
  })
})

describe('the wiring', () => {
  it('«بلا صفحات»: the hint inside the listening bar, first, screen readers only, naming its own button', () => {
    // the listening bar is the player at the foot of the reading now (24 December 2026, reader-1224: read/ReaderParts.tsx);
    // the hint is still first in it, and the button after it carries the same word (useReader.ts usePlayer)
    const src = read('web/src/quran/read/ReaderParts.tsx')
    expect(src).toMatch(/<section ref=\{bar\} className=\{`rdr-foot listen-bar[\s\S]*?<p className="sr-only" data-testid="listen-hint">\n\s+\{fmt\(WORD\[lang\]\.listenHint, \{ listen: RECITATION\[lang\]\.listen \}\)\}\n\s+<\/p>\n\s+<div className=[^\n]+\n\s+<button type="button" className="rdr-play listen-main"[^>]*aria-label=\{p\.label\}/)
    expect(read('web/src/quran/read/useReader.ts')).toContain("label: p.action === 'pause' ? t.pause : p.action === 'resume' ? t.resume : t.listen,")
  })
  it('the pages of a print: the hint first in the reader, and «أظهر أدوات المصحف» while the tools are hidden', () => {
    const src = read('web/src/quran/mushaf/MushafReader.tsx')
    expect(src).toContain('<p className="sr-only" data-testid="listen-hint">\n        {fmt(WORD[lang].listenHint, { listen: s.listen })}')
    expect(src).toMatch(/\{!bars && \(\n\s+<button type="button" className="sr-only mr-sr-tools"[\s\S]*?setBars\(true\)[\s\S]*?\{s\.showTools\}/)
    // the Listen tool is the first of the tools, so the focus lands on it
    expect(src).toMatch(/<div className="mr-tools">\n\s+<Tool label=\{rec\.status === 'playing' \? s\.pause : s\.listen\}/)
  })
  it('every view: the words hidden from the machine voice, the ayah end named with its number and sura', () => {
    const sv = read('web/src/quran/SuraView.tsx')
    // QCF glyphs in «بلا صفحات»: the words aria-hidden, the end with the sura
    expect(sv).toMatch(/className=\{`qcf-word \$\{cls\}`\}[^>]*aria-hidden="true"/)
    expect(sv).toContain('<AyahNumber aya={w.a} sura={suraLabel} />')
    expect(sv).toContain('<QcfLines sura={sura} suraLabel={suraLabel}')
    // another riwaya: hidden words, a named marker with nothing to open
    expect(sv).toMatch(/<AyahEnd text=\{ayahText\(a\)\} hidden>\n\s+<span role="img" aria-label=\{fmt\(WORD\[lang\]\.ayahName, \{ n: num\(a\.aya\), name: suraLabel \?\? '' \}\)\}/)
    // no AyahNumber left without its sura, and no AyahEnd of the reader's views that reads the words
    expect(sv).not.toMatch(/<AyahNumber aya=\{[^}]+\} \/>/)
    expect(sv.match(/<AyahEnd text=\{[^}]+\}>/g) ?? []).toEqual([])
    // the prints and the Indo-Pak pages: the ends with the sura's name, the words hidden (unchanged)
    for (const f of ['web/src/quran/mushaf/MushafPage.tsx', 'web/src/quran/mushaf/IndopakPage.tsx']) {
      const s = read(f)
      expect(s, f).toContain("fmt(WORD[lang].ayahLabel, { n: num(aya), name: props.suraName(sura).replace(/^سورة /, '') })")
      expect(s, f).toContain('aria-label={ayahLabel(')
    }
  })
})
