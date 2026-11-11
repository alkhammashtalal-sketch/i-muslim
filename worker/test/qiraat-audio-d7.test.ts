import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs script
import { AUDIO_ONLY_IDS, RIWAYA_IDS, SRC } from '../../scripts/ingest/qiraat-recitations.mjs'
import { QIRAAT } from '../../web/src/quran/qiraat-strings'
import { AUDIO_ONLY } from '../../web/src/quran/qiraat'
import { fmt } from '../../web/src/quran/format'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'

// Decision 7 (relay/w1/0072-review-queue/decisions-1.3.md): the six riwayat mp3quran has as recitations and the Complex
// publishes no text for (qiraat-1.3/inventory.md §3) are offered in the qira'at sheet as audio alone, labelled
// «تلاوة بهذه الرواية، والنص المعروض حفص», by mp3quran's own riwaya id and name, from cdn.mp3quran.net only; no text is
// claimed for them (they are not among the Complex's riwayat the reader can show).
const ROOT = path.resolve(import.meta.dirname, '../..')
const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/uthmani/index.json'), 'utf8')) as { mushafs: { key: string }[] }
const snapshot = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/link-snapshot.json'), 'utf8')) as { links: Record<string, { ok: boolean }> }

describe('the audio-only riwayat', () => {
  it('are the inventory\'s six, by mp3quran\'s ids, none of them a riwaya with the Complex\'s text', () => {
    expect(AUDIO_ONLY.map((x) => x.riwayaId)).toEqual([3, 9, 12, 16, 19, 20])
    expect(AUDIO_ONLY_IDS).toEqual([3, 9, 12, 16, 19, 20])
    const withText = Object.values(RIWAYA_IDS as Record<string, number[]>).flat()
    for (const x of AUDIO_ONLY) expect(withText).not.toContain(x.riwayaId)
    // the reader's riwayat (text and font) are the Complex's eight, unchanged
    expect(index.mushafs.map((m) => m.key).sort()).toEqual(['bazzi', 'douri', 'hafs', 'qalun', 'qunbul', 'shubah', 'susi', 'warsh'])
  })
  it.skipIf(!fs.existsSync(path.join(SRC as string, 'riwayat-ar.json')))('each name is mp3quran\'s own (Arabic and English)', () => {
    const read = (f: string) => new Map((JSON.parse(fs.readFileSync(path.join(SRC as string, f), 'utf8')) as { riwayat: { id: number; name: string }[] }).riwayat.map((r) => [r.id, r.name.replace(/\s+/g, ' ').trim()]))
    const ar = read('riwayat-ar.json')
    const en = read('riwayat-eng.json')
    for (const x of AUDIO_ONLY) {
      expect(x.name.ar).toBe(ar.get(x.riwayaId))
      expect(x.name.en).toBe(en.get(x.riwayaId))
    }
  })
  it('every moshaf is under its own riwaya id, from cdn.mp3quran.net (the CSP\'s media-src), its folder checked open', () => {
    for (const x of AUDIO_ONLY) {
      expect(x.moshafs.length, String(x.riwayaId)).toBeGreaterThan(0)
      for (const m of x.moshafs) {
        expect(m.riwayaId).toBe(x.riwayaId)
        expect(m.server.startsWith('https://cdn.mp3quran.net/')).toBe(true)
        expect(snapshot.links[m.server]?.ok, m.server).toBe(true)
      }
    }
  })
})

describe('the label', () => {
  it('Arabic, Hafs shown: «تلاوة بهذه الرواية، والنص المعروض حفص», word for word as the decision', () => {
    expect(fmt(QIRAAT.ar.audioLabel, { name: QIRAAT.ar.hafs })).toBe('تلاوة بهذه الرواية، والنص المعروض حفص')
  })
  it('every language has the title, the intro and the label with the shown riwaya\'s name in it', () => {
    for (const code of PACK_LANGS) registerPack(code, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${code}.json`), 'utf8')) as Pack)
    for (const l of [...BASE_LANGS, ...PACK_LANGS]) {
      const s = QIRAAT[l as keyof typeof QIRAAT]
      expect(s.audioTitle, l).toBeTruthy()
      expect(s.audioIntro, l).toBeTruthy()
      expect(s.audioLabel, l).toContain('{name}')
      if (l !== 'en') expect(s.audioTitle, l).not.toBe(QIRAAT.en.audioTitle)
    }
  })
  it('the sheet shows the label under each audio-only riwaya and in its listening sheet, and names the riwaya the reader shows', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/quran/QiraatSheets.tsx'), 'utf8')
    expect(src).toContain("chosen === 'hafs' ? s.hafs")
    expect(src.match(/audioLabel\(lang, chosen\)/g)).toHaveLength(2)
  })
})
