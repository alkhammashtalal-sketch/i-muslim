// scripts/i18n/inventory.mjs and apply.mjs (add-on 0072-add152 §3 أ3): every interface string of a language is found,
// beside its Arabic and English, and a reviewed text goes back into exactly its literal.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { collectMaps, inventory } from '../../scripts/i18n/inventory.mjs'

const REPO = path.resolve(__dirname, '../..')
const EIGHT = ['ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']

type Entry = { id: string; ar: string | null; en: string | null; text: string | null; missing?: boolean; absent?: boolean; extra?: boolean; fallback_text?: string; machine_call: boolean; machine_marked: boolean; read_only?: boolean }
type Inv = { stats: { total: number; unclaimed_files: string[]; modules: Record<string, { entries: number; ar_keys: number }> }; strings: Entry[] }

describe('the inventory of the repository', () => {
  const maps = collectMaps()
  const inv: Record<string, Inv> = Object.fromEntries(['ar', ...EIGHT].map((l) => [l, inventory(l, { maps })]))

  it('leaves no file holding a language’s text unread', () => {
    for (const l of EIGHT) expect(inv[l].stats.unclaimed_files, l).toEqual([])
  })

  it('finds the known modules with their sizes', () => {
    const m = inv.ur.stats.modules
    expect(m['web/src/i18n/*.ts'].entries).toBeGreaterThan(280)
    for (const f of ['web/src/quran/mushaf/package-strings.ts', 'web/src/v2/home/strings.ts', 'web/src/v2/daily/strings-today.ts', 'web/src/native/widget-strings.ts', 'android:widget_strings.xml', 'ios:InfoPlist.strings', 'worker/src/config/messages.json'])
      expect(m[f]?.entries, f).toBeGreaterThan(0)
    expect(inv.ur.stats.total).toBeGreaterThan(2000)
  })

  it('gives every key of the Arabic an entry in each language (its text, or marked missing with what is shown instead)', () => {
    const arIds = new Set(inv.ar.strings.filter((e) => e.ar !== null).map((e) => e.id))
    for (const l of EIGHT) {
      const ids = new Set(inv[l].strings.map((e) => e.id))
      const lacking = [...arIds].filter((id) => !ids.has(id) && !/\.(zero|one|two|few|many)$/.test(id))
      expect(lacking, l).toEqual([])
      for (const e of inv[l].strings) if (e.text === null && e.ar !== null) expect(e.missing || e.absent, `${l} ${e.id}`).toBe(true)
    }
  })

  it('pairs each string with its own Arabic and English', () => {
    const e = inv.ur.strings.find((x) => x.id === 'web/src/quran/mushaf/package-strings.ts#PKG/download')!
    expect(e.ar).toBe('نزّل ({size})')
    expect(e.en).toMatch(/\{size\}/)
    expect(e.text).toMatch(/\{size\}/)
    expect(e.machine_call).toBe(true)
    expect(e.machine_marked).toBe(true)
    const i = inv.tr.strings.find((x) => x.id === 'web/src/i18n/*.ts#send')!
    expect(i.ar).toBe('إرسال')
    expect(i.en).toBe('Send')
    expect(inv.ur.strings.find((x) => x.id.startsWith('ios:InfoPlist.strings#'))!.read_only).toBe(true)
  })
})

describe('inventory and apply on a fixture tree', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-152-'))
  const w = (f: string, s: string) => (fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }), fs.writeFileSync(path.join(root, f), s))
  w('web/src/i18n/index.ts', "export const LANGS = [{ code: 'ar', reviewed: true }, { code: 'en', reviewed: true }, { code: 'ur', reviewed: false }, { code: 'ms', reviewed: false }]\n")
  w(
    'web/src/x/strings.ts',
    [
      "const en = { a: 'Download ({size})', b: 'Close', c: \"It's here\", d: 'Done', p: { other: '{n} days', one: '{n} day' } }",
      "const ar = { a: 'نزّل ({size})', b: 'أغلق', c: 'هنا', d: 'تم', p: { other: '{n} يوم' } }",
      'const machine = (o) => ({ ...en, ...o })',
      'const P = (other, one) => (one ? { one, other } : { other })',
      'const id = {',
      "  a: 'Unduh ({size})',",
      "  b: 'Tutup',",
      "  c: 'Di sini',",
      "  p: P('{n} hari'),",
      '}',
      'export const X = {',
      '  ar,',
      '  en,',
      '  id,',
      "  ur: machine({ a: 'ڈاؤن لوڈ ({size})', b: 'بند' }),",
      '  ms: {',
      '    ...id,',
      "    a: 'Muat turun ({size})',",
      '  },',
      '}',
      "export const LBL = { ar: 'اسم', en: 'Name', ur: `نام ${'x'}` }",
      '',
    ].join('\n'),
  )
  w('data/d.json', JSON.stringify({ t: { ar: 'نص', en: 'Text', ur: 'متن', ms: 'Teks' } }, null, 1))
  w('web/android/app/src/main/res/values/s.xml', '<resources>\n  <string name="k">مفتاح</string>\n</resources>\n')
  w('web/android/app/src/main/res/values-en/s.xml', '<resources>\n  <string name="k">Key</string>\n</resources>\n')
  w('web/android/app/src/main/res/values-ur/s.xml', '<resources>\n  <string name="k">کنجی</string>\n</resources>\n')
  w('web/ios/App/App/ur.lproj/InfoPlist.strings', '"K" = "کچھ";\n')
  w('web/ios/App/App/ar.lproj/InfoPlist.strings', '"K" = "شيء";\n')
  const env = { ...process.env, I18N_ROOT: root }
  const run = (script: string, ...args: string[]) => {
    try {
      return { out: execFileSync('node', [path.join(REPO, 'scripts/i18n', script), ...args], { env, encoding: 'utf8' }), code: 0 }
    } catch (e) {
      const x = e as { stdout: string; status: number }
      return { out: x.stdout, code: x.status }
    }
  }
  const inv = (l: string): Inv => {
    const out = path.join(root, `${l}.json`)
    run('inventory.mjs', l, out)
    return JSON.parse(fs.readFileSync(out, 'utf8'))
  }
  const byId = (i: Inv) => new Map(i.strings.map((e) => [e.id, e]))

  it('lists machine() texts, the base language a key falls back to, plural makers, JSON, Android and iOS', () => {
    const ur = byId(inv('ur'))
    expect(ur.get('web/src/x/strings.ts#X/a')).toMatchObject({ ar: 'نزّل ({size})', en: 'Download ({size})', text: 'ڈاؤن لوڈ ({size})', machine_call: true, machine_marked: true })
    expect(ur.get('web/src/x/strings.ts#X/c')).toMatchObject({ text: null, missing: true, fallback_text: "It's here" })
    expect(ur.get('web/src/x/strings.ts#LBL/')?.text).toBe("نام ${'x'}")
    expect(ur.get('data/d.json#t/')?.text).toBe('متن')
    expect(ur.get('android:s.xml#k')).toMatchObject({ ar: 'مفتاح', en: 'Key', text: 'کنجی' })
    expect(ur.get('ios:InfoPlist.strings#K')).toMatchObject({ ar: 'شيء', text: 'کچھ', read_only: true })
    const ms = byId(inv('ms'))
    expect(ms.get('web/src/x/strings.ts#X/b')).toMatchObject({ missing: true, fallback_text: 'Tutup' })
    expect(ms.get('web/src/x/strings.ts#X/a')?.text).toBe('Muat turun ({size})')
    const id = byId(inv('id'))
    expect(id.get('web/src/x/strings.ts#X/p.other')?.text).toBe('{n} hari')
  })

  it('writes a reviewed text into its literal only, adds a missing key, and refuses stale, placeholder and read-only changes', () => {
    const before = fs.readFileSync(path.join(root, 'web/src/x/strings.ts'), 'utf8')
    const ur = inv('ur')
    const set = (id: string, fixed: string, patch: Partial<Entry> = {}) => Object.assign(ur.strings.find((e) => e.id === id)!, { fixed_text: fixed }, patch)
    set('web/src/x/strings.ts#X/b', "بند کریں's")
    set('web/src/x/strings.ts#X/c', 'یہاں ہے')
    set('data/d.json#t/', 'متن "نیا"')
    set('android:s.xml#k', "چابی's")
    set('web/src/x/strings.ts#X/a', 'ڈاؤن لوڈ') // placeholder lost: refused
    set('ios:InfoPlist.strings#K', 'نیا') // read only: skipped
    set('web/src/x/strings.ts#LBL/', "نام نیا ${'x'}")
    set('web/src/x/strings.ts#X/d', 'ہو گیا') // a second key added to the same one-line object
    const f = path.join(root, 'ur-review.json')
    fs.writeFileSync(f, JSON.stringify(ur))
    const r = run('apply.mjs', f)
    expect(r.code).toBe(1)
    expect(r.out).toMatch(/6 written, 1 refused/)
    expect(r.out).toMatch(/refused web\/src\/x\/strings.ts#X\/a: placeholders differ/)
    const after = fs.readFileSync(path.join(root, 'web/src/x/strings.ts'), 'utf8')
    expect(after).toContain("b: 'بند کریں\\'s'")
    expect(after).toMatch(/ur: machine\(\{ a: 'ڈاؤن لوڈ \(\{size\}\)', b: 'بند کریں\\'s', c: 'یہاں ہے', d: 'ہو گیا' \}\)/)
    expect(after).toContain("ur: `نام نیا ${'x'}`")
    // nothing else changed
    expect(after.replace(/ur: machine\(.*\),/, '').replace(/ur: `.*` \}/, '')).toBe(before.replace(/ur: machine\(.*\),/, '').replace(/ur: `.*` \}/, ''))
    expect(JSON.parse(fs.readFileSync(path.join(root, 'data/d.json'), 'utf8')).t.ur).toBe('متن "نیا"')
    expect(fs.readFileSync(path.join(root, 'web/android/app/src/main/res/values-ur/s.xml'), 'utf8')).toContain("چابی\\'s")
    expect(fs.readFileSync(path.join(root, 'web/ios/App/App/ur.lproj/InfoPlist.strings'), 'utf8')).toContain('کچھ')
    const again = byId(inv('ur'))
    expect(again.get('web/src/x/strings.ts#X/b')?.text).toBe("بند کریں's")
    expect(again.get('web/src/x/strings.ts#X/c')?.text).toBe('یہاں ہے')
    // the same review applied again is stale for what it changed
    const r2 = run('apply.mjs', f)
    expect(r2.out).toMatch(/stale/)
  })

  it('adds a missing key to a multi-line object in its layout', () => {
    const ms = inv('ms')
    Object.assign(ms.strings.find((e) => e.id === 'web/src/x/strings.ts#X/b')!, { fixed_text: 'Tutup (ms)' })
    const f = path.join(root, 'ms-review.json')
    fs.writeFileSync(f, JSON.stringify(ms))
    expect(run('apply.mjs', f).code).toBe(0)
    const after = fs.readFileSync(path.join(root, 'web/src/x/strings.ts'), 'utf8')
    expect(after).toContain("    a: 'Muat turun ({size})',\n    b: 'Tutup (ms)',\n  },")
    expect(byId(inv('ms')).get('web/src/x/strings.ts#X/b')?.text).toBe('Tutup (ms)')
  })
})
