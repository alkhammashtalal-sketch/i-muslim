// The phone's text size on Android (27 December 2026). Its web view multiplied every size a page writes by it, the words in the welcome's
// painting too: at 130 % «مسلم» stood across its ring and the ayah against its cloud's edge (run 52111593476, Android 10 and 16). Now the web
// view leaves the sizes as they are written, and the page is told the phone's own and gives it to what is in rem, as on the iPhone.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { androidTextScale } from '../../web/src/native/android/phone-text'
import { applyPhoneScale, PHONE_STEP_MAX } from '../../web/src/text-size'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const JAVA = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim'

/** A page that has nothing but a root to write on. */
const page = () => {
  const props = new Map<string, string>()
  return { doc: { documentElement: { style: { getPropertyValue: (n: string) => props.get(n) ?? '', setProperty: (n: string, v: string) => void props.set(n, v) } }, body: null } as unknown as Document, props }
}
afterEach(() => vi.unstubAllGlobals())

describe('the phone’s text size on Android', () => {
  it('is what the app’s own part says, and nothing where nobody says', () => {
    expect(androidTextScale({ MuslimPhoneText: { scale: () => 1.3 } })).toBe(1.3)
    expect(androidTextScale({})).toBeNull()
    for (const s of [0, -1, NaN, Infinity, '1.3', undefined]) expect(androidTextScale({ MuslimPhoneText: { scale: () => s } }), String(s)).toBeNull()
    expect(androidTextScale({ MuslimPhoneText: { scale: () => { throw new Error('gone') } } })).toBeNull()
  })

  it.each([
    [0.85, '1'],
    [1, '1'],
    [1.15, '1.15'],
    [1.3, '1.3'],
    [2, '2'],
    [2.4, '2'],
  ])('at %s of the phone the page’s root is %s, between 100 % and 200 % as on the iPhone', (scale, want) => {
    vi.stubGlobal('MuslimPhoneText', { scale: () => scale })
    const { doc, props } = page()
    applyPhoneScale(doc)
    expect(props.get('--phone-scale')).toBe(want)
  })

  // before 1.4.0 the web view multiplied the three choices alike; a choice kept on the phone does not shrink by the update
  it.each([
    [1, 100, 93.75, 118.75],
    [1.15, 115, 107.8, 136.6],
    [1.3, 130, 121.9, 154.4],
    [2, 200, 157.9, 200],
  ])('at %s of the phone «حسب إعداد الجوال» is %s %%, «صغير» %s %% and «كبير» %s %%, and none is past 200 %%', (scale, md, sm, lg) => {
    vi.stubGlobal('MuslimPhoneText', { scale: () => scale })
    const { doc, props } = page()
    applyPhoneScale(doc)
    const css = read('web/src/styles/tokens.css')
    const of = (step: string) => {
      const m = new RegExp(`:root\\[data-font='${step}'\\] \\{\\s*font-size: calc\\(([\\d.]+)% \\* var\\((--[a-z-]+), 1\\)\\);`).exec(css)!
      return Number(m[1]) * Number(props.get(m[2]))
    }
    expect(of('md')).toBeCloseTo(md, 0)
    expect(of('sm')).toBeCloseTo(sm, 0)
    expect(of('lg')).toBeCloseTo(lg, 0)
    expect(of('lg')).toBeLessThanOrEqual(200)
    expect(118.75 * PHONE_STEP_MAX).toBeLessThanOrEqual(200)
  })

  it('where the app’s part says nothing (a browser, the iPhone) the page reads as it did', () => {
    const { doc, props } = page()
    applyPhoneScale(doc)
    expect(props.get('--phone-scale')).toBe('1')
    // the iPhone's «صغير» and «كبير» stay fixed steps (reply 0047)
    expect(props.has('--phone-step')).toBe(false)
  })

  it('the web view leaves the sizes as written and has the page’s answer before the page is asked for; a change of the setting opens the activity anew', () => {
    const java = read(`${JAVA}/PhoneTextPlugin.java`)
    const load = java.slice(java.indexOf('public void load()'), java.indexOf('public static final class Size'))
    expect(load).toContain('getSettings().setTextZoom(100)')
    expect(load).toContain('addJavascriptInterface(new Size(getContext()), "MuslimPhoneText")')
    expect(java).toMatch(/@JavascriptInterface\s+public float scale\(\) \{\s+return context\.getResources\(\)\.getConfiguration\(\)\.fontScale;/)
    const main = read(`${JAVA}/MainActivity.java`)
    expect(main.indexOf('registerPlugin(PhoneTextPlugin.class);')).toBeGreaterThan(0)
    expect(main.indexOf('registerPlugin(PhoneTextPlugin.class);')).toBeLessThan(main.indexOf('super.onCreate('))
    expect(read('web/android/app/src/main/AndroidManifest.xml')).not.toMatch(/configChanges="[^"]*fontScale/)
  })
})
