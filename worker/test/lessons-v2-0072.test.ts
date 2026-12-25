// The wudu and prayer lessons after add-on 0072-add156 §3 (Talal: «في الوضوء اليد ما يتوضح إلين وين الكوع… بيّن إنه
// شمّر الثوب وأظهر يده إلين الكوع… ويكون في صور حقيقية تحت توضح»). Held here:
//   - the wudu steps in the order of Uthman's and Abdullah ibn Zayd's descriptions (3313, 3444), with their counts;
//   - the arms washed to and including the elbows, the sleeve rolled above the elbow first, with Jabir's hadith (8383)
//     and al-Mughira's (65732) under them; the feet to and including the ankles; the head wiped once, front to back and
//     back; the ears wiped, not washed, nothing poured into them, and the ears' water a matter of more than one view
//     (the fixed sentence, Ibn Baz 25815 and Ibn Uthaymeen with their links, add-on 0072-add157 §2, and the referral);
//   - the companion: the sleeves rolled from the hands to the feet and down after, the hem lifted for the feet, the
//     washing hand reaching over the elbow when still, one ear shape in both lessons;
//   - each real photo: a WebP of its own size in web/public, a free licence, its row in data/sources.json and in
//     docs/COMPONENTS.csv, its step in its lesson; and the registry with no key twice.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import wudu from '../../web/src/lessons/wudu-data.json'
import prayer from '../../web/src/lessons/prayer-data.json'
import photos from '../../web/src/lessons/photos.json'
import disputedData from '../../data/disputed-views.json'
import { photoFor } from '../../web/src/lessons/photos.js'
import { CYCLE, EAR_SHAPE, ELBOW_OVER, POSES } from '../../web/src/lessons/wudu/companion.js'
import { EAR_SHAPE as PRAYER_EAR } from '../../web/src/lessons/prayer/companion.js'
type DisputedView = { site: string; number?: string; id?: string; quote: string; by: string }
const disputed = disputedData as unknown as { places: { key: string; views: DisputedView[] }[] }

const ROOT = path.resolve(import.meta.dirname, '../..')
type Step = (typeof wudu.steps)[number] & { hand?: string; khilaf?: { topic: { ar: string }; texts: { src?: string; id?: string }[] } }
const steps = wudu.steps as Step[]
const byKey = (k: string) => steps.find((s) => s.key === k)!
const ids = (s: Step) => s.how.map((h) => (h as { id?: string }).id)

describe('the lesson’s map (its steps and their texts)', () => {
  // the lesson's own function over its own data, with a plain object for each element
  const ar = (n: unknown) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
  const h = (tag: string, attrs: Record<string, unknown>, ...kids: unknown[]): unknown[] => [{ tag, ...attrs }, ...kids.flat(Infinity)]
  const map = (lesson: string, data: { steps: unknown[] }, lang: string) => {
    const js = fs.readFileSync(path.join(ROOT, `web/src/lessons/${lesson}/lesson.js`), 'utf8')
    const own = js.slice(js.indexOf('function lessonMap() {'), js.indexOf('// ---- render ----'))
    const label = js.match(/^const refLabel = .*$/m)?.[0] ?? ''
    const g = { T: { [lang]: { mapH: '', rakahN: (n: number) => `r${n}` } }, state: { lang }, h, STEPS: (data.steps as object[]).map((s, n) => ({ n, ...s })), DATA: data, ar, apart: () => '، ', quranRef: (x: string) => `Q ${x}`, go: () => {}, PRAYER: false }
    const out = (new Function(...Object.keys(g), `${label}\n${own}\nreturn lessonMap()`)(...Object.values(g)) as unknown[]).flat(Infinity) as { class?: string; text?: string }[]
    return out.filter((x) => x?.class === 'ids').map((x) => x.text!)
  }
  it('each text by its number, its book or its sura: «undefined» stood beside the ears, the order and the counts', async () => {
    const hajj = (await import('../../web/src/lessons/hajj-data.json')).default
    for (const [lesson, data] of [['wudu', wudu], ['prayer', prayer], ['hajj', hajj]] as const)
      for (const lang of ['ar', 'en']) {
        const lines = map(lesson, data as never, lang)
        expect(lines, lesson).toHaveLength(data.steps.length)
        expect(lines.filter((x) => /undefined|null|NaN|\[object/.test(x)), `${lesson} ${lang}`).toEqual([])
      }
    const at = (k: string, lang = 'ar') => map('wudu', wudu, lang)[steps.findIndex((s) => s.key === k)]
    expect(at('ears')).toBe('٣٣١٣، ٨٣٨٠، النسائي ١٠٢')
    expect(at('ears', 'en')).toBe('3313، 8380، An-Nasa’i 102')
    expect(at('counts')).toContain('النسائي ١٤٠')
    // Ibn Baz's fatwa 18827 under the mouth and the nose is not a hadith of the Encyclopedia
    expect(at('mouth')).not.toContain('١٨٨٢٧')
  })
})

describe('the wudu steps, as the hadith describe them (add-on 0072-add156 §3)', () => {
  it('in the order of the descriptions: hands, mouth and nose, face, arms, head, ears, feet', () => {
    expect(steps.map((s) => s.key)).toEqual(['intro', 'niyya', 'tasmiya', 'hands', 'mouth', 'face', 'arms', 'head', 'ears', 'feet', 'order', 'after', 'counts', 'virtue'])
    // Uthman's description (3313) and Abdullah ibn Zayd's (3444) are under the washing steps
    for (const k of ['hands', 'mouth']) expect(ids(byKey(k))).toEqual(expect.arrayContaining(['3313', '3444']))
    expect(ids(byKey('face'))).toContain('3313')
    expect(ids(byKey('arms'))).toContain('3313')
    expect(ids(byKey('head'))).toContain('3444')
    expect(ids(byKey('feet'))).toEqual(expect.arrayContaining(['3313', '3444']))
  })

  it('the counts: the washed parts three times, the head once', () => {
    for (const k of ['hands', 'mouth', 'face']) {
      expect(byKey(k).do.ar).toContain('ثلاث مرات')
      expect(byKey(k).do.en).toMatch(/three times/)
    }
    for (const k of ['arms', 'feet']) {
      expect(byKey(k).do.ar).toContain('ثلاثًا')
      expect(byKey(k).do.en).toMatch(/three times/)
    }
    expect(byKey('head').do.ar).toContain('مرة واحدة')
    expect(byKey('head').do.en).toMatch(/\bonce\b/)
    expect(byKey('counts').do.ar).toContain('وتمسح الرأس مرة')
  })

  it('the arms to and including the elbows, the sleeve rolled above the elbow first, with their hadith', () => {
    const s = byKey('arms')
    expect(s.do.ar).toContain('تشمّر كمّك فوق المرفق')
    expect(s.do.ar).toContain('حتى تُدخل المرفق في الغسل')
    expect(s.do.en).toContain('roll your sleeve up above the elbow')
    expect(s.do.en).toContain('up to and including the elbow')
    expect(s.hand).toBe('elbow')
    // Jabir «أدار الماء على مرفقيه» (8383) and its explanation; al-Mughira's forearms out of the sleeves (65732)
    expect(ids(s)).toEqual(expect.arrayContaining(['8383', '65732']))
    expect(s.how.some((h) => (h as { id?: string; field?: string }).id === '8383' && (h as { field?: string }).field === 'explanation')).toBe(true)
    for (const id of ['8383', '65732']) expect(['sahih', 'hasan']).toContain((wudu.hadith as Record<string, { class: string }>)[id].class)
  })

  it('the feet to and including the ankles, the heel not left', () => {
    expect(byKey('feet').do.ar).toContain('حتى تُدخل الكعبين')
    expect(byKey('feet').do.ar).toContain('ولا تترك من العقب شيئًا')
    expect(byKey('feet').do.en).toContain('up to and including the ankles')
  })

  it('the head wiped once, from its front to the nape and back', () => {
    expect(byKey('head').do.ar).toBe('تمسح رأسك بيديك مرة واحدة: تبدأ بمقدَّمه إلى قفاك، ثم تردّهما إلى حيث بدأت.')
    expect(ids(byKey('head'))).toContain('3444')
  })

  it('the ears wiped, not washed, nothing poured into them; their water a matter of more than one view', () => {
    const s = byKey('ears')
    expect(s.do.ar).toContain('مسحًا لا غسلًا')
    expect(s.do.ar).toContain('تُدخل سبابتيك في أذنيك وتمسح بإبهاميك ظاهرهما')
    expect(s.do.en).toContain('a wiping, not a washing')
    expect(s.hand).toBe('ear')
    expect(s.khilaf!.topic.ar).toBe('ماء الأذنين')
    // the box: the fixed sentence, the views and the referral (lesson.js). Ibn Baz's 25815 is back by Talal's rule of
    // add-on 0072-add157 §2 («ينكتب إيش هو الصواب … وجنبه العالم أو المرجع مع روابطها»), quoted with its link from
    // data/disputed-views.json (lessons/views.js), not from the lesson's generated data, whose box keeps no texts
    expect(s.khilaf!.texts).toEqual([])
    const ears = disputed.places.find((p) => p.key === 'ماء الأذنين')!
    expect(ears.views.map((v) => `${v.site}:${v.number ?? v.id}`)).toEqual([
      'binbaz.org.sa:25815',
      'binothaimeen.net:8cfad87d-5735-45ba-bef3-3087821a576f',
      'binbaz.org.sa:25815',
    ])
    expect(ears.views[0].quote).toContain('يأخذ لأذنيه ماءً جديدًا لا بأس')
    expect(ears.views[2].by).toContain('ابن عمر')
    // nowhere does a step pour water into the ears or wash them
    for (const st of steps) {
      for (const l of ['ar', 'en'] as const) expect(st.do[l], `${st.key} ${l}`).not.toMatch(/(تصب|يصب|صبّ|صب الماء)[^.]*أذن|غسل الأذن|pour[^.]*ear|wash(es|ing)? (the|your) ears/)
    }
  })

  it('every hadith in the lesson is sahih or hasan, marfu', () => {
    for (const [id, h] of Object.entries(wudu.hadith as Record<string, { class: string }>)) expect(['sahih', 'hasan'], id).toContain(h.class)
  })
})

describe('the companion (add-on 0072-add156 §3)', () => {
  it('the sleeves rolled above the elbows from the hands to the feet, and down before and after', () => {
    for (const k of ['wHands', 'wMouth', 'wFace', 'wArm', 'wHead', 'wEars', 'wFeet']) expect(POSES[k].roll, k).toBe(1)
    for (const k of ['ready', 'wAfter']) expect(POSES[k].roll, k).toBe(0)
    // the thobe's hem lifted above the ankles for the feet only
    expect(POSES.wFeet.hemAt).toBeLessThan(1)
    expect(POSES.wHands.hemAt).toBe(1)
    // every step's posture is one of the companion's
    for (const s of steps) expect(POSES[s.pose], s.key).toBeDefined()
  })

  it('still (and with reduced motion) the washing hand is over the elbow, the hands at the top of the head', () => {
    expect(ELBOW_OVER).toBeGreaterThan(1)
    expect(CYCLE.armR.still).toBe(1)
    expect(CYCLE.head.still).toBe(0.5)
    for (const c of Object.values(CYCLE)) expect(c.period).toBeGreaterThanOrEqual(1500) // slow, calm motion
  })

  it('one plain ear shape in both lessons, and no face', () => {
    expect(PRAYER_EAR).toEqual(EAR_SHAPE)
    const src = fs.readFileSync(path.join(ROOT, 'web/src/lessons/wudu/companion.js'), 'utf8')
    expect(src).not.toMatch(/\b(eye|nose|mouth|brow|lips?)\s*=\s*hm\(/)
  })
})

describe('the real photos under the steps (add-on 0072-add156 §3)', () => {
  type Photo = (typeof photos.photos)[number]
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sources.json'), 'utf8')) as { sources: Record<string, unknown>[] }
  const csv = fs.readFileSync(path.join(ROOT, 'docs/COMPONENTS.csv'), 'utf8').split('\n')
  const FREE = /^(CC0 1\.0|CC BY(-SA)? [0-9.]+)$/
  const LICENCE_URL = (n: string) =>
    n === 'CC0 1.0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : `https://creativecommons.org/licenses/${n.includes('SA') ? 'by-sa' : 'by'}/${n.split(' ').at(-1)}/`

  it.each(photos.photos.map((p) => [p.id, p] as [string, Photo]))('%s: its file, licence, credit rows and step', (_id, p) => {
    // the file: a WebP in web/public of the size the page reserves for it, small enough to send
    const file = path.join(ROOT, 'web/public', p.src)
    const buf = fs.readFileSync(file)
    expect(buf.subarray(0, 4).toString('latin1')).toBe('RIFF')
    expect(buf.subarray(8, 12).toString('latin1')).toBe('WEBP')
    expect(buf.length).toBeLessThan(160 * 1024)
    expect(webpSize(buf)).toEqual({ width: p.width, height: p.height })
    // its cut lies inside the original
    expect(p.original.cut.left + p.original.cut.width).toBeLessThanOrEqual(p.original.width)
    expect(p.original.cut.top + p.original.cut.height).toBeLessThanOrEqual(p.original.height)
    // a free licence (CC0, CC BY, CC BY-SA), its link, a Commons page, the photographer
    expect(p.licence.name).toMatch(FREE)
    expect(p.licence.url).toBe(LICENCE_URL(p.licence.name))
    expect(p.page).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    expect(p.author.trim()).toBeTruthy()
    expect(p.caption.ar.trim()).toBeTruthy()
    expect(p.caption.en.trim()).toBeTruthy()
    // its row on «المصادر والشكر», word for word, and in the components register
    const s = registry.sources.find((x) => x.id === p.source) as Record<string, unknown> & { credit: Record<string, string>; licence: { name: string; url: string } }
    expect(s).toBeDefined()
    expect(s.site).toBe(p.page)
    expect(s.licence).toEqual(p.licence)
    expect(s.credit.ar).toBe(`${p.author}، ${p.licence.name}، عبر ويكيميديا كومنز`)
    expect(s.credit.en).toBe(`${p.author}, ${p.licence.name}, via Wikimedia Commons`)
    expect(Object.keys(s.credit).sort()).toEqual(['ar', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'ms', 'tr', 'ur'])
    const row = csv.find((l) => l.includes(`web/public${p.src}`))
    expect(row).toBeDefined()
    expect(row).toContain(p.page)
    expect(row).toContain(p.licence.name)
    // its step is in its lesson, and no step has two photos
    const keys = (p.lesson === 'wudu' ? wudu.steps : prayer.steps).map((x) => x.key)
    for (const k of p.steps) {
      expect(keys).toContain(k)
      expect(photoFor(p.lesson, k)?.id).toBe(p.id)
    }
  })

  it('no step has two photos', () => {
    const seen = new Set<string>()
    for (const p of photos.photos) for (const k of p.steps) {
      expect(seen.has(`${p.lesson}:${k}`), `${p.lesson}:${k}`).toBe(false)
      seen.add(`${p.lesson}:${k}`)
    }
  })

  it('data/sources.json has no key twice in any object', () => {
    expect(duplicateKeys(fs.readFileSync(path.join(ROOT, 'data/sources.json'), 'utf8'))).toEqual([])
  })
})

/** A WebP's width and height from its header (VP8, VP8L or VP8X). */
function webpSize(b: Buffer) {
  const kind = b.subarray(12, 16).toString('latin1')
  if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) }
  if (kind === 'VP8L') {
    const bits = b.readUInt32LE(21)
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) }
  }
  return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
}

/** The keys that appear twice in one JSON object (JSON.parse would keep the last silently). */
function duplicateKeys(text: string) {
  const out: string[] = []
  const stack: (Set<string> | null)[] = []
  let i = 0
  let expectKey = false
  while (i < text.length) {
    const c = text[i]
    if (c === '"') {
      let j = i + 1
      while (text[j] !== '"') j += text[j] === '\\' ? 2 : 1
      const str = JSON.parse(text.slice(i, j + 1)) as string
      const top = stack.at(-1)
      if (top && expectKey) {
        if (top.has(str)) out.push(str)
        top.add(str)
        expectKey = false
      }
      i = j + 1
      continue
    }
    if (c === '{') {
      stack.push(new Set())
      expectKey = true
    } else if (c === '[') stack.push(null)
    else if (c === '}' || c === ']') stack.pop()
    else if (c === ',') expectKey = stack.at(-1) instanceof Set
    i++
  }
  return out
}
