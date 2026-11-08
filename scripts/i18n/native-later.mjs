// The app's native strings in the later languages (add-on 0072-add158 §1.8: «نصوص iOS وأندرويد الأصلية للغات الجديدة حتى
// 100٪»): Android's res/values-xx (the widget list, Quick Settings' tile, the recitation notification) and iOS's
// xx.lproj (the permission texts, the App Shortcuts and Siri phrases, the App Intents, the icon menu), written from
// scripts/i18n/native-later.json, the one table of them.
//
// Each string there has its source: `from` names the pack entry it repeats word for word (web/src/i18n/packs/<code>.json,
// the same words the interface already shows: a widget's name, a situation, «Open a situation's dhikr» as the shortcuts'
// help names it), or `machine`, a new machine translation (Claude Opus 5.5, from the English and the Arabic beside it,
// with the language's glossary; marked «ترجمة آلية» as every later language is, CLAUDE.md §4). No ayah or hadith text.
//
// The folders by the registry's tags (shared/langs.ts): Apple's <tag>.lproj (zh-Hans, uz-Cyrl, ckb, fil, and the code
// for the others); Android's values-<code>, or values-b+<tag> where the tag has a script or a three-letter language
// (values-b+zh+Hans, values-b+uz+Cyrl, values-b+ckb, values-b+fil), which Android 7+ matches by script.
//
//   node scripts/i18n/native-later.mjs [--android] [--ios]      (both when neither is named)
// CLAUDE.md §14: a run for Android writes nothing under web/ios, and one for iOS nothing under web/android.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { androidDirOf, iosDirOf } from './lib.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const RES = path.join(ROOT, 'web/android/app/src/main/res')
const APP = path.join(ROOT, 'web/ios/App/App')
const TABLE = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/i18n/native-later.json'), 'utf8'))
const argv = process.argv.slice(2)
const both = !argv.includes('--android') && !argv.includes('--ios')
const ANDROID = both || argv.includes('--android')
const IOS = both || argv.includes('--ios')

const xml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/^([@?])/, '\\$1')
const strings = (t) => t.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')

/** The keys of a native file, in the Arabic file's order (Android's values/, iOS's ar.lproj/). */
function keysOf(file, kind) {
  const text = fs.readFileSync(file, 'utf8')
  const re = kind === 'android' ? /<string\s+name="([^"]+)"/g : /^\s*"((?:[^"\\]|\\.)*)"\s*=/gm
  return [...text.matchAll(re)].map((m) => (kind === 'ios' ? m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : m[1]))
}

const ANDROID_FILES = ['alert_strings.xml', 'widget_names_strings.xml', 'widget_strings.xml']
const IOS_FILES = ['AppShortcuts.strings', 'Countdown.strings', 'InfoPlist.strings', 'Localizable.strings']
const HEAD_ANDROID = (code) =>
  `<!-- Made by scripts/i18n/native-later.mjs from scripts/i18n/native-later.json (add-on 0072-add158 §1.8): ${code}, machine translation\n     like the rest of the interface in this language (CLAUDE.md §4); the words the interface already has are its pack's. -->`
const HEAD_IOS = (code) => `/* Made by scripts/i18n/native-later.mjs from scripts/i18n/native-later.json (add-on 0072-add158 §1.8): ${code}, machine translation
   like the rest of the interface in this language (CLAUDE.md §4); the words the interface already has are its pack's. */`

let written = 0
for (const [code, table] of Object.entries(TABLE)) {
  if (code.startsWith('_')) continue
  const t = (id) => {
    const v = table[id]
    if (!v || typeof v.t !== 'string' || !v.t.trim()) throw new Error(`${code} ${id}: no text in native-later.json`)
    return v.t
  }
  if (ANDROID) {
    const dir = path.join(RES, androidDirOf(code))
    fs.mkdirSync(dir, { recursive: true })
    for (const f of ANDROID_FILES) {
      const lines = keysOf(path.join(RES, 'values', f), 'android').map((k) => `    <string name="${k}">${xml(t(`android:${f}#${k}`))}</string>`)
      fs.writeFileSync(path.join(dir, f), `<?xml version="1.0" encoding="utf-8"?>\n${HEAD_ANDROID(code)}\n<resources>\n${lines.join('\n')}\n</resources>\n`)
      written++
    }
  }
  if (IOS) {
    const dir = path.join(APP, iosDirOf(code))
    fs.mkdirSync(dir, { recursive: true })
    for (const f of IOS_FILES) {
      const lines = keysOf(path.join(APP, 'ar.lproj', f), 'ios').map((k) => `"${strings(k)}" = "${strings(t(`ios:${f}#${k}`))}";`)
      fs.writeFileSync(path.join(dir, f), `${HEAD_IOS(code)}\n\n${lines.join('\n')}\n`)
      written++
    }
  }
}
console.log(`native-later: ${written} files (${[ANDROID && 'android', IOS && 'ios'].filter(Boolean).join(', ')})`)
