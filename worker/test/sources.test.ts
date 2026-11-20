// «المصادر والشكر» (reply 0033 §أ3): the registry against the data, the monthly check with a stubbed fetch, the cron
// dispatch, the status route, and «أبلغ عن خطأ» on POST /api/report (with the old shape still working).
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import registry from '../../data/sources.json'
import worker, { type Env } from '../src/index'
import { riyadhDay } from '../src/lib/keys'
import { handleReport, NOTE_MAX, parseSourceReport } from '../src/report'
import { checkSources, cleanVersion, handleSources, newer, QURANENC_LIST, SOURCES_CRON, sourcesStatus } from '../src/sources'
import { SqliteD1 } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']
const COLUMNS = ['id', 'source', 'kind', 'ref', 'url', 'text', 'text_en', 'text_search', 'embed_text', 'book', 'chapter', 'sura', 'aya', 'page']

/** Every migration, with the sample passages (data/samples, in git) loaded where the indexer puts them. */
function sampleDb(): SqliteD1 {
  const db = new DatabaseSync(':memory:')
  const files = fs.readdirSync(path.join(ROOT, 'worker/migrations')).filter((f) => f.endsWith('.sql')).sort()
  const run = (f: string) => db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations', f), 'utf8'))
  files.filter((f) => f < '0004').forEach(run)
  const ins = db.prepare(`INSERT INTO passages (${COLUMNS.join(', ')}, extra) VALUES (${COLUMNS.map(() => '?').join(', ')}, ?)`)
  for (const f of ['quran.sample.jsonl', 'aqeedah.sample.jsonl'])
    for (const line of fs.readFileSync(path.join(ROOT, 'data/samples', f), 'utf8').trim().split('\n')) {
      const r = JSON.parse(line) as Record<string, unknown>
      ins.run(...COLUMNS.map((c) => (r[c] ?? null) as string | number | null), JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k]) => !COLUMNS.includes(k)))))
    }
  files.filter((f) => f >= '0004').forEach(run)
  return new SqliteD1(db)
}

let db: SqliteD1
let env: Env
beforeEach(() => {
  db = sampleDb()
  const tr = db.db.prepare('INSERT INTO ayah_translations (lang, sura, aya, text, translator, version, footnotes, source_key) VALUES (?, 1, 1, ?, ?, ?, NULL, ?)')
  tr.run('fr', 'Au nom d’Allah…', 'Rachid Maach', '1.0.3', 'french_rashid')
  tr.run('tr', 'Rahmân ve Rahîm…', 'Rowwad', '1.0.4', 'turkish_rwwad')
  tr.run('bn', 'পরম করুণাময়…', 'Muhiuddin Khan', null, null)
  db.db.prepare("INSERT INTO tafsir_translations (source, lang, sura, aya, text, version, source_key) VALUES ('quranenc', ?, 1, 1, 'x', ?, ?)").run('fr', '1.0.0', 'french_mokhtasar')
  db.db.prepare("INSERT INTO tafsir_translations (source, lang, sura, aya, text, version, source_key) VALUES ('quranenc', 'ar', 1, 1, 'x', '1.0.0', 'arabic_mokhtasar')").run()
  env = { DB: db as unknown as D1Database, IP_SALT: 'salt', MUKHTASAR_QURANENC: 'true' } as unknown as Env
})

const listResponse = (items: { key: string; version: unknown }[], status = 200) =>
  vi.fn(async (url: string | URL | Request) => {
    expect(String(url)).toBe(QURANENC_LIST)
    return new Response(JSON.stringify({ translations: items }), { status, headers: { 'content-type': 'application/json' } })
  }) as unknown as typeof fetch

describe('the registry (data/sources.json)', () => {
  type Text = string | Record<string, string>
  type Src = { id: string; group: string; name: Text; take: Text; [k: string]: unknown }
  const sources = registry.sources as unknown as Src[]
  const groups = registry.groups.map((g) => g.id)

  it('has unique ids, known groups, every group used, and texts in the ten languages', () => {
    expect(new Set(sources.map((s) => s.id)).size).toBe(sources.length)
    for (const s of sources) expect(groups).toContain(s.group)
    for (const g of groups) expect(sources.some((s) => s.group === g)).toBe(true)
    for (const s of sources)
      for (const f of ['name', 'take', 'by', 'prepared', 'published', 'terms', 'fetchedNote', 'credit']) {
        const v = s[f] as Text | undefined
        if (v === undefined || typeof v === 'string') continue
        for (const l of LANGS) expect(v[l]?.trim(), `${s.id}.${f}.${l}`).toBeTruthy()
        // A count is a placeholder filled from the data, never a number written in a text.
        expect(Object.values(v).every((t) => t.includes('{n}')) || Object.values(v).every((t) => !t.includes('{n}')), `${s.id}.${f}`).toBe(true)
      }
  })

  it('links are https, dates are real Riyadh dates, the open link is rel=noreferrer-safe', () => {
    for (const s of sources) {
      for (const k of ['site', 'termsUrl']) if (s[k]) expect(String(s[k])).toMatch(/^https:\/\//)
      const lic = s.licence as { url: string } | undefined
      if (lic) expect(lic.url).toMatch(/^https:\/\//)
      for (const d of (s.fetched as string[] | undefined) ?? []) expect(new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10)).toBe(d)
    }
  })

  it('lists what the app uses: no sunnah.com, no dorar.net (no token yet), no Riyad al-Salihin explanation (no permission yet)', () => {
    const all = JSON.stringify(registry)
    expect(all).not.toMatch(/sunnah\.com|dorar\.net|binothaimeen\.net/)
    for (const id of ['ksu', 'quranenc', 'mukhtasar', 'hadeethenc', 'shamela', 'binbaz', 'mumti', 'mp3quran', 'adhan', 'wmm', 'osm', 'geonames', 'ummalqura']) expect(sources.map((s) => s.id)).toContain(id)
  })

  const meanings = path.join(ROOT, 'data/processed/meanings.jsonl')
  // QuranEnc's 28 other languages (add-on 0072-add60 §7) are built into a file of their own.
  const meaningsAdd60 = path.join(ROOT, 'data/processed/meanings-add60.jsonl')
  // Russian and Italian (add-on 0072-add158 §1.6)
  const meaningsAdd158 = path.join(ROOT, 'data/processed/meanings-add158.jsonl')
  // and seven of the 16 with the English interface (add-on 0072-add216 §1)
  const meaningsAdd216 = path.join(ROOT, 'data/processed/meanings-add216.jsonl')
  it.runIf(fs.existsSync(meanings) && fs.existsSync(meaningsAdd60) && fs.existsSync(meaningsAdd158) && fs.existsSync(meaningsAdd216))('QuranEnc languages are the meanings loaded with a QuranEnc key (the Ayat archive rows have none)', () => {
    const qe = new Set<string>()
    const all = new Set<string>()
    for (const line of [meanings, meaningsAdd60, meaningsAdd158, meaningsAdd216].flatMap((f) => fs.readFileSync(f, 'utf8').trim().split('\n'))) {
      const r = JSON.parse(line) as { lang: string; source_key?: string | null }
      all.add(r.lang)
      if (r.source_key) qe.add(r.lang)
    }
    expect([...qe].sort()).toEqual(sources.find((s) => s.id === 'quranenc')!.langs)
    // 66 languages of meanings are loaded: QuranEnc's 64 (Russian and Italian since add-on 0072-add158 §1.6, seven more
    // since add-on 0072-add216 §1) and the two from the Ayat archive (Bengali, Malay).
    expect(qe.size).toBe(64)
    expect(all.size).toBe(qe.size + 2)
    expect([...all].filter((l) => !qe.has(l)).sort()).toEqual(['bn', 'ms'])
  })

  const mokhtasar = path.join(ROOT, 'data/processed/mokhtasar-qe.sql')
  // Italian is shown since add-on 0072-add160 §أ1; Arabic is stored, never shown.
  it.runIf(fs.existsSync(mokhtasar))('al-Mukhtasar languages are those loaded, less Arabic (stored, not shown)', () => {
    const langs = new Set([...fs.readFileSync(mokhtasar, 'utf8').matchAll(/^\('quranenc', '([a-z]{2,3})', 1, 1,/gm)].map((m) => m[1]))
    expect([...langs].filter((l) => l !== 'ar').sort()).toEqual(sources.find((s) => s.id === 'mukhtasar')!.langs)
  })

  const manifest = path.join(ROOT, 'data/raw/hadeethenc/MANIFEST.json')
  it.runIf(fs.existsSync(manifest))('HadeethEnc versions are those of the files we loaded', () => {
    const m = JSON.parse(fs.readFileSync(manifest, 'utf8')) as { versions: Record<string, { version: string }> }
    expect(sources.find((s) => s.id === 'hadeethenc')!.versions).toEqual(Object.fromEntries(LANGS.map((l) => [l, m.versions[l].version])))
  })

  // The facts typed into the registry, against where they come from: a library bump or a new fetch that leaves the
  // page behind fails here.
  const byId = (id: string) => sources.find((s) => s.id === id)!
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/package.json'), 'utf8')) as { dependencies: Record<string, string> }
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/package-lock.json'), 'utf8')) as { packages: Record<string, { version: string; license?: string }> }
  const pinned = (name: string) => pkg.dependencies[name].replace(/^[\^~=]/, '')

  it('adhan and magvar: the versions and licences of web/package.json and its lock', () => {
    expect(byId('adhan').version).toBe(pinned('adhan'))
    expect(lock.packages['node_modules/adhan'].version).toBe(byId('adhan').version)
    expect((byId('adhan').licence as { name: string }).name).toBe(lock.packages['node_modules/adhan'].license)
    expect(byId('wmm').via).toBe(`magvar ${pinned('magvar')} (${lock.packages['node_modules/magvar'].license})`)
    expect(lock.packages['node_modules/magvar'].version).toBe(pinned('magvar'))
  })

  const magvar = path.join(ROOT, 'web/node_modules/magvar/src/magvar.js')
  it.runIf(fs.existsSync(magvar))('the World Magnetic Model is the one magvar loads', () => {
    const year = fs.readFileSync(magvar, 'utf8').match(/require\('\.\/WMMCOF(\d{4})'\)/)?.[1]
    expect(year).toBeTruthy()
    expect(byId('wmm').version).toBe(`WMM${year}`)
  })

  /** The Riyadh date (UTC+3, no daylight saving) of an ISO time. */
  const riyadh = (iso: string) => new Date(Date.parse(iso) + 3 * 3600_000).toISOString().slice(0, 10)
  const lastFetched = (id: string) => (byId(id).fetched as string[]).at(-1)
  // Each fetch script writes `fetched_at` when it starts; the registry's date is that day in Riyadh.
  for (const [id, dir] of [
    ['ksu', 'ksu'],
    ['quranenc', 'quranenc'],
    ['mukhtasar', 'quranenc-mokhtasar'],
  ] as const) {
    const file = path.join(ROOT, 'data/raw', dir, 'MANIFEST.json')
    it.runIf(fs.existsSync(file))(`${id}: the fetch date is the Riyadh date of data/raw/${dir}/MANIFEST.json`, () => {
      // A key fetched later carries its own time (QuranEnc's 28 languages of add-on 0072-add60 §7): the latest decides.
      const m = JSON.parse(fs.readFileSync(file, 'utf8')) as { fetched_at: string; keys?: Record<string, { fetched_at?: string }> }
      const last = [m.fetched_at, ...Object.values(m.keys ?? {}).map((k) => k.fetched_at ?? '')].filter(Boolean).sort().at(-1)!
      expect(lastFetched(id)).toBe(riyadh(last))
    })
  }
  it.runIf(fs.existsSync(manifest))('HadeethEnc: the fetch date is the Riyadh date its first file was fetched', () => {
    const m = JSON.parse(fs.readFileSync(manifest, 'utf8')) as { files: Record<string, { fetched_at?: string }> }
    const first = Object.values(m.files)
      .map((f) => f.fetched_at)
      .filter((t): t is string => !!t)
      .sort()[0]
    expect(lastFetched('hadeethenc')).toBe(riyadh(first))
  })
  const shamelaAt = path.join(ROOT, 'data/raw/shamela/FETCHED_AT.txt')
  it.runIf(fs.existsSync(shamelaAt))('shamela: the books of the first fetch (239 and 11318) carry the date of data/raw/shamela/FETCHED_AT.txt', () => {
    expect((byId('shamela').fetched as string[])[0]).toBe(riyadh(fs.readFileSync(shamelaAt, 'utf8').trim()))
  })

  // Reply 0047 §1: a reciter's photo is shown only with its row here, its licence and its credit word for word.
  it('the reciters\' photos: each file the app shows has its row, its licence and its credit as Commons asks', () => {
    const dir = path.join(ROOT, 'web/src/v2/reading/photos')
    const avatar = fs.readFileSync(path.join(ROOT, 'web/src/v2/reading/ReciterAvatar.tsx'), 'utf8')
    const files = fs.readdirSync(dir).sort()
    expect(files).toEqual([
      'abdulaziz-alahmad.jpg', 'abdulbasit-abdulsamad.jpg', 'abdulrahman-alsudais.jpg', 'ahmad-alajmi.jpg', 'ahmad-nauina.jpg', 'mishary-alafasy.jpg',
      'muhammad-alminshawi.jpg', 'nasser-alqatami.jpg', 'saber-abdulhakam.jpg', 'shirazad-taher.jpg', 'yasser-aldosari.jpg',
    ])
    for (const f of files) expect(avatar).toContain(`'./photos/${f}'`)
    const map = avatar.match(/RECITER_PHOTOS[^=]*= \{([^}]*)\}/)![1].replace(/\s+/g, ' ').trim()
    expect(map).toBe('86: qatami, 54: sudais, 123: afasy, 5: ajmi, 92: dosari, 53: basit, 9: nauina, 38: taher, 39: abdulhakam, 55: alahmad, 112: minshawi,')
    const qatami = byId('photo-alqatami')
    expect(qatami.licence).toEqual({ name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' })
    expect((qatami.credit as Record<string, string>).ar).toBe('أيمن ذو الغنى، CC BY-SA 4.0، عبر ويكيميديا كومنز')
    expect((qatami.credit as Record<string, string>).en).toBe('Ayman dhū alghiná, CC BY-SA 4.0, via Wikimedia Commons')
    const sudais = byId('photo-alsudais')
    expect(sudais.licence).toEqual({ name: 'GODL-India', url: 'https://data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf' })
    expect(sudais.credit).toBe("Prime Minister's Office (GODL-India)")
    for (const s of [qatami, sudais]) {
      expect(s.group).toBe('recitation')
      expect(String(s.site)).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    }
    // 0054-add1: three more, each with the licence its page declares, word for word, and the link to the file.
    const more = { 'photo-alafasy': ['Copyrighted free use', 'quranic.ru، Copyrighted free use، عبر ويكيميديا كومنز', /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/],
      'photo-alajmi': ['CC BY-SA 3.0', 'أحمد زين، CC BY-SA 3.0، عبر ويكيميديا كومنز', /^https:\/\/commons\.wikimedia\.org\/wiki\/File:Ahmad_bin_Ali_Al-Ajmi\.png$/],
      'photo-aldosari': ['CC BY-SA 2.0', 'Hudhayfah Ammar، CC BY-SA 2.0، عبر فليكر', /^https:\/\/www\.flickr\.com\/photos\/193847236@N06\/52088123559\/$/] } as const
    for (const [id, [lic, ar, site]] of Object.entries(more)) {
      const s = byId(id)
      expect(s.group, id).toBe('recitation')
      expect((s.licence as { name: string }).name, id).toBe(lic)
      expect((s.credit as Record<string, string>).ar, id).toBe(ar)
      expect(String(s.site), id).toMatch(site)
    }
    // 0055-add1: Abdulbasit's archive portrait, by Talal's decision (its licence not required): its source and link.
    const basit = byId('photo-abdulsamad')
    expect(basit.group).toBe('recitation')
    expect((basit.credit as Record<string, string>).ar).toBe('صورة أرشيفية، عن موقع السبيل')
    expect(String(basit.site)).toBe('https://ar.assabile.com/abdelbasset-abdessamad/photos')
    // Add-on 0072-add62 §3 (read 1 November 2026): four from Commons, each an author's own work under the licence its
    // page states, the author's credit word for word in the ten languages (in Arabic letters where the photographer
    // is already credited so, as for Alqatami), the link to the file, and its row in docs/COMPONENTS.csv.
    const commons = {
      'photo-nauina': ['NeinaaQari', 'NeinaaQari', 'ahmad-nauina.jpg'],
      'photo-taher': ['Sherzaad1', 'Sherzaad1', 'shirazad-taher.jpg'],
      'photo-abdulhakam': ['أيمن ذو الغنى', 'Ayman dhū alghiná', 'saber-abdulhakam.jpg'],
      'photo-alahmad': ['أيمن ذو الغنى', 'Ayman dhū alghiná', 'abdulaziz-alahmad.jpg'],
    } as const
    const csv = fs.readFileSync(path.join(ROOT, 'docs/COMPONENTS.csv'), 'utf8').split('\n')
    for (const [id, [ar, en, file]] of Object.entries(commons)) {
      const s = byId(id)
      expect(s.group, id).toBe('recitation')
      expect(s.licence, id).toEqual({ name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' })
      expect((s.credit as Record<string, string>).ar, id).toBe(`${ar}، CC BY-SA 4.0، عبر ويكيميديا كومنز`)
      expect((s.credit as Record<string, string>).en, id).toBe(`${en}, CC BY-SA 4.0, via Wikimedia Commons`)
      const row = csv.find((l) => l.includes(`web/src/v2/reading/photos/${file};`))
      expect(row, id).toBeDefined()
      expect(row, id).toContain(String(s.site))
      expect(row, id).toContain('CC BY-SA 4.0')
      expect(Object.keys(s.credit as object).sort(), id).toEqual(['ar', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'ms', 'tr', 'ur'])
      expect(Object.keys(s.name as object).sort(), id).toEqual(['ar', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'ms', 'tr', 'ur'])
      expect(String(s.site), id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    }
  })
})

describe('versions', () => {
  it('compares dotted versions', () => {
    expect(newer('1.0.4', '1.0.3')).toBe(true)
    expect(newer('1.0.10', '1.0.9')).toBe(true)
    expect(newer('2.0', '1.9.9')).toBe(true)
    expect(newer('v1.8.0', 'v1.7.0')).toBe(true)
    expect(newer('1.0.3', '1.0.3')).toBe(false)
    expect(newer('1.0.2', '1.0.3')).toBe(false)
    expect(newer('1.0.3.0', '1.0.3')).toBe(false)
    expect(newer(null, '1.0.3')).toBe(false)
    expect(newer('1.0.0', null)).toBe(true)
  })
  it('keeps only what looks like a version', () => {
    expect(cleanVersion('1.0.13')).toBe('1.0.13')
    expect(cleanVersion(' v1.7.0 ')).toBe('v1.7.0')
    expect(cleanVersion('<script>')).toBeNull()
    expect(cleanVersion(null)).toBeNull()
    expect(cleanVersion(2)).toBe('2')
  })
})

describe('the monthly check', () => {
  const NOW = Date.parse('2026-11-01T03:00:00Z')

  it('records ours and theirs for each QuranEnc translation; a newer one is pending, not applied', async () => {
    const f = listResponse([
      { key: 'french_rashid', version: '1.0.4' },
      { key: 'turkish_rwwad', version: '1.0.4' },
      { key: 'english_rwwad', version: '1.0.19' },
    ])
    const r = await checkSources(env, f, NOW)
    expect(f).toHaveBeenCalledTimes(1)
    expect(r).toEqual({ day: '2026-11-01', checked: 2, pending: [{ source: 'quranenc', key: 'french_rashid', lang: 'fr', ours: '1.0.3', theirs: '1.0.4' }] })
    expect(db.db.prepare('SELECT * FROM source_checks ORDER BY key').all()).toEqual([
      { checked_at: '2026-11-01', source: 'quranenc', key: 'french_rashid', lang: 'fr', ours: '1.0.3', theirs: '1.0.4' },
      { checked_at: '2026-11-01', source: 'quranenc', key: 'turkish_rwwad', lang: 'tr', ours: '1.0.4', theirs: '1.0.4' },
    ])
    // Not applied: the meaning served is still ours.
    expect(db.db.prepare("SELECT version FROM ayah_translations WHERE lang = 'fr'").get()).toEqual({ version: '1.0.3' })
    // Run again the same day: one row per item still.
    await checkSources(env, f, NOW)
    expect(db.db.prepare('SELECT count(*) AS n FROM source_checks').get()).toEqual({ n: 2 })
  })

  it('a key gone from their list is recorded with theirs empty, and a strange version is not stored', async () => {
    await checkSources(env, listResponse([{ key: 'turkish_rwwad', version: '<b>new</b>' }]), NOW)
    const rows = db.db.prepare('SELECT key, theirs FROM source_checks ORDER BY key').all()
    expect(rows).toEqual([
      { key: 'french_rashid', theirs: null },
      { key: 'turkish_rwwad', theirs: null },
    ])
  })

  it('writes nothing when their list cannot be read', async () => {
    await expect(checkSources(env, listResponse([], 503), NOW)).rejects.toThrow(/503/)
    const notJson = vi.fn(async () => new Response('{"oops":1}', { status: 200 })) as unknown as typeof fetch
    await expect(checkSources(env, notJson, NOW)).rejects.toThrow(/no translations/)
    expect(db.db.prepare('SELECT count(*) AS n FROM source_checks').get()).toEqual({ n: 0 })
  })

  it('the monthly cron runs the check; the minute cron does not', async () => {
    const f = listResponse([{ key: 'french_rashid', version: '1.0.3' }])
    vi.stubGlobal('fetch', f)
    try {
      const waits: Promise<unknown>[] = []
      const ctx = { waitUntil: (p: Promise<unknown>) => waits.push(p), passThroughOnException() {} } as unknown as ExecutionContext
      await worker.scheduled({ cron: '* * * * *', scheduledTime: Date.now() } as ScheduledController, env, ctx)
      await Promise.all(waits)
      expect(f).not.toHaveBeenCalled()
      expect(SOURCES_CRON).toBe('0 3 1 * *')
      await worker.scheduled({ cron: SOURCES_CRON, scheduledTime: Date.now() } as ScheduledController, env, ctx)
      await Promise.all(waits)
      expect(f).toHaveBeenCalledTimes(1)
      expect(db.db.prepare('SELECT checked_at, key, theirs FROM source_checks ORDER BY key').all()).toEqual([
        { checked_at: riyadhDay(), key: 'french_rashid', theirs: '1.0.3' },
        { checked_at: riyadhDay(), key: 'turkish_rwwad', theirs: null },
      ])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('wrangler.jsonc keeps the minute cron and adds the monthly one, in env.next only (env v11 has none: reply 0071)', () => {
    const conf = fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8')
    expect(conf).toMatch(/"triggers": \{ "crons": \["\* \* \* \* \*", "0 3 1 \* \*"\] \}/)
    expect(conf.match(/"triggers"/g)).toHaveLength(2)
    expect(conf.match(/"triggers": \{ "crons": \[\] \}/g)).toHaveLength(1)
  })
})

describe('GET /api/sources/status', () => {
  const get = (q: string, cache?: Cache) => handleSources(new Request(`https://x/api/sources/status${q}`), env, new URL(`https://x/api/sources/status${q}`), cache)

  it('before any check: no date, nothing pending; the reader language versions by key', async () => {
    expect(await sourcesStatus(env, 'fr')).toEqual({
      checked_at: null,
      pending: [],
      meaning: { key: 'french_rashid', version: '1.0.3', translator: 'Rachid Maach' },
      mukhtasar: { key: 'french_mokhtasar', version: '1.0.0' },
    })
    // Bengali's meaning is the Ayat archive's (no QuranEnc key); Arabic has no meaning and no Mukhtasar shown.
    expect(await sourcesStatus(env, 'bn')).toMatchObject({ meaning: null, mukhtasar: null })
    expect(await sourcesStatus(env, 'ar')).toMatchObject({ meaning: null, mukhtasar: null })
    // Al-Mukhtasar follows its switch.
    expect(await sourcesStatus({ ...env, MUKHTASAR_QURANENC: 'false' } as Env, 'fr')).toMatchObject({ mukhtasar: null })
  })

  it('after a check: its date and the pending items', async () => {
    await checkSources(env, listResponse([{ key: 'french_rashid', version: '1.1.0' }, { key: 'turkish_rwwad', version: '1.0.4' }]), Date.parse('2026-11-01T03:00:00Z'))
    const res = (await get('?lang=tr'))!
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600')
    expect(await res.json()).toMatchObject({
      checked_at: '2026-11-01',
      pending: [{ source: 'quranenc', key: 'french_rashid', lang: 'fr', ours: '1.0.3', theirs: '1.1.0' }],
      meaning: { key: 'turkish_rwwad', version: '1.0.4' },
    })
  })

  it('the latest check wins', async () => {
    await checkSources(env, listResponse([{ key: 'french_rashid', version: '1.1.0' }]), Date.parse('2026-11-01T03:00:00Z'))
    await checkSources(env, listResponse([{ key: 'french_rashid', version: '1.0.3' }]), Date.parse('2026-12-01T03:00:00Z'))
    expect(await sourcesStatus(env, '')).toEqual({ checked_at: '2026-12-01', pending: [], meaning: null, mukhtasar: null })
  })

  it('refuses a strange language, answers only its path, and serves the edge cache', async () => {
    expect((await get('?lang=fr%27--'))!.status).toBe(400)
    expect(await handleSources(new Request('https://x/api/sources'), env, new URL('https://x/api/sources'))).toBeNull()
    const store = new Map<string, Response>()
    const cache = {
      match: async (r: Request) => store.get(r.url)?.clone(),
      put: async (r: Request, res: Response) => void store.set(r.url, res),
    } as unknown as Cache
    expect(await (await get('?lang=fr', cache))!.json()).toMatchObject({ checked_at: null })
    await checkSources(env, listResponse([{ key: 'french_rashid', version: '9.0.0' }]), Date.now())
    // Within the cache's lifetime the same answer comes back without reading D1.
    expect(await (await get('?lang=fr', cache))!.json()).toMatchObject({ checked_at: null })
    expect(store.size).toBe(1)
  })

  it('a database without the migration reads as no check yet', async () => {
    db.db.exec('DROP TABLE source_checks')
    expect(await sourcesStatus(env, 'fr')).toMatchObject({ checked_at: null, pending: [] })
  })
})

describe('POST /api/report: «أبلغ عن خطأ»', () => {
  const post = (body: unknown, ip = '203.0.113.7') =>
    handleReport(new Request('https://x/api/report', { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify(body) }), env)
  const rows = () => db.db.prepare('SELECT * FROM source_reports ORDER BY id').all() as Record<string, unknown>[]
  const ayah = { type: 'ayah', id: '2:255', lang: 'ar', source: 'ksu' }

  beforeEach(() => {
    db.db.prepare("INSERT INTO hadiths (id, lang, text, class, tier, version) VALUES ('5503', 'ar', 'نص', 'sahih', '1', 'v1.7.0')").run()
  })

  it('stores the type, the place, the note and the date only (no IP, no time)', async () => {
    const res = await post({ kind: 'text', loc: ayah, note: '  في الكلمة الثالثة  ' })
    expect(res.status).toBe(200)
    expect(rows()).toEqual([{ id: 1, day: riyadhDay(), kind: 'text', ref_type: 'ayah', ref_id: '2:255', lang: 'ar', source: 'ksu', version: null, note: 'في الكلمة الثالثة' }])
    expect(JSON.stringify(rows())).not.toContain('203.0.113.7')
    expect((await post({ kind: 'translation', loc: { type: 'hadith', id: '5503', lang: 'en', source: 'hadeethenc', version: 'v1.25.0' } })).status).toBe(200)
    expect(rows()[1]).toMatchObject({ kind: 'translation', ref_type: 'hadith', ref_id: '5503', lang: 'en', source: 'hadeethenc', version: 'v1.25.0', note: null })
    // From the sources page: no place.
    expect((await post({ kind: 'other' })).status).toBe(200)
    expect(rows()[2]).toMatchObject({ kind: 'other', ref_type: null, ref_id: null, lang: null, source: null })
    // A passage of a book.
    expect((await post({ kind: 'explanation', loc: { type: 'passage', id: 'aqeedah:usul:001', lang: 'ar', source: 'shamela' } })).status).toBe(200)
  })

  it('accepts a support message, which must have its note', async () => {
    expect((await post({ kind: 'support', note: 'سؤال عن التطبيق' })).status).toBe(200)
    expect(rows()[0]).toMatchObject({ kind: 'support', note: 'سؤال عن التطبيق' })
    expect((await post({ kind: 'support' })).status).toBe(400)
    expect((await post({ kind: 'support', note: '   ' })).status).toBe(400)
  })

  it('validates everything and refuses rather than trims', () => {
    const ok = (b: unknown) => parseSourceReport(b) !== null
    expect(ok({ kind: 'text' })).toBe(true)
    expect(ok({ kind: 'spam' })).toBe(false)
    expect(ok({ kind: 'text', note: 'x'.repeat(NOTE_MAX) })).toBe(true)
    expect(ok({ kind: 'text', note: 'x'.repeat(NOTE_MAX + 1) })).toBe(false)
    // 500 characters, not 500 bytes or UTF-16 units.
    expect(ok({ kind: 'text', note: 'ب'.repeat(NOTE_MAX) })).toBe(true)
    expect(ok({ kind: 'text', note: '😀'.repeat(NOTE_MAX) })).toBe(true)
    expect(ok({ kind: 'text', note: 5 })).toBe(false)
    for (const loc of [
      { ...ayah, id: '115:1' },
      { ...ayah, id: '2:0' },
      { ...ayah, id: '2:255:1' },
      { ...ayah, type: 'page' },
      { ...ayah, lang: 'arabic' },
      { ...ayah, source: 'sunnah' },
      { ...ayah, version: '<b>' },
      { type: 'hadith', id: '05503', lang: 'ar', source: 'hadeethenc' },
      { type: 'passage', id: "x'; DROP TABLE reports;--", lang: 'ar', source: 'shamela' },
      'quran:2:255',
    ])
      expect(ok({ kind: 'text', loc }), JSON.stringify(loc)).toBe(false)
    expect(parseSourceReport({ kind: 'text', note: 'a\u0000b\u0007c\n\n\n\nd' })?.note).toBe('abc\n\nd')
  })

  it('a place that does not exist is refused', async () => {
    expect((await post({ kind: 'text', loc: { ...ayah, id: '2:287' } })).status).toBe(400)
    expect((await post({ kind: 'text', loc: { ...ayah, id: '2:200' } })).status).toBe(404)
    expect((await post({ kind: 'text', loc: { type: 'hadith', id: '999999', lang: 'ar', source: 'hadeethenc' } })).status).toBe(404)
    expect(rows()).toHaveLength(0)
  })

  it('shares the daily limit with the old shape, which keeps working', async () => {
    expect((await post({ passageId: 'quran:5:6', reason: 'wrong_ref' })).status).toBe(200)
    expect(db.db.prepare('SELECT passage_id, reason, created_at FROM reports').all()).toEqual([{ passage_id: 'quran:5:6', reason: 'wrong_ref', created_at: riyadhDay() }])
    // The date only: the column's default (datetime('now')) would keep the time to the second.
    expect(String((db.db.prepare('SELECT created_at FROM reports').get() as { created_at: string }).created_at)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (let i = 0; i < 9; i++) expect((await post({ kind: 'other' })).status).toBe(200)
    expect((await post({ kind: 'other' })).status).toBe(429)
    expect((await post({ passageId: 'quran:5:6', reason: 'other' })).status).toBe(429)
    // Another device has its own count.
    expect((await post({ kind: 'other' }, '198.51.100.9')).status).toBe(200)
  })

  it('migration 0014 runs again safely and cuts the old reports to their date', () => {
    db.db.prepare("INSERT INTO reports (passage_id, reason, created_at) VALUES ('quran:5:6', 'other', '2026-10-12 21:14:05')").run()
    db.db.prepare("INSERT INTO reports (passage_id, reason) VALUES ('quran:5:6', 'other')").run()
    db.db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations/0014_sources_reports.sql'), 'utf8'))
    const dates = (db.db.prepare('SELECT created_at FROM reports ORDER BY id').all() as { created_at: string }[]).map((r) => r.created_at)
    expect(dates[0]).toBe('2026-10-12')
    expect(dates[1]).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('needs the salt, like the old shape', async () => {
    env.IP_SALT = undefined
    expect((await post({ kind: 'other' })).status).toBe(500)
  })
})
