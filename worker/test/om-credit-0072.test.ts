// Open-Meteo's credit (D6, D7; add-ons 0072-add147 §3 and 0072-add148; approved and ON in every build by add-on
// 0072-add150 §5): the build switches, the strings in the ten languages, the weather's card, and the licence link of
// «المصادر والشكر». With the switches set to «off» the sky's temperature and «مظهر يومك» render exactly what they
// rendered before; web/e2e/om-credit-0072.spec.ts compares them on the page, to the pixel.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import registry from '../../data/sources.json'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { creditSwitches, CREDIT_TEXT, weatherCard, OPEN_METEO_SITE } = await import('../../web/src/v2/home/sky/weather-credit')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const

describe('the switches', () => {
  it('D6 (the card) and D7 (the line) are on in every build, as Talal approved (add150 §5); only «off» turns one off', () => {
    expect(creditSwitches({})).toEqual({ temp: 'card', look: true })
    expect(creditSwitches(undefined)).toEqual({ temp: 'card', look: true })
    expect(creditSwitches({ VITE_OM_CREDIT_CARD: 'false', VITE_OM_CREDIT_LINK: '1', VITE_OM_CREDIT_LOOK: 'no' })).toEqual({ temp: 'card', look: true })
    expect(creditSwitches({ VITE_OM_CREDIT_CARD: 'on', VITE_OM_CREDIT_LOOK: 'on' })).toEqual({ temp: 'card', look: true })
    // the quieter link wins only with the card turned off, and only when asked for
    expect(creditSwitches({ VITE_OM_CREDIT_LINK: 'on' })).toEqual({ temp: 'card', look: true })
    expect(creditSwitches({ VITE_OM_CREDIT_CARD: 'off', VITE_OM_CREDIT_LINK: 'on' })).toEqual({ temp: 'link', look: true })
    // all off: the quiet number of before, and no line
    expect(creditSwitches({ VITE_OM_CREDIT_CARD: 'off', VITE_OM_CREDIT_LOOK: 'off' })).toEqual({ temp: null, look: false })
  })
  it('no env file of the web app turns one off (or on)', () => {
    for (const f of fs.readdirSync(path.join(ROOT, 'web')).filter((f) => f.startsWith('.env'))) expect(read(`web/${f}`), f).not.toMatch(/VITE_OM_CREDIT/)
  })
  it('turned off, SkyTop draws the temperature as before, and «مظهر يومك» has no line', () => {
    const top = read('web/src/v2/home/sky/SkyTop.tsx')
    expect(top).toContain('const CREDIT = creditSwitches().temp')
    // the span of before, in the branch taken when the switch is off
    expect(top).toContain(`{CREDIT === null ? (
              <span className="sky-temp" style={{ ['--lc' as string]: L.ring.label, ['--lb' as string]: L.band ?? 'rgba(9,22,64,0.9)' }} role="img" aria-label={fill(t.tempNow, { n: tempText(lang, wx.temp) })} data-testid="sky-temp">
                <bdi dir="ltr" aria-hidden="true">{tempText(lang, wx.temp)}</bdi>
              </span>
            ) : (`)
    const look = read('web/src/v2/home/sky/LookSettings.tsx')
    expect(look).toContain('{LOOK_CREDIT && value !== HOME_LOOK_DEFAULT && <WeatherSource lang={lang} />}')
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
