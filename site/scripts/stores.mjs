// Writes the Play Store button of the two old download pages that carry it from site/src/stores.js (add-on 0072-add81
// §2.2; its name «بلاي ستور», add-on 0072-add179 §3). The home page of add-on 0072-add209 (index.html, app.js, i18n/)
// has its own Play Store pill, outside this script:
//   node site/scripts/stores.mjs
// Run it once after setting PLAY_STORE_URL there, the one line that flips the Play Store on: the disabled
// «بلاي ستور: قيد الاختبار» becomes «حمّله من بلاي ستور», a link to the store. worker/test/site-get-0072.test.ts fails
// until it has run.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { playButton } from '../src/stores.js'

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public')
export const STORE_PAGES = [
  ['get.html', 'ar'],
  ['en/get.html', 'en'],
]
/** The Play Store button as any of its two shapes writes it: a link, or the disabled pill. */
export const PLAY_TAG = /<(a|span) class="btn" data-store="google-play"[^>]*>[^<]*<\/\1>/g

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [file, lang] of STORE_PAGES) {
    const p = path.join(PUBLIC, file)
    const html = fs.readFileSync(p, 'utf8')
    const n = html.match(PLAY_TAG)?.length ?? 0
    if (n !== 1) throw new Error(`${file}: ${n} Play Store buttons, expected 1`)
    fs.writeFileSync(p, html.replace(PLAY_TAG, playButton(lang)))
    console.log(`${file}: ${playButton(lang)}`)
  }
}
