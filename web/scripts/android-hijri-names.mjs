// The Hijri (Umm al-Qura) month and era names of the app's ten languages, from CLDR (reply 0067), for the Android app:
// Android's web view writes the Gregorian month names and «BC» for an Umm al-Qura date in every language but Arabic
// («May 4, 1448 BC» for «Jumada I 4, 1448 AH»; checked on WebView 113 and 145), where the iPhone and the browsers write
// CLDR's own. Made with Node's full ICU (its CLDR version is written into the file); web/src/native/android/hijri.ts
// puts these names in the web view's own parts, in its own order and digits.
//   cd web && node scripts/android-hijri-names.mjs
// (hijri-names.ts has since gone through withPacks by hand, 8c65233c: this mode writes its table without that wrapper.)
// The later languages (add-on 0072-add158 §3, build-12: Android 10 wrote «Mei 1448» for Jumada I in Swahili, «Mai 1448» in
// German), every built language of shared/langs.ts that is not one of the nine, into their own file:
//   cd web && node scripts/android-hijri-names.mjs --later
// keyed as hijri.ts reads a locale (its first subtag: fil, ckb, uz), from CLDR for the language's tag (uz-Cyrl), except:
//   - Central Kurdish (ckb): CLDR has no Umm al-Qura names for it (Latin «Jumada I» inside the Kurdish), so Iraqi
//     Arabic's, as digits.ts HIJRI_NEAREST writes its Hijri dates on every engine;
//   - Pashto: CLDR's Pashto Hijri date has Latin letters («جماد I», «AH»), so Afghanistan's Dari (fa-AF), the nearby
//     locale digits.ts and the FormatJS polyfill already give its Hijri dates (add-on 0072-add159);
//   - a language whose CLDR Umm al-Qura months are numbers (Chinese «1448年5月», Japanese): none, the engine's numbered
//     month is CLDR's own.
import fs from 'node:fs'
import path from 'node:path'

const WEB = path.resolve(import.meta.dirname, '..')
const LATER = process.argv.includes('--later')
const NINE = ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']
const SOURCE = { ckb: 'ar-IQ', ps: 'fa-AF' }
const registry = LATER ? (await import(path.join(WEB, '../shared/langs.ts'))).LANG_REGISTRY : []
const later = registry
  .filter((l) => l.status === 'built' && l.code !== 'ar' && !NINE.includes(l.code))
  .map((l) => ({ key: l.tag.split('-')[0], tag: SOURCE[l.tag.split('-')[0]] ?? l.tag }))
const LANGS = LATER ? later : NINE.map((l) => ({ key: l, tag: l }))
const num = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', timeZone: 'UTC' })
const monthOf = (d) => Number(num.formatToParts(d).find((p) => p.type === 'month').value)
// A day in each of the twelve months.
const days = new Map()
for (let t = Date.UTC(2026, 0, 1, 12); days.size < 12; t += 86_400_000) {
  const d = new Date(t)
  if (!days.has(monthOf(d))) days.set(monthOf(d), d)
}
const part = (tag, opts, d, type) => new Intl.DateTimeFormat(tag, { ...opts, timeZone: 'UTC' }).formatToParts(d).find((p) => p.type === type)?.value ?? ''
const out = {}
for (const { key, tag: t } of LANGS) {
  const tag = `${t}-u-ca-islamic-umalqura`
  const months = (style) => Array.from({ length: 12 }, (_, i) => part(tag, { month: style, day: 'numeric', year: 'numeric' }, days.get(i + 1), 'month'))
  if (months('long').every((m) => /^\p{Nd}+$/u.test(m))) continue
  out[key] = { long: months('long'), short: months('short'), era: part(tag, { day: 'numeric', month: 'long', year: 'numeric' }, days.get(1), 'era') }
}
const q = (t) => `'${t.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
const entries = () => Object.entries(out).map(([l, v]) => `  ${/^[a-z]+$/.test(l) ? l : q(l)}: {\n    long: [${v.long.map(q).join(', ')}],\n    short: [${v.short.map(q).join(', ')}],\n    era: ${q(v.era)},\n  },`).join('\n')
if (LATER) {
  const file = path.join(WEB, 'src/native/android/hijri-names-later.ts')
  fs.writeFileSync(
    file,
    `// Made by web/scripts/android-hijri-names.mjs --later from CLDR ${process.versions.cldr} (ICU ${process.versions.icu}, Node ${process.versions.node}): the Umm al-Qura
// month names (long and short) and the era of the later built languages (shared/langs.ts), as CLDR writes them for the
// iPhone and the browsers, keyed by the locale's first subtag; Central Kurdish as Iraqi Arabic and Pashto as Dari, and
// none for a language whose CLDR months are numbers (the script's header). Read by hijri.ts with hijri-names.ts.
export const HIJRI_NAMES_LATER: Record<string, { long: string[]; short: string[]; era: string }> = {
${entries()}
}
`,
  )
  console.log(`android-hijri-names: ${Object.keys(out).length} later languages (${Object.keys(out).join(' ')}), CLDR ${process.versions.cldr} → ${path.relative(WEB, file)}`)
  process.exit(0)
}
const file = path.join(WEB, 'src/native/android/hijri-names.ts')
fs.writeFileSync(
  file,
  `// Made by web/scripts/android-hijri-names.mjs from CLDR ${process.versions.cldr} (ICU ${process.versions.icu}, Node ${process.versions.node}): the Umm al-Qura month
// names (long and short) and the era of each language but Arabic, as CLDR writes them for the iPhone and the browsers.
export const HIJRI_NAMES: Record<string, { long: string[]; short: string[]; era: string }> = {
${Object.entries(out).map(([l, v]) => `  ${l}: {\n    long: [${v.long.map(q).join(', ')}],\n    short: [${v.short.map(q).join(', ')}],\n    era: ${q(v.era)},\n  },`).join('\n')}
}
`,
)
console.log(`android-hijri-names: ${LANGS.length} languages, CLDR ${process.versions.cldr} → ${path.relative(WEB, file)}`)
