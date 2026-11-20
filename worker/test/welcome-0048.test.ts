// 0048-add2: the welcome page's box on the screen (the painting whole, stretched 2% at most; inside the safe area,
// 0072-add3) and the first run's
// languages (the phone's: one of the ten, another served content language with the English interface, else English);
// the ten localizations in the iOS bundle.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { firstRunLanguage } from '../../web/src/v2/lang/first-run'
import { isInterfaceLang, LANG_REGISTRY } from '../../shared/langs'
import { ART_RATIO, artBox } from '../../web/src/v2/welcome/Welcome'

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
  // 0072-add3: on the iPhone the painting is inside the safe area (the Dynamic Island or the notch above, the home
  // indicator below; the status bar hidden on this page), whole at that area's height, centred, in its exact shape.
  it('an iPhone with a Dynamic Island or a notch: under it, above the home indicator, never cut nor stretched', () => {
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
