// 0048-add2: the welcome page's box on the screen (the painting whole, stretched 2% at most; inside the safe area,
// 0072-add3) and the first run's
// languages (the phone's: one of the ten, another served content language with the English interface, else English);
// the ten localizations in the iOS bundle.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { firstRunLanguage } from '../../web/src/v2/lang/first-run'
import { isInterfaceLang, LANG_REGISTRY } from '../../shared/langs'
import { ART_RATIO, artBox, EDGE_TOP, edgeToEdge, ringRef } from '../../web/src/v2/welcome/Welcome'
import { RING_AYAH } from '../../web/src/v2/welcome/ring-ayah'
import { ISLANDS, islandOf, leafPath } from '../../web/src/v2/welcome/island'
import { createHash } from 'node:crypto'

const ROOT = path.resolve(import.meta.dirname, '../..')
const TEN = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']

describe('the welcome painting on the screen', () => {
  it('fills a recent iPhone (within 2% of its shape), stretched no more than that', () => {
    for (const [w, h] of [
      [440, 956],
      [430, 932],
      [393, 852],
      [390, 844],
      [402, 874],
    ]) {
      const b = artBox(w, h)
      expect(b, `${w}×${h}`).toEqual({ left: 0, top: 0, width: w, height: h })
      expect(Math.abs(w / h / ART_RATIO - 1)).toBeLessThanOrEqual(0.02)
    }
  })
  it('a shorter screen (iPhone SE): whole at the screen\'s height, centred, nothing cut or stretched', () => {
    const b = artBox(375, 667)
    expect(b.height).toBe(667)
    expect(b.width / b.height).toBeCloseTo(ART_RATIO, 6)
    expect(b.left).toBeCloseTo((375 - b.width) / 2, 6)
    expect(b.top).toBe(0)
  })
  it('a taller screen: whole at the screen\'s width', () => {
    const b = artBox(360, 900)
    expect(b.width).toBe(360)
    expect(b.width / b.height).toBeCloseTo(ART_RATIO, 6)
  })
  // 0072-add3: artBox inside the safe area (the inset above, the home indicator below; the status bar hidden on this
  // page), whole at that area's height, centred, in its exact shape. Since add257 §3 the Dynamic Island and notch
  // phones take it with no insets (Welcome.tsx edgeToEdge); the function itself is as it was.
  it('inside a safe area: under the inset, above the home indicator, never cut nor stretched', () => {
    for (const [w, h, top, bottom] of [
      [402, 874, 62, 34], // iPhone 16 Pro
      [440, 956, 62, 34], // iPhone 16 Pro Max
      [390, 844, 47, 34], // iPhone 13
      [375, 667, 0, 0], // iPhone SE, the status bar hidden
    ]) {
      const b = artBox(w, h, { top, right: 0, bottom, left: 0 })
      expect(b.top, `${w}×${h}`).toBe(top)
      expect(b.top + b.height, `${w}×${h}`).toBeCloseTo(h - bottom, 6)
      expect(b.width / b.height, `${w}×${h}`).toBeCloseTo(ART_RATIO, 6)
      expect(b.left, `${w}×${h}`).toBeCloseTo((w - b.width) / 2, 6)
    }
  })
  it('no insets (a browser): as before', () => {
    expect(artBox(402, 874, { top: 0, right: 0, bottom: 0, left: 0 })).toEqual(artBox(402, 874))
  })
})

// add-on 0072-add257 (Talal, 27 November 17:12): the painting welcome-B5, the page edge to edge on an iPhone with a
// Dynamic Island or a notch, the ayah round the shamsa for the screen reader with its reference, the island's rim.
describe('the welcome page of add257', () => {
  const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
  it('the painting: welcome-B5, lossless (VP8L), 1320 × 2857, byte for byte the approved file; B4 out of the bundle', () => {
    const b5 = fs.readFileSync(path.join(ROOT, 'web/public/art/welcome-B5.webp'))
    expect(createHash('sha256').update(b5).digest('hex')).toBe('0d4612a4eec76f2fe365d342d0d09cf75e880c6df365e5daba8b53ec7b48a1eb')
    expect(b5.subarray(12, 16).toString('latin1')).toBe('VP8L')
    const bits = b5.readUInt32LE(21)
    expect([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]).toEqual([1320, 2857])
    expect(fs.existsSync(path.join(ROOT, 'web/public/art/welcome-B4.webp'))).toBe(false)
  })
  it('edge to edge on an iPhone whose top inset is 44 or more; the SE, Android and the web inside the safe area', () => {
    expect(EDGE_TOP).toBe(44)
    for (const top of [44, 47, 50, 59, 62, 68]) expect(edgeToEdge(true, top), String(top)).toBe(true)
    for (const top of [0, 20, 24]) expect(edgeToEdge(true, top), String(top)).toBe(false)
    expect(edgeToEdge(false, 62)).toBe(false)
    // edge to edge: artBox with no insets, the 2% rule as before (the 16 Pro Max: the whole screen)
    expect(artBox(440, 956)).toEqual({ left: 0, top: 0, width: 440, height: 956 })
  })
  it('the ayah round the shamsa: ring-ayah.txt byte for byte (its sha256), and the last 17 words of 13:17 in quran.jsonl', () => {
    expect(createHash('sha256').update(RING_AYAH.text, 'utf8').digest('hex')).toBe('5f3d2576c0e166ef53bfd81b57443e51fa01cddca89cde84bd96bf3d79dae167')
    expect(RING_AYAH.text.split(' ')).toHaveLength(17)
    const file = path.join(PROCESSED, 'quran.jsonl')
    if (!fs.existsSync(file)) return
    const row = fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .find((l) => l.startsWith('{"id":"quran:13:17"'))
    const r = JSON.parse(row!) as { text: string; sura_name: string }
    expect(r.text.split(' ').slice(-17).join(' ')).toBe(RING_AYAH.text)
    expect(r.sura_name).toBe(RING_AYAH.suraName)
  })
  // §2.4: the screen reader hears the reference, never the ayah's words (CLAUDE.md §11, pending Talal's answer to
  // decision 379). Since the premium welcome the ayah is drawn live in the cloud (AyahCloud.tsx, hidden from the screen
  // reader: welcome-premium-140.test.ts); Welcome.tsx names its text only to load its font.
  it('the screen reader\'s paragraph holds the reference only', () => {
    const wl = fs.readFileSync(path.join(ROOT, 'web/src/v2/welcome/Welcome.tsx'), 'utf8')
    expect(wl.match(/RING_AYAH\.text/g)).toEqual(['RING_AYAH.text'])
    expect(wl).toContain('PREMIUM && font(`700 20px ${TEXT_FONT}`, RING_AYAH.text)')
    expect(wl).toMatch(/<p className="wl-sr" lang=\{lang\} data-testid="welcome-ayah-ref">\s*\{ref\}\s*<\/p>/)
    expect(wl).toContain('decision 379')
  })
  it('the reference as the ayah panel writes it: «الرعد ١٧» in Arabic, the panel\'s title elsewhere', () => {
    expect(ringRef('ar', { ayahSheetTitle: '{name}: {a}' })).toBe('الرعد ١٧')
    expect(ringRef('en', { ayahSheetTitle: 'Surah {s}, ayah {a}' })).toBe('Surah 13, ayah 17')
  })
  it('the island\'s rim only on a measured Dynamic Island phone, and its leaf the approved ornament\'s', () => {
    expect(ISLANDS.length).toBeGreaterThan(0)
    for (const i of ISLANDS) {
      expect(islandOf(i.w, i.h, i.top)).toEqual(i.island)
      // centred on the screen, under its top edge
      expect(Math.abs(i.island.x + i.island.w / 2 - i.w / 2)).toBeLessThan(0.5)
      expect(i.island.y).toBeGreaterThan(5)
    }
    // a phone not in the table, the SE, a notch phone: nothing
    expect(islandOf(375, 667, 0)).toBeNull()
    expect(islandOf(375, 812, 50)).toBeNull()
    expect(islandOf(390, 844, 47)).toBeNull()
    // island-ornament.svg: the island at x 37, its centre at 29.5, the left leaf and the right one
    expect(leafPath(37, 29.5, -1)).toBe('M30 29.5 C25 25 19 26 16 29.5 C19 33 25 34 30 29.5 Z')
    expect(leafPath(163, 29.5, 1)).toBe('M170 29.5 C175 25 181 26 184 29.5 C181 33 175 34 170 29.5 Z')
  })
})

describe('the first run\'s languages (the phone\'s)', () => {
  it('one of the ten: the interface and the content in it', () => {
    for (const l of TEN) expect(firstRunLanguage([`${l}-XX`, 'en'])).toEqual({ lang: l, content: l })
    expect(firstRunLanguage(['ar-SA'])).toEqual({ lang: 'ar', content: 'ar' })
    expect(firstRunLanguage(['en-GB'])).toEqual({ lang: 'en', content: 'en' })
    expect(firstRunLanguage(['in-ID'])).toEqual({ lang: 'id', content: 'id' }) // the old tag for Indonesian
  })
  it('another served content language: the content in it, the English interface; a built later language opens in itself', () => {
    // a later language of shared/langs.ts once built is an interface language (Persian); the waiting ones go with English
    const own = (code: string) => (isInterfaceLang(code) ? { lang: code, content: code } : { lang: 'en', content: code })
    expect(firstRunLanguage(['fa-IR'])).toEqual({ lang: 'fa', content: 'fa' })
    expect(firstRunLanguage(['zh-Hans-CN'])).toEqual(own('zh'))
    expect(firstRunLanguage(['fil-PH'])).toEqual(own('tl'))
    // Central Kurdish by its CLDR code reaches the sources' Kurdish (ku), wave 2
    expect(firstRunLanguage(['ckb-IQ'])).toEqual(own('ku'))
    expect(firstRunLanguage(['bs'])).toEqual(own('bs'))
    // The 28 with the meanings alone (add-on 0072-add60 §7) too, by Talal's decision (add-on 0072-add62 §2).
    expect(firstRunLanguage(['de-DE', 'ar'])).toEqual(own('de'))
    expect(firstRunLanguage(['sw-KE'])).toEqual(own('sw'))
    expect(firstRunLanguage(['am-ET'])).toEqual(own('am'))
  })
  it('anything else, or nothing: English', () => {
    // a language neither built nor served (Hebrew): English; Korean, served since add-on 0072-add216 §1: the English
    // interface and Korean content (decision 239 (أ) of 1.3); Italian is built since add-on 0072-add158 §1.6
    expect(firstRunLanguage(['he-IL'])).toEqual({ lang: 'en', content: 'en' })
    expect(firstRunLanguage(['ko-KR'])).toEqual({ lang: 'en', content: 'ko' })
    expect(firstRunLanguage(['it-IT', 'ar'])).toEqual({ lang: 'it', content: 'it' })
    expect(firstRunLanguage([])).toEqual({ lang: 'en', content: 'en' })
    expect(firstRunLanguage(undefined)).toEqual({ lang: 'en', content: 'en' })
  })
})

describe('the iOS bundle', () => {
  const app = path.join(ROOT, 'web/ios/App/App')
  // The ten, then the later built languages by their Apple tags (shared/langs.ts; add-on 0072-add158 §1.8)
  const LATER = LANG_REGISTRY.filter((l) => l.status === 'built' && l.strings === 'pack').map((l) => l.tag)
  it('declares the built languages and carries a localization folder for each, in the project', () => {
    const plist = fs.readFileSync(path.join(app, 'Info.plist'), 'utf8')
    const declared = [...plist.slice(plist.indexOf('CFBundleLocalizations')).split('</array>')[0].matchAll(/<string>([A-Za-z-]+)<\/string>/g)].map((m) => m[1])
    expect(declared).toEqual([...TEN, ...LATER])
    expect(LATER).toContain('zh-Hans')
    expect(LATER).toContain('ckb')
    const pbx = fs.readFileSync(path.join(ROOT, 'web/ios/App/App.xcodeproj/project.pbxproj'), 'utf8')
    const q = (l: string) => (l.includes('-') ? `"${l}"` : l)
    for (const l of [...TEN, ...LATER]) {
      const strings = fs.readFileSync(path.join(app, `${l}.lproj/InfoPlist.strings`), 'utf8')
      for (const k of ['NSLocationWhenInUseUsageDescription', 'NSLocationAlwaysAndWhenInUseUsageDescription', 'NSMicrophoneUsageDescription', 'NSPhotoLibraryAddUsageDescription'])
        expect(strings, `${l} ${k}`).toMatch(new RegExp(`"${k}" = "[^"]+";`))
      expect(pbx, l).toContain(`path = ${q(`${l}.lproj/InfoPlist.strings`)};`)
      expect(pbx.slice(pbx.indexOf('knownRegions'), pbx.indexOf('mainGroup')), l).toContain(`\t${q(l)},\n`)
    }
  })
})
