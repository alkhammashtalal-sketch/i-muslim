// Translations of the meanings of the Quran from QuranEnc (source ط, reply 0032 part A), through its official API,
// one request a second: for each key, /translation/sura/{key}/{sura} for the 114 suras. Raw responses are kept as
// received in data/raw/quranenc/{key}/{sura}.json (outside git); data/raw/quranenc/MANIFEST.json records each key's
// version and last update from /translations/list, the time of the fetch, and every file's sha256. Resumable (a file
// already present and parsable is not fetched again). Any 429 stops the run.
//   node scripts/ingest/quranenc-fetch.mjs
// A new version of a key already fetched (sources-terms ب/ط: «التحديث مع كل إصدار»), a run of its own: the key's files
// on disk move to data/raw/quranenc/_old/{key}@{version}/ (kept, never deleted: what next was loaded from, compared by
// scripts/index/meaning-updates.mjs), then the 114 suras are fetched again at today's version.
//   node scripts/ingest/quranenc-fetch.mjs --update german_rwwad,somali_yacob,yoruba_mikail
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'data/raw/quranenc')
export const KEYS = {
  fr: 'french_rashid', es: 'spanish_garcia', tr: 'turkish_rwwad', id: 'indonesian_affairs', ur: 'urdu_junagarhi', hi: 'hindi_omari',
  fa: 'persian_ih', ps: 'pashto_rwwad', ug: 'uyghur_saleh', ku: 'kurdish_bamoki', zh: 'chinese_makin', ta: 'tamil_omar', ml: 'malayalam_kunhi',
  ff: 'fulani_rwwad', ja: 'japanese_saeedsato', vi: 'vietnamese_rwwad', th: 'thai_rwwad', km: 'khmer_rwwad', tl: 'tagalog_rwwad',
  bs: 'bosnian_rwwad', sr: 'serbian_rwwad', az: 'azeri_musayev', uz: 'uzbek_rwwad', ky: 'kyrgyz_hakimov', si: 'sinhalese_mahir',
  te: 'telugu_muhammad', as: 'assamese_rafeeq',
}
// Add-on 0072-add60 §7 (Talal, 1 November): every other language of /translations/list (fetched 1 November 2026), with
// QuranEnc's own ISO code. One key per language: the Rowad Translation Center's («*_rwwad», as most of the 27) where a
// language has several, else the one most recently updated (Amharic: amharic_sadiq). The 13 African languages are aa,
// ak, am, ha, ln, mos, nqo, om, rn, rw, so, sw, yo. Built apart (data/processed/meanings-add60.jsonl), so the 27 and
// their file stay as they were.
export const KEYS_ADD60 = {
  aa: 'afar_hamza', ak: 'asante_harun', am: 'amharic_sadiq', ceb: 'bisayan_rwwad', de: 'german_rwwad', gu: 'gujarati_omari', ha: 'hausa_gummi',
  hr: 'croatian_rwwad', kn: 'kannada_hamza', ln: 'lingala_zakaria', lt: 'lithuanian_rwwad', mdh: 'maguindanao_rwwad', mk: 'macedonian_group',
  mos: 'moore_rwwad', nl: 'dutch_center', nqo: 'ankobambara_dayyan', om: 'oromo_rwwad', pa: 'punjabi_arif', pt: 'portuguese_nasr',
  rn: 'ikirundi_gehiti', ro: 'romanian_project', rw: 'kinyarwanda_assoc', so: 'somali_yacob', sq: 'albanian_rwwad', sv: 'swedish_rwwad',
  sw: 'swahili_rwwad', tg: 'tajik_arifi', yo: 'yoruba_mikail',
}
// Add-on 0072-add158 §1.6 (Talal, 8 November 2026 12:46: «الأشياء اللي أوريدي في مصادر موثوقة ما يحتاج نراجع عليها،
// ناخذها ونضيفها ونربطها»): Russian and Italian by the Rowad Translation Center's keys. QuranEnc's own API serves them
// (/translation/sura) and its home page lists them with their version and date, though /translations/list does not;
// their version, date and title are read from that page (https://quranenc.com/en/home), one request.
export const KEYS_158 = { ru: 'russian_rwwad', it: 'italian_rwwad' }
// Add-on 0072-add216 §1 (Talal, 20 November 2026 16:22, «نعم»; decision 230 (أ) of 1.3): the seven languages of the 16
// added with an English interface whose meanings the app did not have, by the keys of the survey of add212–add213
// (docs/languages-world.md §1, QuranEnc's home page read 20 November 2026). Each is outside /translations/list and served
// by /translation/sura (200, seven ayat for al-Fatiha in the survey), read as KEYS_158 are. One key per language.
// Korean has two: the Rowad Translation Center's (korean_rwwad 1.0.11, fetched 20 November 2026) has no text for suras
// 14 to 35 (1,955 ayat empty), so Korean takes korean_hamid, whole, rather than the rule of KEYS_ADD60 (Rowad's first).
// Circassian's only key (circassian_rwwad 1.0.1) has text for suras 1 to 3 alone (640 ayat): it is taken as it is
// (PARTIAL_216), the other ayat showing what a language without a translation shows. Built apart
// (data/processed/meanings-add216.jsonl, quranenc-build.mjs --add216).
export const KEYS_216 = {
  dag: 'dagbani_ghatubo', ilp: 'iranun_sarro', kbd: 'circassian_rwwad', ko: 'korean_hamid', lg: 'luganda_foundation', luy: 'luhya_center', yao: 'yaw_silika',
}
/** The keys of KEYS_216 QuranEnc serves in part: their empty ayat are left out of the build, the rest checked. */
export const PARTIAL_216 = { circassian_rwwad: 640 }
/** The decision each key outside the list is taken by (MANIFEST.json). */
const OFF_LIST = { ...Object.fromEntries(Object.values(KEYS_158).map((k) => [k, 'add-on 0072-add158 §1.6'])), ...Object.fromEntries(Object.values(KEYS_216).map((k) => [k, 'add-on 0072-add216 §1'])) }
const OFF_LIST_LANG = { ...KEYS_158, ...KEYS_216 }
const HOME = 'https://quranenc.com/en/home'
/** A key's card on QuranEnc's home page: «29/03/2026 - V1.0.1», its title, its «Translated by …» line, then its
 *  «Browse Translation» link. `by`: that line's name (add216: Iranun's title names no translator), else null. */
export function homeCard(html, key) {
  const at = html.indexOf(`/browse/${key}"`)
  if (at < 0) return null
  const before = html.slice(Math.max(0, at - 6000), at)
  const vs = [...before.matchAll(/(\d\d)\/(\d\d)\/(\d{4})\s*-\s*V(\d+\.\d+\.\d+)/g)]
  const ts = [...before.matchAll(/<h2 class="fs16[^"]*">\s*([^<]*?)\s*<\/h2>/g)]
  if (!vs.length || !ts.length) return null
  const [, d, m, y, version] = vs[vs.length - 1]
  const tail = before.slice(before.lastIndexOf('</h2>'))
  const by = /<small>\s*Translated by\s+([^<]*?)\s*<\/small>/.exec(tail)?.[1]?.trim() || null
  return { version, date: `${y}-${m}-${d}`, title: ts[ts.length - 1][1].trim(), by }
}
const PACE_MS = 1000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let last = 0
async function get(url) {
  const wait = last + PACE_MS - Date.now()
  if (wait > 0) await sleep(wait)
  last = Date.now()
  const r = await fetch(url, { headers: { 'user-agent': 'Muslim-app/1.0 (+https://github.com/alkhammashtalal-sketch/i-muslim)' } })
  if (r.status === 429) throw new Error(`429 at ${url}: stopped`)
  if (!r.ok) throw new Error(`${r.status} at ${url}`)
  return r.text()
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  fs.mkdirSync(RAW, { recursive: true })
  const argv = process.argv.slice(2)
  const UPDATE = new Set(argv.includes('--update') ? String(argv[argv.indexOf('--update') + 1] ?? '').split(',').filter(Boolean) : [])
  const list = JSON.parse(await get('https://quranenc.com/api/v1/translations/list'))
  // The titles localised in our ten interface languages (the translator's name as QuranEnc writes it in each).
  for (const loc of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']) {
    const f = path.join(RAW, `list-${loc}.json`)
    if (!fs.existsSync(f)) fs.writeFileSync(f, await get(`https://quranenc.com/api/v1/translations/list?localization=${loc}`))
  }
  const byKey = new Map((list.translations ?? list).map((t) => [t.key, t]))
  // A key already fetched keeps its manifest entry (the version of the files on disk, not today's list's, which may be
  // newer: updating a translation is a run of its own, --update); a new key takes today's, with the time of its own fetch.
  const MAN = path.join(RAW, 'MANIFEST.json')
  const before = fs.existsSync(MAN) ? JSON.parse(fs.readFileSync(MAN, 'utf8')) : { keys: {}, files: {} }
  const manifest = { fetched_at: before.fetched_at ?? new Date().toISOString(), api: 'https://quranenc.com/api/v1/', keys: { ...before.keys }, files: { ...before.files } }
  const missing = Object.values({ ...KEYS, ...KEYS_ADD60 }).filter((k) => !byKey.has(k))
  if (missing.length) throw new Error(`keys not in /translations/list: ${missing.join(', ')} (stop: no substitute is chosen)`)
  // add-on 0072-add158 §1.6: the keys outside the list, by their card on the home page (one request, when needed)
  let home = null
  for (const key of Object.keys(OFF_LIST)) {
    if (byKey.has(key)) continue
    home ??= await get(HOME)
    const c = homeCard(home, key)
    if (!c) throw new Error(`${key}: no card on ${HOME} (stop: no substitute is chosen)`)
    byKey.set(key, { key, version: c.version, last_update: Math.floor(Date.parse(`${c.date}T00:00:00Z`) / 1000), title: c.title, ...(c.by ? { translated_by: c.by } : {}), language_iso_code: Object.entries(OFF_LIST_LANG).find(([, k]) => k === key)[0], listed: false, read_from: HOME })
  }
  for (const key of UPDATE) if (!before.keys?.[key]) throw new Error(`--update ${key}: not fetched before`)
  for (const [lang, key] of Object.entries({ ...KEYS, ...KEYS_ADD60, ...KEYS_158, ...KEYS_216 })) {
    const t = byKey.get(key)
    const old = before.keys?.[key]
    if (UPDATE.has(key)) {
      if (old.version === t.version) {
        console.log(`${lang} ${key} v${t.version}: already the list's version`)
        continue
      }
      // the files of the old version are kept apart (what next was loaded from), never deleted
      const keep = path.join(RAW, '_old', `${key}@${old.version}`)
      if (fs.existsSync(keep)) throw new Error(`${keep} exists: stop`)
      fs.mkdirSync(path.dirname(keep), { recursive: true })
      fs.renameSync(path.join(RAW, key), keep)
      fs.writeFileSync(path.join(keep, 'MANIFEST-entry.json'), JSON.stringify({ ...old, files: Object.fromEntries(Array.from({ length: 114 }, (_, i) => [`${i + 1}.json`, before.files?.[`${key}/${i + 1}.json`]])) }, null, 1))
      for (let s = 1; s <= 114; s++) delete manifest.files[`${key}/${s}.json`]
      console.log(`${lang} ${key}: v${old.version} → v${t.version} (the old files in ${path.relative(ROOT, keep)})`)
    } else {
      const kept = old && Array.from({ length: 114 }, (_, i) => before.files?.[`${key}/${i + 1}.json`]).every(Boolean)
      if (kept) continue
    }
    manifest.keys[key] = { lang, version: t.version, last_update: t.last_update, title: t.title, language_iso_code: t.language_iso_code, fetched_at: new Date().toISOString(), ...(t.listed === false ? { listed: false, read_from: t.read_from, ...(t.translated_by ? { translated_by: t.translated_by } : {}), decision: OFF_LIST[key] } : {}), ...(UPDATE.has(key) ? { previous: old.version } : {}) }
    fs.mkdirSync(path.join(RAW, key), { recursive: true })
    for (let s = 1; s <= 114; s++) {
      const f = path.join(RAW, key, `${s}.json`)
      let body = null
      if (fs.existsSync(f)) {
        try {
          JSON.parse(fs.readFileSync(f, 'utf8'))
          body = fs.readFileSync(f, 'utf8')
        } catch {}
      }
      if (!body) {
        body = await get(`https://quranenc.com/api/v1/translation/sura/${key}/${s}`)
        JSON.parse(body)
        fs.writeFileSync(f, body)
      }
      manifest.files[`${key}/${s}.json`] = crypto.createHash('sha256').update(body).digest('hex')
    }
    console.log(`${lang} ${key} v${t.version}: 114 suras`)
    fs.writeFileSync(MAN, JSON.stringify(manifest, null, 1))
  }
  console.log('done')
}
