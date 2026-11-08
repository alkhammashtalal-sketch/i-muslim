// The Sharia review of «سماء» (add-on 0072-add155 §2.3; Talal's decision in 0072-add156 §1.4).
// - Nothing ties a star to rain, luck or a day: a star whose traditional Arabic name is one of the «سعود» or names rain
//   (سعد السعود، سعد مطر…) shows neither that name nor the international name made from it (web/src/v2/home/sky/info.ts).
// - After the rain, «مُطِرْنَا بِفَضْلِ اللهِ وَرَحْمَتِهِ» from HadeethEnc 65010 (agreed upon), cut from our data as it
//   is (data/sky-after-rain.json, scripts/sky/build-after-rain.mjs), under the sky for the three hours after the last
//   rainy hour (web/src/v2/home/sky/weather.ts afterRain; SkyTop.tsx).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { catalog } from '../../web/src/v2/home/sky/engine/load'
import { OMEN_NAME, shownNames, starCard, starLabel } from '../../web/src/v2/home/sky/info'
import { AFTER_RAIN_HOURS, hourOf } from '../../web/src/v2/home/sky/weather'
import { hadithLines } from './hadith-data'

const WEB = path.resolve(import.meta.dirname, '../../web')
const SKY = path.join(WEB, 'public/sky')
const ROOT = path.resolve(WEB, '..')

describe('no star tied to rain or luck (0072-add155 §2.3)', () => {
  const stars = catalog(JSON.parse(fs.readFileSync(path.join(SKY, 'stars.json'), 'utf8')))
  const names = JSON.parse(fs.readFileSync(path.join(SKY, 'names.json'), 'utf8'))
  const cons = JSON.parse(fs.readFileSync(path.join(SKY, 'constellations.json'), 'utf8'))
  const src = { stars: '', names: names.source, cons: '' }
  const omens = Object.entries(names.names as Record<string, { ar: string; iau: string }>).filter(([, n]) => OMEN_NAME.test(n.ar))

  it('the names file has such names (the «سعود» and «سعد مطر»), and none of them is shown', () => {
    expect(omens.length).toBeGreaterThanOrEqual(15)
    expect(omens.some(([, n]) => n.ar.startsWith('سعد مطر'))).toBe(true)
    expect(omens.some(([, n]) => n.iau === 'Sadalsuud')).toBe(true)
    for (const [hip] of omens) {
      const i = stars.hip.indexOf(Number(hip))
      if (i < 0) continue
      for (const lang of ['ar', 'en', 'fr', 'hi'] as const) {
        const c = starCard(stars, i, names, cons, src, lang)
        const all = [c.title, ...c.rows.map((r) => r.value)].join(' ')
        expect(all, `${hip} ${lang}`).not.toMatch(OMEN_NAME)
        expect(all, `${hip} ${lang}`).not.toMatch(/Sadal|Sadach|Matar\b|Sadalbari|Sadalmelik/)
        expect(starLabel(stars, i, names, lang), `${hip} ${lang}`).toBeNull()
      }
    }
  })

  it('every other name is shown as it is (Sirius, «الشعرى اليمانية»)', () => {
    const sirius = stars.hip.indexOf(32349)
    expect(starCard(stars, sirius, names, cons, src, 'ar').title).toBe('الشعرى اليمانية')
    expect(starLabel(stars, sirius, names, 'en')).toBe('Sirius')
    expect(shownNames({ ar: 'الدبران', iau: 'Aldebaran', bayer: 'α' })).toEqual({ ar: 'الدبران', iau: 'Aldebaran', bayer: 'α' })
    expect(shownNames({ ar: 'سعد السعود 1', iau: 'Sadalsuud', bayer: 'β' })).toEqual({ ar: '', iau: '', bayer: 'β' })
  })

  it('the star’s and the Moon’s texts in the sky name no naw’, rain omen or lucky day', () => {
    const strings = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/strings.ts'), 'utf8')
    expect(strings).not.toMatch(/نوء|أنواء|منازل القمر|منزلة|طالع|سعد|نحس/)
  })
})

describe('after the rain: «مُطِرْنَا بِفَضْلِ اللهِ وَرَحْمَتِهِ» (0072-add155 §2.3, 0072-add156 §1.4)', () => {
  const after = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sky-after-rain.json'), 'utf8'))
  it('HadeethEnc 65010, agreed upon, al-Bukhari 846 and Muslim 71, the words in its text', () => {
    expect(after.id).toBe('65010')
    expect(after.grade).toBe('صحيح')
    expect(after.attribution).toBe('متفق عليه')
    expect(after.reference).toContain('(846)')
    expect(after.reference).toContain('(71)')
    expect(after.words.replace(/[ً-ْٰ]/g, '')).toBe('مطرنا بفضل الله ورحمته')
  })
  const src = process.env.HADITH_JSONL ?? path.join(ROOT, 'data/processed/hadith.jsonl')
  it.runIf(fs.existsSync(src))('copied, not typed: the words a part of its text letter for letter, and its grade, takhrij and reference', () => {
    const line = hadithLines('ar').find((l) => /"id":\s*"65010"/.test(l) && /"lang":\s*"ar"/.test(l))!
    const row = JSON.parse(line)
    expect(row.hadeeth).toContain(after.words)
    for (const k of ['grade', 'attribution', 'reference', 'version', 'class']) expect(after[k], k).toBe(row[k])
  })

  const hours = (precip: number[]) => ({
    lat: 24.7,
    lng: 46.7,
    fetched: 0,
    time: precip.map((_, i) => `2026-11-03T${String(i).padStart(2, '0')}:00`),
    cloud: precip.map(() => 70),
    precip,
    code: precip.map((p) => (p >= 0.1 ? 61 : 3)),
  })
  const at = (h: number) => new Date(`2026-11-03T${String(h).padStart(2, '0')}:05:00Z`)
  it(`the ${AFTER_RAIN_HOURS} hours after the last rainy hour, never while it rains, never later`, () => {
    const s = hours([0, 0, 0.6, 0.4, 0, 0, 0, 0, 0])
    expect(hourOf(s, 24.69, 46.72, at(1))!.afterRain).toBe(false) // before
    expect(hourOf(s, 24.69, 46.72, at(3))).toMatchObject({ state: 'rain', afterRain: false }) // raining: the rain's own line
    for (const h of [4, 5, 6]) expect(hourOf(s, 24.69, 46.72, at(h))!.afterRain, `${h}`).toBe(true)
    expect(hourOf(s, 24.69, 46.72, at(7))!.afterRain).toBe(false) // later
    expect(hourOf(hours([0, 0, 0, 0]), 24.69, 46.72, at(3))!.afterRain).toBe(false) // no rain at all
  })

  it('the line is drawn only when it is not raining and it rained just before, and opens the whole hadith', () => {
    const tsx = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/SkyTop.tsx'), 'utf8')
    expect(tsx).toContain("import AFTER_RAIN from '../../../../../data/sky-after-rain.json'")
    expect(tsx).toMatch(/wx && wx\.state !== 'rain' && wx\.afterRain && \(/)
    expect(tsx).toContain('href={`/hadith/${AFTER_RAIN.id}`}')
    expect(tsx).toContain('{AFTER_RAIN.grade} · {AFTER_RAIN.attribution}')
  })
})
