// «سماء» names (add-on 0072-add157 §3): the Arabic name of every star and constellation first, in every language, from
// a published source (d3-celestial 0.7.35 «ar»; al-Sufi for Hydra and Cassiopeia), with its pronunciation in the
// reader's own letters (web/src/v2/home/sky/pronounce.ts, read from web/public/sky/names-ar.json `voc`); no Arabic
// name → the IAU English name; no name of a god of any mythology in any language; and still no star named for rain or
// luck (the Sharia review, add155 §2.3).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ALL_LANGS } from '../../shared/langs'
import type { Lang } from '../../shared/api'
import { catalog, type Names } from '../../web/src/v2/home/sky/engine/load'
import { consName, MYTH_AR, MYTH_IAU, OMEN_NAME, starCard, starLabel } from '../../web/src/v2/home/sky/info'
import { pronounce, sounds } from '../../web/src/v2/home/sky/pronounce'

const SKY = path.resolve(import.meta.dirname, '../../web/public/sky')
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(SKY, f), 'utf8'))
const ar2 = read('names-ar.json')
const names: Names = { ...read('names.json'), ar2 }
const cons = read('constellations.json')
const stars = catalog(read('stars.json'))
const deep = catalog(read('stars-deep.json'))
const src = { stars: '', names: names.source, cons: '' }
const strip = (s: string) => s.replace(/[ً-ْٰ]/g, '').replace(/\s+/g, ' ').trim()
const LANGS = ALL_LANGS as readonly Lang[]

// every god's or myth figure's name the sources hold, in any script: none may reach the screen
const MYTH_WORDS = [...MYTH_IAU, ...MYTH_AR, ...Object.values(ar2.consMythWhy.hi as Record<string, string>).map((w) => w.split(' (')[0]), 'Andromeda', 'Andromède', 'Cassiopeia', 'Cassiopée', 'Cepheus', 'Céphée', 'Perseus', 'Persée', 'Hercules', 'Hercule', 'Herkül', 'Pegasus', 'Pégase', 'Eridanus', 'Éridan', 'Berenice', 'Bérénice', 'Berenis']

const MYTH_SET = new Set(MYTH_WORDS)
const MYTH_LATIN = new RegExp(`\\b(${MYTH_WORDS.filter((w) => /^[A-Za-zÀ-ÿ ]+$/.test(w)).join('|')})\\b`)

describe('the names file (names-ar.json)', () => {
  it('88 constellations, each Arabic name with its source: d3-celestial for 85, al-Sufi for Hydra and Cassiopeia, the IAU name for Vela', () => {
    const c = ar2.constellations as Record<string, { ar: string; voc: string; src: string }>
    expect(Object.keys(c)).toHaveLength(88)
    const by = Object.values(c).reduce<Record<string, number>>((m, x) => ((m[x.src] = (m[x.src] ?? 0) + 1), m), {})
    expect(by).toEqual({ d3c: 85, sufi: 2, iau: 1 })
    expect(c.Hya.ar).toBe('الشجاع')
    expect(c.Cas.ar).toBe('ذات الكرسي')
    expect(c.Vel.ar).toBe('')
    for (const [k, x] of Object.entries(c)) {
      if (x.src === 'd3c') expect(x.ar, k).toBe(strip(cons.names[k].ar))
      // the vowelled name is the name itself, letter for letter
      expect(strip(x.voc), k).toBe(x.ar)
    }
    // no two constellations with one Arabic name (d3-celestial gave «الحية» to Hydra and Serpens, «الشجاع» to Vela)
    const ars = Object.values(c).map((x) => x.ar).filter(Boolean)
    expect(new Set(ars).size).toBe(ars.length)
  })

  it('every star’s Arabic name is classified, and each vowelled name is its d3-celestial name letter for letter', () => {
    let arabic = 0
    for (const [hip, n] of Object.entries(names.names)) {
      if (!n.ar) continue
      const x = ar2.stars[hip]
      expect(x?.kind, `${hip} ${n.ar}`).toMatch(/^(arabic|translit|omen|myth)$/)
      if (x.kind === 'arabic') {
        arabic++
        expect(strip(x.voc), hip).toBe(strip(n.ar))
      }
    }
    expect(arabic).toBe(360)
  })

  it('the omens (rain and luck): 21 now, «سعود النجوم» included; none has a pronunciation', () => {
    const omen = Object.entries(names.names).filter(([, n]) => OMEN_NAME.test(n.ar))
    expect(omen).toHaveLength(21)
    expect(omen.some(([, n]) => n.ar === 'سعود النجوم')).toBe(true)
    for (const [hip] of omen) expect(ar2.stars[hip].kind, hip).toBe('omen')
  })

  it('the myth lists in the app are those of the table', () => {
    expect([...MYTH_IAU].sort()).toEqual(Object.keys(ar2.starMythIau).sort())
    for (const w of Object.keys(ar2.starMythAr)) expect(MYTH_AR.has(w), w).toBe(true)
  })
})

// decision 410 (Talal, 1 Dec): the sky's names are spelt by the one rule set of the Names and the adhkar
// (shared/pron-schemes.ts): the Latin with its length and ʿayn, the article's capital, Chinese in its characters
describe('the pronunciation in each language’s letters', () => {
  const SCRIPT: Partial<Record<Lang, RegExp>> = {
    hi: /^[ऀ-ॿ \-]+$/, bn: /^[ঀ-৿’ \-]+$/, ta: /^[஀-௿ \-]+$/, ml: /^[ഀ-ൿ \-]+$/, th: /^[฀-๿ \-]+$/,
    am: /^[ሀ-፿ \-]+$/, ja: /^[゠-ヿ・]+$/, ru: /^[Ѐ-ӿ‘’ \-]+$/, uz: /^[Ѐ-ӿ \-]+$/, zh: /^[一-鿿·]+$/,
  }
  const ARABIC = new Set(['ar', 'ur', 'fa', 'ps', 'ku'])
  it('a few names read as expected', () => {
    expect(pronounce('الدَّبَرَان', 'en')).toBe('Ad-Dabarān')
    expect(pronounce('الشِّعْرَى اليَمَانِيَّة', 'en')).toBe('Ash-Shiʿrā al-Yamāniyya')
    expect(pronounce('سُهَيْل', 'en')).toBe('Suhayl')
    expect(pronounce('الكَلْب الأَكْبَر', 'tr')).toBe('Al-Kalb al-Akbar')
    expect(pronounce('الشِّعْرَى اليَمَانِيَّة', 'tr')).toBe('Ash-Shiʿrā al-Yamāniyya')
    expect(pronounce('الإِكْلِيل الشَّمَالِيّ', 'en')).toBe('Al-Iklīl ash-Shamālī')
    expect(pronounce('الدَّبَرَان', 'ja')).toBe('アッ・ダバラーン')
    expect(pronounce('سُهَيْل', 'ru')).toBe('Сухайль')
    expect(pronounce('الدَّبَرَان', 'ur')).toBe('الدَّبَرَان')
  })
  it('every Arabic name of every star and constellation, in every language, in that language’s letters', () => {
    const vocs = [...Object.values(ar2.constellations as Record<string, { voc: string }>).map((c) => c.voc), ...Object.values(ar2.stars as Record<string, { voc?: string }>).map((s) => s.voc ?? '')].filter(Boolean)
    for (const lang of LANGS) {
      for (const v of vocs) {
        const p = pronounce(v.replace(/\s+[0-9]+$/, ''), lang)
        expect(p, `${lang} ${v}`).not.toBe('')
        if (ARABIC.has(lang)) expect(p).toBe(v.replace(/\s+[0-9]+$/, ''))
        else if (SCRIPT[lang]) expect(p, `${lang} ${v} → ${p}`).toMatch(SCRIPT[lang]!)
        else expect(p, `${lang} ${v} → ${p}`).toMatch(/^[A-Za-zÀ-ɏḀ-ỿʿʾ· \-]+$/)
      }
    }
  }, 300_000)
  it('the sounds keep the article, the long vowels and the doubled letters', () => {
    expect(sounds('العَيُّوق').map((t) => ('v' in t ? t.v : t.k)).join(' ')).toBe('a l hy 3 a y y U q')
  })
})

describe('the star card and the map labels in every language', () => {
  const named = (cat: typeof stars) => Array.from({ length: cat.n }, (_, i) => i).filter((i) => names.names[String(cat.hip[i])])
  const all = [...named(stars).map((i) => [stars, i] as const), ...named(deep).map((i) => [deep, i] as const)]
  it('the Arabic name first, with its pronunciation outside Arabic (Aldebaran, Sirius, Canopus)', () => {
    const at = (hip: number) => stars.hip.indexOf(hip)
    const en = starCard(stars, at(21421), names, cons, src, 'en')
    expect(en.title).toBe('الدبران')
    expect(en.lines).toEqual(['Ad-Dabarān'])
    expect(en.rows[0].value).toBe('الدبران')
    expect(en.rows[0].sub).toBe('Ad-Dabarān')
    expect(en.rows[1].value).toBe('Aldebaran')
    expect(starLabel(stars, at(32349), names, 'hi')).toBe(pronounce('الشِّعْرَى اليَمَانِيَّة', 'hi'))
    expect(starCard(stars, at(30438), names, cons, src, 'ja').title).toBe('سهيل')
    expect(starCard(stars, at(21421), names, cons, src, 'ar').title).toBe('الدبران')
    // no Arabic name: the IAU name (Mimosa's «ميموسا» is its Latin name in Arabic letters)
    expect(starCard(stars, at(62434), names, cons, src, 'en').title).toBe('Mimosa')
  })
  it('the constellation in Arabic first, then its pronunciation and its own name when that is no myth’s', () => {
    expect(consName('CMa', cons, names, 'en')).toBe('الكلب الأكبر · Al-Kalb al-Akbar · Great Dog')
    expect(consName('Ori', cons, names, 'en')).toBe('الجبار · Al-Jabbār')
    expect(consName('Ind', cons, names, 'hi')).toBe(`الهندي · ${pronounce('الهِنْدِيّ', 'hi')}`)
    expect(consName('Hya', cons, names, 'ar')).toBe('الشجاع')
    expect(consName('Vel', cons, names, 'en')).toBe('Sails')
    expect(consName('Vel', cons, names, 'ar')).toBe('')
  })
  it('no god’s or myth figure’s name and no omen, in any language, on any card or label', () => {
    for (const lang of LANGS) {
      for (const [cat, i] of all) {
        const c = starCard(cat, i, names, cons, src, lang)
        const text = [c.title, ...c.lines, ...c.rows.map((r) => r.value), starLabel(cat, i, names, lang) ?? ''].join(' | ')
        // each shown name whole (an Arabic or Indic name may sit inside another word: «ران» in «الدبران»), and the Latin
        // ones as words anywhere
        for (const part of text.split(/\s*[|·]\s*/)) {
          const p = part.replace(/\s+[0-9]+$/, '').trim()
          expect(MYTH_SET.has(p), `${lang} HIP ${cat.hip[i]}: ${p} in ${text}`).toBe(false)
        }
        expect(text, `${lang} HIP ${cat.hip[i]}`).not.toMatch(MYTH_LATIN)
        expect(text, `${lang} HIP ${cat.hip[i]}`).not.toMatch(OMEN_NAME)
        expect(text).not.toMatch(/Sadal|Sadach|Matar\b/)
      }
    }
  }, 300_000)
  it('wherever a star has an Arabic name, its card starts with it, in every language', () => {
    for (const lang of LANGS) {
      for (const [cat, i] of all) {
        const hip = String(cat.hip[i])
        if (ar2.stars[hip]?.kind !== 'arabic') continue
        const c = starCard(cat, i, names, cons, src, lang)
        expect(c.title, `${lang} ${hip}`).toBe(names.names[hip].ar)
        expect(c.rows[0].value.startsWith(names.names[hip].ar), `${lang} ${hip}`).toBe(true)
      }
    }
  }, 300_000)
})
