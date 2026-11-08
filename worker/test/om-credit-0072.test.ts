// Open-Meteo's credit (D6, D7; add-ons 0072-add147 §3 and 0072-add148; approved and in every build by add-on
// 0072-add150 §5, its build switches removed by add-on 0072-add158 §2.1): the strings in the ten languages, the
// weather's card, and the licence link of «المصادر والشكر»; web/e2e/om-credit-0072.spec.ts checks them on the page.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import registry from '../../data/sources.json'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { CREDIT_TEXT, weatherCard, OPEN_METEO_SITE } = await import('../../web/src/v2/home/sky/weather-credit')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const

describe('in every build (add150 §5; the build switches removed, add158 §2.1)', () => {
  it('no build switch is left, and no env file of the web app names one', () => {
    for (const f of ['web/src/v2/home/sky/weather-credit.ts', 'web/src/v2/home/sky/SkyTop.tsx', 'web/src/v2/home/sky/LookSettings.tsx', 'web/vite.config.ts']) expect(read(f), f).not.toMatch(/VITE_OM_CREDIT|creditSwitches/)
    for (const f of fs.readdirSync(path.join(ROOT, 'web')).filter((f) => f.startsWith('.env'))) expect(read(`web/${f}`), f).not.toMatch(/VITE_OM_CREDIT/)
  })
  it('D6: SkyTop draws the temperature as the button that opens the card, and only so; D7: the line on every look but «الأصلي»', () => {
    const top = read('web/src/v2/home/sky/SkyTop.tsx')
    expect(top.match(/data-testid="sky-temp"/g)?.length).toBe(1)
    expect(top).toContain('<button ref={el} type="button" className="sky-temp is-credit" style={style} aria-label={label} aria-haspopup="dialog" onClick={onCard} data-testid="sky-temp">')
    expect(top).not.toContain('href={OPEN_METEO_SITE}')
    const look = read('web/src/v2/home/sky/LookSettings.tsx')
    expect(look).toContain('{value !== HOME_LOOK_DEFAULT && <WeatherSource lang={lang} />}')
    // the control's own CSS touches only .is-credit: .sky-temp itself is as it was
    const css = read('web/src/v2/home/sky/sky-top.css')
    expect(css).toMatch(/\.sky-temp \{\n  position: absolute;\n  top: 12px;\n  right: 18px;\n  height: 22px;\n  padding: 0 7px;[\s\S]*?pointer-events: none;\n\}/)
  })
})

describe('the strings: ten languages, nothing Latin inside the Arabic or the Urdu', () => {
  it('D7 in Arabic exactly as Talal approved it (add150 §5)', () => {
    expect(CREDIT_TEXT.ar.look.replace('{name}', CREDIT_TEXT.ar.name)).toBe('طقس مكانك من خدمة أوبن ميتيو، بموضع تقريبي')
  })
  it('every key in every language, the same placeholders, calm wording', () => {
    const flat = (o: object): Record<string, string> => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : Object.entries(flat(v)).map(([k2, v2]) => [`${k}.${k2}`, v2]))))
    const ar = flat(CREDIT_TEXT.ar)
    for (const l of LANGS) {
      const x = flat(CREDIT_TEXT[l])
      expect(Object.keys(x).sort(), l).toEqual(Object.keys(ar).sort())
      for (const [k, v] of Object.entries(x)) {
        expect(v, `${l}.${k}`).toBeTruthy()
        expect((v.match(/\{\w+\}/g) ?? []).sort(), `${l}.${k}`).toEqual((ar[k].match(/\{\w+\}/g) ?? []).sort())
        expect(v).not.toMatch(/[!！]/)
      }
    }
    for (const l of ['ar', 'ur'] as const) for (const [k, v] of Object.entries(flat(CREDIT_TEXT[l]))) expect(/[A-Za-z]/.test(v.replace(/\{\w+\}/g, '')), `${l}.${k}`).toBe(false)
  })
})

describe('the weather\'s card', () => {
  it('the temperature, the weather, and the source linked where the data shows', () => {
    const c = weatherCard({ state: 'rain', cloud: 96, precip: 0.8, temp: 19, at: '' }, '١٩°', 'ar')
    expect(c).toEqual({ kind: 'weather', title: 'الطقس الآن', lines: ['الحرارة الآن ١٩°', 'مطر'], rows: [], link: { href: 'https://open-meteo.com/', text: 'بيانات الطقس من أوبن ميتيو' } })
    expect(weatherCard({ state: 'clear', cloud: 5, precip: 0, temp: 24, at: '' }, '24°', 'en').link).toEqual({ href: OPEN_METEO_SITE, text: 'Weather data by Open-Meteo' })
  })
  it('the card opens the link with no opener and no referrer', () => {
    expect(read('web/src/v2/home/sky/SkyCard.tsx')).toContain('<a className="sky-card-link" href={card.link.href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" data-testid="sky-card-link">')
  })
})

describe('«المصادر والشكر»', () => {
  it('every row written in the file is a row of the registry: none swallowed by a merge', () => {
    // f9f7f348 (integration-1.2-0072) lost a «},{» between Open-Meteo's row and the next: JSON kept the last of each
    // duplicate key, so Open-Meteo's row (its name, licence and link) vanished from the page.
    const written = [...read('data/sources.json').matchAll(/^ {3}"id": "([^"]+)",$/gm)].map((m) => m[1])
    expect(written).toEqual((registry.sources as { id: string }[]).map((s) => s.id))
  })
  it('Open-Meteo\'s licence link is the licence page\'s own address (on in every build: a URL fix only)', () => {
    type Src = { id: string; licence?: { name: string; url: string }; site?: string }
    const om = (registry.sources as unknown as Src[]).find((s) => s.id === 'sky-open-meteo')!
    expect(om.licence?.url).toBe('https://open-meteo.com/en/licence')
    expect(om.site).toBe('https://open-meteo.com/')
  })
})
